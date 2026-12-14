const multer = require('multer');

// Penanganan error terpusat
module.exports = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    const message = err.code === 'LIMIT_FILE_SIZE' ? 'Ukuran foto maksimal 5 MB' : `Gagal mengunggah foto (${err.code})`;
    return res.status(400).json({ message });
  }
  console.error(err);
  const status = err.status || 500;
  res.status(status).json({ message: status === 500 ? 'Terjadi kesalahan pada server' : err.message });
};

// Helper untuk melempar error dengan status HTTP
module.exports.httpError = (status, message) => Object.assign(new Error(message), { status });
