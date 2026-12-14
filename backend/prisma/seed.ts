import { db } from '../src/db'
import { cities, password, email } from '../../shared/model'
import { randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'
const stock: [string, string, number, number, number, string, string, string, string, number][] = [
  ['Porsche', '911 Turbo S', 132, 3.8, 650, 'Купе', 'Бензин', 'Полный', 'Серый', 2023],
  ['BMW', 'X5 xDrive30d', 39.5, 3, 286, 'Кроссовер', 'Дизель', 'Полный', 'Белый', 2022],
  ['Mercedes-Benz', 'GLE 450', 46.9, 3, 367, 'Внедорожник', 'Бензин', 'Полный', 'Чёрный', 2022],
  ['Audi', 'Q8 50 TDI', 41.8, 3, 286, 'Кроссовер', 'Дизель', 'Полный', 'Серый', 2022],
  ['Toyota', 'Camry SE', 17.6, 2.5, 203, 'Седан', 'Бензин', 'Передний', 'Серый', 2022],
  ['Lexus', 'RX 350', 38.9, 2.4, 279, 'Кроссовер', 'Бензин', 'Полный', 'Красный', 2025],
  ['Hyundai', 'Tucson Hybrid', 17.4, 1.6, 230, 'Кроссовер', 'Гибрид', 'Полный', 'Белый', 2023],
  ['Kia', 'K5 GT-Line', 16.8, 1.6, 180, 'Седан', 'Бензин', 'Передний', 'Синий', 2023],
  ['Tesla', 'Model 3 Performance', 26.2, 0, 460, 'Седан', 'Электро', 'Полный', 'Серый', 2026],
  ['Nissan', 'Qashqai', 14.5, 1.3, 158, 'Кроссовер', 'Бензин', 'Передний', 'Серый', 2024],
  ['Land Rover', 'Range Rover P440e', 98.5, 3, 440, 'Внедорожник', 'Гибрид', 'Полный', 'Чёрный', 2024],
  ['Chevrolet', 'Malibu LT', 12.7, 1.5, 160, 'Седан', 'Бензин', 'Передний', 'Белый', 2023],
  ['Volkswagen', 'Tiguan', 17.3, 2, 180, 'Кроссовер', 'Бензин', 'Полный', 'Синий', 2022],
  ['Honda', 'Civic EX', 13.9, 1.5, 180, 'Седан', 'Бензин', 'Передний', 'Белый', 2024],
]
const key = 'initial-stock'
if (!(await db.seed.findUnique({ where: { key } }))) {
  const hash = await bcrypt.hash(randomBytes(32).toString('hex'), 12)
  await db.$transaction(async (t) => {
    await t.seed.create({ data: { key } })
    const seller = await t.user.create({
      data: { name: 'AutoHub Demo', hash, email: 'showroom@autohub.invalid', phone: '+7 000 000 00 00' },
    })
    for (let j = 0; j < 3; j++)
      for (const [
        i,
        [brand, model, price, engine, power, body, fuel, drive, exterior, year],
      ] of stock.entries()) {
        const city = cities[(i + j * 3) % 8],
          mileage = j === 0 && [5, 8].includes(i) ? 0 : 5300 + i * 1770 + j * 21800
        await t.vehicle.create({
          data: {
            brand,
            model,
            year: year - j,
            price: Math.round(price * (1 - j * 0.11) * 100) * 10000,
            engine,
            power,
            body,
            fuel,
            drive,
            exterior,
            city,
            mileage,
            condition: mileage ? 'С пробегом' : 'Новый',
            transmission: i === 0 || i === 12 ? 'Робот' : i === 9 || i === 13 ? 'Вариатор' : 'Автомат',
            interior: j === 1 ? 'Бежевый' : 'Чёрный',
            equipment: [
              'LED, Bluetooth, ABS, CarPlay',
              'LED, USB, ABS, Bluetooth',
              'LED, ABS, USB, ISOFIX',
            ][j],
            description:
              brand +
              ' ' +
              model +
              ' • ' +
              city +
              '. ' +
              [
                'Панорамная крыша, подогрев сидений. Осмотр по предварительной записи.',
                'Два комплекта ключей и зимняя резина. Обслуживание у дилера.',
                'Один владелец. Сервисная книжка и история обслуживания доступны при осмотре.',
              ][j],
            views: 300 - i * 10 - j * 52,
            featured: j === 0 && i < 4,
            offer: j === 1 && [4, 6, 7, 11].includes(i),
            images: { create: [0, 1].map((k) => ({ url: '/cars/' + i + '-' + k + '.webp' })) },
            listing: { create: { ownerId: seller.id, status: 'PUBLISHED', contact: seller.phone } },
          },
        })
      }
  })
}
if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
  const address = email.parse(process.env.ADMIN_EMAIL)
  const existing = await db.user.findUnique({ where: { email: address } })
  if (existing && existing.role !== 'ADMIN') throw Error('Use an unused admin email')
  if (!existing)
    await db.user.create({
      data: {
        name: 'AutoHub Admin',
        email: address,
        hash: await bcrypt.hash(password.parse(process.env.ADMIN_PASSWORD), 12),
        role: 'ADMIN',
        phone: '+7 000 000 00 00',
      },
    })
}
await db.$disconnect()
