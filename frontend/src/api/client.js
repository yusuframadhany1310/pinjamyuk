import axios from 'axios';

// Alamat server API:
// 1) diatur dari aplikasi (APK Android, disimpan di perangkat),
// 2) VITE_API_URL saat build,
// 3) kosong = alamat yang sama dengan halaman (lewat proxy Vite di laptop).
export const isNative = !!window.Capacitor?.isNativePlatform?.();
export const SERVER_KEY = 'pinjamyuk_server';
// saat pengembangan (npm run dev) selalu lewat proxy; di APK hanya memakai alamat yang diatur di aplikasi
const buildUrl = import.meta.env.DEV || isNative ? '' : import.meta.env.VITE_API_URL;
export const API_URL = (localStorage.getItem(SERVER_KEY) || buildUrl || '').replace(/\/+$/, '');
export const needsServer = isNative && !API_URL;

// simpan alamat server lalu muat ulang aplikasi
export const setServer = (url) => {
  localStorage.setItem(SERVER_KEY, url.trim().replace(/\/+$/, ''));
  window.location.reload();
};

const api = axios.create({ baseURL: `${API_URL}/api` });

// sisipkan token JWT di setiap request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Sesi login habis (token JWT kedaluwarsa/tidak valid): hapus sesi lalu arahkan ke halaman Masuk
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const isAuthForm = /\/auth\/(login|register|forgot-password|password)$/.test(err.config?.url || '');
    if (err.response?.status === 401 && !isAuthForm && localStorage.getItem('token')) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login?sesi=habis';
      return new Promise(() => {}); // hentikan proses sampai halaman berpindah
    }
    return Promise.reject(err);
  }
);

export const errMsg = (err) => err.response?.data?.message || 'Terjadi kesalahan';
export const rupiah = (n) => 'Rp' + Number(n).toLocaleString('id-ID');
export const photo = (url) => (url ? `${API_URL}${url}` : 'https://placehold.co/400x300?text=PinjamYuk');

export default api;

// Tautan Google Maps & WhatsApp
export const gmaps = (lat, lng) => `https://www.google.com/maps?q=${lat},${lng}`;
export const waLink = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '');
  return `https://wa.me/${digits.startsWith('0') ? '62' + digits.slice(1) : digits}`;
};

// "2026-12-14" + "10:00:00" -> "14 Des 2026, 10.00" (jam kosong = data lama tanpa jam)
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const waktu = (date, time) => {
  if (!date) return '-';
  const [y, m, d] = String(date).slice(0, 10).split('-');
  const tgl = `${Number(d)} ${BULAN[Number(m) - 1]} ${y}`;
  return time ? `${tgl}, ${String(time).slice(0, 5).replace(':', '.')}` : tgl;
};

// Hitungan sewa: per 24 jam + kelebihan per jam (sama dengan aturan di backend)
export const hitungSewa = (startDate, startTime, endDate, endTime, harga, hargaPerJam) => {
  if (!startDate || !startTime || !endDate || !endTime) return null;
  const hours = (new Date(`${endDate}T${endTime}`) - new Date(`${startDate}T${startTime}`)) / 3600000;
  if (!(hours > 0)) return { hours, units: 0, extraHours: 0, extraCost: 0, total: 0, invalid: true };
  const price = Number(harga), extra = Number(hargaPerJam) || 0;
  if (!extra) {
    const units = Math.max(1, Math.ceil(hours / 24 - 1e-9));
    return { hours, units, extraHours: 0, extraCost: 0, total: units * price };
  }
  let units = Math.max(1, Math.floor(hours / 24 + 1e-9));
  let extraHours = Math.max(0, Math.ceil(hours - units * 24 - 1e-9));
  let extraCost = extraHours * extra;
  if (extraCost >= price) { units += 1; extraHours = 0; extraCost = 0; }
  return { hours, units, extraHours, extraCost, total: units * price + extraCost };
};
