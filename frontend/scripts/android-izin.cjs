// Menambahkan izin Android yang dibutuhkan PinjamYuk ke AndroidManifest.xml
// (lokasi untuk "Urutkan dari terdekat" & menandai lokasi toko). Aman dijalankan berulang.
const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '..', 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
if (!fs.existsSync(file)) {
  console.error('AndroidManifest.xml belum ada. Jalankan "npm run apk:siapkan" terlebih dahulu.');
  process.exit(1);
}

const izin = [
  'android.permission.INTERNET',
  'android.permission.ACCESS_COARSE_LOCATION',
  'android.permission.ACCESS_FINE_LOCATION',
];

let xml = fs.readFileSync(file, 'utf8');
const tambah = izin.filter((p) => !xml.includes(`"${p}"`));
if (tambah.length) {
  const baris = tambah.map((p) => `    <uses-permission android:name="${p}" />`).join('\n');
  xml = xml.replace(/<\/manifest>\s*$/, `${baris}\n</manifest>\n`);
}
// izinkan koneksi http ke server di jaringan lokal (IP laptop)
if (!xml.includes('usesCleartextTraffic')) {
  xml = xml.replace('<application', '<application\n        android:usesCleartextTraffic="true"');
}
fs.writeFileSync(file, xml);
console.log(tambah.length ? `Izin ditambahkan: ${tambah.join(', ')}` : 'Izin Android sudah lengkap.');
