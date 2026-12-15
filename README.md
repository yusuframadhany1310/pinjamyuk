# PinjamYuk

Aplikasi sewa-menyewa barang antar pengguna. Pemilik menyewakan barang yang jarang dipakai
(kamera, tenda, tripod, alat praktikum), sedangkan penyewa mencari barang terdekat, memesan dengan
jam ambil dan jam kembali, lalu membayar lewat QRIS atau di tempat. Setiap pesanan tercatat dari
diajukan sampai selesai, dan kedua pihak bisa saling memberi ulasan.

Proyek Ujian Akhir Semester (UAS) mata kuliah Pemrograman Aplikasi Bergerak — Yusuf Aura Ramadhany (24051214168), Universitas Negeri Surabaya.

**Stack:** React 18 (Vite) + Tailwind · Node.js/Express REST API · MySQL · JWT · Capacitor (Android)
— tanpa Supabase/Firebase.

**APK Android:** [`docs/PinjamYuk.apk`](docs/PinjamYuk.apk) · panduan build: [`docs/PANDUAN-APK.md`](docs/PANDUAN-APK.md)

```
pinjamyuk/
├── backend/     REST API (Express + MySQL)
│   ├── database/schema.sql
│   └── src/  config · middleware · controllers · routes
├── frontend/    React + Vite (web) dan proyek Android Capacitor (frontend/android)
└── docs/        APK, panduan APK, koleksi Postman
```

## Fitur

- Registrasi, login JWT, profil dan **lokasi toko** pada peta (OpenStreetMap + pencarian alamat Nominatim).
- Kelola barang: foto, **harga per 24 jam**, **harga kelebihan per jam** (opsional), jenis jaminan (KTP/KTM/SIM), ubah, nonaktifkan, hapus.
- Cari barang: kata kunci, kategori, area, tanggal tersedia, dan **urutkan dari terdekat** (rumus haversine di backend).
- Pesan sewa dengan **tanggal + jam ambil dan jam kembali**; biaya dihitung otomatis; jadwal bentrok dan pengajuan ganda ditolak.
- Pembayaran **QRIS** (scan QRIS pemilik, unggah bukti, langsung tercatat sudah dibayar) atau **bayar di tempat**.
- Halaman **Status Pesanan** dengan tahapan yang diperbarui otomatis.
- Pemilik mengonfirmasi **barang sudah diambil** dan **sudah dikembalikan**.
- **Privasi:** alamat lengkap, titik persis, dan WhatsApp pemilik baru terbuka setelah pesanan diterima atau dibayar via QRIS.
- **Ulasan** dua arah; ulasan pembeli tampil di halaman barang.
- Tampilan responsif: menu bawah di layar ponsel, dan bisa dipasang sebagai **aplikasi Android**.

## Cara menjalankan

Kebutuhan: Node.js 18+, MySQL 8 (XAMPP/Laragon).

```bash
# 1. Database
mysql -u root -p < backend/database/schema.sql

# 2. Backend
cd backend
cp .env.example .env        # isi DB_PASSWORD dan JWT_SECRET
npm install
npm run dev                 # http://localhost:5000 (alamat untuk HP ikut ditampilkan)

# 3. Frontend (terminal baru)
cd frontend
npm install
npm run dev                 # http://localhost:5173
```

Kolom baru pada database lama ditambahkan otomatis saat backend dinyalakan (`src/config/migrate.js`).

### Aplikasi Android

1. Pasang `docs/PinjamYuk.apk` di HP Android (atau jalankan di emulator Android Studio).
2. HP dan laptop di Wi-Fi yang sama; backend menyala.
3. Saat aplikasi pertama dibuka, isi alamat server, misalnya `http://192.168.1.28:5000`
   (di emulator: `http://10.0.2.2:5000`).

Membangun ulang APK: `npm run apk:sync` lalu `npm run apk:buka` → Build → Generate APKs.

## Rancangan database (ERD)

```mermaid
erDiagram
  USERS ||--o{ ITEMS : memiliki
  USERS ||--o{ RENTALS : menyewa
  CATEGORIES ||--o{ ITEMS : mengelompokkan
  ITEMS ||--o{ RENTALS : disewa
  RENTALS ||--o{ REVIEWS : dinilai
  USERS ||--o{ REVIEWS : "memberi/menerima"

  USERS {
    int id PK
    varchar name
    varchar email UK
    varchar password_hash
    varchar phone
    varchar shop_name
    varchar area
    varchar address
    decimal latitude
    decimal longitude
    varchar qris_url
  }
  CATEGORIES {
    int id PK
    varchar name
  }
  ITEMS {
    int id PK
    int owner_id FK
    int category_id FK
    varchar name
    text description
    enum item_condition
    decimal price_per_day
    decimal extra_hour_price
    text rules
    enum deposit_type
    varchar photo_url
    bool is_active
  }
  RENTALS {
    int id PK
    int item_id FK
    int renter_id FK
    date start_date
    time pickup_time
    date end_date
    time return_time
    decimal total_price
    enum status
    enum payment_method
    enum payment_status
    varchar payment_proof_url
    datetime paid_at
    varchar note
  }
  REVIEWS {
    int id PK
    int rental_id FK
    int reviewer_id FK
    int reviewee_id FK
    tinyint rating
    text comment
  }
```

## Alur pesanan

```
diajukan ──(pemilik)──> disetujui ──(pemilik: barang diambil)──> dipinjam ──(pemilik: barang kembali)──> selesai
   │                       │                                        └─(penyewa)─> dikembalikan ──(pemilik)──> selesai
   ├─(pemilik)─> ditolak   └─(penyewa)─> dibatalkan
   └─(penyewa)─> dibatalkan
```

- **QRIS:** penyewa boleh membayar sejak pesanan diajukan. Barang baru bisa diserahkan setelah bukti tercatat.
- **Bayar di tempat:** status pembayaran menjadi lunas saat pemilik mengonfirmasi barang sudah diambil.
- **Biaya:** per 24 jam; sisa jam dikenai harga kelebihan per jam (maksimal setara 24 jam), atau dibulatkan ke 24 jam bila pemilik tidak mengisi harga per jam.

## Daftar endpoint API

Base URL: `http://localhost:5000/api` · 🔒 = butuh header `Authorization: Bearer <token>`

| Method | Endpoint | Keterangan |
|---|---|---|
| POST | `/auth/register` | Daftar akun |
| POST | `/auth/login` | Login, mengembalikan token JWT |
| GET 🔒 | `/auth/me` | Profil, lokasi toko, QRIS, rata-rata rating |
| PUT 🔒 | `/auth/me` | Ubah profil & lokasi toko |
| POST 🔒 | `/auth/me/qris` | Unggah gambar QRIS (field `qris`) |
| GET | `/categories` | Daftar kategori |
| GET | `/items` | Daftar barang. Query: `q`, `category`, `area`, `min_price`, `max_price`, `start`, `end`, `lat`+`lng` |
| GET | `/items/areas` | Daftar area yang punya barang |
| GET 🔒 | `/items/mine` | Barang milik pengguna |
| GET | `/items/:id` | Detail barang |
| GET | `/items/:id/availability` | Jadwal yang sudah dipesan |
| POST 🔒 | `/items` | Tambah barang (multipart, foto di field `photo`) |
| PUT 🔒 | `/items/:id` | Ubah harga, harga per jam, foto, status aktif |
| DELETE 🔒 | `/items/:id` | Hapus barang, atau nonaktifkan bila pernah disewa |
| POST 🔒 | `/rentals` | Pesan sewa (item_id, start_date, pickup_time, end_date, return_time, payment_method) |
| GET 🔒 | `/rentals/me?role=renter\|owner` | Daftar pesanan / permintaan masuk |
| GET 🔒 | `/rentals/:id` | Detail dan tahapan satu pesanan |
| PATCH 🔒 | `/rentals/:id/status` | Ubah status sesuai alur |
| POST 🔒 | `/rentals/:id/payment` | Penyewa unggah bukti QRIS (field `proof`) |
| PATCH 🔒 | `/rentals/:id/payment` | Pemilik: `tolak` bukti, `terima`, atau `tunai` |
| POST 🔒 | `/reviews` | Beri rating 1–5 (pesanan selesai) |
| GET | `/users/:id/reviews?as=owner` | Ulasan untuk pengguna / ulasan pembeli untuk toko |

Koleksi Postman: [`docs/PinjamYuk.postman_collection.json`](docs/PinjamYuk.postman_collection.json)
