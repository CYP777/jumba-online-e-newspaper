import { createBrowserRouter, RouterProvider } from 'react-router'
import { PublicLayout } from './layouts/PublicLayout'
import { ArchivePage } from './pages/ArchivePage'
import { ArticlePage } from './pages/ArticlePage'
import { BookmarksPage } from './pages/BookmarksPage'
import { ArticleListPage } from './pages/ArticleListPage'
import { EditionPage } from './pages/EditionPage'
import { HomePage } from './pages/HomePage'
import { NewspaperPage } from './pages/NewspaperPage'
import { NotFoundPage } from './pages/NotFoundPage'

const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'newspaper', element: <NewspaperPage /> },
      { path: 'editions/:id', element: <EditionPage /> },
      { path: 'archive', element: <ArchivePage /> },
      { path: 'articles/:slug', element: <ArticlePage /> },
      { path: 'category/:slug', element: <ArticleListPage mode="category" /> },
      { path: 'search', element: <ArticleListPage mode="search" /> },
      { path: 'bookmarks', element: <BookmarksPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])

export default function App() {
  return (
    <RouterProvider router={router} />
  )
}
