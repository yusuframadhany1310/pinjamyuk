-- PinjamYuk - skema database MySQL
-- Jalankan: mysql -u root -p < database/schema.sql

CREATE DATABASE IF NOT EXISTS pinjamyuk CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE pinjamyuk;

CREATE TABLE users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  phone         VARCHAR(20),
  shop_name     VARCHAR(100),          -- nama toko/lapak (opsional)
  area          VARCHAR(100),          -- area/kecamatan, tampil publik
  address       VARCHAR(255),          -- alamat lengkap, tampil setelah sewa disetujui
  latitude      DECIMAL(10,7),
  longitude     DECIMAL(10,7),
  qris_url      VARCHAR(255),          -- gambar QRIS pemilik untuk pembayaran
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE categories (
  id   INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE items (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  owner_id      INT NOT NULL,
  category_id   INT NOT NULL,
  name          VARCHAR(120) NOT NULL,
  description   TEXT,
  item_condition ENUM('baru','baik','cukup') NOT NULL DEFAULT 'baik',
  price_per_day DECIMAL(10,2) NOT NULL,   -- harga per 24 jam
  extra_hour_price DECIMAL(10,2),       -- harga kelebihan per jam (opsional, diatur pemilik)
  rules         TEXT,
  deposit_type  ENUM('KTP','KTM','SIM','Tanpa jaminan') NOT NULL DEFAULT 'KTP',
  photo_url     VARCHAR(255),
  is_active     TINYINT(1) NOT NULL DEFAULT 1,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES categories(id)
);

CREATE TABLE rentals (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  item_id     INT NOT NULL,
  renter_id   INT NOT NULL,
  start_date  DATE NOT NULL,
  pickup_time TIME,                    -- jam pengambilan barang
  end_date    DATE NOT NULL,
  return_time TIME,                    -- jam pengembalian barang
  total_price DECIMAL(10,2) NOT NULL,
  status      ENUM('diajukan','disetujui','ditolak','dibatalkan','dipinjam','dikembalikan','selesai')
              NOT NULL DEFAULT 'diajukan',
  payment_status ENUM('belum_bayar','menunggu_verifikasi','lunas','ditolak') NOT NULL DEFAULT 'belum_bayar',
  payment_method ENUM('qris','tunai'),
  payment_proof_url VARCHAR(255),      -- bukti transfer QRIS yang diunggah penyewa
  paid_at     TIMESTAMP NULL,
  note        VARCHAR(255),
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE,
  FOREIGN KEY (renter_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_item_dates (item_id, start_date, end_date)
);

CREATE TABLE reviews (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  rental_id   INT NOT NULL,
  reviewer_id INT NOT NULL,
  reviewee_id INT NOT NULL,
  rating      TINYINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment     TEXT,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_review (rental_id, reviewer_id),
  FOREIGN KEY (rental_id) REFERENCES rentals(id) ON DELETE CASCADE,
  FOREIGN KEY (reviewer_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (reviewee_id) REFERENCES users(id) ON DELETE CASCADE
);

INSERT INTO categories (name) VALUES
  ('Elektronik & Kamera'), ('Camping & Outdoor'), ('Alat Praktikum'),
  ('Perlengkapan Acara'), ('Buku & Alat Tulis'), ('Lainnya');
