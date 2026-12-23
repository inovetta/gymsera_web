'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { isCursorRejected } from '@/lib/api/families'
import type { ListMeta } from '@/lib/families'

interface Page<T> extends ListMeta { items: T[] }

/**
 * Keyset-cursor list (server 05dd75c3). The first page sends no cursor, "show more" sends the last nextCursor, and a reload
 * (refresh, retry) starts again from the first page. Page numbers and offsets are never sent. A rejected cursor reloads from
 * the first page with a short notice. A server with no nextCursor simply has no "show more".
 */
export function useCursorList<T>(fetchPage: (cursor?: string) => Promise<Page<T>>) {
  const [items, setItems] = useState<T[]>([])
  const [meta, setMeta] = useState<ListMeta>({})
  const [isLoading, setLoading] = useState(true)
  const [isLoadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [reloadedNotice, setReloadedNotice] = useState(false)
  const fetchRef = useRef(fetchPage)
  fetchRef.current = fetchPage
  const run = useRef(0) // drops an answer that a newer reload has overtaken

  const apply = useCallback((p: Page<T>, append: boolean) => {
    setItems((prev) => (append ? [...prev, ...p.items] : p.items))
    setMeta({ hasMore: p.hasMore, nextCursor: p.nextCursor, partial: p.partial, totalCapped: p.totalCapped, total: p.total,
      skippedInactiveTenantCount: p.skippedInactiveTenantCount, skippedUnprovisionedTenantCount: p.skippedUnprovisionedTenantCount })
  }, [])

  const reload = useCallback(async (notice = false) => {
    const id = ++run.current
    setLoading(true); setError(null); setReloadedNotice(notice)
    try {
      const p = await fetchRef.current(undefined)
      if (id === run.current) apply(p, false)
    } catch (e) {
      if (id === run.current) { setError(e); setItems([]); setMeta({}) }
    } finally {
      if (id === run.current) setLoading(false)
    }
  }, [apply])

  const more = useCallback(async () => {
    const cursor = meta.nextCursor
    if (!cursor || isLoadingMore) return
    const id = ++run.current
    setLoadingMore(true)
    try {
      const p = await fetchRef.current(cursor)
      if (id === run.current) apply(p, true)
    } catch (e) {
      if (id !== run.current) return
      if (isCursorRejected(e)) { setLoadingMore(false); await reload(true); return }
      setError(e)
    } finally {
      if (id === run.current) setLoadingMore(false)
    }
  }, [meta.nextCursor, isLoadingMore, reload, apply])

  useEffect(() => { void reload() }, [reload])

  // "Show more" needs both the server's hasMore and a cursor to send. An older server has neither: no control.
  const canLoadMore = meta.hasMore !== false && !!meta.nextCursor
  return { items, meta, isLoading, isLoadingMore, error, reloadedNotice, canLoadMore, more, refresh: () => reload(false) }
}
