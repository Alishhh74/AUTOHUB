import { useEffect, useState } from 'react'
let csrf = ''
export async function api<T = any>(
  path: string,
  method = 'GET',
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const multipart = body instanceof FormData
  const res = await fetch('/api' + path, {
    signal,
    method,
    headers: {
      ...(method === 'GET' ? {} : { 'x-csrf': csrf }),
      ...(body && !multipart ? { 'Content-Type': 'application/json' } : {}),
    },
    body: multipart ? body : JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({ error: 'serverError' }))
  if (!res.ok || data.error) throw Error(data.error || 'serverError')
  if (data.csrf) csrf = data.csrf
  return data
}
export function useFetch<T = any>(path: string) {
  const [revision, reload] = useState(0),
    [result, set] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true })
  useEffect(() => {
    const ctrl = new AbortController()
    set({ loading: true })
    api<T>(path, 'GET', undefined, ctrl.signal)
      .then((data) => {
        if (!ctrl.signal.aborted) set({ data, loading: false })
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) set({ error: e.message, loading: false })
      })
    return () => ctrl.abort()
  }, [path, revision])
  return { ...result, retry: () => reload((v) => v + 1) }
}
export function useLocalStorage<T>(key: string, initial: T) {
  const [value, set] = useState<T>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) || 'null') ?? initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      /* storage disabled */
    }
  }, [key, value])
  return [value, set] as const
}
export function useDebounce<T>(value: T, delay = 300) {
  const [stable, set] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => set(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return stable
}
export function useTask() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [done, setDone] = useState(false)
  async function run(fn: () => Promise<unknown>) {
    if (busy) return
    setBusy(true)
    setDone(false)
    setError('')
    try {
      await fn()
      setDone(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'serverError')
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, done, run }
}
