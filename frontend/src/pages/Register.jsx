import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { errMsg } from '../api/client';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true); setError('');
    try { await register(form); navigate('/'); }
    catch (err) { setError(errMsg(err)); }
    finally { setLoading(false); }
  };

  return (
    <form onSubmit={submit} className="card mx-auto mt-10 max-w-sm space-y-4">
      <h1 className="text-2xl font-bold">Daftar Akun</h1>
      {error && <p className="rounded bg-red-50 p-2 text-sm text-red-600">{error}</p>}
      <input className="input" placeholder="Nama lengkap" required value={form.name} onChange={set('name')} />
      <input className="input" type="email" placeholder="Email" required value={form.email} onChange={set('email')} />
      <input className="input" type="tel" placeholder="No. WhatsApp (dipakai jika lupa kata sandi)" required
        value={form.phone} onChange={set('phone')} />
      <input className="input" type="password" placeholder="Password (min. 6 karakter)" required minLength={6}
        value={form.password} onChange={set('password')} />
      <button className="btn w-full" disabled={loading}>{loading ? 'Memproses...' : 'Daftar'}</button>
      <p className="text-center text-sm">Sudah punya akun? <Link to="/login" className="text-emerald-600">Masuk</Link></p>
    </form>
  );
}
