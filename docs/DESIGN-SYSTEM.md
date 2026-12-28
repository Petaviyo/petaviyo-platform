# Sistem desain web Petaviyo

Berlaku untuk `apps/web`. Token warna dan skala headline ada di `css/petaviyo.css`; motif latar di `css/motif.css`.

## Token

| Kelompok | Token | Nilai / pemakaian |
|---|---|---|
| Warna | `--pv-cream` `--pv-sage` `--pv-teal` `--pv-orange` `--pv-deep` | latar, panel, aksi utama, aksen, teks dan garis |
| Headline halaman | `--pv-h-page` | 34-54 px, judul halaman |
| Headline section | `--pv-h-section` | 29-44 px, judul tiap section |
| Headline kartu | `--pv-h-card` | 23-28 px, judul kartu layanan |

Aturan bentuk: garis 2,5-3 px warna `--pv-deep`, sudut 20-30 px, bayangan geser tanpa blur (3-5 px). Section ungu (Sahabatku, asisten) memakai garis `#432569`.
Headline memakai Lilita One tanpa garis bawah atau stabilo. Teks lain memakai Nunito, minimal 12 px.

## Komponen

### Panel belanja (`.sidebar` di Marketplace dan Favorit)
- Satu bingkai: kepala `.side-head`, lalu `.side-scroll` yang bisa digulir. Taruh isi baru di dalam `.side-scroll`; jarak ke batang gulir sudah diatur di sana.
- Tersembunyi pada layar sampai 760 px; HP memakai dialog filter.

### Filter produk (`#catalog-filters`)
| Bagian | State |
|---|---|
| `.filter-option` (radio asli) | default, hover, terpilih (teal), fokus (garis oranye) |
| `[data-price="min-maks"]` | `aria-pressed`; klik lagi untuk melepas |
| `[data-reset]` | nonaktif bila tidak ada filter |

Kategori dan jumlah produknya diisi `market.js` dari backend.

### Banner toko (`.pv-store`)
- Kanopi (`.pv-awning`), etalase tiga slide (`.pv-carousel`), dan meja dengan tepat lima fitur (`.pv-counter`). Kanopi dan meja tetap saat slide berganti.
- Warna slide: `peach`, `mint`, `sun`.

### Halaman Sahabatku (`.petspace`)
| Section | Interaksi | Penyimpanan |
|---|---|---|
| Kepala | pilih atau tambah hewan | `petaviyo.pets` |
| Ruangan | beri makan, lempar bola, mandikan, elus, siram tanaman, ganti suasana | `petaviyo.companion.room`, `petaviyo.companion.theme` |
| Petualangan | empat langkah, diperbarui langsung | dihitung dari data di atas |
| Kebutuhan | saring per kelompok; layanan yang belum buka diberi label "Segera hadir" | - |
| Jadwal | pilih hari, tandai selesai, tambah pengingat | `petaviyo.care-reminders` |
| Asisten | percakapan berbasis kata kunci | hanya selama halaman terbuka |

Meter ruangan adalah permainan, bukan penilaian kesehatan. Jangan hilangkan keterangan itu.

## Aksesibilitas
- Tombol memakai `<button>`; pilihan memakai `aria-pressed`; target sentuh minimal 34 px, idealnya 44 px.
- Fokus keyboard selalu terlihat. Animasi mati pada `prefers-reduced-motion`.
