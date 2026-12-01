/** Jumba Online wordmark (text-based placeholder until a real logo exists). */
export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 leading-none ${className}`}>
      <span className="grid size-8 place-items-center rounded-lg bg-accent font-slab text-xl font-black text-white" aria-hidden>
        J
      </span>
      <span className="flex flex-col">
        <span className="font-display text-xl font-semibold tracking-tight text-ink">Jumba</span>
        <span className="font-display text-[11px] font-medium tracking-[0.2em] text-accent uppercase">Online</span>
      </span>
    </span>
  )
}
