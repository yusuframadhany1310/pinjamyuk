// Memperkecil foto di browser sebelum diunggah (foto HP biasanya 3–8 MB).
// Hasil: JPEG dengan sisi terpanjang maksimal `maxSide` piksel, biasanya < 500 KB.
export async function compressImage(file, maxSide = 1280, quality = 0.85) {
  if (!file.type.startsWith('image/')) throw new Error('File harus berupa gambar');
  if (/heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name)) {
    throw new Error('Format HEIC (foto iPhone) belum didukung. Ubah ke JPG dulu, atau atur kamera iPhone ke "Most Compatible".');
  }

  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Foto tidak bisa dibaca, coba file lain'));
      el.src = url;
    });

    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; // latar putih untuk PNG transparan
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    const name = file.name.replace(/\.[^.]+$/, '') + '.jpg';
    return new File([blob], name, { type: 'image/jpeg' });
  } finally {
    URL.revokeObjectURL(url);
  }
}
