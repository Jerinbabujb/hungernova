// Free map: Leaflet + OpenStreetMap/CARTO tiles. No API key or billing.
import React, { useEffect } from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup, Polyline, Marker, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export const TYPE_COLORS = {
  food_bank: '#1f7a4d', free_meal: '#e8742a', community_fridge: '#2563a8', shelter: '#6b4fa3',
  collection_center: '#8a5a2b', warehouse: '#555', distribution_hub: '#0f766e', distribution: '#d62f6f',
  recovery: '#7c3aed', pickup: '#e8742a', dropoff: '#1f7a4d', me: '#2563a8',
};

function Fit({ points }) {
  const map = useMap();
  useEffect(() => {
    const b = points.filter((p) => p.lat != null).map((p) => [p.lat, p.lng]);
    if (b.length > 1) map.fitBounds(b, { padding: [30, 30], maxZoom: 14 });
    else if (b.length === 1) map.setView(b[0], 15);
  }, [JSON.stringify(points.map((p) => [p.lat, p.lng]))]);
  return null;
}

const num = (n, color) => L.divIcon({ className: '', html: `<div class="mapnum" style="background:${color}">${n}</div>`, iconSize: [24, 24] });

export default function Map({ points = [], height = 420, onSelect, route, center }) {
  const pts = points.filter((p) => p.lat != null && p.lng != null);
  const c = center || pts[0] || { lat: 33.7475, lng: -116.972 };
  return (
    <div className="map" style={{ height }}>
      <MapContainer center={[c.lat, c.lng]} zoom={12} style={{ height: '100%', width: '100%' }} scrollWheelZoom={false}>
        <TileLayer url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png" subdomains="abcd" attribution="© OpenStreetMap contributors © CARTO" />
        <Fit points={[...pts, ...(route || [])]} />
        {route && route.length > 1 ? <Polyline positions={route.map((r) => [r.lat, r.lng])} pathOptions={{ color: '#1f7a4d', dashArray: '6 6', weight: 4 }} /> : null}
        {pts.map((p, i) => {
          const color = TYPE_COLORS[p.kind] || '#1f7a4d';
          const popup = (
            <Popup>
              <b>{p.title}</b><br /><span style={{ color: '#555' }}>{p.sub}</span>
              {onSelect && p.id && p.kind !== 'me' ? <><br /><button className="btn small" style={{ marginTop: 6 }} onClick={() => onSelect(p.id)}>Details</button></> : null}
            </Popup>
          );
          return p.n ? <Marker key={i} position={[p.lat, p.lng]} icon={num(p.n, color)}>{popup}</Marker>
            : <CircleMarker key={i} center={[p.lat, p.lng]} radius={p.kind === 'me' ? 7 : 10} pathOptions={{ color: '#fff', weight: 2, fillColor: color, fillOpacity: 0.95 }}>{popup}</CircleMarker>;
        })}
      </MapContainer>
    </div>
  );
}
