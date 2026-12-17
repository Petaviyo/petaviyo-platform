# Panduan Kontribusi — Petaviyo Platform

Panduan ini berlaku untuk seluruh tim inti Petaviyo, yaitu para code owner di [.github/CODEOWNERS](.github/CODEOWNERS).
Ketiga developer punya hak yang setara: semuanya **Admin** repo dan **code owner**.
Karena hak-nya sama, aturan di bawah adalah **kesepakatan tim** yang dijaga bersama.

---

## 1. Struktur branch

```
main ──────────●─────────────────●────────●──────────►  PRODUCTION
               ▲                 ▲        ▲
               │ release PR      │        │ hotfix
development ──●──●──●──●──●──────●──●─────┼──────────►  STAGING
              ▲  ▲  ▲  ▲  ▲               │
   feature/*, fix/*, chore/*, docs/*      │
                                hotfix/* ─┘  (dari main → main + development)
```

| Branch | Fungsi | Deploy otomatis (Vercel) | Push langsung? |
|---|---|---|---|
| `main` | Kode yang sedang live untuk pengguna | **Production** | Tidak, wajib lewat PR |
| `development` | Gabungan fitur siap dites bersama | **Staging** | Tidak, wajib lewat PR |
| `feature/…` | Fitur baru | Preview URL per PR | Pembuatnya |
| `fix/…` | Perbaikan bug yang belum ada di production | Preview URL | Pembuatnya |
| `hotfix/…` | Perbaikan darurat untuk production | Preview URL | Pembuatnya |
| `chore/…`, `docs/…` | Perawatan, dependency, dokumentasi | Preview URL | Pembuatnya |

### Penamaan branch

Format `jenis/deskripsi-singkat`, huruf kecil, dipisah tanda hubung. Tambahkan nomor issue jika ada.

```
feature/42-checkout-qris
fix/login-redirect-loop
hotfix/harga-produk-nol
chore/update-prisma
docs/readme-setup
```

Branch fitur berumur pendek (idealnya 1–3 hari). Pekerjaan besar dipecah menjadi beberapa PR.

---

## 2. Format commit

Gunakan [Conventional Commits](https://www.conventionalcommits.org/):

| Awalan | Dipakai untuk |
|---|---|
| `feat:` | fitur baru |
| `fix:` | perbaikan bug |
| `refactor:` | perubahan struktur kode tanpa mengubah perilaku |
| `perf:` | peningkatan performa |
| `test:` | menambah atau memperbaiki test |
| `docs:` | dokumentasi |
| `chore:` | dependency, konfigurasi, perawatan |

Contoh: `feat: tambah pembayaran QRIS di checkout`

---

## 3. Alur kerja harian (fitur / bugfix)

1. **Ambil tugas.** Pilih atau buat issue di GitHub, lalu assign ke diri sendiri. Prioritas dikelola PM di GitHub Projects.
2. **Buat branch dari `development`.**
   ```bash
   git switch development
   git pull
   git switch -c feature/42-checkout-qris
   ```
3. **Kerjakan dan commit kecil-kecil** sesuai format di atas.
4. **Pastikan lolos build dan test** sebelum push.
   ```bash
   npm run build
   npm test
   ```
5. **Push lalu buka Pull Request ke `development`.**
   ```bash
   git push -u origin feature/42-checkout-qris
   ```
   Isi template PR: apa yang berubah, cara mengetes, screenshot (jika ada perubahan tampilan), dan `Closes #42`.
6. **GitHub Actions (CI) menjalankan build dan test**, dan **Vercel membuat Preview URL** untuk PR tersebut. Reviewer bisa mencoba langsung di browser.
7. **Review.** CODEOWNERS otomatis meminta review dari para code owner.
   - Minimal **1 approval dari orang selain pembuat PR**.
   - Perubahan di `apps/api/migrations/`, auth, pembayaran, atau akses admin → direview **Backend & Security**.
   - Perubahan tampilan → dicek **Frontend / Lead Dev**; kesesuaian kebutuhan produk → dicek **PM**.
8. **Merge dengan "Squash and merge"** ke `development`, lalu hapus branch fiturnya.
9. **Tes di staging** setelah `development` ter-deploy.

---

## 4. Alur rilis ke production

1. Saat staging stabil, buka PR **`development` → `main`** dengan judul `release: vX.Y.Z`.
2. Isi PR dengan daftar perubahan (bisa memakai tombol *Generate release notes* di GitHub).
3. Persetujuan rilis:
   - **PM** memastikan semua yang dites di staging sudah OK.
   - **Satu developer** memastikan tidak ada migrasi database yang berbahaya.
4. Merge dengan **"Create a merge commit"** (bukan squash) agar history `main` dan `development` tetap sejajar.
5. Vercel otomatis men-deploy `main` ke production.
6. Beri tag versi lalu buat **GitHub Release** dari tag tersebut.
   ```bash
   git switch main
   git pull
   git tag v1.3.0
   git push origin v1.3.0
   ```

### Penomoran versi (Semantic Versioning)

| Perubahan | Contoh |
|---|---|
| Perbaikan bug | `v1.3.0` → `v1.3.1` |
| Fitur baru | `v1.3.0` → `v1.4.0` |
| Perubahan besar / tidak kompatibel | `v1.x` → `v2.0.0` |

---

## 5. Alur hotfix (production bermasalah)

1. Buat branch **dari `main`**:
   ```bash
   git switch main
   git pull
   git switch -c hotfix/harga-produk-nol
   ```
2. Perbaiki seminimal mungkin, lalu buka PR ke **`main`** (1 approval cepat).
3. Merge, lalu beri tag patch, misalnya `v1.3.1`.
4. **Wajib:** bawa perbaikan ke `development` lewat PR `main` → `development`, agar tidak hilang di rilis berikutnya.

---

## 6. Database (Prisma)

- Migrasi dibuat di branch fitur dan diuji dulu di **database staging**.
- **Jangan mengedit file migrasi yang sudah masuk `development`.** Jika ada kesalahan, buat migrasi baru.
- Database dipisah: lokal (tiap developer), staging (`development`), production (`main`).
- Migrasi yang menghapus kolom/tabel dilakukan dalam dua rilis: berhenti memakai kolom dulu, baru dihapus di rilis berikutnya.

---

## 7. Rahasia dan environment variable

- File `.env`, API key, password database, dan token **tidak pernah di-commit**.
- Nilai untuk staging dan production disimpan di **Vercel → Settings → Environment Variables** (Preview untuk staging, Production untuk `main`).
- File `.env` lokal dibagikan antar developer lewat jalur aman (password manager), bukan chat atau repo.

---

## 8. Aturan tim

1. Tidak ada push langsung ke `main` atau `development`.
2. Tidak meng-approve PR milik sendiri.
3. Tidak ada `git push --force` ke `main` atau `development`.
4. Satu PR untuk satu tujuan; usahakan di bawah ±400 baris perubahan.
5. PR yang menunggu review lebih dari 1 hari kerja boleh ditagih di grup tim.
6. Build dan test harus lolos sebelum minta review, dan pemeriksaan **CI** di PR harus hijau sebelum merge.

> Di plan GitHub Free, branch protection tidak aktif untuk repo private.
> Jika nanti organisasi upgrade ke **GitHub Team**, aturan 1–3 akan dipaksakan otomatis lewat branch protection.
