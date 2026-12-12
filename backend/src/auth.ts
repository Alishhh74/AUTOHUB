import { Router, Request, Response, RequestHandler } from 'express'
import { randomBytes, createHash } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { account, email, password, registration } from '../../shared/model'
import { db, userFields, fail } from './db'
export const auth = Router()
const digest = (s: string) => createHash('sha256').update(s).digest('hex')
const cookie = (req: Request, name: string) =>
  req.headers.cookie
    ?.split('; ')
    .find((s) => s.startsWith(name + '='))
    ?.split('=')[1] || ''
const token = () => randomBytes(32).toString('hex')
const flags = {
  sameSite: 'lax',
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
} as const
export const loginRequired: RequestHandler = (_, res, next) =>
  res.locals.user ? next() : fail(401, 'loginRequired')
export const admin: RequestHandler = (_, res, next) =>
  res.locals.user?.role === 'ADMIN' ? next() : fail(403, 'forbidden')
const limit = rateLimit({ windowMs: 15 * 60000, limit: 30, message: { error: 'slow' } })
auth.use(async (req, res, next) => {
  const csrf = cookie(req, 'csrf')
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && (!csrf || req.get('x-csrf') !== csrf))
    fail(403, 'csrf')
  if (!csrf) {
    res.locals.csrf = token()
    res.cookie('csrf', res.locals.csrf, flags)
  } else res.locals.csrf = csrf
  const id = digest(cookie(req, 'sid'))
  res.locals.session = id
  if (cookie(req, 'sid')) {
    const session = await db.session.findUnique({
      where: { id },
      include: { user: { select: userFields } },
    })
    if (session && session.expires > new Date() && session.user.active) res.locals.user = session.user
  }
  next()
})
async function issue(res: Response, userId: number, remember: boolean) {
  const sid = token(),
    duration = (remember ? 30 * 24 : 12) * 3600000
  await db.$transaction([
    db.session.deleteMany({
      where: { OR: [{ id: res.locals.session }, { expires: { lt: new Date() } }] },
    }),
    db.session.create({ data: { id: digest(sid), userId, expires: new Date(Date.now() + duration) } }),
  ])
  res.cookie('sid', sid, { ...flags, ...(remember ? { maxAge: duration } : {}) })
}
auth.get('/auth/me', (_, res) => {
  res.set('Cache-Control', 'no-store').json({ user: res.locals.user || null, csrf: res.locals.csrf })
})
auth.post('/auth/register', limit, async (req, res) => {
  const { name, email, phone, password } = registration.parse(req.body)
  const user = await db.user.create({
    data: { name, email, phone, hash: await bcrypt.hash(password, 12) },
    select: userFields,
  })
  await issue(res, user.id, false)
  res.status(201).json(user)
})
auth.post('/auth/login', limit, async (req, res) => {
  const data = z
    .object({ email, password: z.string().max(128), remember: z.boolean().optional() })
    .parse(req.body)
  const user = await db.user.findUnique({
    where: { email: data.email },
    select: { ...userFields, hash: true },
  })
  if (!user || !user.active || !(await bcrypt.compare(data.password, user.hash)))
    fail(401, 'credentials')
  await issue(res, user.id, !!data.remember)
  res.json(await db.user.findUnique({ where: { id: user.id }, select: userFields }))
})
auth.post('/auth/logout', async (_, res) => {
  await db.session.deleteMany({ where: { id: res.locals.session } })
  res.clearCookie('sid', flags).json({ ok: true })
})
auth.use('/profile', loginRequired)
auth.get('/profile', (_, res) => {
  res.json(res.locals.user)
})
auth.patch('/profile', async (req, res) => {
  res.json(
    await db.user.update({
      where: { id: res.locals.user.id },
      data: account.parse(req.body),
      select: userFields,
    }),
  )
})
auth.put('/profile/preferences', async (req, res) => {
  const values = z
      .object({ theme: z.enum(['dark', 'light']), lang: z.enum(['ru', 'en', 'kk']) })
      .parse(req.body),
    userId = res.locals.user.id
  res.json(
    await db.userPreferences.upsert({
      where: { userId },
      update: values,
      create: { userId, ...values },
    }),
  )
})
auth.put('/profile/password', limit, async (req, res) => {
  const data = z.object({ current: z.string().max(128), password }).parse(req.body),
    id = res.locals.user.id
  const u = await db.user.findUniqueOrThrow({ where: { id } })
  if (!(await bcrypt.compare(data.current, u.hash))) fail(401, 'credentials')
  await db.user.update({
    where: { id, hash: u.hash },
    data: { hash: await bcrypt.hash(data.password, 12), sessions: { deleteMany: {} } },
  })
  await issue(res, id, false)
  res.json({ ok: true })
})
