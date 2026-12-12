import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
process.env.DATABASE_URL ||= 'file:./autohub.db'
export const db = new PrismaClient({ transactionOptions: { maxWait: 10000, timeout: 10000 } })
export const includes = {
  images: { orderBy: { id: 'asc' } },
  listing: { include: { owner: { select: { name: true } } } },
} as const
export const userFields = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  active: true,
  preferences: true,
}
export function fail(status: number, code: string): never {
  throw Object.assign(new Error(code), { status })
}
