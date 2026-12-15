const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');

function signToken(user) {
  return jwt.sign(
    { id: user.id, name: user.name, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
  );
}

exports.register = async (req, res, next) => {
  try {
    const { name, email, password, phone } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Nama, email, dan password wajib diisi' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password minimal 6 karakter' });
    }

    const [exists] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
    if (exists.length) return res.status(409).json({ message: 'Email sudah terdaftar' });

    const hash = await bcrypt.hash(password, 10);
    const [result] = await db.query(
      'INSERT INTO users (name, email, password_hash, phone) VALUES (?, ?, ?, ?)',
      [name, email, hash, phone || null]
    );
    const user = { id: result.insertId, name, email };
    res.status(201).json({ user, token: signToken(user) });
  } catch (err) { next(err); }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
    const user = rows[0];
    if (!user || !(await bcrypt.compare(password || '', user.password_hash))) {
      return res.status(401).json({ message: 'Email atau password salah' });
    }
    const payload = { id: user.id, name: user.name, email: user.email };
    res.json({ user: payload, token: signToken(payload) });
  } catch (err) { next(err); }
};

exports.me = async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT u.id, u.name, u.email, u.phone, u.shop_name, u.area, u.address,
              u.latitude, u.longitude, u.qris_url, u.created_at,
              ROUND(AVG(r.rating), 1) AS avg_rating, COUNT(r.id) AS review_count
         FROM users u LEFT JOIN reviews r ON r.reviewee_id = u.id
        WHERE u.id = ? GROUP BY u.id`,
      [req.user.id]
    );
    res.json(rows[0]);
  } catch (err) { next(err); }
};

// PUT /api/auth/me  -> ubah profil & lokasi toko
exports.updateMe = async (req, res, next) => {
  try {
    const { name, phone, shop_name, area, address, latitude, longitude } = req.body;
    if (!name) return res.status(400).json({ message: 'Nama wajib diisi' });

    const lat = latitude === '' || latitude == null ? null : Number(latitude);
    const lng = longitude === '' || longitude == null ? null : Number(longitude);
    if ((lat !== null && !(lat >= -90 && lat <= 90)) || (lng !== null && !(lng >= -180 && lng <= 180))) {
      return res.status(400).json({ message: 'Koordinat lokasi tidak valid' });
    }

    await db.query(
      `UPDATE users SET name=?, phone=?, shop_name=?, area=?, address=?, latitude=?, longitude=? WHERE id=?`,
      [name, phone || null, shop_name || null, area || null, address || null, lat, lng, req.user.id]
    );
    res.json({ message: 'Profil tersimpan' });
  } catch (err) { next(err); }
};

// POST /api/auth/me/qris  (multipart, field "qris") -> unggah gambar QRIS pemilik
exports.uploadQris = async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'Pilih gambar QRIS terlebih dahulu' });
    const qris_url = `/uploads/${req.file.filename}`;
    await db.query('UPDATE users SET qris_url = ? WHERE id = ?', [qris_url, req.user.id]);
    res.json({ qris_url, message: 'QRIS tersimpan' });
  } catch (err) { next(err); }
};

// Samakan format nomor: 08xx / +628xx / 628xx -> 628xx
const normPhone = (p) => {
  let d = String(p || '').replace(/\D/g, '');
  if (d.startsWith('0')) d = '62' + d.slice(1);
  return d;
};

// PUT /api/auth/password -> ganti kata sandi (wajib login & tahu sandi lama)
exports.changePassword = async (req, res, next) => {
  try {
    const { old_password, new_password } = req.body;
    if (!old_password || !new_password) {
      return res.status(400).json({ message: 'Kata sandi lama dan baru wajib diisi' });
    }
    if (new_password.length < 6) {
      return res.status(400).json({ message: 'Kata sandi baru minimal 6 karakter' });
    }
    const [rows] = await db.query('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
    if (!rows.length || !(await bcrypt.compare(old_password, rows[0].password_hash))) {
      // 400, bukan 401, supaya pengguna tidak otomatis dikeluarkan dari sesi
      return res.status(400).json({ message: 'Kata sandi lama salah' });
    }
    if (await bcrypt.compare(new_password, rows[0].password_hash)) {
      return res.status(400).json({ message: 'Kata sandi baru tidak boleh sama dengan yang lama' });
    }
    const hash = await bcrypt.hash(new_password, 10);
    await db.query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, req.user.id]);
    res.json({ message: 'Kata sandi berhasil diganti' });
  } catch (err) { next(err); }
};

// POST /api/auth/forgot-password -> lupa kata sandi
// Verifikasi: email + nomor WhatsApp yang terdaftar harus cocok, lalu sandi baru disimpan.
exports.forgotPassword = async (req, res, next) => {
  try {
    const { email, phone, new_password } = req.body;
    if (!email || !phone || !new_password) {
      return res.status(400).json({ message: 'Email, nomor WhatsApp, dan kata sandi baru wajib diisi' });
    }
    if (new_password.length < 6) {
      return res.status(400).json({ message: 'Kata sandi baru minimal 6 karakter' });
    }
    const [rows] = await db.query('SELECT id, phone FROM users WHERE email = ?', [email.trim()]);
    const user = rows[0];
    // pesan sama untuk email tidak terdaftar maupun nomor salah, agar tidak membocorkan data akun
    if (!user || !user.phone || normPhone(user.phone) !== normPhone(phone)) {
      return res.status(400).json({ message: 'Email dan nomor WhatsApp tidak cocok dengan akun mana pun' });
    }
    const hash = await bcrypt.hash(new_password, 10);
    await db.query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, user.id]);
    res.json({ message: 'Kata sandi berhasil diatur ulang. Silakan masuk.' });
  } catch (err) { next(err); }
};
