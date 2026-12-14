import { useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg, photo, rupiah } from '../api/client';
import { compressImage } from '../utils/image';

const LABEL = {
  belum_bayar: ['Belum dibayar', 'bg-slate-100 text-slate-700'],
  menunggu_verifikasi: ['Menunggu dicek', 'bg-amber-100 text-amber-800'],
  lunas: ['Sudah dibayar', 'bg-emerald-100 text-emerald-800'],
  ditolak: ['Bukti ditolak', 'bg-red-100 text-red-700'],
};

// Pembayaran: QRIS (bayar sekarang + unggah bukti, langsung tercatat sudah dibayar)
// atau bayar di tempat (tunai saat serah terima barang).
export default function PaymentBox({ r, role, onChanged, compact = false }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const qris = r.payment_method === 'qris';
  const open = ['diajukan', 'disetujui'].includes(r.status);    // masih bisa bayar / diubah
  const stopped = ['ditolak', 'dibatalkan'].includes(r.status);
  const [label, color] = !qris && r.payment_status === 'belum_bayar'
    ? ['Bayar di tempat', 'bg-blue-100 text-blue-700']
    : LABEL[r.payment_status] || LABEL.belum_bayar;
  if (stopped && r.payment_status === 'belum_bayar') return null;

  const pick = async (e) => {
    const f = e.target.files[0];
    setMsg(null);
    if (!f) return;
    try {
      const small = await compressImage(f, 1600, 0.9);
      setFile(small); setPreview(URL.createObjectURL(small));
    } catch (err) { setMsg({ ok: false, text: err.message }); }
  };

  const sendProof = async () => {
    if (!file) return setMsg({ ok: false, text: 'Pilih foto bukti pembayaran dulu' });
    const fd = new FormData();
    fd.append('proof', file);
    setBusy(true);
    try {
      const { data } = await api.post(`/rentals/${r.id}/payment`, fd);
      setMsg({ ok: true, text: data.message }); setFile(null); setPreview(''); onChanged();
    } catch (err) { setMsg({ ok: false, text: errMsg(err) }); }
    finally { setBusy(false); }
  };

  const verify = async (action) => {
    setBusy(true);
    try {
      const { data } = await api.patch(`/rentals/${r.id}/payment`, { action });
      setMsg({ ok: true, text: data.message }); onChanged();
    } catch (err) { setMsg({ ok: false, text: errMsg(err) }); }
    finally { setBusy(false); }
  };

  const proofLink = r.payment_proof_url && (
    <a href={photo(r.payment_proof_url)} target="_blank" rel="noreferrer" className="block w-fit">
      <img src={photo(r.payment_proof_url)} alt="Bukti pembayaran" className="h-40 rounded-lg border object-contain" />
      <span className="text-xs text-emerald-700 underline">Buka bukti pembayaran</span>
    </a>
  );

  const needPay = role === 'renter' && open && qris && ['belum_bayar', 'ditolak'].includes(r.payment_status);

  return (
    <div className={`space-y-2 rounded-lg border p-3 text-sm ${needPay ? 'border-2 border-emerald-400 bg-white' : 'border-slate-200'}`}>
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-semibold">Pembayaran</p>
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${color}`}>{label}</span>
        <span className="text-xs text-slate-500">{qris ? 'via QRIS' : 'tunai di tempat'}</span>
        <span className="ml-auto font-semibold">{rupiah(r.total_price)}</span>
      </div>

      {/* ---------- PEMBELI: QRIS ---------- */}
      {needPay && compact && (
        <Link to={`/pesanan/${r.id}#bayar`} className="btn inline-block">Bayar sekarang (QRIS)</Link>
      )}
      {needPay && !compact && (
        r.owner_qris ? (
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <img src={photo(r.owner_qris)} alt="QRIS penjual" className="w-full max-w-xs rounded-lg border bg-white object-contain" />
              <p className="mt-1 text-xs text-slate-500">Scan dengan GoPay, OVO, DANA, ShopeePay, atau m-banking.</p>
            </div>
            <div className="space-y-2">
              {r.payment_status === 'ditolak' && <p className="rounded bg-red-50 p-2 text-red-700">Bukti sebelumnya ditolak penjual. Pastikan nominal dan penerima sudah benar, lalu kirim ulang.</p>}
              <ol className="list-decimal space-y-1 pl-4">
                <li>Scan kode QRIS penjual.</li>
                <li>Bayar tepat <b>{rupiah(r.total_price)}</b>.</li>
                <li>Screenshot bukti transfer, lalu unggah di bawah.</li>
              </ol>
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={pick}
                className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-2 file:text-emerald-700" />
              {preview && <img src={preview} alt="Pratinjau bukti" className="h-32 rounded-lg border object-contain" />}
              <button className="btn" disabled={busy} onClick={sendProof}>{busy ? 'Mengirim...' : 'Kirim bukti pembayaran'}</button>
            </div>
          </div>
        ) : (
          <p className="text-slate-600">QRIS penjual belum tersedia. Bayar tunai saat mengambil barang.</p>
        )
      )}
      {role === 'renter' && qris && r.payment_status === 'lunas' && (
        <><p className="text-emerald-700">✔ Pembayaran kamu sudah tercatat.</p>{proofLink}</>
      )}
      {role === 'renter' && qris && r.payment_status === 'menunggu_verifikasi' && (
        <><p className="text-amber-800">Bukti pembayaran terkirim dan sedang dicek penjual.</p>{proofLink}</>
      )}
      {role === 'renter' && !qris && open && (
        <p className="text-slate-600">Siapkan uang tunai <b>{rupiah(r.total_price)}</b> dan bayar ke penjual saat mengambil barang.</p>
      )}

      {/* ---------- PENJUAL ---------- */}
      {role === 'owner' && qris && r.payment_proof_url && ['lunas', 'menunggu_verifikasi'].includes(r.payment_status) && (
        <div className="space-y-2">
          <p>Pembeli sudah membayar dan mengirim bukti. Pastikan dana <b>{rupiah(r.total_price)}</b> benar-benar masuk ke e-wallet/bank kamu.</p>
          {proofLink}
          {open && (
            <div className="flex flex-wrap gap-2">
              {r.payment_status === 'menunggu_verifikasi' && <button className="btn" disabled={busy} onClick={() => verify('terima')}>Terima pembayaran</button>}
              <button className="btn-outline border-red-300 text-red-600" disabled={busy} onClick={() => verify('tolak')}>Bukti tidak sesuai</button>
            </div>
          )}
        </div>
      )}
      {role === 'owner' && qris && open && ['belum_bayar', 'ditolak'].includes(r.payment_status) && (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-slate-600">Menunggu pembeli membayar lewat QRIS.</p>
          <button className="btn-outline" disabled={busy} onClick={() => verify('tunai')}>Dibayar tunai saja</button>
        </div>
      )}
      {role === 'owner' && !qris && open && (
        <p className="text-slate-600">Terima uang tunai <b>{rupiah(r.total_price)}</b> saat menyerahkan barang. Status otomatis menjadi sudah dibayar.</p>
      )}

      {msg && <p className={msg.ok ? 'text-emerald-700' : 'text-red-600'}>{msg.text}</p>}
    </div>
  );
}
