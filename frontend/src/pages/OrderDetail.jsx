import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { errMsg, gmaps, photo, rupiah, waktu, waLink } from '../api/client';
import MapView from '../components/MapView';
import PaymentBox from '../components/PaymentBox';
import { actionsFor, steps } from '../utils/rental';

// Teks besar di atas halaman sesuai status, metode bayar & peran
function banner(r) {
  const renter = r.role === 'renter';
  const qris = r.payment_method === 'qris';
  const paid = r.payment_status === 'lunas';
  const dep = r.deposit_type !== 'Tanpa jaminan' ? r.deposit_type : null;
  const ambil = waktu(r.start_date, r.pickup_time);
  const kembali = waktu(r.end_date, r.return_time);
  const total = rupiah(r.total_price);
  const B = (icon, title, text, tone) => ({ icon, title, text, tone });
  const refund = qris && paid ? ' Uang yang sudah dibayar akan dikembalikan penjual, hubungi penjual lewat WhatsApp.' : '';

  if (r.status === 'ditolak') return B('✖', 'Pesanan ditolak', renter ? `Maaf, penjual tidak dapat menerima pesanan ini.${refund}` : `Kamu menolak pesanan ini.${qris && paid ? ' Kembalikan uang pembeli yang sudah dibayar.' : ''}`, 'red');
  if (r.status === 'dibatalkan') return B('✖', 'Pesanan dibatalkan', renter ? `Kamu membatalkan pesanan ini.${refund}` : `Pembeli membatalkan pesanan ini.${qris && paid ? ' Kembalikan uang pembeli yang sudah dibayar.' : ''}`, 'slate');

  if (renter) {
    if (r.status === 'diajukan') {
      if (qris && !paid) return B('💳', 'Selesaikan pembayaran', `Pesanan sudah dibuat. Scan QRIS di bawah, bayar ${total}, lalu kirim bukti pembayarannya.`, 'amber');
      if (qris) return B('📍', 'Sudah dibayar, lokasi toko dibagikan', 'Lokasi toko dan WhatsApp penjual sudah bisa kamu lihat di bawah. Menunggu penjual menerima pesananmu, halaman ini akan berubah otomatis.', 'emerald');
      return B('⏳', 'Pesanan sudah diajukan', `Bayar di tempat ${total} saat mengambil barang. Menunggu penjual menerima pesananmu, halaman ini akan berubah otomatis.`, 'amber');
    }
    if (r.status === 'disetujui') {
      if (qris && !paid) return B('🎉', 'Pesanan diterima penjual!', `Selesaikan pembayaran QRIS ${total} di bawah sebelum mengambil barang.`, 'blue');
      if (qris) return B('🎉', 'Pesanan diterima penjual!', `Pembayaran sudah tercatat. Ambil barang pada ${ambil}${dep ? ` dan bawa ${dep} asli` : ''}.`, 'emerald');
      return B('🎉', 'Pesanan diterima penjual!', `Datang pada ${ambil}, bayar tunai ${total}${dep ? ` dan bawa ${dep} asli` : ''}.`, 'emerald');
    }
    if (r.status === 'dipinjam') return B('📦', 'Barang sudah kamu ambil', `Kembalikan ke penjual paling lambat ${kembali}. Penjual akan mengonfirmasi saat barang diterima kembali.`, 'indigo');
    if (r.status === 'dikembalikan') return B('⏳', 'Barang sudah dikembalikan', `Menunggu penjual memeriksa barang${dep ? ` dan mengembalikan ${dep} kamu` : ''}.`, 'teal');
    return B('✔', 'Pesanan selesai', 'Terima kasih sudah menyewa. Beri ulasan untuk penjual di bawah.', 'emerald');
  }

  if (r.status === 'diajukan') return B('🔔', 'Pesanan baru masuk',
    `${r.renter_name} ingin menyewa barangmu (${qris ? (paid ? 'sudah dibayar lewat QRIS' : 'akan bayar lewat QRIS') : 'bayar di tempat'}). Terima atau tolak pesanan ini.`, 'amber');
  if (r.status === 'disetujui') {
    if (qris && !paid) return B('⏳', 'Menunggu pembayaran pembeli', 'Pembeli akan membayar lewat QRIS dan mengirim bukti.', 'blue');
    if (qris) return B('✔', 'Sudah dibayar', `Serahkan barang kepada pembeli pada ${ambil}${dep ? ` dan terima ${dep} aslinya` : ''}, lalu tekan "Konfirmasi barang sudah diambil".`, 'emerald');
    return B('💵', 'Bayar di tempat', `Terima uang tunai ${total} saat menyerahkan barang pada ${ambil}${dep ? `, dan terima ${dep} aslinya` : ''}, lalu tekan "Konfirmasi barang sudah diambil".`, 'blue');
  }
  if (r.status === 'dipinjam') return B('📦', 'Barang sudah diambil pembeli', `Pembeli akan mengembalikan paling lambat ${kembali}. Tekan "Konfirmasi barang sudah dikembalikan" saat barang kembali ke toko.`, 'indigo');
  if (r.status === 'dikembalikan') return B('🔔', 'Pembeli sudah mengembalikan barang', `Periksa barangnya, lalu konfirmasi${dep ? ` dan kembalikan ${dep} pembeli` : ''}.`, 'teal');
  return B('✔', 'Pesanan selesai', 'Transaksi selesai. Beri ulasan untuk pembeli di bawah.', 'emerald');
}

const TONE = {
  amber: 'border-amber-300 bg-amber-50', blue: 'border-blue-300 bg-blue-50', emerald: 'border-emerald-300 bg-emerald-50',
  indigo: 'border-indigo-300 bg-indigo-50', teal: 'border-teal-300 bg-teal-50', red: 'border-red-300 bg-red-50', slate: 'border-slate-300 bg-slate-50',
};

function Timeline({ r }) {
  const list = steps(r);
  const stopped = r.status === 'ditolak' || r.status === 'dibatalkan';
  const current = stopped ? -1 : list.findIndex(([, done]) => !done);
  return (
    <ol>
      {list.map(([label, isDone], i) => {
        const isCurrent = i === current;
        const dot = isDone ? 'bg-emerald-600 text-white' : isCurrent ? 'border-2 border-emerald-600 bg-white text-emerald-700' : 'bg-slate-200 text-slate-500';
        return (
          <li key={label} className="flex gap-3">
            <div className="flex flex-col items-center">
              <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${dot}`}>{isDone ? '✓' : i + 1}</span>
              {i < list.length - 1 && <span className={`w-0.5 flex-1 ${isDone && list[i + 1][1] ? 'bg-emerald-600' : 'bg-slate-200'}`} style={{ minHeight: 18 }} />}
            </div>
            <p className={`pb-3 pt-1 text-sm ${isDone ? 'font-medium' : isCurrent ? 'font-semibold text-emerald-700' : 'text-slate-400'}`}>
              {label}{isCurrent && ' · sekarang'}
            </p>
          </li>
        );
      })}
      {stopped && (
        <li className="flex gap-3">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-red-600 text-xs font-bold text-white">✖</span>
          <p className="pt-1 text-sm font-semibold text-red-600">{r.status === 'ditolak' ? 'Ditolak penjual' : 'Dibatalkan'}</p>
        </li>
      )}
    </ol>
  );
}

function ReviewForm({ r, onDone }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [msg, setMsg] = useState(null);
  const send = async (e) => {
    e.preventDefault();
    try { await api.post('/reviews', { rental_id: r.id, rating, comment }); onDone(); }
    catch (err) { setMsg(errMsg(err)); }
  };
  return (
    <form onSubmit={send} className="card space-y-2">
      <h2 className="font-semibold">Beri ulasan untuk {r.role === 'renter' ? 'penjual' : 'pembeli'}</h2>
      <div className="flex gap-1 text-2xl">
        {[1, 2, 3, 4, 5].map((n) => (
          <button type="button" key={n} onClick={() => setRating(n)} className={n <= rating ? 'text-amber-400' : 'text-slate-300'}>★</button>
        ))}
      </div>
      <textarea className="input" placeholder="Ceritakan pengalamanmu (opsional)" value={comment} onChange={(e) => setComment(e.target.value)} />
      {msg && <p className="text-sm text-red-600">{msg}</p>}
      <button className="btn">Kirim ulasan</button>
    </form>
  );
}

export default function OrderDetail() {
  const { id } = useParams();
  const [r, setR] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(null);   // [status, label] yang menunggu konfirmasi
  const timer = useRef();
  const payRef = useRef();
  const scrolled = useRef(false);
  const locRef = useRef();
  const wasOpen = useRef(null);

  const load = () => api.get(`/rentals/${id}`).then((res) => setR(res.data)).catch((err) => setError(errMsg(err)));

  useEffect(() => {
    load();
    // cek perubahan status otomatis (misalnya penjual menerima pesanan)
    timer.current = setInterval(load, 8000);
    return () => clearInterval(timer.current);
    // eslint-disable-next-line
  }, [id]);

  useEffect(() => {
    if (r && !scrolled.current && window.location.hash === '#bayar' && payRef.current) {
      scrolled.current = true;
      payRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [r]);

  // begitu pembayaran tercatat & lokasi baru terbuka, gulir ke lokasi toko
  useEffect(() => {
    if (!r) return;
    const nowOpen = !!r.contact_open;
    if (wasOpen.current === false && nowOpen && r.role === 'renter' && locRef.current) {
      locRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    wasOpen.current = nowOpen;
  }, [r]);

  if (error) return <div className="card"><p className="text-red-600">{error}</p><Link className="btn-outline mt-3 inline-block" to="/transaksi">Ke daftar transaksi</Link></div>;
  if (!r) return <p>Memuat...</p>;

  const b = banner(r);
  const renter = r.role === 'renter';
  const change = async (status) => {
    if (busy) return;
    setBusy(true);
    try { await api.patch(`/rentals/${r.id}/status`, { status }); setConfirm(null); await load(); }
    catch (err) { alert(errMsg(err)); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      <Link to="/transaksi" className="text-sm text-emerald-700">← Semua transaksi</Link>

      <div className={`rounded-xl border-2 p-5 ${TONE[b.tone]}`}>
        <p className="text-3xl">{b.icon}</p>
        <h1 className="mt-1 text-xl font-bold">{b.title}</h1>
        <p className="mt-1 text-slate-700">{b.text}</p>
        <p className="mt-2 text-xs text-slate-500">No. pesanan #{r.id}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-5">
        <div className="card order-2 md:order-1 md:col-span-2">
          <h2 className="mb-3 font-semibold">Tahapan pesanan</h2>
          <Timeline r={r} />
        </div>

        <div className="order-1 space-y-4 md:order-2 md:col-span-3">
          <div className="card flex gap-4">
            {r.photo_url && <img src={photo(r.photo_url)} alt="" className="h-24 w-24 rounded-lg object-cover" />}
            <div className="flex-1 text-sm">
              <Link to={`/barang/${r.item_id}`} className="text-base font-semibold hover:underline">{r.item_name}</Link>
              <p>{renter ? `Penjual: ${r.shop_name || r.owner_name} (${r.area || '-'})` : `Pembeli: ${r.renter_name}`}</p>
              <p>Ambil: <b>{waktu(r.start_date, r.pickup_time)}</b></p>
              <p>Kembali: <b>{waktu(r.end_date, r.return_time)}</b></p>
              <p>Jaminan: <b>{r.deposit_type}</b></p>
              <p className="mt-1 text-base font-bold text-emerald-700">Total {rupiah(r.total_price)}</p>
              {r.note && <p className="italic">“{r.note}”</p>}
            </div>
          </div>

          <div ref={payRef} id="bayar" className="scroll-mt-20"><PaymentBox r={r} role={r.role} onChanged={load} /></div>

          {renter && !!r.contact_open && (
            <div ref={locRef} className="card scroll-mt-20 border-2 border-emerald-300 text-sm">
              <h2 className="font-semibold">📍 Lokasi toko (pengambilan barang)</h2>
              <p>{r.owner_address || 'Alamat belum diisi penjual'}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {r.owner_lat && <a className="btn-outline" href={gmaps(r.owner_lat, r.owner_lng)} target="_blank" rel="noreferrer">Buka di Google Maps</a>}
                {r.owner_phone && <a className="btn-outline" href={waLink(r.owner_phone)} target="_blank" rel="noreferrer">Chat WhatsApp penjual</a>}
              </div>
              {r.owner_lat && <div className="mt-2"><MapView lat={r.owner_lat} lng={r.owner_lng} height={220} /></div>}
            </div>
          )}

          {!renter && r.renter_phone && (
            <div className="card text-sm">
              <a className="btn-outline" href={waLink(r.renter_phone)} target="_blank" rel="noreferrer">Chat WhatsApp pembeli</a>
              {r.status === 'disetujui' && r.deposit_type !== 'Tanpa jaminan' &&
                <p className="mt-2 text-slate-600">Cocokkan nama di {r.deposit_type} dengan nama pembeli saat serah terima.</p>}
            </div>
          )}

          {actionsFor(r.role, r).length > 0 && (confirm ? (
            <div className="card space-y-2 border-2 border-emerald-300">
              <p className="font-semibold">{confirm[1]}?</p>
              <p className="text-sm text-slate-600">Pastikan sudah sesuai, status ini tidak bisa dibatalkan.</p>
              <div className="flex gap-2">
                <button className="btn" disabled={busy} onClick={() => change(confirm[0])}>{busy ? 'Menyimpan...' : 'Ya, konfirmasi'}</button>
                <button className="btn-outline" disabled={busy} onClick={() => setConfirm(null)}>Batal</button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {actionsFor(r.role, r).map(([status, label]) => (
                <button key={status} disabled={busy}
                  className={['ditolak', 'dibatalkan'].includes(status) ? 'btn-outline' : 'btn'}
                  onClick={() => setConfirm([status, label])}>{label}</button>
              ))}
            </div>
          ))}

          {r.status === 'selesai' && (r.reviewed
            ? <p className="card text-sm text-emerald-700">✔ Kamu sudah memberi ulasan untuk pesanan ini.</p>
            : <ReviewForm r={r} onDone={load} />)}
        </div>
      </div>
    </div>
  );
}
