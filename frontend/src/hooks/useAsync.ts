import { type DependencyList, useCallback, useEffect, useState } from 'react'

type Result<T> = { deps: DependencyList; version: number; data?: T; error?: unknown }

const sameDeps = (a: DependencyList, b: DependencyList) => a.length === b.length && a.every((v, i) => Object.is(v, b[i]))

/**
 * Runs an async loader whenever deps change and exposes data/error/loading.
 * Each result remembers the deps it was loaded for, so `loading` is derived rather than
 * set inside the effect, and results of superseded runs are discarded via AbortSignal.
 * `data` keeps the previous result while a new one loads; `error` is only the current one.
 */
export function useAsync<T>(loader: (signal: AbortSignal) => Promise<T>, deps: DependencyList) {
  const [version, setVersion] = useState(0)
  const [result, setResult] = useState<Result<T>>()

  useEffect(() => {
    const controller = new AbortController()
    const tag = { deps, version }
    loader(controller.signal).then(
      (data) => !controller.signal.aborted && setResult({ ...tag, data }),
      (error) => !controller.signal.aborted && setResult({ ...tag, error }),
    )
    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version])

  const current = !!result && result.version === version && sameDeps(result.deps, deps)
  const reload = useCallback(() => setVersion((v) => v + 1), [])
  const setData = useCallback((data: T) => setResult({ deps, version, data }), [deps, version])

  return {
    data: result?.data,
    error: current ? result.error : undefined,
    loading: !current,
    reload,
    setData,
  }
}
