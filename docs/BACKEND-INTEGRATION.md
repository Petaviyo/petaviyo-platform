# Integrasi Petaviyo (dahulu PetHub)

Sumber: branch development, commit 3304898f07bddd0ff8ea16755bfba6a92e61987f (29 November 2026).

Frontend pilihan pengguna tetap HTML/CSS/JavaScript. Backend NestJS asli dikompilasi ke Node 24 dan dipanggil melalui Vercel Function /api/gateway. Output publik hanya direktori public; kode backend dan konfigurasi rahasia tidak menjadi aset statis.

PostgreSQL: Neon paket Free, region iad1, terhubung ke proyek pethub-vercel-ready. Enam migrasi asli repository diterapkan pada database baru. Runtime memakai DATABASE_URL dari environment Vercel. Tidak ada migrasi destruktif terhadap database lama.

Fitur terhubung: katalog publik, kategori produk pada katalog, stok, keranjang berdasarkan cookie sesi pengunjung, login/logout admin, pengelolaan produk dan status aktif, perubahan stok, kategori/subkategori, serta pergantian sandi admin. Sesi admin memakai HttpOnly, SameSite=Lax, dan Secure pada production.

Perubahan keamanan: bootstrap akun default otomatis dihapus; perubahan subkategori dan detail internal produk memerlukan role ADMIN. Endpoint keranjang lama berdasarkan donorId tidak diekspos; pengunjung memakai cookie acak yang dipetakan ke akun tamu server. Pergantian sandi mencabut sesi. Origin diperiksa pada mutasi. Endpoint unggah file dinonaktifkan karena storage filesystem Vercel tidak permanen; gunakan URL gambar HTTPS atau /assets/.

FeedCare dan pembayaran ditunda. Modul penyaluran, pembayaran, serta timer kedaluwarsa order tidak dimuat pada aplikasi Vercel ini. Tabelnya dipertahankan sesuai kontrak migrasi. Profil hewan, pengingat, favorit, dan sapaan masih lokal karena branch belum menyediakan API pelanggan untuk fitur tersebut. Checkout/pesanan marketplace juga belum tersedia.

Database baru tidak diisi produk atau stok palsu. Empat kategori awal disiapkan; produk nyata dibuat lewat /admin. Produk pengujian sementara dihapus setelah tes selesai.

Folder implementasi dan deployment: pethub-vercel-current. Salinan sumber unduhan yang tidak diubah: backend-integration-source/pethub-platform-development. Tidak ada push atau perubahan ke branch GitHub.

Build: npm ci --ignore-scripts, npm run build. Runtime Node 24. Env lokal untuk pengujian: .env.production.local (jangan commit/publikasikan).

## Verifikasi selesai
- Build TypeScript dan deployment produksi Vercel berhasil.
- 11 tes unit terkait stok, password, dan guard admin lulus.
- Pengujian end-to-end lulus di localhost dan domain produksi: login/logout, kategori, buat produk, ubah stok, katalog publik, penolakan origin asing, penolakan mutasi tanpa login, batas stok, isolasi dua sesi keranjang, dan penonaktifan produk.
- Produk uji dibersihkan setelah pengujian. Database berisi empat kategori awal beserta subkategori Umum; belum ada produk penjualan.
- Login admin dan kelanjutan sesi setelah reload diperiksa di browser produksi. Halaman login ponsel 390 px diperiksa tanpa overflow horizontal.
- Akun awal memakai email dan kata sandi yang ditegaskan pengguna, disimpan sebagai hash scrypt; bootstrap akun default otomatis tetap dinonaktifkan. File input kredensial sementara sudah dihapus.

URL: https://pethub-vercel-ready.vercel.app/ dan https://pethub-vercel-ready.vercel.app/admin
