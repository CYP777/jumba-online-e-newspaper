import { request } from '../../services/api'
import type { Media } from '../../types'

export const uploadMedia = async (file: File, alt = '') => {
  const form = new FormData()
  form.append('file', file)
  form.append('alt', alt)
  return (await request<{ data: Media }>('/media/upload', { method: 'POST', body: form })).data
}
