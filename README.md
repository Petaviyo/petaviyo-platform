# Petaviyo Platform

Website Petaviyo beserta backend-nya dalam satu repo, di-deploy ke Vercel.

- **Web:** HTML, CSS, dan JavaScript biasa di `apps/web/`.
- **API:** NestJS + Prisma (PostgreSQL) di `apps/api/`, dijalankan sebagai Vercel Function lewat `api/gateway.js`.
- **Admin:** halaman `/admin` (`apps/web/admin.html`).
- **Mobile:** disiapkan di `apps/mobile/` (belum ada kode).

Alur branch, review, dan rilis ada di [CONTRIBUTING.md](CONTRIBUTING.md).
Catatan integrasi backend ada di [docs/BACKEND-INTEGRATION.md](docs/BACKEND-INTEGRATION.md).

## Struktur

```
.
├── apps/
│   ├── web/                website
│   │   ├── index.html      halaman utama
│   │   ├── admin.html      halaman admin
│   │   ├── css/            semua stylesheet
│   │   ├── js/             semua script
│   │   └── assets/         gambar, logo, font
│   ├── api/                backend NestJS + Prisma
│   │   ├── src/            kode API
│   │   ├── migrations/     migrasi database (jangan diedit setelah masuk development)
│   │   └── scripts/        skrip admin dan seed
│   └── mobile/             aplikasi mobile (disiapkan)
├── api/gateway.js          pintu masuk /api/* di Vercel (wajib di root)
├── scripts/
│   ├── dev-server.mjs      server lokal (web + API)
│   ├── prepare-public.mjs  menyalin apps/web ke public/ saat build
│   ├── bootstrap-database.mjs  admin pertama dan kategori awal
│   └── integration.test.mjs    test integrasi ke server yang berjalan
├── docs/                   dokumentasi
├── vercel.json             konfigurasi deploy
└── package.json
```

## Menjalankan di lokal

Butuh Node.js 24 dan database PostgreSQL.

1. Pasang dependency:
   ```bash
   npm ci
   ```
2. Buat file `.env` di root repo (jangan di-commit). Minimal:
   ```
   DATABASE_URL=postgresql://user:password@host:5432/petaviyo
   ```
   Variabel lain yang dipakai: `WEB_ORIGIN`, `SESSION_COOKIE_DOMAIN`, `ADMIN_COOKIE_DOMAIN`.
3. Build API dan web:
   ```bash
   npm run build
   ```
4. Jalankan server lokal:
   ```bash
   npm run dev
   ```
   Buka http://localhost:8768 untuk website dan http://localhost:8768/admin untuk admin.

## Perintah

| Perintah | Fungsi |
|---|---|
| `npm run build` | Kompilasi API ke `apps/api/dist` dan salin web ke `public/` |
| `npm run dev` | Jalankan server lokal di http://localhost:8768 |
| `npm test` | Jalankan test API (Vitest) |
| `npm run test:integration` | Test integrasi ke server yang sedang berjalan |
| `npm run admin:create-first` | Buat akun admin pertama (interaktif) |

## Deploy

Vercel men-deploy otomatis:

- `main` → **Production**
- `development` → **Staging**
- branch lain → **Preview** per pull request

Environment variable (seperti `DATABASE_URL`) diatur di Vercel → Settings → Environment Variables, terpisah untuk Production dan Preview.
