const dateFmt = new Intl.DateTimeFormat('th-TH', { dateStyle: 'long', timeZone: 'Asia/Bangkok' })
const dateTimeFmt = new Intl.DateTimeFormat('th-TH', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Bangkok',
})
const weekdayFmt = new Intl.DateTimeFormat('th-TH', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

export const formatDate = (iso?: string) => (iso ? dateFmt.format(new Date(iso)) : '')
export const formatDateTime = (iso?: string) => (iso ? dateTimeFmt.format(new Date(iso)) : '')
const shortEditionFmt = new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeZone: 'UTC' })

/** Edition dates are calendar days stored as midnight UTC, so format them in UTC. */
export const formatEditionDate = (iso?: string) => (iso ? weekdayFmt.format(new Date(iso)) : '')

export const formatBytes = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`

export const formatNumber = (n: number) => new Intl.NumberFormat('th-TH').format(n)
export const formatShortEditionDate = (iso?: string) => (iso ? shortEditionFmt.format(new Date(iso)) : '')

/** Today's calendar date in Thailand as YYYY-MM-DD (the edition date convention). */
export const todayInThailand = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(new Date())

/** A time as a local datetime-local input value ("YYYY-MM-DDTHH:mm"). */
export const toLocalInput = (date: Date | string) => {
  const d = new Date(date)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}
export const localNow = () => toLocalInput(new Date())
