import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg, photo, rupiah } from '../api/client';
import { compressImage } from '../utils/image';

const empty = { name: '', category_id: '', item_condition: 'baik', price_per_day: '', extra_hour_price: '', deposit_type: 'KTP', description: '', rules: '' };

export default function MyItems() {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(empty);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [fileKey, setFileKey] = useState(0); // untuk mengosongkan input file setelah simpan
  const [photoErr, setPhotoErr] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [hasLocation, setHasLocation] = useState(true);

  const load = () => api.get('/items/mine').then((r) => setItems(r.data));
  useEffect(() => {
    load();
    api.get('/categories').then((r) => setCategories(r.data));
    api.get('/auth/me').then((r) => setHasLocation(Boolean(r.data.area && r.data.latitude != null)));
  }, []);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const pickPhoto = async (e) => {
    const picked = e.target.files[0];
    setPhotoErr('');
    if (!picked) { setFile(null); setPreview(''); return; }
    try {
      const small = await compressImage(picked);
      setFile(small);
      setPreview(URL.createObjectURL(small));
    } catch (err) {
      setFile(null); setPreview(''); setFileKey((k) => k + 1);
      setPhotoErr(err.message);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => fd.append(k, v));
    if (file) fd.append('photo', file);
    setSaving(true);
    try {
      await api.post('/items', fd);
      setForm(empty); setFile(null); setPreview(''); setFileKey((k) => k + 1);
      setMsg('Barang ditambahkan'); load();
    } catch (err) { setMsg(errMsg(err)); }
    finally { setSaving(false); }
  };

  const setActive = async (it, active) => {
    try {
      await api.put(`/items/${it.id}`, { is_active: active ? 1 : 0 });
      setMsg(active ? `${it.name} aktif lagi` : `${it.name} dinonaktifkan`); load();
    } catch (err) { setMsg(errMsg(err)); }
  };

  // ubah harga & foto langsung di kartu barang (tanpa kotak dialog browser)
  const [editId, setEditId] = useState(null);
  const [editPrice, setEditPrice] = useState('');
  const [editExtra, setEditExtra] = useState('');
  const [editFile, setEditFile] = useState(null);
  const [editPreview, setEditPreview] = useState('');
  const [editErr, setEditErr] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  const startEdit = (it) => {
    setEditId(it.id); setEditPrice(String(Math.round(Number(it.price_per_day))));
    setEditExtra(Number(it.extra_hour_price) > 0 ? String(Math.round(Number(it.extra_hour_price))) : '');
    setEditFile(null); setEditPreview(''); setEditErr('');
  };

  const pickEditPhoto = async (e) => {
    const picked = e.target.files[0];
    setEditErr('');
    if (!picked) { setEditFile(null); setEditPreview(''); return; }
    try {
      const small = await compressImage(picked);
      setEditFile(small); setEditPreview(URL.createObjectURL(small));
    } catch (err) { setEditFile(null); setEditPreview(''); setEditErr(err.message); }
  };

  const saveEdit = async (it) => {
    const fd = new FormData();
    fd.append('price_per_day', editPrice);
    fd.append('extra_hour_price', editExtra);
    if (editFile) fd.append('photo', editFile);
    setEditSaving(true);
    try {
      await api.put(`/items/${it.id}`, fd);
      setMsg(`${it.name} diperbarui: ${rupiah(editPrice)}/24 jam${editFile ? ', foto baru tersimpan' : ''}`);
      setEditId(null); setEditFile(null); setEditPreview(''); load();
    } catch (err) { setEditErr(errMsg(err)); }
    finally { setEditSaving(false); }
  };

  const remove = async (it) => {
    if (!window.confirm(`Hapus "${it.name}"? Barang yang belum pernah disewa akan dihapus permanen.`)) return;
    try {
      const { data } = await api.delete(`/items/${it.id}`);
      setMsg(data.message); load();
    } catch (err) { setMsg(errMsg(err)); }
  };

  return (
    <div className="grid gap-6 md:grid-cols-3">
      <form onSubmit={submit} className="card space-y-3 md:col-span-1">
        <h2 className="text-lg font-semibold">Tambah Barang</h2>
        {!hasLocation && (
          <p className="rounded bg-amber-50 p-2 text-sm text-amber-800">
            Isi dulu lokasi tokomu di <Link to="/profil" className="font-semibold underline">Profil & Lokasi</Link> supaya
            penyewa tahu ke mana harus mengambil barang.
          </p>
        )}
        <input className="input" placeholder="Nama barang" required value={form.name} onChange={set('name')} />
        <select className="input" required value={form.category_id} onChange={set('category_id')}>
          <option value="">Pilih kategori</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select className="input" value={form.item_condition} onChange={set('item_condition')}>
          <option value="baru">Baru</option><option value="baik">Baik</option><option value="cukup">Cukup</option>
        </select>
        <label className="block text-sm">Harga sewa per 24 jam
          <div className="flex items-center gap-2">
            <span className="text-slate-500">Rp</span>
            {/* input teks agar "50.000" tidak dibaca sebagai 50 (titik = desimal di input angka) */}
            <input className="input" inputMode="numeric" placeholder="50.000" required
              value={form.price_per_day ? Number(form.price_per_day).toLocaleString('id-ID') : ''}
              onChange={(e) => setForm({ ...form, price_per_day: e.target.value.replace(/\D/g, '') })} />
          </div>
        </label>
        <label className="block text-sm">Harga kelebihan per jam (opsional)
          <div className="flex items-center gap-2">
            <span className="text-slate-500">Rp</span>
            <input className="input" inputMode="numeric" placeholder="5.000"
              value={form.extra_hour_price ? Number(form.extra_hour_price).toLocaleString('id-ID') : ''}
              onChange={(e) => setForm({ ...form, extra_hour_price: e.target.value.replace(/\D/g, '') })} />
          </div>
          <span className="text-xs text-slate-500">Dipakai jika sewa lebih dari kelipatan 24 jam. Kosongkan agar dihitung per 24 jam penuh.</span>
        </label>
        <label className="block text-sm">Jaminan yang dititipkan penyewa
          <select className="input" value={form.deposit_type} onChange={set('deposit_type')}>
            <option value="KTP">KTP asli</option><option value="KTM">KTM asli</option>
            <option value="SIM">SIM asli</option><option value="Tanpa jaminan">Tanpa jaminan</option>
          </select>
        </label>
        <textarea className="input" placeholder="Deskripsi" value={form.description} onChange={set('description')} />
        <textarea className="input" placeholder="Aturan sewa (mis. wajib titip KTM)" value={form.rules} onChange={set('rules')} />
        <label className="block text-sm">Foto barang
          <input key={fileKey} type="file" accept="image/jpeg,image/png,image/webp" onChange={pickPhoto}
            className="mt-1 block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-2 file:text-emerald-700 hover:file:bg-emerald-100" />
        </label>
        {preview && <img src={preview} alt="Pratinjau foto" className="h-40 w-full rounded-lg object-cover" />}
        {photoErr && <p className="text-sm text-red-600">{photoErr}</p>}
        {msg && <p className="text-sm text-slate-600">{msg}</p>}
        <button className="btn w-full" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan'}</button>
      </form>

      <div className="space-y-3 md:col-span-2">
        <h2 className="text-lg font-semibold">Barang Saya</h2>
        {items.length === 0 && <p className="text-slate-500">Belum ada barang.</p>}
        {items.map((it) => (
          <div key={it.id} className="card space-y-3">
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              <img src={photo(it.photo_url)} alt="" className="h-16 w-16 rounded object-cover" />
              <div className="min-w-0 flex-1">
                <Link to={`/barang/${it.id}`} className="font-semibold">{it.name}</Link>
                <p className="text-sm text-slate-500">{it.category_name} · {rupiah(it.price_per_day)}/24 jam{Number(it.extra_hour_price) > 0 ? ` (+${rupiah(it.extra_hour_price)}/jam)` : ''} · Jaminan {it.deposit_type} {!it.is_active && '· nonaktif'}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {it.is_active
                  ? <button className="btn-outline" onClick={() => setActive(it, false)}>Nonaktifkan</button>
                  : <button className="btn-outline" onClick={() => setActive(it, true)}>Aktifkan lagi</button>}
                <button className="btn-outline" onClick={() => startEdit(it)}>Ubah</button>
                <button className="btn-outline border-red-300 text-red-600 hover:bg-red-50" onClick={() => remove(it)}>Hapus</button>
              </div>
            </div>
            {editId === it.id && (
              <form onSubmit={(e) => { e.preventDefault(); saveEdit(it); }}
                className="grid gap-3 rounded-lg bg-slate-50 p-3 sm:grid-cols-[auto,1fr]">
                <img src={editPreview || photo(it.photo_url)} alt="Foto barang"
                  className="h-28 w-28 rounded-lg border bg-white object-cover" />
                <div className="space-y-2">
                  <label className="block text-sm">Harga sewa per 24 jam
                    <div className="flex items-center gap-2">
                      <span className="text-slate-500">Rp</span>
                      <input className="input w-40" inputMode="numeric" autoFocus required
                        value={editPrice ? Number(editPrice).toLocaleString('id-ID') : ''}
                        onChange={(e) => setEditPrice(e.target.value.replace(/\D/g, ''))} />
                    </div>
                  </label>
                  <label className="block text-sm">Kelebihan per jam (opsional)
                    <div className="flex items-center gap-2">
                      <span className="text-slate-500">Rp</span>
                      <input className="input w-40" inputMode="numeric" placeholder="kosong = per 24 jam"
                        value={editExtra ? Number(editExtra).toLocaleString('id-ID') : ''}
                        onChange={(e) => setEditExtra(e.target.value.replace(/\D/g, ''))} />
                    </div>
                  </label>
                  <label className="block text-sm">Ganti foto (opsional)
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={pickEditPhoto}
                      className="mt-1 block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-2 file:text-emerald-700" />
                  </label>
                  {editErr && <p className="text-sm text-red-600">{editErr}</p>}
                  <div className="flex gap-2">
                    <button className="btn" disabled={editSaving}>{editSaving ? 'Menyimpan...' : 'Simpan perubahan'}</button>
                    <button type="button" className="btn-outline" onClick={() => setEditId(null)}>Batal</button>
                  </div>
                </div>
              </form>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
