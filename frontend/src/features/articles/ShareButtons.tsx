import { useEffect, useState } from 'react'
import { CheckIcon, FacebookIcon, LineIcon, LinkIcon, ShareIcon, XLogoIcon } from '../../components/icons'

const iconBtn = 'grid size-8 place-items-center rounded-full border border-rule bg-white text-ink-soft transition-colors hover:border-accent-line hover:text-accent'

export function ShareButtons({ title, path }: { title: string; path: string }) {
  const [copied, setCopied] = useState(false)
  const url = `${window.location.origin}${path}`
  const canNativeShare = typeof navigator.share === 'function'

  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(t)
  }, [copied])

  const copy = async () => {
    await navigator.clipboard?.writeText(url).catch(() => undefined)
    setCopied(true)
  }
  const nativeShare = () => navigator.share({ title, url }).catch(() => undefined)

  const enc = encodeURIComponent
  const links = [
    { label: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`, Icon: FacebookIcon },
    { label: 'X', href: `https://x.com/intent/post?url=${enc(url)}&text=${enc(title)}`, Icon: XLogoIcon },
    { label: 'LINE', href: `https://social-plugins.line.me/lineit/share?url=${enc(url)}`, Icon: LineIcon },
  ]

  return (
    <div className="flex items-center gap-1.5">
      {links.map(({ label, href, Icon }) => (
        <a key={label} href={href} target="_blank" rel="noopener noreferrer" className={iconBtn} aria-label={`แชร์ไปที่ ${label}`} title={label}>
          <Icon />
        </a>
      ))}
      <button type="button" onClick={copy} className={iconBtn} aria-label="คัดลอกลิงก์" title="คัดลอกลิงก์">
        {copied ? <CheckIcon className="size-4 text-accent" /> : <LinkIcon />}
      </button>
      {canNativeShare && (
        <button type="button" onClick={nativeShare} className={`${iconBtn} sm:hidden`} aria-label="แชร์" title="แชร์">
          <ShareIcon />
        </button>
      )}
      <span className="sr-only" aria-live="polite">
        {copied ? 'คัดลอกลิงก์แล้ว' : ''}
      </span>
    </div>
  )
}
