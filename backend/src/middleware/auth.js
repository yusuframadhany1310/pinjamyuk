const jwt = require('jsonwebtoken');

// Wajib login: menolak request tanpa token yang valid
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: 'Token tidak ada, silakan login' });

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET); // { id, name, email }
    next();
  } catch {
    return res.status(401).json({ message: 'Token tidak valid atau kedaluwarsa' });
  }
}

module.exports = { requireAuth };
