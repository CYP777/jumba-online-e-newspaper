import { useState } from 'react'

const SIZES = ['1rem', '1.075rem', '1.2rem', '1.35rem']
const DEFAULT = 1
const KEY = 'article-font-size'

const readStored = () => {
  try {
    const raw = localStorage.getItem(KEY)
    const n = Number(raw)
    return raw !== null && Number.isInteger(n) && n >= 0 && n < SIZES.length ? n : DEFAULT
  } catch {
    return DEFAULT
  }
}

/** Reader-chosen body text size, remembered per browser. Returns the CSS font-size and the control. */
export function useFontSize() {
  const [level, setLevel] = useState(readStored)
  const set = (n: number) => {
    setLevel(n)
    try {
      localStorage.setItem(KEY, String(n))
    } catch {
      // Storage unavailable (private mode); the choice just isn't remembered.
    }
  }

  const btn = 'flex-1 px-2 py-1 font-display text-sm text-ink-soft hover:text-accent disabled:opacity-30 disabled:hover:text-ink-soft'
  const control = (
    <div role="group" aria-label="ขนาดตัวอักษร" className="flex items-center divide-x divide-rule rounded-full border border-rule bg-white">
      <button type="button" className={btn} aria-label="ลดขนาดตัวอักษร" disabled={level === 0} onClick={() => set(level - 1)}>
        -ก
      </button>
      <button type="button" className={`${btn} ${level === DEFAULT ? 'text-accent' : ''}`} aria-label="ขนาดตัวอักษรปกติ" onClick={() => set(DEFAULT)}>
        ก
      </button>
      <button type="button" className={btn} aria-label="เพิ่มขนาดตัวอักษร" disabled={level === SIZES.length - 1} onClick={() => set(level + 1)}>
        ก+
      </button>
    </div>
  )
  return { fontSize: SIZES[level], control }
}
