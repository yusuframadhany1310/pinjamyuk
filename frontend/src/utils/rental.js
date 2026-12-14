// Aturan tombol aksi pesanan per peran & status (sama dengan TRANSITIONS di backend)
export function actionsFor(role, r) {
  const dep = r.deposit_type !== 'Tanpa jaminan' ? r.deposit_type : null;
  const A = {
    owner: {
      diajukan: [['disetujui', 'Terima pesanan'], ['ditolak', 'Tolak']],
      disetujui: [['dipinjam', r.payment_method !== 'qris' && r.payment_status !== 'lunas'
        ? `Konfirmasi barang sudah diambil & uang tunai diterima${dep ? ` (${dep} diterima)` : ''}`
        : `Konfirmasi barang sudah diambil${dep ? ` (${dep} diterima)` : ''}`]],
      dipinjam: [['selesai', `Konfirmasi barang sudah dikembalikan${dep ? ` (${dep} dikembalikan)` : ''}`]],
      dikembalikan: [['selesai', `Konfirmasi barang sudah dikembalikan${dep ? ` (${dep} dikembalikan)` : ''}`]],
    },
    renter: {
      diajukan: [['dibatalkan', 'Batalkan pesanan']],
      disetujui: [['dibatalkan', 'Batalkan pesanan']],
      dipinjam: [['dikembalikan', 'Sudah saya kembalikan']],
    },
  };
  // QRIS: barang baru boleh diserahkan setelah dibayar; bayar di tempat: dibayar saat serah terima
  if (role === 'owner' && r.status === 'disetujui' && r.payment_method === 'qris' && r.payment_status !== 'lunas') return [];
  return A[role][r.status] || [];
}

export const STATUS_LABEL = {
  diajukan: 'Diajukan', disetujui: 'Diterima', dipinjam: 'Dipinjam', dikembalikan: 'Dikembalikan',
  selesai: 'Selesai', ditolak: 'Ditolak', dibatalkan: 'Dibatalkan',
};

export const COLORS = {
  diajukan: 'bg-amber-100 text-amber-700', disetujui: 'bg-blue-100 text-blue-700', dipinjam: 'bg-indigo-100 text-indigo-700',
  dikembalikan: 'bg-teal-100 text-teal-700', selesai: 'bg-emerald-100 text-emerald-700',
  ditolak: 'bg-red-100 text-red-700', dibatalkan: 'bg-slate-200 text-slate-600',
};

// Tahapan pesanan (urutannya beda untuk QRIS dan bayar di tempat)
const RANK = { diajukan: 0, disetujui: 1, dipinjam: 2, dikembalikan: 3, selesai: 4 };
export function steps(r) {
  const k = RANK[r.status] ?? 0;
  const paid = r.payment_status === 'lunas';
  if (r.payment_method === 'qris') {
    return [
      ['Pesanan diajukan', true],
      ['Sudah dibayar (QRIS)', paid || k >= 2],
      ['Diterima penjual', k >= 1],
      ['Barang diambil', k >= 2],
      ['Barang dikembalikan', k >= 3],
      ['Selesai', k >= 4],
    ];
  }
  return [
    ['Pesanan diajukan', true],
    ['Diterima penjual', k >= 1],
    ['Bayar tunai & ambil barang', k >= 2],
    ['Barang dikembalikan', k >= 3],
    ['Selesai', k >= 4],
  ];
}
