import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const MENU = [
  ['/', 'Cari Barang', 'Cari', '🔍'],
  ['/barang-saya', 'Barang Saya', 'Barang', '📦'],
  ['/transaksi', 'Transaksi', 'Transaksi', '🧾'],
  ['/profil', 'Profil & Lokasi', 'Profil', '👤'],
];

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const link = ({ isActive }) => (isActive ? 'font-semibold text-emerald-700' : 'text-slate-600 hover:text-slate-900');
  const keluar = () => { logout(); navigate('/login'); };

  return (
    <>
      {/* bar atas: menu lengkap di layar lebar, ringkas di HP */}
      <nav className="sticky top-0 z-[1000] border-b bg-white" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="mx-auto flex max-w-5xl items-center gap-6 px-4 py-3">
          <Link to="/" className="text-xl font-bold text-emerald-600">PinjamYuk</Link>
          {MENU.filter(([to]) => user || to === '/').map(([to, label]) => (
            <NavLink key={to} to={to} end={to === '/'} className={(s) => `hidden md:inline ${link(s)}`}>{label}</NavLink>
          ))}
          <div className="ml-auto flex items-center gap-3">
            {user ? (
              <>
                <span className="hidden text-sm text-slate-600 sm:inline">Hai, {user.name}</span>
                <button className="btn-outline" onClick={keluar}>Keluar</button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn-outline">Masuk</Link>
                <Link to="/register" className="btn">Daftar</Link>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* menu bawah ala aplikasi mobile, hanya di layar kecil */}
      {user && (
        <nav className="fixed inset-x-0 bottom-0 z-[1000] border-t bg-white md:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
          <div className="grid grid-cols-4">
            {MENU.map(([to, , short, icon]) => (
              <NavLink key={to} to={to} end={to === '/'}
                className={({ isActive }) => `flex flex-col items-center py-2 text-xs ${isActive ? 'font-semibold text-emerald-700' : 'text-slate-500'}`}>
                <span className="text-xl leading-none">{icon}</span>{short}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </>
  );
}
