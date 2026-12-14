require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const authRoutes = require('./routes/auth.routes');
const categoryRoutes = require('./routes/category.routes');
const itemRoutes = require('./routes/item.routes');
const rentalRoutes = require('./routes/rental.routes');
const reviewRoutes = require('./routes/review.routes');
const errorHandler = require('./middleware/errorHandler');
const migrate = require('./config/migrate');

const app = express();

// CORS: frontend web (CLIENT_URL), aplikasi Android Capacitor (http://localhost, capacitor://localhost),
// dan alamat jaringan lokal (HP di Wi-Fi yang sama). Token dikirim lewat header, bukan cookie.
const LOCAL_ORIGIN = /^(https?|capacitor):\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/;
app.use(cors({
  origin: (origin, cb) => {
    const allowed = !origin || !process.env.CLIENT_URL || origin === process.env.CLIENT_URL || LOCAL_ORIGIN.test(origin);
    cb(null, allowed);
  },
}));
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/rentals', rentalRoutes);
app.use('/api', reviewRoutes);

app.use((req, res) => res.status(404).json({ message: 'Endpoint tidak ditemukan' }));
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
migrate()
  .catch((err) => console.error('[migrasi] gagal, cek apakah MySQL sudah menyala:', err.message))
  .finally(() => app.listen(PORT, () => {
    console.log(`PinjamYuk API berjalan di http://localhost:${PORT}`);
    // alamat untuk aplikasi Android / HP di Wi-Fi yang sama
    const os = require('os');
    Object.values(os.networkInterfaces()).flat()
      .filter((n) => n && n.family === 'IPv4' && !n.internal)
      .forEach((n) => console.log(`  Dari HP (Wi-Fi sama): http://${n.address}:${PORT}`));
  }));
