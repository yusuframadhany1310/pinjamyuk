import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { photo, rupiah } from '../api/client';

export default function Home() {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [areas, setAreas] = useState([]);
  const [filter, setFilter] = useState({ q: '', category: '', area: '', start: '', end: '' });
  const [coords, setCoords] = useState(null); // lokasi penyewa untuk urutan terdekat
  const [loading, setLoading] = useState(true);
  const [geoMsg, setGeoMsg] = useState('');

  const load = async (c = coords) => {
    setLoading(true);
    const params = Object.fromEntries(Object.entries(filter).filter(([, v]) => v));
    if (c) Object.assign(params, { lat: c.lat, lng: c.lng });
    const { data } = await api.get('/items', { params });
    setItems(data);
    setLoading(false);
  };

  useEffect(() => {
    api.get('/categories').then((r) => setCategories(r.data));
    api.get('/items/areas').then((r) => setAreas(r.data));
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = (k) => (e) => setFilter({ ...filter, [k]: e.target.value });

  const sortNearest = () => {
    if (!navigator.geolocation) return setGeoMsg('Browser tidak mendukung lokasi');
    setGeoMsg('Mengambil lokasimu...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const c = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCoords(c); setGeoMsg('Diurutkan dari yang terdekat'); load(c);
      },
      () => setGeoMsg('Izin lokasi ditolak')
    );
  };

  return (
    <div className="space-y-6">
      <form onSubmit={(e) => { e.preventDefault(); load(); }} className="card grid gap-3 md:grid-cols-6">
        <input className="input md:col-span-2" placeholder="Cari kamera, tenda, tripod..." value={filter.q} onChange={set('q')} />
        <select className="input" value={filter.category} onChange={set('category')}>
          <option value="">Semua kategori</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select className="input" value={filter.area} onChange={set('area')}>
          <option value="">Semua area</option>
          {areas.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <input className="input" type="date" title="Tersedia mulai" value={filter.start} onChange={set('start')} />
        <input className="input" type="date" title="Tersedia sampai" value={filter.end} onChange={set('end')} />
        <div className="flex flex-wrap items-center gap-3 md:col-span-6">
          <button className="btn">Cari</button>
          <button type="button" className="btn-outline" onClick={sortNearest}>📍 Urutkan dari terdekat</button>
          {geoMsg && <span className="text-sm text-slate-500">{geoMsg}</span>}
        </div>
      </form>

      {loading ? <p>Memuat...</p> : items.length === 0 ? (
        <p className="text-slate-500">Belum ada barang yang cocok.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
          {items.map((it) => (
            <Link key={it.id} to={`/barang/${it.id}`} className="card transition hover:shadow-md">
              <img src={photo(it.photo_url)} alt={it.name} className="mb-3 h-40 w-full rounded-lg object-cover" />
              <p className="text-xs text-slate-500">{it.category_name}</p>
              <h3 className="font-semibold">{it.name}</h3>
              <p className="font-bold text-emerald-600">{rupiah(it.price_per_day)} <span className="text-sm font-normal text-slate-500">/ 24 jam</span></p>
              <p className="text-xs text-slate-500">
                📍 {it.area || 'Lokasi belum diisi'}
                {it.distance_km != null && <> · <b>{it.distance_km} km</b></>}
              </p>
              <p className="text-xs text-slate-500">
                {it.shop_name || it.owner_name} · Jaminan: {it.deposit_type}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
