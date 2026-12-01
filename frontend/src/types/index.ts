export type Role = 'SUPER_ADMIN' | 'ADMIN' | 'EDITOR' | 'AUTHOR'
export type ArticleStatus = 'draft' | 'pending' | 'published' | 'scheduled' | 'archived'
export type EditionStatus = 'draft' | 'scheduled' | 'published' | 'archived'

export interface User {
  id: string
  email: string
  name: string
  role: Role
  isActive: boolean
  lastLoginAt?: string
  createdAt: string
}

export interface Category {
  id: string
  name: string
  slug: string
  description: string
  order: number
  isActive: boolean
}

/** Populated reference as returned by the API. */
export interface Ref {
  id: string
  name?: string
  slug?: string
}

export interface Article {
  id: string
  title: string
  slug: string
  subtitle: string
  summary: string
  content?: string
  featuredImage: string
  categoryId: Ref | null
  authorId: Ref | null
  status: ArticleStatus
  publishedAt?: string
  scheduledAt?: string
  submittedAt?: string
  reviewNote?: string
  viewCount: number
  createdAt: string
  updatedAt: string
}

export interface Hotspot {
  id: string
  pageId: string
  editionId: string
  articleId: string
  x: number
  y: number
  width: number
  height: number
  label: string
}

export interface NewspaperPage {
  id: string
  editionId: string
  pageNumber: number
  title: string
  imageUrl: string
  imageWidth?: number
  imageHeight?: number
}

export interface Edition {
  id: string
  title: string
  editionDate: string
  editionNumber?: number
  status: EditionStatus
  publishedAt?: string
  scheduledAt?: string
  createdAt: string
  updatedAt: string
}

export interface EditionSummary extends Edition {
  pageCount: number
  frontPage: { imageUrl: string; imageWidth?: number; imageHeight?: number } | null
}

export interface EditionView extends Edition {
  articleIds: string[]
  pages: (NewspaperPage & { hotspots: Hotspot[] })[]
  articles: Article[]
}

export interface Media {
  id: string
  filename: string
  originalName: string
  mimeType: string
  size: number
  width?: number
  height?: number
  url: string
  alt: string
  uploadedBy: Ref | null
  createdAt: string
}

export interface Notification {
  id: string
  type: string
  message: string
  link: string
  readAt?: string
  createdAt: string
}

export interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface Paged<T> {
  data: T[]
  pagination: Pagination
}
