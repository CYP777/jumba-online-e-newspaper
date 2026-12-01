import { MediaLibrary } from '../components/MediaLibrary'
import { PageHeader } from '../components/ui'

export function MediaPage() {
  return (
    <>
      <PageHeader title="คลังสื่อ" description="รูปภาพสำหรับบทความและหน้าสรุปข่าวรายวัน ไฟล์ที่ถูกใช้งานอยู่จะลบไม่ได้" />
      <MediaLibrary />
    </>
  )
}
