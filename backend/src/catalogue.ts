import { Router } from 'express'
import { z } from 'zod'
import { Prisma } from '@prisma/client'
import { db, includes, fail } from './db'
export const catalogue = Router()
const publicWhere = { available: true, listing: { status: 'PUBLISHED' } } as const
const number = z.coerce.number().int().min(0).max(2147483647).optional()
const query = z.object({
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(60).default(12),
  sort: z.string().default('latest'),
  minPrice: number,
  maxPrice: number,
  minYear: number,
  maxYear: number,
  maxMileage: number,
  ids: z.string().max(600).optional(),
  featured: z.literal('1').optional(),
  offer: z.literal('1').optional(),
  ...Object.fromEntries(
    ['brand', 'model', 'fuel', 'body', 'drive', 'transmission', 'condition', 'city'].map((k) => [
      k,
      z.string().max(80).optional(),
    ]),
  ),
})
export function filters(raw: Record<string, unknown>): Prisma.VehicleWhereInput {
  const { q, minPrice, maxPrice, minYear, maxYear, maxMileage, ids, featured, offer } = query.parse(raw)
  const exact = Object.fromEntries(
    ['brand', 'model', 'fuel', 'body', 'drive', 'transmission', 'condition', 'city']
      .filter((k) => raw[k])
      .map((k) => [k, raw[k]]),
  )
  return {
    ...publicWhere,
    ...exact,
    price: { gte: minPrice, lte: maxPrice },
    year: { gte: minYear, lte: maxYear },
    mileage: { lte: maxMileage },
    featured: featured ? true : undefined,
    offer: offer ? true : undefined,
    ...(ids ? { id: { in: z.array(z.coerce.number().int()).parse(ids.split(',')) } } : {}),
    AND: q
      ?.split(/\s+/)
      .map((word) => ({
        OR: [
          { brand: { contains: word } },
          { model: { contains: word } },
          { city: { contains: word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() } },
        ],
      })),
  }
}
export function sorting(sort: string): Prisma.VehicleOrderByWithRelationInput[] {
  const map: Record<string, Prisma.VehicleOrderByWithRelationInput> = {
    cheap: { price: 'asc' },
    expensive: { price: 'desc' },
    year: { year: 'desc' },
    mileage: { mileage: 'asc' },
    popular: { views: 'desc' },
    latest: { createdAt: 'desc' },
  }
  return [Object.hasOwn(map, sort) ? map[sort] : map.latest, { id: 'desc' }]
}
catalogue.get('/cars', async (req, res) => {
  const { sort, page, limit } = query.parse(req.query),
    where = filters(req.query)
  const [total, items] = await db.$transaction([
    db.vehicle.count({ where }),
    db.vehicle.findMany({
      where,
      include: includes,
      orderBy: sorting(sort),
      skip: (page - 1) * limit,
      take: limit,
    }),
  ])
  res.json({ total, items, page })
})
catalogue.get('/facets', async (_, res) => {
  const [models, cities, count, orders] = await db.$transaction([
    db.vehicle.findMany({
      where: publicWhere,
      distinct: ['brand', 'model'],
      select: { brand: true, model: true },
      orderBy: { brand: 'asc' },
    }),
    db.vehicle.findMany({ where: publicWhere, select: { city: true }, distinct: ['city'] }),
    db.vehicle.count({ where: publicWhere }),
    db.order.count({ where: { status: 'COMPLETED' } }),
  ])
  res.json({ models, cities: cities.length, count, orders })
})
catalogue.get('/cars/:id', async (req, res) => {
  const where = {
    id: z.coerce.number().int().parse(req.params.id),
    listing: { status: { in: ['PUBLISHED', 'SOLD'] as ('PUBLISHED' | 'SOLD')[] } },
  }
  const car = await db.vehicle.findFirst({ where, include: includes })
  if (!car) fail(404, 'missing')
  await db.vehicle.update({ where: { id: car.id }, data: { views: { increment: 1 } } })
  res.json(car)
})
