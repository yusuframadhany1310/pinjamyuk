import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { errMsg } from '../api/client';

// Lupa kata sandi: verifikasi dengan email + nomor WhatsApp yang terdaftar
export default function ForgotPassword() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', phone: '', new_password: '', confirm: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.new_password !== form.confirm) return setError('Ulangi kata sandi baru dengan benar');
    setLoading(true);
    try {
      const { email, phone, new_password } = form;
      await api.post('/auth/forgot-password', { email, phone, new_password });
      navigate('/login?sandi=baru');
    } catch (err) { setError(errMsg(err)); }
    finally { setLoading(false); }
  };

  return (
    <form onSubmit={submit} className="card mx-auto mt-10 max-w-sm space-y-4">
      <h1 className="text-2xl font-bold">Lupa Kata Sandi</h1>
      <p className="text-sm text-slate-500">
        Isi email dan nomor WhatsApp yang kamu daftarkan. Jika cocok, kamu bisa langsung membuat kata sandi baru.
      </p>
      {error && <p className="rounded bg-red-50 p-2 text-sm text-red-600">{error}</p>}
      <input className="input" type="email" placeholder="Email terdaftar" required value={form.email} onChange={set('email')} />
      <input className="input" type="tel" placeholder="No. WhatsApp terdaftar" required value={form.phone} onChange={set('phone')} />
      <input className="input" type="password" placeholder="Kata sandi baru (min. 6 karakter)" required minLength={6}
        value={form.new_password} onChange={set('new_password')} />
      <input className="input" type="password" placeholder="Ulangi kata sandi baru" required minLength={6}
        value={form.confirm} onChange={set('confirm')} />
      <button className="btn w-full" disabled={loading}>{loading ? 'Memproses...' : 'Simpan kata sandi baru'}</button>
      <p className="text-center text-sm"><Link to="/login" className="text-emerald-600">Kembali ke Masuk</Link></p>
    </form>
  );
}
