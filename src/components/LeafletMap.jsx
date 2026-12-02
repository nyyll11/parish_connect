import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { DEFAULT_PARISH_ORIGIN } from '../lib/routing';

function createPinIcon({ label, color = '#5C3409', textColor = '#FFD400', size = 30 }) {
  return L.divIcon({
    className: 'custom-parish-pin',
    html: `<div style="
      width:${size}px;
      height:${size}px;
      border-radius:9999px;
      background:${color};
      color:${textColor};
      border:2.5px solid #FFFFFF;
      box-shadow:0 3px 10px rgba(0,0,0,0.35);
      display:flex;
      align-items:center;
      justify-content:center;
      font-weight:800;
      font-size:12px;
      font-family:Inter,sans-serif;
    ">${label}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

export default function LeafletMap({
  heightClass = 'h-56',
  interactivePin = false,
  pinPosition = null,
  onPinChange = null,
  origin = null,
  markers = [],
  selectedMarkerId = null,
  onSelectMarker = null,
  routePolyline = null,
  isLiveNavigating = false,
  focusPoint = null,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);
  const onPinChangeRef = useRef(onPinChange);
  const onSelectMarkerRef = useRef(onSelectMarker);

  onPinChangeRef.current = onPinChange;
  onSelectMarkerRef.current = onSelectMarker;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter = pinPosition
      ? [pinPosition.lat, pinPosition.lng]
      : origin
        ? [origin.lat, origin.lng]
        : [DEFAULT_PARISH_ORIGIN.lat, DEFAULT_PARISH_ORIGIN.lng];

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: 14,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    if (interactivePin) {
      map.on('click', (e) => {
        const lat = Number(e.latlng.lat.toFixed(6));
        const lng = Number(e.latlng.lng.toFixed(6));
        onPinChangeRef.current?.({ lat, lng });
      });
    }

    // Ensure proper sizing inside modals/tabs
    setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, [interactivePin]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const boundsPoints = [];

    // 1. Single draggable pin mode (for parishioner request modal)
    if (interactivePin && pinPosition) {
      const marker = L.marker([pinPosition.lat, pinPosition.lng], {
        draggable: true,
        icon: createPinIcon({ label: '📍', color: '#5C3409', textColor: '#FFD400', size: 34 }),
      });
      marker.on('dragend', (e) => {
        const ll = e.target.getLatLng();
        onPinChangeRef.current?.({
          lat: Number(ll.lat.toFixed(6)),
          lng: Number(ll.lng.toFixed(6)),
        });
      });
      marker.addTo(group);
      map.setView([pinPosition.lat, pinPosition.lng], Math.max(map.getZoom(), 15));
      return;
    }

    // 2. Origin marker (Priest GPS or Parish Church)
    if (origin) {
      const originMarker = L.marker([origin.lat, origin.lng], {
        icon: createPinIcon({
          label: isLiveNavigating ? '🧭' : '⛪',
          color: isLiveNavigating ? '#0284C7' : '#2563EB',
          textColor: '#FFFFFF',
          size: isLiveNavigating ? 36 : 32,
        }),
      }).bindPopup(origin.label || 'Starting Location');
      originMarker.addTo(group);
      boundsPoints.push([origin.lat, origin.lng]);
    }

    // 3. Pinned request markers
    markers.forEach((m, index) => {
      const isSelected = m.id === selectedMarkerId;
      const pin = L.marker([m.lat, m.lng], {
        icon: createPinIcon({
          label: String(index + 1),
          color: isSelected ? '#DC2626' : '#5C3409',
          textColor: isSelected ? '#FFFFFF' : '#FFD400',
          size: isSelected ? 34 : 28,
        }),
      });
      pin.bindPopup(
        `<div style="font-size:12px;"><strong>#${index + 1} ${m.title || ''}</strong><br/>${m.subtitle || ''}</div>`
      );
      pin.on('click', () => {
        onSelectMarkerRef.current?.(m.id);
      });
      pin.addTo(group);
      boundsPoints.push([m.lat, m.lng]);
    });

    // 4. Driving route polyline
    if (routePolyline && routePolyline.length >= 2) {
      const line = L.polyline(routePolyline, {
        color: '#2563EB',
        weight: 5,
        opacity: 0.85,
      }).addTo(group);
      boundsPoints.push(...line.getLatLngs().map((ll) => [ll.lat, ll.lng]));
    }

    if (focusPoint && focusPoint.lat && focusPoint.lng) {
      map.setView([focusPoint.lat, focusPoint.lng], 17, { animate: true });
    } else if (isLiveNavigating && origin) {
      map.setView([origin.lat, origin.lng], 17, { animate: true });
    } else if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 15);
    } else if (boundsPoints.length > 1) {
      map.fitBounds(boundsPoints, { padding: [32, 32], maxZoom: 16 });
    }
  }, [
    interactivePin,
    pinPosition,
    origin,
    markers,
    selectedMarkerId,
    routePolyline,
    isLiveNavigating,
    focusPoint,
  ]);

  return (
    <div
      ref={containerRef}
      className={`w-full overflow-hidden rounded-2xl border border-black/10 ${heightClass}`}
      style={{ zIndex: 1 }}
    />
  );
}
