# Implementation Tasks

แผนงานแตกจาก `docs/plan.md` เป็น Phase และ Task ย่อย ทำทีละ Task ตามลำดับ

**การตัดสินใจหลัก**
- Backend ใช้ **Express 5 + TypeScript + Mongoose** ที่มีอยู่แล้วใน repo (แผนเขียนทั้ง Rust/Axum และ NestJS ซึ่งขัดกันเอง) จัดโค้ดเป็นโมดูลตามโดเมน `auth/`, `articles/`, `editions/` ฯลฯ ตามโครงสร้างในแผน
- ไฟล์รูปภาพเก็บบนดิสก์ (Docker volume) ส่วน MongoDB เก็บเฉพาะ metadata
- Refresh token เก็บใน httpOnly cookie, บันทึกแบบ hash ใน DB และหมุนเวียน (rotate) ทุกครั้งที่ refresh
- ชื่อระบบ **Jumbaa Online**
- **แยกโดเมน**: หน้าอ่านข่าว (`index.html` → `dist/public`, dev :5173) กับระบบจัดการ (`admin.html` → `dist/admin`, dev :5174 ด้วย `npm run dev:admin`) ใช้ backend ชุดเดียวกัน แต่ละโดเมนส่ง `/api` ผ่าน proxy ของตัวเอง
- **ผู้อ่านไม่มีบัญชี**: login มีเฉพาะทีมกองบรรณาธิการที่ `/login` บนโดเมน admin (ไม่มีสมัครสมาชิก, ไม่มี role READER) บัญชีสร้างโดยผู้ดูแลระบบ
- หน้าตาฝั่งผู้อ่าน: โทนขาว–เขียว, หน้าแรก `/` เป็น landing E-Newspaper (การ์ดฉบับวันนี้ + แผงฉบับล่าสุด) และ viewer แบบ interactive อยู่ที่ `/editions/:id`
- Bookmark ของผู้อ่านเก็บใน localStorage ของเบราว์เซอร์ แล้วดึงข้อมูลบทความด้วย `GET /api/articles?ids=…`

สถานะ: `[x]` เสร็จ · `[ ]` ยังไม่ทำ

## Phase 1 – Backend Foundation
- [x] 1.1 Config & app skeleton: ตรวจ env ด้วย zod, error handler กลาง, CORS whitelist, security headers, request logging, `docker-compose.yml` สำหรับ MongoDB + Redis ตอน dev
- [x] 1.2 Mongoose schemas: users, categories, articles, editions, newspaper_pages, hotspots, media, notifications, audit_logs, analytics_daily, settings (พร้อม index)
- [x] 1.3 Authentication (staff เท่านั้น): login / refresh / logout / me (argon2, JWT access + refresh rotation)
- [x] 1.4 Authorization & hardening: RBAC middleware, zod validation middleware, rate limiting, audit log helper
- [x] 1.5 Seed script: สร้าง SUPER_ADMIN จาก env และหมวดหมู่เริ่มต้น

## Phase 2 – News Management (API)
- [x] 2.1 Categories CRUD
- [x] 2.2 Articles CRUD: pagination/filter/search, unique slug, sanitize HTML จาก rich-text
- [x] 2.3 Editorial workflow: submit / approve / reject / publish / schedule / unpublish / archive ตามสิทธิ์
- [x] 2.4 Media upload: ตรวจชนิด/ขนาดไฟล์, เก็บ metadata, ค้นหา, ลบเฉพาะไฟล์ที่ไม่ถูกใช้
- [x] 2.5 Scheduled publishing ด้วย BullMQ + Redis (worker)

## Phase 3 – Newspaper Edition Management (API)
- [x] 3.1 Editions CRUD + publish / archive + current edition
- [x] 3.2 Newspaper pages CRUD (ลำดับหน้า, รูปหน้า)
- [x] 3.3 Hotspots CRUD (พิกัด 0–100%, ผูก article, ตรวจความสอดคล้อง)
- [x] 3.4 Public read API: edition + pages + hotspots ที่ resolve เฉพาะบทความที่เผยแพร่แล้ว

## Phase 4 – Public Website
- [x] 4.1 Frontend foundation: Tailwind CSS 4, router, API client (auto refresh token), shared types
- [x] 4.2 หน้าแรก: front-page viewer + hotspots + Split View 50/50 (ไม่รีเซ็ต edition/scroll)
- [x] 4.3 Article detail, หมวดหมู่, ค้นหา
- [x] 4.4 Archive ฉบับย้อนหลัง
- [x] 4.5 Bookmark (เก็บในเบราว์เซอร์) และการแชร์, บันทึก page view

## Phase 5 – Admin Dashboard & CMS
- [x] 5.1 Admin app แยกโดเมน, layout, หน้า login, protected routes ตาม role, การแจ้งเตือน
- [x] 5.2 Dashboard overview + analytics API
- [x] 5.3 จัดการบทความ + rich-text editor + preview + workflow actions
- [x] 5.4 Media library UI
- [x] 5.5 Edition manager + visual hotspot editor (สร้าง/ย้าย/ย่อขยาย/ผูกบทความ/preview)
- [x] 5.6 จัดการผู้ใช้ (สร้างบัญชีทีมงาน, เปลี่ยน role, ปิดบัญชี, ตั้งรหัสผ่านใหม่), หมวดหมู่, ตั้งค่าระบบ, บันทึกกิจกรรม, เปลี่ยนรหัสผ่านตัวเอง

## Phase 6 – Production Deployment
- [x] 6.1 Dockerfiles (backend ใช้ทั้ง api และ worker, frontend = Nginx + 2 แอป) + `docker-compose.prod.yml`
- [x] 6.2 Nginx 2 โดเมน (โดเมนผู้อ่านบล็อก auth/admin/media/การเขียน) + HTTPS Let's Encrypt ต่ออายุอัตโนมัติ + CSP/HSTS + rate limit
- [x] 6.3 Backup อัตโนมัติ (mongodump + uploads, retention) + สคริปต์ restore
- [x] 6.4 ทดสอบ production stack บนเครื่อง (self-signed) + README (setup, env, deploy, backup/restore, API)
