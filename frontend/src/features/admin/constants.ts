import type { ArticleStatus, EditionStatus, Role } from '../../types'

/** Public site origin, for "view on site" links from the admin domain. */
export const PUBLIC_SITE_URL = import.meta.env.VITE_PUBLIC_SITE_URL ?? 'http://localhost:5173'

export const ARTICLE_STATUS_LABEL: Record<ArticleStatus, string> = {
  draft: 'ฉบับร่าง',
  pending: 'รอตรวจ',
  published: 'เผยแพร่แล้ว',
  scheduled: 'ตั้งเวลา',
  archived: 'เก็บเข้าคลัง',
}
export const EDITION_STATUS_LABEL: Record<EditionStatus, string> = {
  draft: 'ฉบับร่าง',
  scheduled: 'ตั้งเวลา',
  published: 'เผยแพร่แล้ว',
  archived: 'เก็บเข้าคลัง',
}
export const ROLE_LABEL: Record<Role, string> = {
  SUPER_ADMIN: 'ผู้ดูแลสูงสุด',
  ADMIN: 'ผู้ดูแลระบบ',
  EDITOR: 'บรรณาธิการ',
  AUTHOR: 'ผู้เขียน',
}
