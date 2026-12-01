import { toggleBookmark, useBookmarks } from './bookmarks'
import { BookmarkIcon } from '../../components/icons'

export function BookmarkButton({ articleId }: { articleId: string }) {
  const saved = useBookmarks().includes(articleId)
  return (
    <button type="button" onClick={() => toggleBookmark(articleId)} aria-pressed={saved} className="btn-ghost px-2 py-1">
      <BookmarkIcon className="size-4" filled={saved} />
      {saved ? 'บันทึกแล้ว' : 'บันทึก'}
    </button>
  )
}
