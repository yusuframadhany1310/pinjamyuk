const fs = require('fs');
const path = require('path');
const db = require('../config/db');

const ACTIVE_STATUSES = ['disetujui', 'dipinjam'];
const DEPOSIT_TYPES = ['KTP', 'KTM', 'SIM', 'Tanpa jaminan'];

// Jarak (km) dari titik (?, ?) ke lokasi toko pemilik, rumus haversine.
// Parameter: lat, lng, lat
const DISTANCE_SQL = `(6371 * ACOS(LEAST(1,
  COS(RADIANS(?)) * COS(RADIANS(u.latitude)) * COS(RADIANS(u.longitude) - RADIANS(?)) +
  SIN(RADIANS(?)) * SIN(RADIANS(u.latitude)))))`;

// Kolom lokasi yang aman ditampilkan publik: area + koordinat dibulatkan (~100 m), tanpa alamat.
const PUBLIC_OWNER_COLS = `u.name AS owner_name, u.shop_name, u.area,
  ROUND(u.latitude, 3) AS approx_lat, ROUND(u.longitude, 3) AS approx_lng`;

// GET /api/items?q=&category=&area=&min_price=&max_price=&start=&end=&lat=&lng=
exports.list = async (req, res, next) => {
  try {
    const { q, category, area, min_price, max_price, start, end, lat, lng } = req.query;
    const where = ['i.is_active = 1'];
    const params = [];
    const hasCoords = lat && lng && !isNaN(lat) && !isNaN(lng);

    if (q) { where.push('(i.name LIKE ? OR i.description LIKE ?)'); params.push(`%${q}%`, `%${q}%`); }
    if (category) { where.push('i.category_id = ?'); params.push(category); }
    if (area) { where.push('u.area = ?'); params.push(area); }
    if (min_price) { where.push('i.price_per_day >= ?'); params.push(min_price); }
    if (max_price) { where.push('i.price_per_day <= ?'); params.push(max_price); }
    if (start && end) {
      // hanya barang yang tidak sedang disewa pada rentang tanggal tersebut
      where.push(`NOT EXISTS (
        SELECT 1 FROM rentals r WHERE r.item_id = i.id
          AND r.status IN (?) AND r.start_date <= ? AND r.end_date >= ?)`);
      params.push(ACTIVE_STATUSES, end, start);
    }

    const distanceCol = hasCoords ? `, ROUND(${DISTANCE_SQL}, 1) AS distance_km` : '';
    const selectParams = hasCoords ? [lat, lng, lat] : [];

    const [rows] = await db.query(
      `SELECT i.*, c.name AS category_name, ${PUBLIC_OWNER_COLS} ${distanceCol}
         FROM items i
         JOIN categories c ON c.id = i.category_id
         JOIN users u ON u.id = i.owner_id
        WHERE ${where.join(' AND ')}
        ORDER BY ${hasCoords ? 'distance_km IS NULL, distance_km ASC' : 'i.created_at DESC'}`,
      [...selectParams, ...params]
    );
    res.json(rows);
  } catch (err) { next(err); }
};

// GET /api/items/areas -> daftar area yang punya barang aktif (untuk filter)
exports.areas = async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT DISTINCT u.area FROM users u JOIN items i ON i.owner_id = u.id
        WHERE i.is_active = 1 AND u.area IS NOT NULL AND u.area <> '' ORDER BY u.area`
    );
    res.json(rows.map((r) => r.area));
  } catch (err) { next(err); }
};

// GET /api/items/mine
exports.mine = async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT i.*, c.name AS category_name FROM items i
         JOIN categories c ON c.id = i.category_id
        WHERE i.owner_id = ? ORDER BY i.created_at DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) { next(err); }
};

// GET /api/items/:id
exports.detail = async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT i.*, c.name AS category_name, ${PUBLIC_OWNER_COLS},
              (SELECT ROUND(AVG(rating),1) FROM reviews WHERE reviewee_id = u.id) AS owner_rating,
              (u.qris_url IS NOT NULL) AS owner_has_qris
         FROM items i
         JOIN categories c ON c.id = i.category_id
         JOIN users u ON u.id = i.owner_id
        WHERE i.id = ?`,
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ message: 'Barang tidak ditemukan' });
    res.json(rows[0]);
  } catch (err) { next(err); }
};

// GET /api/items/:id/availability -> daftar tanggal yang sudah terpakai
exports.availability = async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT start_date, pickup_time, end_date, return_time, status FROM rentals
        WHERE item_id = ? AND status IN (?) AND end_date >= CURDATE()
        ORDER BY start_date`,
      [req.params.id, ACTIVE_STATUSES]
    );
    res.json(rows);
  } catch (err) { next(err); }
};

// POST /api/items (multipart/form-data, field foto: "photo")
exports.create = async (req, res, next) => {
  try {
    const { name, description, category_id, item_condition, price_per_day, rules, deposit_type } = req.body;
    const extra_hour_price = req.body.extra_hour_price ? Number(req.body.extra_hour_price) : null;
    if (extra_hour_price !== null && !(extra_hour_price >= 0)) {
      return res.status(400).json({ message: 'Harga kelebihan per jam tidak valid' });
    }
    if (!name || !category_id || !price_per_day) {
      return res.status(400).json({ message: 'Nama, kategori, dan harga sewa wajib diisi' });
    }
    if (deposit_type && !DEPOSIT_TYPES.includes(deposit_type)) {
      return res.status(400).json({ message: 'Jenis jaminan tidak valid' });
    }
    if (!(Number(price_per_day) >= 1000)) {
      return res.status(400).json({ message: 'Harga sewa minimal Rp1.000 per 24 jam' });
    }

    // pemilik wajib mengisi lokasi toko dulu, karena penyewa akan datang mengambil barang
    const [[owner]] = await db.query('SELECT area, latitude FROM users WHERE id = ?', [req.user.id]);
    if (!owner?.area || owner.latitude == null) {
      return res.status(400).json({ message: 'Lengkapi lokasi toko di halaman Profil sebelum menambah barang' });
    }

    const photo_url = req.file ? `/uploads/${req.file.filename}` : null;
    const [result] = await db.query(
      `INSERT INTO items (owner_id, category_id, name, description, item_condition, price_per_day, extra_hour_price, rules, deposit_type, photo_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.user.id, category_id, name, description || null, item_condition || 'baik', price_per_day,
        extra_hour_price, rules || null, deposit_type || 'KTP', photo_url]
    );
    res.status(201).json({ id: result.insertId, message: 'Barang berhasil ditambahkan' });
  } catch (err) { next(err); }
};

async function findOwnedItem(itemId, userId) {
  const [rows] = await db.query('SELECT * FROM items WHERE id = ?', [itemId]);
  if (!rows.length) return { error: [404, 'Barang tidak ditemukan'] };
  if (rows[0].owner_id !== userId) return { error: [403, 'Kamu bukan pemilik barang ini'] };
  return { item: rows[0] };
}

// PUT /api/items/:id
exports.update = async (req, res, next) => {
  try {
    const { item, error } = await findOwnedItem(req.params.id, req.user.id);
    if (error) return res.status(error[0]).json({ message: error[1] });

    const b = req.body;
    if (b.deposit_type && !DEPOSIT_TYPES.includes(b.deposit_type)) {
      return res.status(400).json({ message: 'Jenis jaminan tidak valid' });
    }
    if (b.price_per_day !== undefined && !(Number(b.price_per_day) >= 1000)) {
      return res.status(400).json({ message: 'Harga sewa minimal Rp1.000 per 24 jam' });
    }
    // harga kelebihan per jam: '' atau 0 = tidak dipakai (NULL)
    let extra_hour_price = item.extra_hour_price;
    if (b.extra_hour_price !== undefined) {
      extra_hour_price = b.extra_hour_price === '' || Number(b.extra_hour_price) === 0 ? null : Number(b.extra_hour_price);
      if (extra_hour_price !== null && !(extra_hour_price > 0)) {
        return res.status(400).json({ message: 'Harga kelebihan per jam tidak valid' });
      }
    }
    const photo_url = req.file ? `/uploads/${req.file.filename}` : item.photo_url;
    await db.query(
      `UPDATE items SET name=?, description=?, category_id=?, item_condition=?, price_per_day=?, extra_hour_price=?, rules=?,
              deposit_type=?, photo_url=?, is_active=?
        WHERE id = ?`,
      [
        b.name ?? item.name, b.description ?? item.description, b.category_id ?? item.category_id,
        b.item_condition ?? item.item_condition, b.price_per_day ?? item.price_per_day, extra_hour_price,
        b.rules ?? item.rules, b.deposit_type ?? item.deposit_type, photo_url,
        b.is_active ?? item.is_active, item.id,
      ]
    );
    // foto lama dihapus dari folder uploads jika diganti
    if (req.file && item.photo_url && item.photo_url !== photo_url) {
      fs.unlink(path.join(__dirname, '..', '..', item.photo_url), () => {});
    }
    res.json({ message: 'Barang berhasil diperbarui', photo_url });
  } catch (err) { next(err); }
};

// DELETE /api/items/:id
// Barang yang belum pernah disewa dihapus permanen (beserta fotonya).
// Barang yang punya riwayat sewa hanya dinonaktifkan agar riwayat transaksi tetap utuh.
exports.remove = async (req, res, next) => {
  try {
    const { item, error } = await findOwnedItem(req.params.id, req.user.id);
    if (error) return res.status(error[0]).json({ message: error[1] });

    const [[{ running }]] = await db.query(
      "SELECT COUNT(*) AS running FROM rentals WHERE item_id = ? AND status IN ('diajukan','disetujui','dipinjam','dikembalikan')",
      [item.id]
    );
    if (running > 0) {
      return res.status(400).json({ message: 'Barang masih punya transaksi yang berjalan, selesaikan dulu transaksinya' });
    }

    const [[{ total }]] = await db.query('SELECT COUNT(*) AS total FROM rentals WHERE item_id = ?', [item.id]);
    if (total > 0) {
      await db.query('UPDATE items SET is_active = 0 WHERE id = ?', [item.id]);
      return res.json({ deleted: false, message: 'Barang pernah disewa, jadi dinonaktifkan saja agar riwayat transaksi tetap tersimpan' });
    }

    await db.query('DELETE FROM items WHERE id = ?', [item.id]);
    if (item.photo_url) {
      const file = path.join(__dirname, '..', '..', item.photo_url);
      fs.unlink(file, () => {}); // abaikan jika file sudah tidak ada
    }
    res.json({ deleted: true, message: 'Barang dihapus' });
  } catch (err) { next(err); }
};
