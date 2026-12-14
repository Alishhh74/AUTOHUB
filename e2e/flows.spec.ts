import { test, expect, Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'
const email = 'test-' + randomUUID() + '@example.test',
  pass = randomUUID()
const field = (p: Page, label: string) => p.getByLabel(label, { exact: true }).first()
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).first()
const link = (p: Page, name: string) => p.getByRole('link', { name, exact: true }).first()
async function register(p: Page, address: string) {
  await p.goto('/register')
  for (const [k, v] of Object.entries({
    'Имя и фамилия': 'Browser QA',
    'Электронная почта': address,
    Телефон: '+77000000000',
    Пароль: pass,
    'Повторите пароль': pass,
  }))
    await field(p, k).fill(v)
  await p.getByRole('checkbox').check()
  await button(p, 'Регистрация').click()
  await expect(p).toHaveURL(/profile$/)
}
async function login(p: Page, address: string, password: string) {
  await p.goto('/login')
  await field(p, 'Электронная почта').fill(address)
  await field(p, 'Пароль').fill(password)
  await button(p, 'Войти').click()
  await expect(p).toHaveURL(/profile$/)
}
test('guest search, gallery keyboard, merge, session, comparison, cart, checkout and history', async ({
  page: p,
}) => {
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto('/')
  await field(p, 'Марка').selectOption('BMW')
  await button(p, 'Найти авто').click()
  await expect(p.locator('article')).toHaveCount(3)
  await field(p, 'Марка или модель').fill('X5')
  await expect(p).toHaveURL(/q=X5/)
  await field(p, 'Сортировка').selectOption('cheap')
  await expect(p.locator('article').first()).toContainText('2020')
  await p.locator('article h3 a').first().click()
  const gallery = button(p, 'Фотографии')
  await gallery.focus()
  await p.keyboard.press('Enter')
  await expect(p.getByRole('dialog')).toBeVisible()
  await p.keyboard.press('ArrowRight')
  await p.keyboard.press('Tab')
  await expect(p.locator('dialog :focus')).toHaveCount(1)
  await p.keyboard.press('Escape')
  await expect(gallery).toBeFocused()
  for (const k of ['Избранное', 'Сравнение', 'Корзина']) await button(p, k).click()
  await p.goto('/cars/3')
  await button(p, 'Сравнение').click()
  await link(p, 'Сравнение').click()
  await expect(p.locator('thead th')).toHaveCount(3)
  await p.getByRole('checkbox').check()
  await expect(p.locator('tbody tr').first()).toHaveClass('different')
  await register(p, email)
  await link(p, 'Избранное').click()
  await expect(p.locator('article')).toHaveCount(1)
  await p.goto('/profile')
  await button(p, 'Выйти').click()
  await expect(p).toHaveURL(/\/$/)
  await login(p, email, pass)
  await p.reload()
  await expect(button(p, 'Выйти')).toBeVisible()
  await link(p, 'Корзина').click()
  await link(p, 'Оформление заказа').click()
  await field(p, 'Платёжный адрес').fill('Demo address')
  await p.getByRole('checkbox').check()
  await button(p, 'Подтвердить заказ').click()
  await expect(p.getByRole('heading', { name: 'Заказ оформлен' })).toBeVisible()
  await link(p, 'Заказы').click()
  await p.locator('summary').first().click()
  await expect(p.getByText(/BMW X5/).first()).toBeVisible()
  expect(errors).toEqual([])
})
test('seller submits an image, admin approves, listing becomes public', async ({ page: p }) => {
  await register(p, 'seller-' + email)
  await link(p, 'Продать авто').click()
  for (const [k, v] of Object.entries({
    Марка: 'QA Motors',
    Модель: 'Atlas',
    'Год выпуска': '2024',
    Цена: '13400000',
    'Пробег, км': '8000',
  }))
    await field(p, k).fill(v)
  await field(p, 'Город').selectOption('Алматы')
  await field(p, 'Состояние').selectOption('С пробегом')
  await button(p, 'Далее').click()
  for (const [k, v] of Object.entries({
    'Двигатель, л': '2',
    'Мощность, л. с.': '185',
    'Цвет кузова': 'Pearl',
    'Цвет салона': 'Black',
  }))
    await field(p, k).fill(v)
  for (const [k, v] of Object.entries({
    Топливо: 'Бензин',
    Кузов: 'Седан',
    'Коробка передач': 'Автомат',
    Привод: 'Передний',
  }))
    await field(p, k).selectOption(v)
  await button(p, 'Далее').click()
  await field(p, 'Описание').fill('QA car for the integrated browser test.')
  await field(p, 'Комплектация').fill('LED, ABS')
  await p.locator('input[type=file]').setInputFiles('frontend/public/cars/4-0.webp')
  await button(p, 'Далее').click()
  await button(p, 'Отправить на проверку').click()
  await expect(p.locator('article')).toContainText('На рассмотрении')
  await p.goto('/admin')
  await expect(p).toHaveURL(/profile$/)
  await button(p, 'Выйти').click()
  await expect(p).toHaveURL(/\/$/)
  await login(p, process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD!)
  await p.goto('/admin')
  await expect(p.locator('.recharts-wrapper')).toBeVisible()
  await p.goto('/admin/cars')
  await field(p, 'Статус').selectOption('PENDING')
  await button(p, 'Одобрить').click()
  await expect(p.locator('article')).toHaveCount(0)
  await p.goto('/cars?q=Atlas')
  await expect(p.locator('article')).toContainText('QA Motors Atlas')
})
for (const width of [360, 768, 1280])
  test('navigation, locales, theme, 404 and reduced motion at ' + width, async ({ page: p }) => {
    await p.setViewportSize({ width, height: 850 })
    await p.emulateMedia({ reducedMotion: 'reduce' })
    for (const path of [
      '/',
      '/cars',
      '/cars/3',
      '/favorites',
      '/compare',
      '/cart',
      '/register',
      '/login',
      '/contact',
      '/about',
      '/missing',
    ]) {
      await p.goto(path)
      await p.locator('main h1:visible,main h2:visible').first().waitFor()
      expect(await p.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(
        width,
      )
    }
    await expect(p.getByText('404')).toBeVisible()
    if (width < 1080) await button(p, 'Меню').click()
    await button(p, 'Тема').click()
    await p.getByRole('combobox', { name: 'Язык' }).selectOption('en')
    await p.locator('header').getByRole('link', { name: 'Catalogue' }).click()
    await p.reload()
    await expect(p.locator('html')).toHaveAttribute('lang', 'en')
    await expect(p.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(p.getByRole('heading', { name: 'Catalogue' })).toBeVisible()
  })
