import { Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import Home from './pages/Home';
import ItemDetail from './pages/ItemDetail';
import MyItems from './pages/MyItems';
import Rentals from './pages/Rentals';
import Profile from './pages/Profile';
import OrderDetail from './pages/OrderDetail';
import ServerSetup from './components/ServerSetup';
import { needsServer } from './api/client';

export default function App() {
  // aplikasi Android dibuka pertama kali: minta alamat server dulu
  if (needsServer) return <main className="px-3 py-6"><ServerSetup /></main>;
  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-5xl px-3 py-4 pb-24 sm:px-4 sm:py-6 md:pb-6">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/lupa-sandi" element={<ForgotPassword />} />
          <Route path="/barang/:id" element={<ItemDetail />} />
          <Route path="/barang-saya" element={<ProtectedRoute><MyItems /></ProtectedRoute>} />
          <Route path="/profil" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          <Route path="/transaksi" element={<ProtectedRoute><Rentals /></ProtectedRoute>} />
          <Route path="/pesanan/:id" element={<ProtectedRoute><OrderDetail /></ProtectedRoute>} />
        </Routes>
      </main>
    </>
  );
}
