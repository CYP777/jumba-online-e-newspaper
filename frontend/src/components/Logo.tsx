/** Jumbaa Online wordmark "จั้มบ๊ะ ออนไลน์". `mix-blend-multiply` drops the JPEG's white background on tinted surfaces. */
export function Logo({ className = 'h-7 sm:h-8' }: { className?: string }) {
  return <img src="/logo-public.jpg" alt="Jumbaa Online" width={654} height={122} className={`w-auto mix-blend-multiply ${className}`} />
}
