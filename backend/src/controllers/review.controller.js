const db = require('../config/db');

// POST /api/reviews  { rental_id, rating, comment }
// Penyewa menilai pemilik, pemilik menilai penyewa. Hanya untuk transaksi berstatus "selesai".
exports.create = async (req, res, next) => {
  try {
    const { rental_id, rating, comment } = req.body;
    const r = Number(rating);
    if (!rental_id || !(r >= 1 && r <= 5)) {
      return res.status(400).json({ message: 'rental_id dan rating 1-5 wajib diisi' });
    }

    const [rows] = await db.query(
      `SELECT r.*, i.owner_id FROM rentals r JOIN items i ON i.id = r.item_id WHERE r.id = ?`,
      [rental_id]
    );
    const rental = rows[0];
    if (!rental) return res.status(404).json({ message: 'Transaksi tidak ditemukan' });
    if (rental.status !== 'selesai') return res.status(400).json({ message: 'Ulasan hanya untuk transaksi yang selesai' });

    let reviewee;
    if (req.user.id === rental.renter_id) reviewee = rental.owner_id;
    else if (req.user.id === rental.owner_id) reviewee = rental.renter_id;
    else return res.status(403).json({ message: 'Bukan transaksi milikmu' });

    await db.query(
      'INSERT INTO reviews (rental_id, reviewer_id, reviewee_id, rating, comment) VALUES (?, ?, ?, ?, ?)',
      [rental_id, req.user.id, reviewee, r, comment || null]
    );
    res.status(201).json({ message: 'Ulasan tersimpan' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Kamu sudah memberi ulasan untuk transaksi ini' });
    next(err);
  }
};

// GET /api/users/:id/reviews[?as=owner]
// as=owner -> hanya ulasan dari pembeli untuk toko ini (beserta nama barang yang disewa)
exports.forUser = async (req, res, next) => {
  try {
    const asOwner = req.query.as === 'owner';
    const [rows] = await db.query(
      `SELECT rv.id, rv.rating, rv.comment, rv.created_at, u.name AS reviewer_name,
              i.id AS item_id, i.name AS item_name
         FROM reviews rv
         JOIN users u ON u.id = rv.reviewer_id
         JOIN rentals r ON r.id = rv.rental_id
         JOIN items i ON i.id = r.item_id
        WHERE rv.reviewee_id = ? ${asOwner ? 'AND i.owner_id = rv.reviewee_id' : ''}
        ORDER BY rv.created_at DESC`,
      [req.params.id]
    );
    res.json(rows);
  } catch (err) { next(err); }
};
