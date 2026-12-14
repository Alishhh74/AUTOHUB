import { test, expect, afterAll } from 'vitest'
import request from 'supertest'
import { randomUUID } from 'node:crypto'
import { db } from '../db'
import { app } from '../app'
if (!process.env.DATABASE_URL?.startsWith('file:./test-')) throw Error('Isolated test database required')
const password = randomUUID()
const input = {
  name: 'Demo Buyer',
  phone: '+77000000000',
  email: 'buyer@example.test',
  password,
  confirm: password,
  terms: true,
}
const buyer = request.agent(app),
  second = request.agent(app),
  admin = request.agent(app)
async function init(a: typeof buyer) {
  const r = await a.get('/api/auth/me').expect(200)
  a.set('X-CSRF', r.body.csrf)
}
let owner = 0,
  listing = 0,
  order = ''
let draft: Record<string, unknown>
test('unsafe requests require CSRF and orders require a session', async () => {
  await request(app).post('/api/auth/register').send(input).expect(403)
  await buyer.get('/api/orders').expect(401)
  await init(buyer)
  await init(second)
  await init(admin)
})
test('registration sets HttpOnly session, omits hash and persists preferences', async () => {
  const r = await buyer.post('/api/auth/register').send(input).expect(201)
  owner = r.body.id
  expect(r.headers['set-cookie'][0]).toContain('HttpOnly')
  expect(r.body.hash).toBeUndefined()
  await buyer.put('/api/profile/preferences').send({ lang: 'kk', theme: 'dark' }).expect(200)
  await buyer
    .patch('/api/profile')
    .send({ ...input, name: 'New Buyer', role: 'ADMIN' })
    .expect(200)
  expect((await buyer.get('/api/profile')).body.role).toBe('USER')
})
test('case-insensitive duplicate rejection', async () => {
  await second
    .post('/api/auth/register')
    .send({ ...input, email: input.email.toUpperCase() })
    .expect(409)
})
test('invalid credentials rejected and real session restored after login', async () => {
  await buyer.post('/api/auth/logout').expect(200)
  await buyer.get('/api/profile').expect(401)
  await buyer
    .post('/api/auth/login')
    .send({ ...input, password: 'incorrect' })
    .expect(401)
  await buyer
    .post('/api/auth/login')
    .send({ ...input, remember: true })
    .expect(200)
  expect((await buyer.get('/api/profile')).body.preferences.lang).toBe('kk')
})
test('role gate and administrator login', async () => {
  await buyer.get('/api/admin/users').expect(403)
  await second
    .post('/api/auth/register')
    .send({ ...input, email: 'second@example.test' })
    .expect(201)
  await admin
    .post('/api/auth/login')
    .send({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD })
    .expect(200)
  await admin.get('/api/admin/statistics').expect(200)
})
test('catalogue combines range search and multiple sort keys', async () => {
  const r = await buyer.get('/api/cars?q=BMW%20X5&sort=cheap&minYear=2021').expect(200)
  expect(r.body.total).toBe(2)
  expect(r.body.items[0].price).toBeLessThan(r.body.items[1].price)
})
test('reject spoofed files, upload, draft and edit', async () => {
  await buyer
    .post('/api/uploads')
    .attach('images', Buffer.from('abc'), { filename: 'x.png', contentType: 'image/png' })
    .expect(400)
  const { body: images } = await buyer
    .post('/api/uploads')
    .attach('images', 'frontend/public/cars/0-0.webp')
    .expect(201)
  await second.get(images[0]).expect(404)
  await buyer.get(images[0]).expect(200)
  await admin.get(images[0]).expect(200)
  draft = { ...(await buyer.get('/api/cars/1')).body, images, contact: input.phone, status: 'DRAFT' }
  const r = await buyer.post('/api/listings').send(draft).expect(201)
  listing = r.body.id
  await buyer.get('/api/cars/' + listing).expect(404)
  await buyer
    .put('/api/listings/' + listing)
    .send({ ...draft, status: 'PUBLISHED' })
    .expect(200)
  expect((await buyer.get('/api/listings/' + listing)).body.listing.status).toBe('PENDING')
})
test('another user cannot modify, read or delete a private listing', async () => {
  await second
    .put('/api/listings/' + listing)
    .send(draft)
    .expect(403)
  await second.delete('/api/listings/' + listing).expect(403)
  await second.get('/api/listings/' + listing).expect(404)
})
test('moderation requires admin and supports rejection reasons, republishing and removal', async () => {
  const path = '/api/admin/listings/' + listing
  await buyer.patch(path).send({ status: 'PUBLISHED' }).expect(403)
  await admin.patch(path).send({ status: 'REJECTED', reason: 'Please review photos' }).expect(200)
  await buyer
    .put('/api/listings/' + listing)
    .send({ ...draft, status: 'PENDING' })
    .expect(200)
  await admin.patch(path).send({ status: 'PUBLISHED' }).expect(200)
  await buyer.get('/api/cars/' + listing).expect(200)
  await buyer.delete('/api/listings/' + listing).expect(200)
})
test('collections deduplicate and enforce maximum comparison size', async () => {
  for (const vehicleId of [1, 1, 2, 3]) await buyer.post('/api/compare').send({ vehicleId }).expect(201)
  await buyer.post('/api/compare').send({ vehicleId: 4 }).expect(409)
  expect((await buyer.get('/api/compare')).body).toHaveLength(3)
})
const checkout = {
  ...input,
  ids: [1],
  city: 'Алматы',
  billing: 'Demo',
  method: 'card',
  expected: 132000000,
}
test('price mismatch rolls back, valid checkout snapshots price and clears cart', async () => {
  await buyer.post('/api/cart').send({ vehicleId: 1 }).expect(201)
  await buyer
    .post('/api/orders')
    .send({ ...checkout, expected: 1 })
    .expect(409)
  const r = await buyer.post('/api/orders').send(checkout).expect(201)
  expect(JSON.parse(r.body.items[0].snapshot).price).toBe(checkout.expected)
  order = r.body.id
  expect((await buyer.get('/api/cart')).body).toHaveLength(0)
})
test('duplicate sale and cross-account order access blocked', async () => {
  await second.post('/api/orders').send(checkout).expect(409)
  await second.get('/api/orders/' + order).expect(404)
  await admin
    .patch('/api/admin/orders/' + order)
    .send({ status: 'COMPLETED' })
    .expect(409)
})
test('cancel restores stock and only one concurrent buyer can claim it', async () => {
  await buyer
    .patch('/api/orders/' + order)
    .send({ status: 'CANCELLED' })
    .expect(200)
  const responses = await Promise.all([buyer, second].map((a) => a.post('/api/orders').send(checkout)))
  expect(responses.map((r) => r.status).sort()).toEqual([201, 409])
  const id = responses.find((r) => r.status === 201)!.body.id
  for (const status of ['CONFIRMED', 'PROCESSING', 'COMPLETED'])
    await admin
      .patch('/api/admin/orders/' + id)
      .send({ status })
      .expect(200)
  await admin
    .patch('/api/admin/orders/' + id)
    .send({ status: 'CANCELLED' })
    .expect(409)
})
test('password rotation invalidates previous sessions, account suspension revokes access', async () => {
  const other = request.agent(app)
  await init(other)
  await other.post('/api/auth/login').send(input).expect(200)
  const next = randomUUID()
  await buyer.put('/api/profile/password').send({ current: password, password: next }).expect(200)
  await other.get('/api/profile').expect(401)
  await other.post('/api/auth/login').send(input).expect(401)
  await other
    .post('/api/auth/login')
    .send({ ...input, password: next })
    .expect(200)
  await admin
    .patch('/api/admin/users/' + owner)
    .send({ active: false })
    .expect(200)
  await buyer.get('/api/profile').expect(401)
})
afterAll(() => db.$disconnect())
