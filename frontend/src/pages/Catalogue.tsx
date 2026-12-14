import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { LayoutGrid, List, SlidersHorizontal } from 'lucide-react'
import { options, Car } from '../../../shared/model'
import { useLang } from '../contexts/App'
import { useDebounce, useFetch, useLocalStorage } from '../hooks'
import { Facets, Filters, makes, toQuery } from '../components/Search'
import { Field, Load } from '../components/UI'
import { Grid } from '../components/Vehicles'
export default function Catalogue() {
  const [query, setQuery] = useSearchParams(),
    { t } = useLang(),
    v = Object.fromEntries(query),
    [input, set] = useState(v.q || ''),
    debounced = useDebounce(input)
  const [list, view] = useLocalStorage('list', false),
    [open, expand] = useState(false)
  const facets = useFetch<Facets>('/facets'),
    cars = useFetch<{ total: number; items: Car[]; page: number }>('/cars?' + query)
  function change(obj: Filters) {
    setQuery(toQuery({ ...v, page: '', ...obj }), { replace: true })
  }
  useEffect(() => {
    if (debounced === input && debounced !== (query.get('q') || '')) {
      const next = new URLSearchParams(query)
      if (debounced) next.set('q', debounced)
      else next.delete('q')
      next.delete('page')
      setQuery(next, { replace: true })
    }
  }, [debounced, input, query, setQuery])
  const update = (k: string) => (s: string) =>
    change({ [k]: s, ...(k === 'brand' ? { model: '' } : {}) })
  return (
    <>
      <h1>{t('cars')}</h1>
      <div className="catalogue">
        <aside className="panel pad stack">
          <div className="between">
            <button className="row" onClick={() => expand(!open)} aria-controls="advancedFilters">
              <SlidersHorizontal />
              {t('filters')}
            </button>
            <button
              className="accent"
              onClick={() => {
                set('')
                setQuery('')
              }}
            >
              {t('reset')}
            </button>
          </div>
          <Field label="q" type="search" value={input} onValue={set} />
          <div id="advancedFilters" className={'stack filterBody ' + (open ? 'expanded' : '')}>
            <Load state={facets}>
              {(data) => (
                <>
                  {Object.entries(makes(data, v.brand)).map(([k, choices]) => (
                    <Field key={k} label={k} choices={choices} value={v[k] || ''} onValue={update(k)} />
                  ))}
                </>
              )}
            </Load>
            {['minPrice', 'maxPrice', 'minYear', 'maxYear', 'maxMileage'].map((k) => (
              <Field key={k} label={k} type="number" min="0" value={v[k] || ''} onValue={update(k)} />
            ))}
            {Object.entries(options).map(([k, choices]) => (
              <Field key={k} label={k} choices={choices} value={v[k] || ''} onValue={update(k)} />
            ))}
          </div>
        </aside>
        <div className="stack">
          <div className="between sort">
            <strong aria-live="polite">
              {t('results')} · {cars.data?.total ?? '…'}
            </strong>
            <div className="row">
              <Field
                label="sort"
                choices={['cheap', 'expensive', 'year', 'mileage', 'popular']}
                empty="latest"
                value={v.sort === 'latest' ? '' : v.sort || ''}
                onValue={update('sort')}
              />
              {[LayoutGrid, List].map((Icon, i) => (
                <button
                  key={i}
                  className="icon"
                  aria-label={t(i ? 'list' : 'grid')}
                  aria-pressed={list === !!i}
                  onClick={() => view(!!i)}
                >
                  <Icon />
                </button>
              ))}
            </div>
          </div>
          <Load state={cars}>
            {(d) =>
              d.items.length ? (
                <>
                  <Grid items={d.items} list={list} />
                  <nav className="row pages">
                    {Array.from({ length: Math.ceil(d.total / 12) }, (_, i) => (
                      <button
                        className={'icon ' + (d.page === i + 1 ? 'selected' : '')}
                        key={i}
                        aria-current={d.page === i + 1 ? 'page' : undefined}
                        onClick={() => change({ page: String(i + 1) })}
                      >
                        {i + 1}
                      </button>
                    ))}
                  </nav>
                </>
              ) : (
                <div className="center">
                  <h2>{t('empty')}</h2>
                  <button
                    className="btn"
                    onClick={() => {
                      set('')
                      setQuery('')
                    }}
                  >
                    {t('reset')}
                  </button>
                </div>
              )
            }
          </Load>
        </div>
      </div>
    </>
  )
}
