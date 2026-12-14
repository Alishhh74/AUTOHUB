import { z } from 'zod'
export const cities = [
  'Алматы',
  'Астана',
  'Шымкент',
  'Караганда',
  'Актобе',
  'Атырау',
  'Павлодар',
  'Костанай',
]
export const options: Record<string, string[]> = {
  city: cities,
  fuel: ['Бензин', 'Дизель', 'Гибрид', 'Электро'],
  body: ['Кроссовер', 'Седан', 'Купе', 'Внедорожник', 'Хэтчбек', 'Универсал'],
  drive: ['Полный', 'Передний', 'Задний'],
  transmission: ['Автомат', 'Механика', 'Робот', 'Вариатор'],
  condition: ['Новый', 'С пробегом'],
}
export const transitions: Record<string, string[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['COMPLETED', 'CANCELLED'],
  CANCELLED: [],
  COMPLETED: [],
}
export const methods = ['card', 'transfer', 'dealer']
export const email = z.string().trim().toLowerCase().email().max(160),
  phone = z
    .string()
    .trim()
    .regex(/^\+?[\d ()-]{10,22}$/)
    .refine((s) => /^\d{10,15}$/.test(s.replace(/\D/g, ''))),
  password = z
    .string()
    .min(8)
    .max(64)
    .refine((s) => new TextEncoder().encode(s).length <= 72)
const str = (max = 80) => z.string().trim().min(1).max(max)
export const account = z.object({ name: str().min(2), phone, email })
export const registration = account
  .extend({ password, confirm: z.string(), terms: z.literal(true) })
  .refine((v) => v.password === v.confirm, { path: ['confirm'] })
export const purchase = account.extend({
  city: z.enum(cities),
  billing: str(200),
  method: z.enum(methods),
  terms: z.literal(true),
  ids: z.array(z.number().int().positive()).min(1).max(50),
  expected: z.number().int().positive(),
})
const num = (a = 0, b = 2000000000) => z.coerce.number().int().min(a).max(b)
export const vehicle = z.object({
  brand: str(40),
  model: str(60),
  year: num(1900, new Date().getFullYear() + 1),
  price: num(1),
  mileage: num(0, 9999999),
  engine: z.coerce.number().min(0).max(20),
  power: num(1, 5000),
  fuel: z.enum(options.fuel),
  body: z.enum(options.body),
  transmission: z.enum(options.transmission),
  drive: z.enum(options.drive),
  condition: z.enum(options.condition),
  city: z.enum(cities),
  exterior: str(),
  interior: str(),
  equipment: str(800),
  description: str(4000).min(10),
  contact: phone,
  images: z
    .array(z.string().regex(/^\/(uploads\/[a-f0-9-]+|cars\/\d+-\d)\.webp$/))
    .min(1)
    .max(8),
})
export const money = (n: number) => new Intl.NumberFormat('ru-RU').format(n) + ' ₸'
export type Car = Omit<z.infer<typeof vehicle>, 'contact' | 'images'> & {
  id: number
  available: boolean
  featured: boolean
  offer: boolean
  views: number
  images: { url: string }[]
  listing: {
    owner: { name: string }
    contact: string
    status: string
    reason: string | null
    ownerId: number
  }
}
export type Person = {
  id: number
  name: string
  email: string
  phone: string
  role: string
  active: boolean
  preferences?: { lang: string; theme: string }
}
export type Bucket = 'favorites' | 'cart' | 'compare'
