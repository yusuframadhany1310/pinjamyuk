import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { STATUS_LABEL } from '../utils/rental';
import api, { errMsg, hitungSewa, photo, rupiah, waktu } from '../api/client';
import MapView from '../components/MapView';
import { useAuth } from '../context/AuthContext';

export default function ItemDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [item, setItem] = useState(null);
  const [booked, setBooked] = useState([]);
  // tanggal awal diisi besok & lusa agar kotak tanggal tidak kosong (di iPhone kotak kosong tampil tanpa teks)
  const ymd = (offset) => {
    const d = new Date(Date.now() + offset * 86400000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const [form, setForm] = useState({ start_date: ymd(1), pickup_time: '10:00', end_date: ymd(2), return_time: '10:00', note: '' });
  const [agree, setAgree] = useState(false);
  const [msg, setMsg] = useState(null);
  const [sending, setSending] = useState(false);
  const [myOrders, setMyOrders] = useState([]);
  const [pay, setPay] = useState('qris');
  const [reviews, setReviews] = useState([]);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    api.get(`/items/${id}`).then((r) => setItem(r.data));
    api.get(`/items/${id}/availability`).then((r) => setBooked(r.data));
  }, [id]);

  // ulasan pembeli untuk toko pemilik barang ini
  useEffect(() => {
    if (!item?.owner_id) return;
    api.get(`/users/${item.owner_id}/reviews`, { params: { as: 'owner' } }).then((r) => setReviews(r.data)).catch(() => {});
  }, [item?.owner_id]);

  // pesanan aktif milik pembeli untuk barang ini
  useEffect(() => {
    if (!user) return;
    api.get('/rentals/me', { params: { role: 'renter' } })
      .then((r) => setMyOrders(r.data.filter((o) => String(o.item_id) === String(id) && ['diajukan', 'disetujui', 'dipinjam', 'dikembalikan'].includes(o.status))))
      .catch(() => {});
  }, [id, user]);

  if (!item) return <p>Memuat...</p>;

  const needsDeposit = item.deposit_type !== 'Tanpa jaminan';
  const calc = hitungSewa(form.start_date, form.pickup_time, form.end_date, form.return_time, item.price_per_day, item.extra_hour_price);
  const set = (k) => (e) => { setMsg(null); setForm({ ...form, [k]: e.target.value }); };
  const d = new Date();
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  const submit = async (e) => {
    e.preventDefault();
    if (!user) return navigate('/login');
    if (sending) return;
    if (new Date(`${form.start_date}T${form.pickup_time}`) < new Date()) {
      return setMsg({ ok: false, text: 'Waktu pengambilan sudah lewat. Pilih tanggal atau jam yang akan datang.' });
    }
    setSending(true);
    try {
      const method = item.owner_has_qris ? pay : 'tunai';
      const { data } = await api.post('/rentals', { item_id: item.id, ...form, payment_method: method });
      // QRIS -> langsung ke bagian pembayaran di halaman pesanan
      navigate(`/pesanan/${data.id}${method === 'qris' ? '#bayar' : ''}`);
    } catch (err) {
      // pengajuan yang sama sudah ada -> langsung buka halaman status pesanannya
      if (err.response?.status === 409 && err.response.data?.rental_id) return navigate(`/pesanan/${err.response.data.rental_id}`);
      setMsg({ ok: false, text: errMsg(err) });
    }
    finally { setSending(false); }
  };

  const isOwner = user?.id === item.owner_id;

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="card">
        <img src={photo(item.photo_url)} alt={item.name} className="mb-4 h-72 w-full rounded-lg object-cover" />
        <p className="text-sm text-slate-500">{item.category_name} · Kondisi {item.item_condition}</p>
        <h1 className="text-2xl font-bold">{item.name}</h1>
        <p className="text-xl font-bold text-emerald-600">{rupiah(item.price_per_day)} / 24 jam</p>
        {Number(item.extra_hour_price) > 0 && (
          <p className="text-sm text-slate-600">Kelebihan waktu: {rupiah(item.extra_hour_price)} / jam</p>
        )}
        <p className="mt-3 whitespace-pre-line">{item.description}</p>
        {item.rules && <><h3 className="mt-4 font-semibold">Aturan sewa</h3><p className="whitespace-pre-line text-sm">{item.rules}</p></>}
        <p className="mt-4 text-sm">
          Pemilik: <b>{item.shop_name || item.owner_name}</b> {item.owner_rating && `· ⭐ ${item.owner_rating}`}
        </p>

        <div className="mt-6 border-t pt-4">
          <div className="flex flex-wrap items-baseline gap-2">
            <h3 className="font-semibold">Ulasan pembeli</h3>
            {reviews.length > 0 && (
              <span className="text-sm text-slate-600">
                ⭐ {(reviews.reduce((t, x) => t + x.rating, 0) / reviews.length).toFixed(1)} dari {reviews.length} ulasan
              </span>
            )}
          </div>
          {reviews.length === 0 && <p className="mt-1 text-sm text-slate-500">Belum ada ulasan untuk toko ini.</p>}
          <ul className="mt-2 space-y-3">
            {(showAll ? reviews : reviews.slice(0, 3)).map((rv) => (
              <li key={rv.id} className="rounded-lg bg-slate-50 p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-100 font-semibold text-emerald-700">
                    {rv.reviewer_name.charAt(0).toUpperCase()}
                  </span>
                  <b>{rv.reviewer_name}</b>
                  <span className="text-amber-400">{'★'.repeat(rv.rating)}<span className="text-slate-300">{'★'.repeat(5 - rv.rating)}</span></span>
                  <span className="ml-auto text-xs text-slate-500">
                    {new Date(rv.created_at.replace(' ', 'T')).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </span>
                </div>
                {rv.comment && <p className="mt-1">{rv.comment}</p>}
                <p className="mt-1 text-xs text-slate-500">Menyewa: {rv.item_name}</p>
              </li>
            ))}
          </ul>
          {reviews.length > 3 && (
            <button className="mt-2 text-sm text-emerald-700 hover:underline" onClick={() => setShowAll(!showAll)}>
              {showAll ? 'Tampilkan lebih sedikit' : `Lihat semua ${reviews.length} ulasan`}
            </button>
          )}
        </div>
      </div>

      <div className="space-y-4">
        <div className="card space-y-2">
          <h2 className="font-semibold">Lokasi pengambilan</h2>
          <p className="text-sm">📍 {item.area || 'Belum diisi pemilik'}</p>
          {item.approx_lat && <MapView lat={item.approx_lat} lng={item.approx_lng} exact={false} height={200} />}
          <p className="text-xs text-slate-500">Lingkaran menunjukkan perkiraan lokasi. Alamat lengkap dan WhatsApp pemilik terlihat setelah pengajuanmu disetujui.</p>
        </div>

        <div className={`card text-sm ${needsDeposit ? 'border-l-4 border-amber-400' : ''}`}>
          <h2 className="mb-1 font-semibold">Jaminan</h2>
          {needsDeposit ? (
            <p>Saat mengambil barang, kamu wajib <b>menitipkan {item.deposit_type} asli</b> kepada pemilik.
              Jaminan dikembalikan ketika barang dikembalikan dalam kondisi baik.</p>
          ) : <p>Barang ini bisa disewa tanpa jaminan.</p>}
        </div>

        <div className="card">
          <h2 className="mb-2 font-semibold">Jadwal yang sudah dipesan</h2>
          {booked.length === 0 ? <p className="text-sm text-slate-500">Belum ada, semua waktu tersedia.</p> : (
            <ul className="text-sm">{booked.map((b, i) => <li key={i}>{waktu(b.start_date, b.pickup_time)} s.d. {waktu(b.end_date, b.return_time)}</li>)}</ul>
          )}
        </div>

        {!isOwner && (
          <>
          {myOrders.map((o) => (
            <div key={o.id} className="card border-2 border-emerald-300 bg-emerald-50 text-sm">
              <p className="font-semibold">Kamu sudah punya pesanan untuk barang ini</p>
              <p>{waktu(o.start_date, o.pickup_time)} s.d. {waktu(o.end_date, o.return_time)} · {STATUS_LABEL[o.status]}</p>
              <Link to={`/pesanan/${o.id}`} className="btn mt-2 inline-block">Lihat status pesanan</Link>
            </div>
          ))}
          <form onSubmit={submit} className="card space-y-3">
            <h2 className="font-semibold">Ajukan Sewa</h2>
            <div className="grid grid-cols-2 gap-3 [&>label]:min-w-0">
              <label className="text-sm">Tanggal ambil<input className="input" type="date" required min={today} value={form.start_date} onChange={set('start_date')} /></label>
              <label className="text-sm">Jam ambil<input className="input" type="time" required value={form.pickup_time} onChange={set('pickup_time')} /></label>
              <label className="text-sm">Tanggal kembali<input className="input" type="date" required min={form.start_date || today} value={form.end_date} onChange={set('end_date')} /></label>
              <label className="text-sm">Jam kembali<input className="input" type="time" required value={form.return_time} onChange={set('return_time')} /></label>
            </div>
            <textarea className="input" placeholder="Catatan untuk pemilik (opsional)" value={form.note} onChange={set('note')} />
            {calc && (calc.invalid
              ? <p className="text-sm text-red-600">Waktu kembali harus setelah waktu ambil.</p>
              : <div className="rounded-lg bg-slate-50 p-2 text-sm">
                  <p>Durasi {Math.round(calc.hours * 10) / 10} jam</p>
                  <p>{calc.units} × 24 jam × {rupiah(item.price_per_day)} = {rupiah(calc.units * item.price_per_day)}</p>
                  {calc.extraHours > 0 && <p>+ {calc.extraHours} jam kelebihan × {rupiah(item.extra_hour_price)} = {rupiah(calc.extraCost)}</p>}
                  <p className="font-semibold">Total {rupiah(calc.total)}</p>
                </div>)}
            <div className="space-y-2">
              <p className="text-sm font-medium">Metode pembayaran</p>
              {[
                ['qris', 'QRIS', 'Bayar sekarang lewat e-wallet/m-banking, lalu kirim bukti.'],
                ['tunai', 'Bayar di tempat', 'Bayar tunai ke pemilik saat mengambil barang.'],
              ].map(([val, title, desc]) => {
                const disabled = val === 'qris' && !item.owner_has_qris;
                const active = (item.owner_has_qris ? pay : 'tunai') === val;
                return (
                  <label key={val} className={`flex cursor-pointer items-start gap-2 rounded-lg border p-2 text-sm ${active ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200'} ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}>
                    <input type="radio" name="pay" className="mt-1" disabled={disabled} checked={active} onChange={() => setPay(val)} />
                    <span><b>{title}</b><br /><span className="text-slate-600">{disabled ? 'Pemilik belum memasang QRIS.' : desc}</span></span>
                  </label>
                );
              })}
            </div>
            {needsDeposit && (
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                Saya bersedia datang ke lokasi pemilik dan menitipkan {item.deposit_type} asli sebagai jaminan.
              </label>
            )}
            {msg && <p className={`text-sm ${msg.ok ? 'text-emerald-600' : 'text-red-600'}`}>{msg.text}</p>}
            <button className="btn w-full" disabled={sending || (needsDeposit && !agree) || calc?.invalid}>{sending ? 'Mengirim...' : (item.owner_has_qris ? pay : 'tunai') === 'qris' ? 'Ajukan Sewa & Bayar QRIS' : 'Ajukan Sewa'}</button>
          </form>
          </>
        )}
      </div>
    </div>
  );
}
