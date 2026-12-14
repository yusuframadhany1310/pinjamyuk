import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const DEFAULT_CENTER = [-7.2575, 112.7521]; // Surabaya

const toNum = (v) => (v === null || v === undefined || v === '' ? null : Number(v));

/**
 * Peta OpenStreetMap sederhana.
 * - exact=true  : titik persis (dipakai setelah sewa disetujui / di profil pemilik)
 * - exact=false : lingkaran perkiraan ±400 m (dipakai di halaman publik)
 * - onPick(lat, lng) : jika diisi, klik peta untuk memilih titik
 */
export default function MapView({ lat, lng, exact = true, height = 260, onPick }) {
  const el = useRef(null);
  const map = useRef(null);
  const layer = useRef(null);
  const pickRef = useRef(onPick);
  pickRef.current = onPick;

  const la = toNum(lat);
  const ln = toNum(lng);

  useEffect(() => {
    map.current = L.map(el.current).setView(la != null ? [la, ln] : DEFAULT_CENTER, la != null ? 15 : 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map.current);
    map.current.on('click', (e) => pickRef.current?.(e.latlng.lat, e.latlng.lng));

    // Leaflet perlu menghitung ulang ukuran saat kotak peta berubah ukuran
    // (mis. setelah halaman selesai dimuat), kalau tidak peta hanya tampil sebagian.
    const ro = new ResizeObserver(() => map.current?.invalidateSize());
    ro.observe(el.current);
    const t = setTimeout(() => map.current?.invalidateSize(), 200);

    return () => { ro.disconnect(); clearTimeout(t); map.current.remove(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (layer.current) layer.current.remove();
    if (la == null || ln == null) return;
    layer.current = exact
      ? L.circleMarker([la, ln], { radius: 9, color: '#047857', fillColor: '#10b981', fillOpacity: 0.9 })
      : L.circle([la, ln], { radius: 400, color: '#059669', fillOpacity: 0.15 });
    layer.current.addTo(map.current);
    map.current.invalidateSize();
    map.current.setView([la, ln], Math.max(map.current.getZoom(), exact ? 16 : 15));
  }, [la, ln, exact]);

  return (
    <div
      ref={el}
      style={{ height, cursor: onPick ? 'crosshair' : undefined }}
      className="relative z-0 w-full overflow-hidden rounded-lg border"
    />
  );
}
