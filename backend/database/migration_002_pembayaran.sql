-- Migrasi 002: pembayaran QRIS
-- Catatan: backend menjalankan migrasi ini otomatis saat start (src/config/migrate.js).
USE pinjamyuk;

ALTER TABLE users
  ADD COLUMN qris_url VARCHAR(255) NULL AFTER longitude;

ALTER TABLE rentals
  ADD COLUMN payment_status ENUM('belum_bayar','menunggu_verifikasi','lunas','ditolak') NOT NULL DEFAULT 'belum_bayar' AFTER status,
  ADD COLUMN payment_method ENUM('qris','tunai') NULL AFTER payment_status,
  ADD COLUMN payment_proof_url VARCHAR(255) NULL AFTER payment_method,
  ADD COLUMN paid_at TIMESTAMP NULL AFTER payment_proof_url;
