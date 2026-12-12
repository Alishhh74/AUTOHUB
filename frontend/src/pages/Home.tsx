import { motion, useScroll, useTransform, useReducedMotion, animate, useInView } from 'motion/react'
import { ArrowRight, ArrowUpRight, ShieldCheck, Layers, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useState, useRef, useEffect } from 'react'
import { useLang } from '../contexts/App'
import { useFetch } from '../hooks'
import { Load, Pic } from '../components/UI'
import { Quick, Facets } from '../components/Search'
import { Section, Collection } from '../components/Vehicles'
import { Message } from '../components/Message'
const logos = [
  'Porsche',
  'BMW',
  'Mercedes-Benz',
  'Audi',
  'Toyota',
  'Lexus',
  'Hyundai',
  'Kia',
  'Tesla',
  'Nissan',
  'Land Rover',
  'Chevrolet',
  'Volkswagen',
  'Honda',
]
function Brands({ data }: { data: Facets }) {
  const [all, expand] = useState(false),
    { t } = useLang()
  const names = [
    ...new Set([
      ...['BMW', 'Mercedes-Benz', 'Porsche', 'Audi', 'Toyota', 'Lexus', 'Hyundai', 'Kia'].filter((b) =>
        data.models.some((m) => m.brand === b),
      ),
      ...data.models.map((m) => m.brand),
    ]),
  ]
  return (
    <section className="section brands">
      <div className="between">
        <h2>{t('brands')}</h2>
        {names.length > 8 && (
          <button className="arrow" onClick={() => expand(!all)} aria-expanded={all}>
            {t(all ? 'hide' : 'allBrands')}
            <ArrowUpRight size={18} />
          </button>
        )}
      </div>
      <div className="brandGrid">
        {names.slice(0, all ? undefined : 8).map((b) => (
          <Link key={b} to={'/cars?brand=' + encodeURIComponent(b)}>
            {logos.includes(b) && <Pic src={'/cars/logo' + logos.indexOf(b) + '.png'} alt="" />}
            <span>{b}</span>
          </Link>
        ))}
      </div>
    </section>
  )
}
function Counter({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null),
    seen = useInView(ref, { once: true }),
    reduce = useReducedMotion()
  useEffect(() => {
    if (seen) {
      const a = animate(0, value, {
        duration: reduce ? 0 : 1,
        onUpdate: (v) => {
          if (ref.current) ref.current.textContent = String(Math.round(v))
        },
      })
      return () => a.stop()
    }
  }, [seen, value, reduce])
  return <span ref={ref}>0</span>
}
export function Benefits() {
  const { lang, t } = useLang()
  const local = (ru: string, en: string, kk: string) => (lang === 'en' ? en : lang === 'kk' ? kk : ru)
  return (
    <>
      <Section title="why">
        <div className="three">
          {[ShieldCheck, Layers, MapPin].map((Icon, i) => (
            <div className="panel pad stack" key={i}>
              <Icon className="accent" />
              <h3>
                {
                  [
                    local('Модерация объявлений', 'Reviewed listings', 'Тексерілген ұсыныстар'),
                    local('Сравнение трёх авто', 'Compare three cars', 'Үш көлікті салыстыру'),
                    local('Поиск по городам', 'City search', 'Қала бойынша іздеу'),
                  ][i]
                }
              </h3>
            </div>
          ))}
        </div>
      </Section>
      <Section title="how">
        <div className="panel pad">
          {[
            [
              t('search'),
              local(
                'Выберите марку, город и бюджет.',
                'Set your make, city and budget.',
                'Марка, қала және бағаны таңдаңыз.',
              ),
            ],
            [
              t('compare'),
              local(
                'Сопоставьте характеристики и свяжитесь с продавцом.',
                'Compare specifications and contact the seller.',
                'Сипаттамаларды салыстырып, сатушыға хабарласыңыз.',
              ),
            ],
            [t('checkout'), t('demo')],
          ].map(([q, a], i) => (
            <details key={i}>
              <summary>
                0{i + 1}　{q}
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </Section>
    </>
  )
}
export default function Home() {
  const facets = useFetch<Facets>('/facets'),
    { t, lang } = useLang(),
    { scrollY } = useScroll(),
    y = useTransform(scrollY, [0, 700], [0, 70]),
    reduce = useReducedMotion()
  return (
    <>
      <section className="hero">
        <motion.div className="landscape" style={{ y: reduce ? 0 : y }}>
          <Pic src="/hero.webp" fetchPriority="high" alt="Porsche 911 Turbo S" />
        </motion.div>
        <div className="wrap heroContent">
          <motion.div
            className="intro"
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65 }}
          >
            <div className="eyebrow">{t('eyebrow')}</div>
            <h1>
              {t('find')}
              <br />
              {t('car')}
              <span>.</span>
            </h1>
            <p>{t('heroSub')}</p>
            <Link className="btn white" to="/cars">
              {t('go')}
              <ArrowRight />
            </Link>
          </motion.div>
          <Link className="heroModel" to="/cars?brand=Porsche">
            Porsche 911 Turbo S <ArrowUpRight size={15} />
          </Link>
        </div>
      </section>
      <div className="wrap mainHome">
        <Load state={facets}>
          {(data) => (
            <>
              <Quick data={data} />
              <Brands data={data} />
            </>
          )}
        </Load>
        <Collection title="featured" query="featured=1&sort=popular" />
        <Section title="categories">
          <div className="row wrapRow">
            {['Кроссовер', 'Седан', 'Купе', 'Внедорожник'].map((o) => (
              <Link key={o} className="btn outline" to={'/cars?body=' + o}>
                {t(o)}
                <ArrowUpRight />
              </Link>
            ))}
          </div>
        </Section>
        <Collection title="arrivals" query="sort=latest" />
        <Collection title="offers" query="offer=1" />
        {facets.data && (
          <div className="stats">
            {(['count', 'cities', 'orders'] as const).map((k) => (
              <div key={k}>
                <Counter value={facets.data![k]} />
                {t(k)}
              </div>
            ))}
          </div>
        )}
        <Benefits />
        <Section title="quotes">
          <div className="two">
            {(lang === 'en'
              ? [
                  'I compared three crossovers on my phone.',
                  'I found a sedan in Almaty within my budget.',
                ]
              : lang === 'kk'
                ? ['Үш кроссоверді телефоннан салыстырдым.', 'Алматыдан өзіме қолайлы седан таптым.']
                : [
                    'Сравнил три кроссовера прямо с телефона.',
                    'Нашла седан в Алматы в пределах своего бюджета.',
                  ]
            ).map((s, i) => (
              <blockquote key={s} className="panel pad">
                «{s}»<p className="muted">{i ? 'Алия · ' + t('Алматы') : 'Арман · ' + t('Астана')}</p>
              </blockquote>
            ))}
          </div>
        </Section>
        <div className="two">
          <div className="banner pad stack">
            <h2>{t('sell')}</h2>
            <Link className="btn" to="/sell">
              {t('newListing')}
              <ArrowRight />
            </Link>
          </div>
          <div className="panel pad stack">
            <h2>{t('subscribe')}</h2>
            <Message kind="newsletter" />
          </div>
        </div>
      </div>
    </>
  )
}
