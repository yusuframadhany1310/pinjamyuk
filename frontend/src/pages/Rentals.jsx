import { useEffect, useState } from 'react';
import api, { errMsg, gmaps, rupiah, waktu, waLink } from '../api/client';
import MapView from '../components/MapView';
import { Link } from 'react-router-dom';
import PaymentBox from '../components/PaymentBox';
import { actionsFor, COLORS, STATUS_LABEL } from '../utils/rental';

export default function Rentals() {
  const [role, setRole] = useState('renter');
  const [rows, setRows] = useState([]);
  const [openMap, setOpenMap] = useState(null);

  const load = () => api.get('/rentals/me', { params: { role } }).then((r) => setRows(r.data));
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [role]);

  const change = async (id, status) => {
    try { await api.patch(`/rentals/${id}/status`, { status }); load(); }
    catch (err) { alert(errMsg(err)); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <button className={role === 'renter' ? 'btn' : 'btn-outline'} onClick={() => setRole('renter')}>Barang yang saya sewa</button>
        <button className={role === 'owner' ? 'btn' : 'btn-outline'} onClick={() => setRole('owner')}>Permintaan masuk</button>
      </div>

      {rows.length === 0 && <p className="text-slate-500">Belum ada transaksi.</p>}
      {rows.map((r) => (
        <div key={r.id} className="card space-y-3">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <div className="min-w-0 flex-1 basis-60">
              <Link to={`/pesanan/${r.id}`} className="font-semibold hover:underline">{r.item_name}</Link>
              <p className="text-sm text-slate-500">
                {waktu(r.start_date, r.pickup_time)} s.d. {waktu(r.end_date, r.return_time)} · {rupiah(r.total_price)} ·{' '}
                {role === 'owner' ? `Penyewa: ${r.renter_name}` : `Pemilik: ${r.shop_name || r.owner_name} (${r.area || '-'})`}
              </p>
              <p className="text-sm">Jaminan: <b>{r.deposit_type}</b></p>
              {!!r.due_soon && <p className="text-sm font-medium text-red-600">⏰ Batas pengembalian sudah dekat</p>}
              {r.note && <p className="text-sm italic">“{r.note}”</p>}
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-medium ${COLORS[r.status]}`}>{STATUS_LABEL[r.status]}</span>
            <Link to={`/pesanan/${r.id}`} className="btn-outline">Lihat detail</Link>
            {actionsFor(role, r).map(([status, label]) => (
              <button key={status} className="btn-outline" onClick={() => change(r.id, status)}>{label}</button>
            ))}
            {r.status === 'selesai' && <Link to={`/pesanan/${r.id}`} className="btn-outline">Beri ulasan</Link>}
          </div>

          <PaymentBox r={r} role={role} onChanged={load} compact />

          {/* Penyewa: alamat & kontak pemilik setelah disetujui */}
          {role === 'renter' && !!r.contact_open && (
            <div className="rounded-lg bg-emerald-50 p-3 text-sm">
              <p className="font-semibold">Lokasi pengambilan</p>
              <p>{r.owner_address || 'Alamat belum diisi pemilik'}</p>
              {r.deposit_type !== 'Tanpa jaminan' && r.status === 'disetujui' &&
                <p className="mt-1">Bawa <b>{r.deposit_type} asli</b> untuk dititipkan saat mengambil barang pada <b>{waktu(r.start_date, r.pickup_time)}</b>.</p>}
              <div className="mt-2 flex flex-wrap gap-2">
                {r.owner_lat && <a className="btn-outline" href={gmaps(r.owner_lat, r.owner_lng)} target="_blank" rel="noreferrer">Buka di Google Maps</a>}
                {r.owner_lat && <button className="btn-outline" onClick={() => setOpenMap(openMap === r.id ? null : r.id)}>{openMap === r.id ? 'Tutup peta' : 'Lihat peta'}</button>}
                {r.owner_phone && <a className="btn-outline" href={waLink(r.owner_phone)} target="_blank" rel="noreferrer">Chat WhatsApp pemilik</a>}
              </div>
              {openMap === r.id && <div className="mt-2"><MapView lat={r.owner_lat} lng={r.owner_lng} height={220} /></div>}
            </div>
          )}

          {/* Pemilik: kontak penyewa */}
          {role === 'owner' && r.renter_phone && (
            <div className="text-sm">
              <a className="btn-outline" href={waLink(r.renter_phone)} target="_blank" rel="noreferrer">Chat WhatsApp penyewa</a>
              {r.status === 'disetujui' && r.deposit_type !== 'Tanpa jaminan' &&
                <span className="ml-2 text-slate-600">Cocokkan nama di {r.deposit_type} dengan nama penyewa saat serah terima.</span>}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
