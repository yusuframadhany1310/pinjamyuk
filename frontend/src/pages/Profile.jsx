import { useEffect, useState } from 'react';
import api, { errMsg } from '../api/client';
import MapView from '../components/MapView';
import { useAuth } from '../context/AuthContext';
import { compressImage } from '../utils/image';
import { photo } from '../api/client';
import ChangePassword from '../components/ChangePassword';

export default function Profile() {
  const { updateUser } = useAuth();
  const [form, setForm] = useState(null);
  const [search, setSearch] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [qris, setQris] = useState('');        // url QRIS tersimpan
  const [qrisFile, setQrisFile] = useState(null);
  const [qrisMsg, setQrisMsg] = useState(null);

  useEffect(() => {
    api.get('/auth/me').then(({ data }) => { setQris(data.qris_url || ''); setForm({
      name: data.name || '', phone: data.phone || '', shop_name: data.shop_name || '',
      area: data.area || '', address: data.address || '',
      latitude: data.latitude ?? '', longitude: data.longitude ?? '',
    }); });
  }, []);

  if (!form) return <p>Memuat...</p>;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const setPoint = (lat, lng) => setForm((f) => ({ ...f, latitude: lat.toFixed(7), longitude: lng.toFixed(7) }));

  const useMyLocation = () => {
    if (!navigator.geolocation) return setMsg({ ok: false, text: 'Browser tidak mendukung lokasi' });
    navigator.geolocation.getCurrentPosition(
      (pos) => setPoint(pos.coords.latitude, pos.coords.longitude),
      () => setMsg({ ok: false, text: 'Izin lokasi ditolak. Klik titik di peta secara manual.' })
    );
  };

  // Cari alamat lewat API Nominatim (OpenStreetMap)
  const searchAddress = async () => {
    if (!search.trim()) return;
    setBusy(true);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=id&q=${encodeURIComponent(search)}`;
      const results = await (await fetch(url)).json();
      if (!results.length) setMsg({ ok: false, text: 'Alamat tidak ditemukan, coba kata kunci lain' });
      else {
        setPoint(Number(results[0].lat), Number(results[0].lon));
        setMsg(null);
      }
    } catch { setMsg({ ok: false, text: 'Gagal mencari alamat' }); }
    finally { setBusy(false); }
  };

  const pickQris = async (e) => {
    const f = e.target.files[0];
    setQrisMsg(null);
    if (!f) return;
    try { setQrisFile(await compressImage(f, 1600, 0.95)); }
    catch (err) { setQrisMsg({ ok: false, text: err.message }); }
  };

  const saveQris = async () => {
    if (!qrisFile) return setQrisMsg({ ok: false, text: 'Pilih gambar QRIS dulu' });
    const fd = new FormData();
    fd.append('qris', qrisFile);
    try {
      const { data } = await api.post('/auth/me/qris', fd);
      setQris(data.qris_url); setQrisFile(null);
      setQrisMsg({ ok: true, text: data.message });
    } catch (err) { setQrisMsg({ ok: false, text: errMsg(err) }); }
  };

  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.put('/auth/me', form);
      updateUser({ name: form.name });
      setMsg({ ok: true, text: 'Profil dan lokasi toko tersimpan' });
    } catch (err) { setMsg({ ok: false, text: errMsg(err) }); }
  };

  return (
    <form onSubmit={submit} className="grid gap-6 md:grid-cols-2">
      <div className="card space-y-3">
        <h1 className="text-xl font-bold">Profil & Lokasi Toko</h1>
        <p className="text-sm text-slate-500">
          Penyewa akan datang ke lokasi ini untuk mengambil barang dan menitipkan jaminan.
          Publik hanya melihat <b>area</b> dan perkiraan lokasi. Alamat lengkap dan nomor WA
          baru terlihat oleh penyewa setelah pesanannya kamu terima atau dibayar lewat QRIS.
        </p>
        <label className="block text-sm">Nama<input className="input" required value={form.name} onChange={set('name')} /></label>
        <label className="block text-sm">No. WhatsApp<input className="input" placeholder="08xxxxxxxxxx" value={form.phone} onChange={set('phone')} /></label>
        <label className="block text-sm">Nama toko/lapak (opsional)<input className="input" placeholder="mis. Rental Kamera Andi" value={form.shop_name} onChange={set('shop_name')} /></label>
        <label className="block text-sm">Area / kecamatan *<input className="input" placeholder="mis. Lidah Wetan, Surabaya" value={form.area} onChange={set('area')} /></label>
        <label className="block text-sm">Alamat lengkap *<textarea className="input" placeholder="Jalan, nomor rumah/kos, patokan" value={form.address} onChange={set('address')} /></label>
        {msg && <p className={`text-sm ${msg.ok ? 'text-emerald-600' : 'text-red-600'}`}>{msg.text}</p>}
        <button className="btn w-full">Simpan</button>

        <div className="space-y-2 border-t pt-4">
          <h2 className="font-semibold">QRIS untuk pembayaran</h2>
          <p className="text-sm text-slate-500">
            Unggah gambar QRIS milikmu (dari GoPay, OVO, DANA, ShopeePay, atau m-banking). Penyewa yang memilih
            QRIS langsung membayar ke QRIS ini saat memesan, lalu mengirim bukti transfer.
          </p>
          {(qrisFile || qris) && (
            <img src={qrisFile ? URL.createObjectURL(qrisFile) : photo(qris)} alt="QRIS"
              className="w-48 rounded-lg border bg-white object-contain" />
          )}
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={pickQris}
            className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-2 file:text-emerald-700" />
          {qrisMsg && <p className={`text-sm ${qrisMsg.ok ? 'text-emerald-600' : 'text-red-600'}`}>{qrisMsg.text}</p>}
          <button type="button" className="btn-outline" onClick={saveQris}>{qris ? 'Ganti QRIS' : 'Simpan QRIS'}</button>
        </div>

        <ChangePassword />
      </div>

      <div className="card space-y-3">
        <h2 className="font-semibold">Titik lokasi di peta *</h2>
        <div className="flex gap-2">
          <input className="input" placeholder="Cari alamat, mis. UNESA Lidah Wetan" value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); searchAddress(); } }} />
          <button type="button" className="btn-outline whitespace-nowrap" onClick={searchAddress} disabled={busy}>Cari</button>
        </div>
        <button type="button" className="btn-outline" onClick={useMyLocation}>📍 Gunakan lokasi saya sekarang</button>
        <MapView lat={form.latitude} lng={form.longitude} height={340} onPick={setPoint} />
        <p className="text-xs text-slate-500">
          Klik peta untuk memindahkan titik.{' '}
          {form.latitude ? `Koordinat: ${Number(form.latitude).toFixed(5)}, ${Number(form.longitude).toFixed(5)}` : 'Belum ada titik.'}
        </p>
      </div>
    </form>
  );
}
