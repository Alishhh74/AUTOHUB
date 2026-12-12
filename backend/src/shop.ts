import { Router } from 'express'
import { z } from 'zod'
import { Stage } from '@prisma/client'
import { db, includes, fail } from './db'
import { loginRequired, admin } from './auth'
import { purchase, transitions, email, phone } from '../../shared/model'
export const shop = Router()
const id = z.coerce.number().int().positive()
for (const [name, model] of [
  ['favorites', 'favourite'],
  ['cart', 'cartItem'],
  ['compare', 'comparison'],
] as const) {
  const path = '/' + name
  shop.use(path, loginRequired)
  shop.get(path, async (_, res) => {
    const table = db[model] as typeof db.favourite
    const rows = await table.findMany({
      where: {
        userId: res.locals.user.id,
        vehicle: { listing: { status: { in: ['PUBLISHED', 'SOLD'] } } },
      },
      include: { vehicle: { include: includes } },
      orderBy: { createdAt: 'asc' },
    })
    res.json(rows.map((r) => r.vehicle))
  })
  shop.post(path, async (req, res) => {
    const vehicleId = id.parse(req.body.vehicleId),
      userId = res.locals.user.id
    await db.$transaction(async (t) => {
      const table = t[model] as typeof db.favourite
      const car = await t.vehicle.findFirst({
        where: { id: vehicleId, available: true, listing: { status: 'PUBLISHED' } },
      })
      if (!car) fail(409, 'unavailable')
      const data = { userId, vehicleId }
      if (await table.findUnique({ where: { userId_vehicleId: data } })) return
      if ((await table.count({ where: { userId } })) >= (name === 'compare' ? 3 : 50)) fail(409, 'full')
      await table.create({ data })
    })
    res.status(201).json({ ok: true })
  })
  shop.delete(path + '/:id', async (req, res) => {
    const table = db[model] as typeof db.favourite
    await table.deleteMany({ where: { vehicleId: id.parse(req.params.id), userId: res.locals.user.id } })
    res.json({ ok: true })
  })
}
const items = { items: true }
shop.use('/orders', loginRequired)
shop.get('/orders', async (_, res) => {
  res.json(
    await db.order.findMany({
      where: { userId: res.locals.user.id },
      include: items,
      orderBy: { createdAt: 'desc' },
    }),
  )
})
shop.get('/orders/:id', async (req, res) => {
  res.json(
    await db.order.findFirstOrThrow({
      where: { id: req.params.id, userId: res.locals.user.id },
      include: items,
    }),
  )
})
shop.post('/orders', async (req, res) => {
  const { ids, expected, name, email, phone, city, method, billing } = purchase.parse(req.body),
    userId = res.locals.user.id
  const order = await db.$transaction(async (t) => {
    const where = { id: { in: ids } }
    const claim = await t.vehicle.updateMany({
      where: { ...where, available: true, listing: { status: 'PUBLISHED', ownerId: { not: userId } } },
      data: { available: false },
    })
    if (claim.count !== ids.length) fail(409, 'unavailable')
    const cars = await t.vehicle.findMany({ where, include: { images: true } })
    const total = cars.reduce((s, c) => s + c.price, 0)
    if (total !== expected) fail(409, 'priceChanged')
    await t.listing.updateMany({ where: { vehicleId: { in: ids } }, data: { status: 'SOLD' } })
    await t.cartItem.deleteMany({ where: { userId, vehicleId: { in: ids } } })
    return t.order.create({
      data: {
        name,
        email,
        phone,
        city,
        method,
        billing,
        userId,
        total,
        items: {
          create: cars.map((c) => ({
            vehicleId: c.id,
            title: c.brand + ' ' + c.model + ' · ' + c.year,
            price: c.price,
            snapshot: JSON.stringify(c),
          })),
        },
      },
      include: items,
    })
  })
  res.status(201).json(order)
})
shop.patch(['/orders/:id', '/admin/orders/:id'], loginRequired, async (req, res) => {
  const status = z.nativeEnum(Stage).parse(req.body.status),
    user = res.locals.user
  const result = await db.$transaction(async (t) => {
    const order = await t.order.findUniqueOrThrow({
      where: { id: String(req.params.id) },
      include: items,
    })
    if (
      user.role !== 'ADMIN' &&
      (order.userId !== user.id || status !== 'CANCELLED' || order.status !== 'PENDING')
    )
      fail(403, 'forbidden')
    if (!transitions[order.status].includes(status)) fail(409, 'transition')
    const changed = await t.order.update({
      where: { id: order.id, status: order.status },
      data: { status },
    })
    if (status === 'CANCELLED') {
      const ids = order.items.flatMap((i) => (i.vehicleId ? [i.vehicleId] : []))
      await t.vehicle.updateMany({ where: { id: { in: ids } }, data: { available: true } })
      await t.listing.updateMany({ where: { vehicleId: { in: ids } }, data: { status: 'PUBLISHED' } })
    }
    return changed
  })
  res.json(result)
})
shop.get('/admin/orders', admin, async (req, res) => {
  const status = z.nativeEnum(Stage).optional().parse(req.query.status),
    q = String(req.query.q || '')
  res.json(
    await db.order.findMany({
      where: {
        status,
        OR: [{ name: { contains: q } }, { id: { contains: q } }, { email: { contains: q } }],
      },
      include: items,
      orderBy: { createdAt: 'desc' },
    }),
  )
})
shop.post('/feedback', async (req, res) => {
  await db.feedback.create({
    data: z.object({ email, message: z.string().trim().min(5).max(2000) }).parse(req.body),
  })
  res.status(201).json({ ok: true })
})
shop.post('/newsletter', async (req, res) => {
  const data = { email: email.parse(req.body.email) }
  await db.newsletterSubscription.upsert({ where: data, create: data, update: {} })
  res.json({ ok: true })
})
shop.post('/test-drive', async (req, res) => {
  const data = z.object({ vehicleId: id, phone }).parse(req.body)
  await db.vehicle.findFirstOrThrow({
    where: { id: data.vehicleId, available: true, listing: { status: 'PUBLISHED' } },
  })
  await db.testDriveRequest.create({ data })
  res.status(201).json({ ok: true })
})
