import { useState } from 'react';
import { API_URL, setServer } from '../api/client';

// Pengaturan alamat server untuk aplikasi Android (APK).
// Contoh: http://192.168.1.5:5000 (IP laptop yang menjalankan backend, satu Wi-Fi dengan HP)
export default function ServerSetup({ compact = false }) {
  const [url, setUrl] = useState(API_URL || 'http://192.168.');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(!compact);

  const test = async (e) => {
    e.preventDefault();
    const clean = url.trim().replace(/\/+$/, '');
    if (!/^https?:\/\/[^/]+/.test(clean)) return setMsg({ ok: false, text: 'Awali dengan http:// atau https://' });
    setBusy(true); setMsg(null);
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 6000);
      const r = await fetch(`${clean}/api/categories`, { signal: ctrl.signal });
      clearTimeout(t);
      if (!r.ok) throw new Error();
      setMsg({ ok: true, text: 'Server terhubung. Memuat ulang...' });
      setTimeout(() => setServer(clean), 600);
    } catch {
      setMsg({ ok: false, text: 'Server tidak bisa dihubungi. Pastikan backend menyala, HP & laptop satu Wi-Fi, dan alamat IP benar.' });
    } finally { setBusy(false); }
  };

  if (!open) {
    return (
      <p className="text-center text-xs text-slate-500">
        Server: {API_URL || '-'} · <button type="button" className="text-emerald-700 underline" onClick={() => setOpen(true)}>ubah</button>
      </p>
    );
  }

  return (
    <form onSubmit={test} className={compact ? 'space-y-2 rounded-lg border p-3' : 'card mx-auto mt-10 max-w-sm space-y-3'}>
      <h2 className={compact ? 'text-sm font-semibold' : 'text-xl font-bold'}>Alamat server PinjamYuk</h2>
      <p className="text-sm text-slate-600">Masukkan alamat backend, misalnya <b>http://192.168.1.5:5000</b>.</p>
      <input className="input" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} />
      {msg && <p className={`text-sm ${msg.ok ? 'text-emerald-700' : 'text-red-600'}`}>{msg.text}</p>}
      <button className="btn w-full" disabled={busy}>{busy ? 'Menguji...' : 'Simpan & hubungkan'}</button>
    </form>
  );
}
