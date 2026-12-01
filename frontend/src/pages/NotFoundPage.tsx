import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <p className="kicker">404</p>
      <h1 className="mt-2 font-serif text-3xl font-bold">ไม่พบหน้าที่ต้องการ</h1>
      <Link to="/" className="btn-primary mt-6">
        กลับหน้าแรก
      </Link>
    </div>
  )
}
