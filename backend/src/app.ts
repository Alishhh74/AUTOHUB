import express, { ErrorRequestHandler } from 'express'
import helmet from 'helmet'
import cors from 'cors'
import { resolve } from 'node:path'
import { Prisma } from '@prisma/client'
import { ZodError } from 'zod'
import { MulterError } from 'multer'
import { rateLimit } from 'express-rate-limit'
import { db } from './db'
import { admin, auth, loginRequired } from './auth'
import { catalogue } from './catalogue'
import { shop } from './shop'
import { management, uploadDir } from './management'
export const app = express()
const prod = process.env.NODE_ENV === 'production'
if (prod && !process.env.APP_ORIGIN?.startsWith('https://')) throw Error('Set HTTPS APP_ORIGIN')
if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1)
app.set('json replacer', (_key: string, v: unknown) => (typeof v === 'bigint' ? Number(v) : v))
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        'upgrade-insecure-requests': prod ? [] : null,
        'img-src': ["'self'", 'blob:', 'data:'],
      },
    },
  }),
  cors({ origin: process.env.APP_ORIGIN || false, credentials: true }),
  express.json({ limit: '80kb' }),
)
app.get('/api/health', async (_, res) => {
  await db.$queryRaw`SELECT 1`
  res.json({ ok: true })
})
app.use('/api', rateLimit({ windowMs: 60000, limit: 400, message: { error: 'slow' } }), auth)
app.use('/api/admin', loginRequired, admin)
app.use('/api', catalogue, shop, management, (_, res) => {
  res.status(404).json({ error: 'missing' })
})
app.use(
  '/uploads',
  auth,
  async (req, res, next) => {
    if (!/^\/[a-f0-9-]+\.webp$/.test(req.path)) return res.status(404).end()
    const url = '/uploads' + req.path
    const user = res.locals.user
    if (user?.role !== 'ADMIN') {
      const publicPhoto = await db.vehicleImage.findFirst({
        where: { url, vehicle: { listing: { status: { in: ['PUBLISHED', 'SOLD'] } } } },
      })
      if (!publicPhoto && (!user || !(await db.upload.findFirst({ where: { url, userId: user.id } }))))
        return res.status(404).end()
    }
    res.set('Cache-Control', 'private, no-store')
    next()
  },
  express.static(uploadDir, { fallthrough: false }),
)
const clientRoot = process.env.DIST_DIR || 'dist'
app.use(express.static(clientRoot))
app.get('/{*path}', (_, res) => res.sendFile('index.html', { root: resolve(clientRoot) }))
const errors: ErrorRequestHandler = (e, _req, res, _next) => {
  if (res.headersSent) return _next(e)
  let [status, error] = [500, 'serverError']
  if (e instanceof ZodError) [status, error] = [400, 'invalid']
  else if (e instanceof MulterError) [status, error] = [400, 'imageError']
  else if (e instanceof Prisma.PrismaClientKnownRequestError) {
    if (e.code === 'P2002') [status, error] = [409, 'duplicate']
    else if (e.code === 'P2025') [status, error] = [404, 'missing']
    else if (['P2034', 'P1008', 'P2028'].includes(e.code)) [status, error] = [409, 'retry']
  } else if (e.status >= 400 && e.status < 500)
    [status, error] = [e.status, /^[a-zA-Z]+$/.test(e.message) ? e.message : 'invalid']
  if (status === 500) console.error(e.name, e.code)
  res.status(status).json({ error })
}
app.use(errors)

