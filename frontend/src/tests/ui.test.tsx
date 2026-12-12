// @vitest-environment jsdom
import { beforeEach, afterEach, expect, test, vi } from 'vitest'
import { render, screen, cleanup, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import '@testing-library/jest-dom/vitest'
import { MemoryRouter } from 'react-router-dom'
import { ReactNode } from 'react'
import { Car, money, registration } from '../../../shared/model'
import { makes, toQuery } from '../components/Search'
import { VehicleCard } from '../components/Vehicles'
import { Empty, Load, Modal } from '../components/UI'
import { Providers } from '../contexts/App'
import { Message } from '../components/Message'
import { sorting } from '../../../backend/src/catalogue'
const car = {
  id: 7,
  brand: 'BMW',
  model: 'X5',
  price: 10000000,
  year: 2022,
  city: 'Алматы',
  fuel: 'Дизель',
  available: true,
  images: [{ url: '/test.webp' }],
  mileage: 25000,
} as Car
function renderApp(node: ReactNode) {
  return render(
    <MemoryRouter>
      <Providers>{node}</Providers>
    </MemoryRouter>,
  )
}
beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify({ user: null, csrf: 'test' }))),
  )
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  if (!HTMLDialogElement.prototype.showModal)
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true
    }
  if (!HTMLDialogElement.prototype.close)
    HTMLDialogElement.prototype.close = function () {
      this.open = false
    }
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})
test('filter models by brand and omit empty query values', () => {
  expect(
    makes({ models: [car, { brand: 'Audi', model: 'Q8' }], cities: 1, count: 2, orders: 0 }, 'BMW')
      .model,
  ).toEqual(['X5'])
  expect(toQuery({ brand: 'BMW', city: '' })).toBe('brand=BMW')
})
test('sorting selects price direction and deterministic tie-break', () => {
  expect(sorting('cheap')).toEqual([{ price: 'asc' }, { id: 'desc' }])
  expect(sorting('expensive')[0]).toEqual({ price: 'desc' })
})
test('price groups thousands and displays KZT', () =>
  expect(money(car.price).replace(/\s/g, ' ')).toBe('10 000 000 ₸'))
test('registration rejects mismatched confirmation', () =>
  expect(
    registration.safeParse({
      name: 'Test User',
      phone: '+77000000000',
      email: 'a@example.test',
      password: 'Sample123',
      confirm: 'Sample124',
      terms: true,
    }).success,
  ).toBe(false))
test('vehicle card renders detail link and disables unavailable actions', async () => {
  renderApp(<VehicleCard car={{ ...car, available: false }} />)
  expect((await screen.findByText('BMW X5')).closest('a')).toHaveAttribute('href', '/cars/7')
  expect(screen.getByRole('button', { name: 'Корзина' })).toBeDisabled()
})
test('loading state announces progress', async () => {
  renderApp(<Load state={{ loading: true, retry: vi.fn() }}>{() => null}</Load>)
  expect(await screen.findByRole('status', { name: 'Загрузка' })).toHaveAccessibleName('Загрузка')
})
test('failed request can be retried', async () => {
  const retry = vi.fn()
  renderApp(<Load state={{ loading: false, error: 'serverError', retry }}>{() => null}</Load>)
  await userEvent.click(await screen.findByText('Повторить'))
  expect(retry).toHaveBeenCalledOnce()
})
test('empty state returns to catalogue', async () => {
  renderApp(<Empty />)
  expect(await screen.findByRole('link')).toHaveAttribute('href', '/cars')
})
test('compound modal exposes labelled dialog and shared close action', async () => {
  renderApp(
    <Modal.Root>
      <Modal.Trigger>Open</Modal.Trigger>
      <Modal.Content title="Photo">
        <Modal.Close>Done</Modal.Close>
      </Modal.Content>
    </Modal.Root>,
  )
  await userEvent.click(await screen.findByText('Open'))
  expect(screen.getByRole('dialog')).toHaveAccessibleName('Photo')
  await userEvent.click(screen.getByText('Done'))
  expect(screen.queryByRole('dialog')).toBeNull()
})
test('favourites add and remove using the same control', async () => {
  renderApp(<VehicleCard car={car} />)
  const heart = await screen.findByRole('button', { name: 'Избранное' })
  await userEvent.click(heart)
  expect(heart).toHaveAttribute('aria-pressed', 'true')
  expect(JSON.parse(localStorage.getItem('guest')!).favorites).toHaveLength(1)
  await userEvent.click(heart)
  expect(heart).toHaveAttribute('aria-pressed', 'false')
})
test('controlled feedback validates and posts values', async () => {
  renderApp(<Message kind="feedback" />)
  const submit = await screen.findByText('Отправить')
  expect(submit).toBeDisabled()
  await userEvent.type(screen.getByLabelText('Электронная почта'), 'demo@example.test')
  await userEvent.type(screen.getByLabelText('Сообщение'), 'Hello AutoHub')
  await userEvent.click(submit)
  await waitFor(() =>
    expect(fetch).toHaveBeenCalledWith(
      '/api/feedback',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ email: 'demo@example.test', message: 'Hello AutoHub' }),
      }),
    ),
  )
  expect(await screen.findByText('Заявка принята')).toBeVisible()
})
