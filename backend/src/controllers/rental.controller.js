const db = require('../config/db');

const ACTIVE_STATUSES = ['disetujui', 'dipinjam'];

// Aturan perubahan status: status_sekarang -> { status_baru: siapa_yang_boleh }
const TRANSITIONS = {
  diajukan:     { disetujui: 'owner', ditolak: 'owner', dibatalkan: 'renter' },
  disetujui:    { dipinjam: 'owner', dibatalkan: 'renter' },
  dipinjam:     { dikembalikan: 'renter', selesai: 'owner' },   // toko bisa langsung konfirmasi barang kembali
  dikembalikan: { selesai: 'owner' },
};

// Waktu mulai & selesai sewa dalam SQL (data lama tanpa jam dianggap 00:00 s.d. 23:59)
const START_SQL = "TIMESTAMP(start_date, COALESCE(pickup_time, '00:00:00'))";
const END_SQL = "TIMESTAMP(end_date, COALESCE(return_time, '23:59:59'))";

const HOUR = 3600000;
const pad = (n) => String(n).padStart(2, '0');
const toSqlDateTime = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
const isTime = (t) => /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(t || '');

// Harga per 24 jam + kelebihan per jam (jika pemilik mengatur harga per jam).
// - Tanpa harga per jam: dibulatkan ke atas per 24 jam (28 jam = 2 x 24 jam).
// - Dengan harga per jam: 28 jam = 1 x 24 jam + 4 jam x harga per jam,
//   tetapi biaya kelebihan tidak pernah melebihi harga 24 jam (jika lebih, dihitung +1 x 24 jam).
// - Minimal selalu 1 x 24 jam.
function billing(startAt, endAt, pricePer24h, extraHourPrice) {
  const price = Number(pricePer24h);
  const extra = Number(extraHourPrice) || 0;
  const hours = (endAt - startAt) / HOUR;
  if (!extra) {
    const units = Math.max(1, Math.ceil(hours / 24 - 1e-9));
    return { hours, units, extra_hours: 0, extra_cost: 0, total: units * price };
  }
  let units = Math.max(1, Math.floor(hours / 24 + 1e-9));
  let extraHours = Math.max(0, Math.ceil(hours - units * 24 - 1e-9));
  let extraCost = extraHours * extra;
  if (extraCost >= price) { units += 1; extraHours = 0; extraCost = 0; }
  return { hours, units, extra_hours: extraHours, extra_cost: extraCost, total: units * price + extraCost };
}

async function hasOverlap(conn, itemId, startDT, endDT, excludeId = 0) {
  const [rows] = await conn.query(
    `SELECT id FROM rentals
      WHERE item_id = ? AND id <> ? AND status IN (?)
        AND ${START_SQL} < ? AND ${END_SQL} > ? LIMIT 1`,
    [itemId, excludeId, ACTIVE_STATUSES, endDT, startDT]
  );
  return rows.length > 0;
}

// POST /api/rentals  { item_id, start_date, pickup_time, end_date, return_time, note }
exports.create = async (req, res, next) => {
  const { item_id, start_date, end_date, pickup_time, return_time, note } = req.body;
  const payment_method = req.body.payment_method === 'qris' ? 'qris' : 'tunai';
  if (!item_id || !start_date || !end_date) {
    return res.status(400).json({ message: 'Barang dan tanggal sewa wajib diisi' });
  }
  if (!isTime(pickup_time) || !isTime(return_time)) {
    return res.status(400).json({ message: 'Jam pengambilan dan jam pengembalian wajib diisi' });
  }
  const startAt = new Date(`${start_date}T${pickup_time.slice(0, 5)}:00`);
  const endAt = new Date(`${end_date}T${return_time.slice(0, 5)}:00`);
  if (isNaN(startAt) || isNaN(endAt)) return res.status(400).json({ message: 'Format tanggal atau jam tidak valid' });
  if (startAt < Date.now() - 10 * 60000) return res.status(400).json({ message: 'Waktu pengambilan tidak boleh di masa lalu' });
  if (endAt <= startAt) return res.status(400).json({ message: 'Waktu pengembalian harus setelah waktu pengambilan' });
  const startDT = toSqlDateTime(startAt), endDT = toSqlDateTime(endAt);

  try {
    const [items] = await db.query('SELECT * FROM items WHERE id = ? AND is_active = 1', [item_id]);
    const item = items[0];
    if (!item) return res.status(404).json({ message: 'Barang tidak ditemukan' });
    if (item.owner_id === req.user.id) return res.status(400).json({ message: 'Tidak bisa menyewa barang sendiri' });
    if (payment_method === 'qris') {
      const [own] = await db.query('SELECT qris_url FROM users WHERE id = ?', [item.owner_id]);
      if (!own[0]?.qris_url) return res.status(400).json({ message: 'Pemilik belum memasang QRIS, pilih bayar di tempat' });
    }

    if (await hasOverlap(db, item_id, startDT, endDT)) {
      return res.status(409).json({ message: 'Barang sudah disewa pada waktu tersebut' });
    }

    // cegah pengajuan ganda dari penyewa yang sama untuk waktu yang bertabrakan
    const [dup] = await db.query(
      `SELECT id FROM rentals WHERE item_id = ? AND renter_id = ? AND status = 'diajukan'
          AND ${START_SQL} < ? AND ${END_SQL} > ? LIMIT 1`,
      [item_id, req.user.id, endDT, startDT]
    );
    if (dup.length) {
      return res.status(409).json({ message: 'Kamu sudah mengajukan sewa barang ini untuk waktu tersebut, tunggu persetujuan pemilik', rental_id: dup[0].id });
    }

    const bill = billing(startAt, endAt, item.price_per_day, item.extra_hour_price);
    const total = bill.total;
    const [result] = await db.query(
      `INSERT INTO rentals (item_id, renter_id, start_date, pickup_time, end_date, return_time, total_price, note, payment_method)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [item_id, req.user.id, start_date, pickup_time.slice(0, 5), end_date, return_time.slice(0, 5), total, note || null, payment_method]
    );
    res.status(201).json({ id: result.insertId, ...bill, total_price: total, payment_method, message: 'Pengajuan sewa terkirim' });
  } catch (err) { next(err); }
};

// GET /api/rentals/me?role=renter|owner
// Alamat lengkap, titik peta, dan nomor WA baru dibuka setelah pengajuan disetujui,
// karena penyewa akan datang ke lokasi pemilik dan menitipkan jaminan (mis. KTP).
const OPEN = "r.status IN ('disetujui','dipinjam','dikembalikan')";
// lokasi toko & WA dibagikan otomatis begitu pembayaran QRIS tercatat lunas
const SHARE = `(${OPEN} OR (r.status = 'diajukan' AND r.payment_method = 'qris' AND r.payment_status = 'lunas'))`;
const RENTAL_SELECT = `SELECT r.*, i.name AS item_name, i.photo_url, i.owner_id, i.deposit_type,
              i.price_per_day, i.extra_hour_price,
              o.name AS owner_name, o.shop_name, o.area, p.name AS renter_name,
              ${SHARE} AS contact_open,
              CASE WHEN ${SHARE} THEN o.address   END AS owner_address,
              CASE WHEN ${SHARE} THEN o.latitude  END AS owner_lat,
              CASE WHEN ${SHARE} THEN o.longitude END AS owner_lng,
              CASE WHEN ${SHARE} THEN o.phone     END AS owner_phone,
              CASE WHEN ${OPEN} OR (r.status = 'diajukan' AND r.payment_method = 'qris') THEN o.qris_url END AS owner_qris,
              CASE WHEN ${OPEN} OR r.status = 'diajukan' THEN p.phone END AS renter_phone,
              (r.status = 'dipinjam' AND TIMESTAMP(r.end_date, COALESCE(r.return_time, '23:59:59')) <= NOW() + INTERVAL 1 DAY) AS due_soon
         FROM rentals r
         JOIN items i ON i.id = r.item_id
         JOIN users o ON o.id = i.owner_id
         JOIN users p ON p.id = r.renter_id`;

exports.mine = async (req, res, next) => {
  try {
    const asOwner = req.query.role === 'owner';
    const [rows] = await db.query(
      `${RENTAL_SELECT}
        WHERE ${asOwner ? 'i.owner_id' : 'r.renter_id'} = ?
        ORDER BY r.created_at DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) { next(err); }
};

// GET /api/rentals/:id  -> detail satu pesanan (hanya penyewa atau pemilik barang)
exports.detail = async (req, res, next) => {
  try {
    const [rows] = await db.query(`${RENTAL_SELECT} WHERE r.id = ?`, [req.params.id]);
    const r = rows[0];
    if (!r) return res.status(404).json({ message: 'Pesanan tidak ditemukan' });
    const role = r.renter_id === req.user.id ? 'renter' : r.owner_id === req.user.id ? 'owner' : null;
    if (!role) return res.status(403).json({ message: 'Bukan pesanan milikmu' });
    const [rev] = await db.query('SELECT id FROM reviews WHERE rental_id = ? AND reviewer_id = ?', [r.id, req.user.id]);
    res.json({ ...r, role, reviewed: rev.length > 0 });
  } catch (err) { next(err); }
};

// PATCH /api/rentals/:id/status  { status }
exports.updateStatus = async (req, res, next) => {
  const { status } = req.body;
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query(
      `SELECT r.*, i.owner_id FROM rentals r JOIN items i ON i.id = r.item_id
        WHERE r.id = ? FOR UPDATE`,
      [req.params.id]
    );
    const rental = rows[0];
    if (!rental) { await conn.rollback(); return res.status(404).json({ message: 'Transaksi tidak ditemukan' }); }

    const role = rental.owner_id === req.user.id ? 'owner' : rental.renter_id === req.user.id ? 'renter' : null;
    const allowedRole = TRANSITIONS[rental.status]?.[status];
    if (!role) { await conn.rollback(); return res.status(403).json({ message: 'Bukan transaksi milikmu' }); }
    if (!allowedRole || allowedRole !== role) {
      await conn.rollback();
      return res.status(400).json({ message: `Status tidak bisa diubah dari "${rental.status}" ke "${status}"` });
    }

    // barang hanya boleh diserahkan setelah pembayaran lunas (QRIS terverifikasi atau tunai)
    // bayar di tempat: uang tunai diterima bersamaan dengan serah terima barang
    const cashOnHandover = status === 'dipinjam' && rental.payment_method !== 'qris' && rental.payment_status !== 'lunas';
    if (status === 'dipinjam' && rental.payment_status !== 'lunas' && !cashOnHandover) {
      await conn.rollback();
      return res.status(400).json({ message: 'Pembayaran belum lunas. Verifikasi bukti QRIS atau tandai bayar tunai terlebih dahulu' });
    }

    // cek ulang bentrok saat pemilik menyetujui
    if (status === 'disetujui' &&
        await hasOverlap(conn, rental.item_id,
          `${rental.start_date} ${rental.pickup_time || '00:00:00'}`,
          `${rental.end_date} ${rental.return_time || '23:59:59'}`, rental.id)) {
      await conn.rollback();
      return res.status(409).json({ message: 'Waktu sewa bentrok dengan sewa lain yang sudah disetujui' });
    }

    await conn.query('UPDATE rentals SET status = ? WHERE id = ?', [status, rental.id]);
    if (cashOnHandover) {
      await conn.query("UPDATE rentals SET payment_status = 'lunas', payment_method = 'tunai', paid_at = NOW() WHERE id = ?", [rental.id]);
    }
    await conn.commit();
    res.json({ message: `Status diubah menjadi ${status}` });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
};

async function findRentalFor(id, userId) {
  const [rows] = await db.query(
    `SELECT r.*, i.owner_id FROM rentals r JOIN items i ON i.id = r.item_id WHERE r.id = ?`, [id]
  );
  const rental = rows[0];
  if (!rental) return { error: [404, 'Transaksi tidak ditemukan'] };
  const role = rental.owner_id === userId ? 'owner' : rental.renter_id === userId ? 'renter' : null;
  if (!role) return { error: [403, 'Bukan transaksi milikmu'] };
  return { rental, role };
}

// POST /api/rentals/:id/payment  (multipart, field "proof") -> penyewa mengirim bukti bayar QRIS
exports.uploadProof = async (req, res, next) => {
  try {
    const { rental, role, error } = await findRentalFor(req.params.id, req.user.id);
    if (error) return res.status(error[0]).json({ message: error[1] });
    if (role !== 'renter') return res.status(403).json({ message: 'Hanya penyewa yang mengirim bukti pembayaran' });
    if (!['diajukan', 'disetujui'].includes(rental.status)) {
      return res.status(400).json({ message: 'Pembayaran hanya bisa dilakukan sebelum barang diambil' });
    }
    if (!['belum_bayar', 'ditolak'].includes(rental.payment_status)) {
      return res.status(400).json({ message: 'Bukti pembayaran sudah dikirim' });
    }
    if (!req.file) return res.status(400).json({ message: 'Pilih foto bukti pembayaran terlebih dahulu' });

    await db.query(
      `UPDATE rentals SET payment_status = 'lunas', payment_method = 'qris',
              payment_proof_url = ?, paid_at = NOW() WHERE id = ?`,
      [`/uploads/${req.file.filename}`, rental.id]
    );
    // langsung tercatat sudah dibayar; pemilik tetap bisa menolak bila buktinya tidak sesuai
    res.json({ message: 'Bukti pembayaran terkirim, pesanan tercatat sudah dibayar' });
  } catch (err) { next(err); }
};

// PATCH /api/rentals/:id/payment  { action: 'terima' | 'tolak' | 'tunai' } -> pemilik memverifikasi
exports.verifyPayment = async (req, res, next) => {
  try {
    const { action } = req.body;
    const { rental, role, error } = await findRentalFor(req.params.id, req.user.id);
    if (error) return res.status(error[0]).json({ message: error[1] });
    if (role !== 'owner') return res.status(403).json({ message: 'Hanya pemilik yang memverifikasi pembayaran' });
    if (!['diajukan', 'disetujui'].includes(rental.status)) return res.status(400).json({ message: 'Pembayaran tidak bisa diubah setelah barang diserahkan' });

    if (action === 'terima' || action === 'tolak') {
      const hasProof = rental.payment_status === 'menunggu_verifikasi' || (rental.payment_status === 'lunas' && rental.payment_proof_url);
      if (!hasProof) {
        return res.status(400).json({ message: 'Belum ada bukti pembayaran yang perlu diperiksa' });
      }
      const next = action === 'terima' ? 'lunas' : 'ditolak';
      await db.query('UPDATE rentals SET payment_status = ? WHERE id = ?', [next, rental.id]);
      return res.json({ message: action === 'terima' ? 'Pembayaran diterima, status lunas' : 'Bukti pembayaran ditolak, penyewa diminta mengirim ulang' });
    }
    if (action === 'tunai') {
      if (rental.payment_status === 'lunas') return res.status(400).json({ message: 'Pembayaran sudah lunas' });
      await db.query(
        "UPDATE rentals SET payment_status = 'lunas', payment_method = 'tunai', paid_at = NOW() WHERE id = ?",
        [rental.id]
      );
      return res.json({ message: 'Ditandai lunas (bayar tunai)' });
    }
    res.status(400).json({ message: 'Aksi tidak dikenal' });
  } catch (err) { next(err); }
};
