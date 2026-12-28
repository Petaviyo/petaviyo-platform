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

### Pilihan pil (`.pv-tabs`, `.category-chips`)
- Tinggi 40-44 px, Nunito 800 14 px, garis 2,5 px. Terpilih: isi `--pv-deep`, teks putih. Tanpa bayangan.
- `.pv-tabs` untuk urutan (satu bingkai), `.category-chips` untuk kategori (pil terpisah).

### Kartu produk (`.pv-shop-body .product-card`)
| Bagian | Ukuran |
|---|---|
| Foto | rasio 4:3 |
| Isi | jarak dalam 16 px (HP 12 px) |
| Kategori, info stok | 13 px |
| Nama | 19 px, maksimal 2 baris |
| Harga | 23 px, selalu sejajar di bawah |
| Tombol | tinggi 46 px, tanpa bayangan |

### Panel Ecosystem (`.eco-launch`, `.eco-shape`, `.eco-pop`)
- Nama yang tampil selalu "Ecosystem". Judul 36 px (HP 28 px), tanpa garis bawah.
- Tombol dan panel digambar sebagai satu garis SVG (`outline()` di `eco-bar.js`), jadi tidak ada sambungan. Buka 620 ms, tutup 340 ms, bisa dibalik di tengah jalan. Dengan `prefers-reduced-motion` langsung tampil.
- Latar `--eco-panel` dengan motif tapak, bintang, hati, dan tulang. Area judul dibiarkan polos supaya terbaca.
- Gambar kartu rasio sekitar 2,3:1 (`assets/eco-*`). Atur titik fokus lewat `pos` di daftar `ECO`.
- Keyboard: Enter membuka dan memindah fokus ke kartu pertama, Escape menutup dan mengembalikan fokus ke tombol.

### Halaman FeedCare (`css/feedcare2.css`)
- Satu skala: jarak antar section `--fc-gap` 28 px (HP 20), jarak dalam `--fc-pad` 28 px (HP 18), sudut `--fc-r` 28 px (HP 24). Garis 3 px untuk section, 2,5 px untuk kartu di dalamnya.
- Judul section selalu memakai petak ikon 58 px (`.fc2-step`) di kiri.
- Kartu makanan mengikuti ukuran kartu produk Marketplace. Terpilih: latar hijau muda, cincin `--pv-teal`, tanda centang.
- Mangkuk di hero menampilkan porsi yang sudah dibagikan. Mangkuk di ringkasan menambahkan porsi dari pilihan.
- Di bawah 1000 px, ringkasan menjadi bilah di bawah layar dan hilang saat pembayaran terbuka.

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
