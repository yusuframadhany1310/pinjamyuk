# Panduan Membuat APK PinjamYuk (Android)

Aplikasi Android PinjamYuk dibuat dengan **Capacitor**: tampilan React di folder `frontend`
dibungkus menjadi aplikasi Android. Backend (Express + MySQL) tetap berjalan di laptop,
lalu aplikasi di HP terhubung ke laptop lewat Wi-Fi yang sama.

## A. Persiapan (sekali saja)

1. Unduh dan pasang **Android Studio**: https://developer.android.com/studio
   - Saat pertama dibuka, pilih **Standard** agar Android SDK ikut terpasang.
2. Di terminal VS Code, pasang paket Capacitor:
   ```powershell
   cd "D:\TUGAS\SEMESTER 5\APP MOBILE\UAS\PinjamYuk\pinjamyuk\frontend"; npm install
   ```
3. Buat proyek Android (sekali saja):
   ```powershell
   npm run apk:siapkan
   ```
   Perintah ini menjalankan `vite build`, membuat folder `android`, lalu menambahkan izin lokasi.

## B. Membuat file APK

1. Setiap kali ada perubahan kode, jalankan:
   ```powershell
   npm run apk:sync
   ```
2. Buka proyek Android:
   ```powershell
   npm run apk:buka
   ```
3. Di Android Studio, tunggu proses **Gradle sync** selesai (pertama kali bisa 5–15 menit).
4. Menu **Build → Build App Bundle(s) / APK(s) → Build APK(s)**.
5. Setelah selesai, klik **locate**. File APK ada di:
   `frontend\android\app\build\outputs\apk\debug\app-debug.apk`
6. Ganti nama menjadi `PinjamYuk.apk`, kirim ke HP (WhatsApp/Drive/kabel), lalu pasang.
   Izinkan "Instal dari sumber tidak dikenal" bila diminta.

## C. Menjalankan aplikasi di HP

1. Di laptop: nyalakan **MySQL** di XAMPP dan jalankan backend (`npm run dev` di folder `backend`).
2. Sambungkan HP dan laptop ke **Wi-Fi yang sama** (atau hotspot HP).
3. Cari IP laptop: buka PowerShell, ketik `ipconfig`, lihat **IPv4 Address** (misal `192.168.1.5`).
4. Buka aplikasi PinjamYuk di HP. Saat pertama dibuka, isi **Alamat server**:
   `http://192.168.1.5:5000` lalu tekan **Simpan & hubungkan**.
   Alamat bisa diubah lagi di halaman Masuk (tulisan "Server: … ubah").
5. Jika muncul jendela **Windows Defender Firewall** saat backend dijalankan, pilih **Allow access**
   (centang Private network). Tanpa ini HP tidak bisa terhubung ke laptop.

## Catatan

- Tampilan memakai Tailwind dari CDN, jadi HP perlu koneksi internet saat aplikasi dibuka.
- Peta (OpenStreetMap) dan pencarian alamat juga membutuhkan internet.
- Fitur "Urutkan dari terdekat" akan meminta izin lokasi di HP.
- Untuk pengujian cepat tanpa APK: jalankan frontend dengan `npm run dev`, lalu buka
  `http://IP-LAPTOP:5173` di browser HP (Wi-Fi yang sama).
