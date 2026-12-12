import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, ChevronDown } from 'lucide-react'
import { cities } from '../../../shared/model'
import { useLang } from '../contexts/App'
export type Facets = {
  models: { brand: string; model: string }[]
  cities: number
  count: number
  orders: number
}
export type Filters = Record<string, string>
export function toQuery(v: Filters) {
  return new URLSearchParams(Object.entries(v).filter(([, s]) => s)).toString()
}
export function makes(data: Facets, brand: string) {
  return {
    brand: [...new Set(data.models.map((m) => m.brand))],
    model: [...new Set(data.models.filter((m) => !brand || m.brand === brand).map((m) => m.model))],
  }
}
export function Quick({ data }: { data: Facets }) {
  const [v, set] = useState<Filters>({}),
    { t } = useLang(),
    go = useNavigate()
  const choices: FiltersArray = {
    ...makes(data, v.brand),
    city: cities,
    maxPrice: [
      '5000000',
      '10000000',
      '15000000',
      '20000000',
      '30000000',
      '50000000',
      '100000000',
      '150000000',
    ],
  }
  return (
    <form
      className="quick"
      onSubmit={(e) => {
        e.preventDefault()
        go('/cars?' + toQuery(v))
      }}
    >
      {['brand', 'model', 'maxPrice', 'city'].map((k, i) => (
        <label key={k}>
          <span>{t(k)}</span>
          <select
            aria-label={t(k)}
            value={v[k] || ''}
            onChange={(e) => set({ ...v, [k]: e.target.value, ...(k === 'brand' ? { model: '' } : {}) })}
          >
            <option value="">{t(['anyBrand', 'anyModel', '—', 'anyCity'][i])}</option>
            {choices[k].map((o) => (
              <option key={o} value={o}>
                {k === 'maxPrice' ? Number(o).toLocaleString('ru-RU') : t(o)}
              </option>
            ))}
          </select>
          <ChevronDown size={17} />
        </label>
      ))}
      <button className="btn">
        <Search />
        {t('search')}
      </button>
    </form>
  )
}
type FiltersArray = Record<string, string[]>
