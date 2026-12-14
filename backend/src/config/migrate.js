const db = require('./db');

// Menambahkan kolom baru secara otomatis saat server dijalankan,
// supaya database lama tidak perlu di-update manual lewat phpMyAdmin.
const COLUMNS = [
  ['users', 'qris_url', "VARCHAR(255) NULL AFTER longitude"],
  ['rentals', 'payment_status',
    "ENUM('belum_bayar','menunggu_verifikasi','lunas','ditolak') NOT NULL DEFAULT 'belum_bayar' AFTER status"],
  ['rentals', 'payment_method', "ENUM('qris','tunai') NULL AFTER payment_status"],
  ['rentals', 'payment_proof_url', "VARCHAR(255) NULL AFTER payment_method"],
  ['rentals', 'paid_at', "TIMESTAMP NULL AFTER payment_proof_url"],
  ['items', 'extra_hour_price', "DECIMAL(10,2) NULL AFTER price_per_day"], // harga kelebihan per jam
  ['rentals', 'pickup_time', "TIME NULL AFTER start_date"],     // jam pengambilan barang
  ['rentals', 'return_time', "TIME NULL AFTER end_date"],       // jam pengembalian barang
];

module.exports = async function migrate() {
  for (const [table, column, definition] of COLUMNS) {
    const [rows] = await db.query(
      `SELECT 1 FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
      [table, column]
    );
    if (!rows.length) {
      await db.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
      console.log(`[migrasi] kolom ${table}.${column} ditambahkan`);
    }
  }
};
