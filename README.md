# Jumbaa Online

สรุปข่าวรายวันฉบับดิจิทัล: เว็บผู้อ่าน (หน้าสรุปข่าวแบบกดข่าวได้, Split View, ฉบับย้อนหลัง) และระบบจัดการกองบรรณาธิการ (บทความ, ขั้นตอนอนุมัติ, สรุปข่าวประจำวัน, ตัววางจุดข่าว, คลังสื่อ, ผู้ใช้)

| ส่วน | เทคโนโลยี |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, TipTap |
| Backend | Node.js 24, Express 5, TypeScript, Mongoose, zod |
| ข้อมูล / งานเบื้องหลัง | MongoDB 8, Redis 7, BullMQ |
| Deploy | Docker Compose, Nginx, Let's Encrypt |

## โครงสร้าง

```text
backend/            REST API + worker (src/<โมดูล>: auth, articles, editions, hotspots, media, admin …)
frontend/           แอปเดียว build ได้ 2 ตัว
  index.html          → เว็บผู้อ่าน (dist/public)
  admin.html          → ระบบจัดการ (dist/admin)
  nginx/              config Nginx สำหรับ production
deploy/scripts/     ตั้งค่า HTTPS, สำรอง/กู้คืนข้อมูล
docker-compose.yml       MongoDB + Redis สำหรับ dev
docker-compose.prod.yml  ระบบ production ทั้งชุด
docs/                แผนงานและรายการ task
```

### สถาปัตยกรรม

```text
            www.example.com                      admin.example.com
        (ผู้อ่าน · ไม่มี login)                (ทีมงาน · ต้อง login)
                  │                                    │
                  └───────────────┬────────────────────┘
                              Nginx (TLS)
          ├─ static: dist/public  │  dist/admin
          ├─ /uploads → volume    │
          └─ /api → api:3000      │  โดเมนผู้อ่าน: อนุญาตเฉพาะ GET + beacon นับยอดอ่าน
                                     บล็อก /api/auth, /api/admin, /api/media, /api/notifications
   api ──── MongoDB        worker (BullMQ) ──── Redis
    │                       └─ เผยแพร่บทความที่ตั้งเวลาไว้ (ตรวจทุก 1 นาที)
    └─ uploads volume ◄── backup (mongodump + tar ทุก 24 ชม.)
```

- **ผู้อ่านไม่มีบัญชี** bookmark เก็บใน localStorage ของเบราว์เซอร์
- **บัญชีมีเฉพาะทีมงาน** (SUPER_ADMIN, ADMIN, EDITOR, AUTHOR) สร้างโดยผู้ดูแลระบบ ไม่มีการสมัครเอง
- **Refresh token** อยู่ใน cookie `HttpOnly; Secure; SameSite=Strict` ของโดเมน admin เท่านั้น เก็บใน DB แบบ hash และหมุนเวียนทุกครั้งที่ใช้ ถ้ามีการนำ token เก่ามาใช้ซ้ำ ระบบจะยกเลิกทุก session ของผู้ใช้นั้น
- **สิทธิ์ทุกอย่างตรวจที่ server** ส่วน frontend แค่ซ่อนปุ่มที่ใช้ไม่ได้

## พัฒนาบนเครื่อง

ต้องมี Node.js 24+ และ Docker

```bash
# 1. MongoDB (พอร์ต 27018) + Redis (6379)
docker compose up -d

# 2. Backend
cd backend
cp .env.example .env          # ใส่ JWT_* (openssl rand -base64 48) และ SEED_ADMIN_*
npm install
npm run seed                  # สร้าง SUPER_ADMIN คนแรก + หมวดหมู่เริ่มต้น
npm run dev                   # API ที่ http://localhost:3000
npm run dev:worker            # อีกหน้าต่าง: เผยแพร่บทความที่ตั้งเวลา

# 3. Frontend
cd frontend
npm install
npm run dev                   # เว็บผู้อ่าน   http://localhost:5173
npm run dev:admin             # ระบบจัดการ   http://localhost:5174
```

Dev server ของ Vite ส่งต่อ `/api` และ `/uploads` ไปที่ backend (`API_PROXY_TARGET`, ค่าเริ่มต้น `http://localhost:3000`) ทำให้เหมือน production ที่ Nginx ทำหน้าที่นี้

ตรวจโค้ด: `npm run typecheck` (backend), `npm run lint` และ `npm run build` (frontend)

### ตัวแปรสภาพแวดล้อมของ backend (`backend/.env`)

| ตัวแปร | ค่าเริ่มต้น | คำอธิบาย |
|---|---|---|
| `MONGODB_URI` | — (บังคับ) | connection string ของ MongoDB |
| `REDIS_URL` | `redis://localhost:6379` | Redis สำหรับ BullMQ |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | — (บังคับ, ≥32 ตัวอักษร) | ห้ามใช้ค่าเดียวกัน |
| `JWT_ACCESS_TTL` / `JWT_REFRESH_TTL` | `15m` / `7d` | อายุ token |
| `UPLOAD_DIR` / `UPLOAD_MAX_BYTES` | `uploads` / `10485760` | ที่เก็บรูปและขนาดสูงสุด |
| `TRUST_PROXY` | `false` | ตั้ง `true` เมื่ออยู่หลัง Nginx |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` / `SEED_ADMIN_NAME` | — | ใช้ตอน `npm run seed` เท่านั้น |

Frontend มีตัวแปรเดียวคือ `VITE_PUBLIC_SITE_URL` (URL ของเว็บผู้อ่าน ใช้สร้างลิงก์ "ดูบนเว็บ" ในระบบจัดการ)

## Deploy production

ต้องมีเซิร์ฟเวอร์ Linux ที่ติดตั้ง Docker, เปิดพอร์ต 80/443 และตั้ง DNS ของทั้งสองโดเมนชี้มาที่เซิร์ฟเวอร์แล้ว

```bash
git clone <repo> jumba-online && cd jumba-online

# 1. ตั้งค่า
cp .env.production.example .env.production
#    ใส่ PUBLIC_DOMAIN, ADMIN_DOMAIN, LETSENCRYPT_EMAIL และรหัสลับทุกตัว (openssl rand -hex 32)

# 2. ขอใบรับรอง HTTPS (ครั้งแรกครั้งเดียว ต่ออายุอัตโนมัติหลังจากนั้น)
./deploy/scripts/init-letsencrypt.sh

# 3. Build และเริ่มระบบ
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build

# 4. สร้าง SUPER_ADMIN คนแรก แล้วลบ SEED_ADMIN_PASSWORD ออกจาก .env.production
docker compose -f docker-compose.prod.yml --env-file .env.production run --rm api node dist/scripts/seed.js
```

จากนั้นเข้า `https://ADMIN_DOMAIN/login` แล้วไปที่ "ตั้งค่าระบบ" เพื่อตั้งชื่อเว็บและข้อมูลติดต่อ

### บริการใน `docker-compose.prod.yml`

| บริการ | หน้าที่ |
|---|---|
| `nginx` | TLS, เสิร์ฟทั้งสองแอป, `/uploads`, ส่งต่อ `/api`, จำกัดอัตราคำขอ, security headers (CSP, HSTS), reload ทุก 6 ชม. เพื่อรับใบรับรองใหม่ |
| `api` | REST API (sync index ของ MongoDB ทุกครั้งที่เริ่ม) |
| `worker` | เผยแพร่บทความตามเวลาที่ตั้งไว้ (BullMQ) |
| `mongo`, `redis` | ข้อมูล (เปิดรหัสผ่าน ไม่เปิดพอร์ตออกนอก Docker network) |
| `certbot` | ต่ออายุใบรับรอง Let's Encrypt ทุก 12 ชม. |
| `backup` | สำรอง MongoDB + รูปภาพทุก `BACKUP_INTERVAL_HOURS` เก็บไว้ `BACKUP_KEEP_DAYS` วันใน `BACKUP_DIR` |

### อัปเดตเวอร์ชัน

```bash
git pull
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

### Deploy บน VM ที่มีเว็บอื่นอยู่แล้ว (โหมด behind-proxy)

ถ้า Nginx บนเครื่อง (host) ถือพอร์ต 80/443 อยู่แล้ว ให้ Nginx ตัวนั้นทำ HTTPS ให้ทั้งสองโดเมน แล้วส่งต่อมาที่ stack นี้ซึ่งเปิดแค่ `127.0.0.1:PROXY_PORT` (ค่าเริ่มต้น 8080) โหมดนี้ไม่ใช้ `init-letsencrypt.sh` และไม่รัน `certbot` ของ stack และจำกัด cache ของ MongoDB ไว้ที่ `MONGO_CACHE_GB` เพื่อแบ่ง RAM กับเว็บอื่น

```bash
# 1. ตั้งค่า .env.production ตามปกติ (ไม่ต้องใช้ LETSENCRYPT_EMAIL, HTTP_PORT, HTTPS_PORT) และเลือก PROXY_PORT ที่ยังว่าง

# 2. เริ่ม stack
docker compose -f docker-compose.prod.yml -f docker-compose.behind-proxy.yml --env-file .env.production up -d --build

# 3. ตั้ง Nginx บน host (แก้โดเมนในไฟล์ก่อน) แล้วขอใบรับรองด้วย certbot ของ host
sudo cp deploy/host-nginx/jumba-online.conf.example /etc/nginx/sites-available/jumba-online.conf
sudo ln -s /etc/nginx/sites-available/jumba-online.conf /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d www.example.com -d admin.example.com
```

### Build บนเครื่องตัวเองแล้วส่ง image ขึ้นเซิร์ฟเวอร์ (ไม่ต้อง build บน VM)

```bash
# บนเครื่องตัวเอง: build จากโค้ดที่ commit แล้ว ตามสถาปัตยกรรมของเซิร์ฟเวอร์ แล้วส่งผ่าน ssh
./deploy/scripts/push-images.sh <user>@<server> <public-domain>

# บนเซิร์ฟเวอร์: เริ่มระบบโดยไม่ใส่ --build
docker compose -f docker-compose.prod.yml -f docker-compose.behind-proxy.yml --env-file .env.production up -d
```

สคริปต์ไม่ส่ง `.env.production` หรือไฟล์ที่ไม่ได้อยู่ใน git ขึ้นไป บนเซิร์ฟเวอร์ยังต้องมีไฟล์ compose, `deploy/` และ `.env.production` เอง image แต่ละรอบติด tag เป็น commit ไว้ (เช่น `jumba-online/web:0b053ce`) ถ้าต้องย้อนเวอร์ชันใช้ `docker tag jumba-online/web:<commit> jumba-online/web` แล้ว `up -d`

คำสั่ง `docker compose` อื่น ๆ ในเอกสารนี้ (seed, อัปเดต, สำรองข้อมูล) ให้ใส่ `-f docker-compose.behind-proxy.yml` เพิ่มด้วยเสมอ

### จำกัดการเข้าถึงโดเมน admin (ไม่บังคับ)

แก้ `frontend/nginx/snippets/admin-access.conf` ให้เป็นรายการ `allow <IP>;` ตามด้วย `deny all;` แล้ว build ใหม่ เพื่อให้เข้าระบบจัดการได้เฉพาะจากออฟฟิศหรือ VPN

### ทดสอบ production บนเครื่องตัวเอง

ใช้โดเมน `*.localhost` กับใบรับรอง self-signed (เบราว์เซอร์จะเตือนเรื่องใบรับรอง):

```bash
# ใน .env.production: PUBLIC_DOMAIN=jumba.localhost  ADMIN_DOMAIN=admin.jumba.localhost  HTTPS_PORT=8443  HTTP_PORT=8080
./deploy/scripts/init-letsencrypt.sh --self-signed
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
# https://jumba.localhost:8443  และ  https://admin.jumba.localhost:8443
```

## สำรองและกู้คืนข้อมูล

แต่ละรอบสร้างไฟล์ 2 ไฟล์ใน `BACKUP_DIR`: `mongo-<เวลา>.archive.gz` (mongodump) และ `uploads-<เวลา>.tar.gz` (รูปภาพ)

```bash
# สำรองทันที
docker compose -f docker-compose.prod.yml --env-file .env.production exec backup sh /backup.sh

# กู้คืน (หยุด api/worker ระหว่างกู้ และต้องพิมพ์ "restore" เพื่อยืนยัน)
./deploy/scripts/restore.sh backups/mongo-YYYYMMDD-HHMMSS.archive.gz backups/uploads-YYYYMMDD-HHMMSS.tar.gz
```

**สำคัญ:** ไฟล์สำรองอยู่บนเซิร์ฟเวอร์เครื่องเดียวกับระบบ ควรคัดลอกไปเก็บที่อื่นเป็นประจำ (เช่น object storage หรือ `rsync` ไปอีกเครื่อง) และทดลองกู้คืนเป็นระยะ

## การดูแลระบบ

- **Log** ทุกบริการเขียน JSON ไปที่ stdout (Docker หมุนไฟล์ให้ที่ 10 MB × 5): `docker compose -f docker-compose.prod.yml logs -f api`
- **Audit trail** ทุกการเปลี่ยนแปลงในระบบจัดการถูกบันทึกในคอลเลกชัน `audit_logs` ดูได้ที่หน้า "บันทึกกิจกรรม"
- **Health check** `GET /api/health` คืน 503 เมื่อเชื่อมต่อฐานข้อมูลไม่ได้
- **ยอดอ่าน** นับแบบไม่ระบุตัวตน รวมเป็นรายวันในคอลเลกชัน `analytics_daily`

## API

ทุก endpoint อยู่ใต้ `/api` และตอบในรูป `{ success, data, pagination? }` หรือ `{ success: false, error: { code, message, details? } }`

| กลุ่ม | Endpoint |
|---|---|
| Auth (ทีมงาน) | `POST /auth/login` `POST /auth/refresh` `POST /auth/logout` `GET /auth/me` `POST /auth/password` |
| บทความ | `GET /articles` (`view=manage` สำหรับทีมงาน, `q`, `category`, `status`, `ids`) `GET /articles/:id` `GET /articles/slug/:slug` `POST /articles` `PATCH /articles/:id` `DELETE /articles/:id` `POST /articles/:id/{submit,approve,reject,publish,unpublish,archive}` |
| หมวดหมู่ | `GET/POST /categories` `PATCH/DELETE /categories/:id` |
| สรุปข่าวประจำวัน | `GET /editions` `GET /editions/current` `GET /editions/:id` (`preview=true` สำหรับบรรณาธิการ) `POST/PATCH/DELETE /editions/:id` `POST /editions/:id/{publish,archive}` |
| หน้าและจุดข่าว | `GET/POST /editions/:id/pages` `PUT /editions/:id/pages/order` `PATCH/DELETE /pages/:id` `GET/POST/PUT /pages/:id/hotspots` `PATCH/DELETE /hotspots/:id` |
| สื่อ | `POST /media/upload` `GET /media` `GET /media/:id/usage` `PATCH/DELETE /media/:id` |
| ผู้ดูแล | `GET /admin/dashboard` `GET /admin/analytics` `GET/POST /admin/users` `PATCH /admin/users/:id` `PATCH /admin/users/:id/role` `POST /admin/users/:id/password` `GET/PATCH /admin/settings` `GET /admin/audit-logs` |
| อื่น ๆ | `GET /settings` `POST /analytics/views` `GET/POST /notifications` `GET /health` |
