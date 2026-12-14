import { Router, RequestHandler } from 'express'
import multer from 'multer'
import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { resolve } from 'node:path'
import { Role, State } from '@prisma/client'
import { z } from 'zod'
import { vehicle } from '../../shared/model'
import { db, includes, fail, userFields } from './db'
import { loginRequired, admin } from './auth'
export const management = Router(),
  uploadDir = resolve(process.env.UPLOAD_DIR || 'uploads')
const id = z.coerce.number().int().positive()
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 8, fields: 0 },
})
management.post('/uploads', loginRequired, upload.array('images', 8), async (req, res) => {
  const files = req.files as Express.Multer.File[]
  if (!files?.length) fail(400, 'imageError')
  await mkdir(uploadDir, { recursive: true })
  const urls = []
  for (const f of files) {
    const pic = sharp(f.buffer, { limitInputPixels: 24000000 })
    const meta = await pic.metadata().catch(() => fail(400, 'imageError'))
    if (!['jpeg', 'png', 'webp'].includes(meta.format) || f.mimetype !== 'image/' + meta.format)
      fail(400, 'imageError')
    const name = randomUUID() + '.webp'
    await pic
      .rotate()
      .resize({ width: 1800, withoutEnlargement: true })
      .webp({ quality: 85 })
      .toFile(resolve(uploadDir, name))
      .catch(() => fail(400, 'imageError'))
    const url = '/uploads/' + name
    await db.upload.create({ data: { url, userId: res.locals.user.id } })
    urls.push(url)
  }
  res.status(201).json(urls)
})
management.use('/listings', loginRequired)
management.get('/listings', async (_, res) => {
  res.json(
    await db.vehicle.findMany({
      where: { listing: { ownerId: res.locals.user.id } },
      include: includes,
      orderBy: { updatedAt: 'desc' },
    }),
  )
})
management.get(['/listings/:id', '/admin/cars/:id'], async (req, res) => {
  const { role, id: userId } = res.locals.user
  res.json(
    await db.vehicle.findFirstOrThrow({
      where: { id: id.parse(req.params.id), listing: role === 'ADMIN' ? {} : { ownerId: userId } },
      include: includes,
    }),
  )
})
const save: RequestHandler = async (req, res) => {
  const user = res.locals.user,
    isAdmin = user.role === 'ADMIN',
    key = req.params.id ? id.parse(req.params.id) : undefined
  const status = req.body.status === 'DRAFT' ? 'DRAFT' : isAdmin ? 'PUBLISHED' : 'PENDING'
  const { images, contact, ...fields } = vehicle.parse(req.body)
  const result = await db.$transaction(async (t) => {
    const prior = key
      ? await t.vehicle.findUniqueOrThrow({ where: { id: key }, include: includes })
      : null
    if (prior && !isAdmin && prior.listing?.ownerId !== user.id) fail(403, 'forbidden')
    if (prior?.listing?.status === 'SOLD') fail(409, 'unavailable')
    const fresh = images.filter((url) => !prior?.images.some((i) => i.url === url))
    if (fresh.length !== (await t.upload.count({ where: { url: { in: fresh }, userId: user.id } })))
      fail(400, 'imageError')
    const data = { ...fields, available: true },
      listing = { status, contact, reason: null } as const,
      create = images.map((url) => ({ url }))
    if (prior)
      return t.vehicle.update({
        where: { id: key },
        data: { ...data, listing: { update: listing }, images: { deleteMany: {}, create } },
        include: includes,
      })
    return t.vehicle.create({
      data: { ...data, listing: { create: { ...listing, ownerId: user.id } }, images: { create } },
      include: includes,
    })
  })
  res.status(key ? 200 : 201).json(result)
}
management.post(['/listings', '/admin/cars'], save)
management.put(['/listings/:id', '/admin/cars/:id'], save)
management.delete(['/listings/:id', '/admin/cars/:id'], async (req, res) => {
  const user = res.locals.user
  const result = await db.vehicle.deleteMany({
    where: {
      id: id.parse(req.params.id),
      listing: { status: { not: 'SOLD' }, ownerId: user.role === 'ADMIN' ? undefined : user.id },
    },
  })
  if (!result.count) fail(403, 'forbidden')
  res.json({ ok: true })
})
management.get(['/admin/cars', '/admin/listings'], async (req, res) => {
  const q = String(req.query.q || ''),
    status = z.nativeEnum(State).optional().parse(req.query.status)
  res.json(
    await db.vehicle.findMany({
      where: { listing: { status }, OR: [{ brand: { contains: q } }, { model: { contains: q } }] },
      include: includes,
      orderBy: { updatedAt: 'desc' },
    }),
  )
})
management.patch('/admin/listings/:id', async (req, res) => {
  const status = z.enum(['REJECTED', 'PUBLISHED']).parse(req.body.status)
  res.json(
    await db.listing.update({
      where: { vehicleId: id.parse(req.params.id), status: 'PENDING' },
      data: {
        status,
        reason: status === 'REJECTED' ? z.string().trim().min(3).max(400).parse(req.body.reason) : null,
      },
    }),
  )
})
management.patch('/admin/cars/:id', async (req, res) => {
  res.json(
    await db.vehicle.update({
      where: { id: id.parse(req.params.id), listing: { status: 'PUBLISHED' } },
      data: { available: z.boolean().parse(req.body.available) },
    }),
  )
})
management.get('/admin/users', async (req, res) => {
  const q = String(req.query.q || '')
  res.json(
    await db.user.findMany({
      where: { OR: [{ email: { contains: q } }, { name: { contains: q } }] },
      select: userFields,
      orderBy: { id: 'desc' },
    }),
  )
})
management.patch('/admin/users/:id', async (req, res) => {
  const key = id.parse(req.params.id)
  if (key === res.locals.user.id) fail(403, 'forbidden')
  const data = z
    .object({ active: z.boolean().optional(), role: z.nativeEnum(Role).optional() })
    .parse(req.body)
  res.json(
    await db.user.update({
      where: { id: key },
      data: { ...data, sessions: { deleteMany: {} } },
      select: userFields,
    }),
  )
})
management.get('/admin/statistics', admin, async (_, res) => {
  const [
    users,
    cars,
    orders,
    published,
    pending,
    completed,
    recent,
    chart,
    feedback,
    requests,
    newsletter,
  ] = await db.$transaction([
    db.user.count(),
    db.vehicle.count(),
    db.order.count(),
    db.listing.count({ where: { status: 'PUBLISHED' } }),
    db.listing.count({ where: { status: 'PENDING' } }),
    db.order.aggregate({ where: { status: 'COMPLETED' }, _count: true, _sum: { total: true } }),
    db.order.findMany({ take: 5, orderBy: { updatedAt: 'desc' } }),
    db.vehicle.groupBy({ by: ['brand'], orderBy: { brand: 'asc' }, _count: true }),
    db.feedback.findMany({ take: 10, orderBy: { createdAt: 'desc' } }),
    db.testDriveRequest.findMany({ take: 10, orderBy: { createdAt: 'desc' } }),
    db.newsletterSubscription.count(),
  ])
  res.json({
    metrics: {
      users,
      cars,
      orders,
      published,
      pending,
      completed: completed._count,
      revenue: completed._sum.total || 0,
      newsletter,
    },
    recent,
    chart,
    feedback,
    requests,
  })
})
