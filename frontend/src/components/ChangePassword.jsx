import { useState } from 'react';
import api, { errMsg } from '../api/client';

// Ganti kata sandi dari halaman Profil (tanpa <form> karena berada di dalam form profil)
export default function ChangePassword() {
  const empty = { old_password: '', new_password: '', confirm: '' };
  const [form, setForm] = useState(empty);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = async () => {
    setMsg(null);
    if (!form.old_password || !form.new_password) return setMsg({ ok: false, text: 'Isi kata sandi lama dan baru' });
    if (form.new_password.length < 6) return setMsg({ ok: false, text: 'Kata sandi baru minimal 6 karakter' });
    if (form.new_password !== form.confirm) return setMsg({ ok: false, text: 'Ulangi kata sandi baru dengan benar' });
    setBusy(true);
    try {
      const { data } = await api.put('/auth/password', { old_password: form.old_password, new_password: form.new_password });
      setForm(empty);
      setMsg({ ok: true, text: data.message });
    } catch (err) { setMsg({ ok: false, text: errMsg(err) }); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-2 border-t pt-4">
      <h2 className="font-semibold">Ganti kata sandi</h2>
      <input className="input" type="password" placeholder="Kata sandi lama" autoComplete="current-password"
        value={form.old_password} onChange={set('old_password')} />
      <input className="input" type="password" placeholder="Kata sandi baru (min. 6 karakter)" autoComplete="new-password"
        value={form.new_password} onChange={set('new_password')} />
      <input className="input" type="password" placeholder="Ulangi kata sandi baru" autoComplete="new-password"
        value={form.confirm} onChange={set('confirm')} />
      {msg && <p className={`text-sm ${msg.ok ? 'text-emerald-600' : 'text-red-600'}`}>{msg.text}</p>}
      <button type="button" className="btn-outline" onClick={save} disabled={busy}>
        {busy ? 'Menyimpan...' : 'Ganti kata sandi'}
      </button>
    </div>
  );
}
