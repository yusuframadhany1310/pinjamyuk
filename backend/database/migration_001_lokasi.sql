-- Migrasi 001: lokasi toko pemilik + jenis jaminan barang
-- Jalankan sekali pada database yang sudah ada (schema.sql terbaru sudah memuat kolom ini).
USE pinjamyuk;

ALTER TABLE users
  ADD COLUMN shop_name VARCHAR(100) NULL AFTER phone,
  ADD COLUMN area      VARCHAR(100) NULL AFTER shop_name,
  ADD COLUMN address   VARCHAR(255) NULL AFTER area,
  ADD COLUMN latitude  DECIMAL(10,7) NULL AFTER address,
  ADD COLUMN longitude DECIMAL(10,7) NULL AFTER latitude;

ALTER TABLE items
  ADD COLUMN deposit_type ENUM('KTP','KTM','SIM','Tanpa jaminan') NOT NULL DEFAULT 'KTP' AFTER rules;
