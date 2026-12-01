import { useEffect } from 'react'
import { request } from '../../services/api'

const counted = new Set<string>()

/** Records one page view per article per page load (fire-and-forget). */
export function useTrackView(articleId?: string) {
  useEffect(() => {
    if (!articleId || counted.has(articleId)) return
    counted.add(articleId)
    request(`/analytics/views`, { method: 'POST', body: { targetType: 'article', targetId: articleId } }).catch(() => undefined)
  }, [articleId])
}
