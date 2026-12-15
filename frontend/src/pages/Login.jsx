import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { errMsg, isNative } from '../api/client';
import ServerSetup from '../components/ServerSetup';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const expired = params.get('sesi') === 'habis';
  const resetOk = params.get('sandi') === 'baru';
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true); setError('');
    try { await login(form.email, form.password); navigate('/'); }
    catch (err) { setError(errMsg(err)); }
    finally { setLoading(false); }
  };

  return (
    <>
    <form onSubmit={submit} className="card mx-auto mt-10 max-w-sm space-y-4">
      <h1 className="text-2xl font-bold">Masuk</h1>
      {expired && !error && <p className="rounded bg-amber-50 p-2 text-sm text-amber-800">Sesi login kamu sudah habis. Silakan masuk lagi.</p>}
      {resetOk && !error && <p className="rounded bg-emerald-50 p-2 text-sm text-emerald-700">Kata sandi baru tersimpan. Silakan masuk.</p>}
      {error && <p className="rounded bg-red-50 p-2 text-sm text-red-600">{error}</p>}
      <input className="input" type="email" placeholder="Email" required
        value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
      <input className="input" type="password" placeholder="Password" required
        value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
      <p className="-mt-2 text-right text-sm"><Link to="/lupa-sandi" className="text-emerald-600">Lupa kata sandi?</Link></p>
      <button className="btn w-full" disabled={loading}>{loading ? 'Memproses...' : 'Masuk'}</button>
      <p className="text-center text-sm">Belum punya akun? <Link to="/register" className="text-emerald-600">Daftar</Link></p>
    </form>
    {isNative && <div className="mx-auto mt-4 max-w-sm"><ServerSetup compact /></div>}
    </>
  );
}
