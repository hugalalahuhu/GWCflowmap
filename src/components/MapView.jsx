import { useEffect, useMemo, useState } from 'react';
import { MapContainer, Marker, TileLayer, ZoomControl, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { config } from '../lib/config';

function pinIcon(kind, count) {
  const size = kind === 'pin-selected' ? 46 : kind === 'pin-result' ? 24 : 36;
  const pin = document.createElement('div');
  pin.className = `pin ${kind}`;
  const label = document.createElement('span');
  label.textContent = kind === 'pin-unsafe' ? '!' : count || '';
  pin.append(label);
  return L.divIcon({ html: pin, className: 'pin-anchor', iconSize: [size, size], iconAnchor: [size / 2, size] });
}
const meIcon = L.divIcon({ html: '<div class="me-dot"></div>', className: 'pin-anchor', iconSize: [16, 16] });

function ShopMarker({ item, onClick }) {
  const icon = useMemo(() => pinIcon(item.kind, item.count), [item.kind, item.count]);
  return (
    <Marker position={item.position} icon={icon} title={item.title} alt={item.title}
      zIndexOffset={item.kind === 'pin-selected' ? 1000 : 0} eventHandlers={{ click: () => onClick(item.id) }} />
  );
}

function Watch({ onMove }) {
  const map = useMapEvents({ moveend: () => onMove(map.getZoom()) });
  useEffect(() => { onMove(map.getZoom()); }, [map]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export default function MapView({ onReady, onMove, markers, position, onMarkerClick }) {
  const [tilesFailed, setTilesFailed] = useState(false);
  return (
    <>
      <MapContainer ref={onReady} center={config.center} zoom={15} zoomControl={false} className="absolute inset-0 z-0">
        <TileLayer
          url={config.tileUrl}
          maxZoom={19}
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          eventHandlers={{ tileerror: () => setTilesFailed(true), tileload: () => setTilesFailed(false) }}
        />
        <ZoomControl position="bottomright" />
        <Watch onMove={onMove} />
        {markers.map((item) => <ShopMarker key={item.id} item={item} onClick={onMarkerClick} />)}
        {position && <Marker position={position} icon={meIcon} title="Your location" interactive={false} />}
      </MapContainer>
      {tilesFailed && (
        <div role="alert" className="error-box floating absolute inset-x-3 top-20 z-20 mx-auto max-w-md bg-white">
          Map images could not load. Check your connection.
        </div>
      )}
    </>
  );
}

export const boundsOf = (map) => {
  const b = map.getBounds();
  return { south: b.getSouth(), west: b.getWest(), north: b.getNorth(), east: b.getEast() };
};
