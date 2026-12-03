import 'leaflet/dist/leaflet.css';
import { router } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { typeThemes } from '@/theme/theme';
import type { Race } from '@/types/race';

type LeafletNS = typeof import('leaflet');

/**
 * Carte web : Leaflet + tuiles OpenStreetMap (gratuit, sans clé).
 * Leaflet est chargé dynamiquement côté client (il touche `window`).
 */
export default function RaceMap({ races, userLocation }: { races: Race[]; userLocation?: { lat: number; lng: number } | null }) {
  const { t } = useTranslation();
  const elRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import('leaflet').Map | null>(null);
  const layerRef = useRef<import('leaflet').LayerGroup | null>(null);
  const leafletRef = useRef<LeafletNS | null>(null);
  const [ready, setReady] = React.useState(false);

  useEffect(() => {
    let disposed = false;
    void import('leaflet').then((mod) => {
      if (disposed || !elRef.current) return;
      const L: LeafletNS = (mod as unknown as { default?: LeafletNS }).default ?? mod;
      leafletRef.current = L;
      const map = L.map(elRef.current, { scrollWheelZoom: true, zoomControl: false }).setView([46.6, 2.5], 5);
      L.control.zoom({ position: 'bottomright' }).addTo(map);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
      layerRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;
      setReady(true);
    });
    return () => {
      disposed = true;
      mapRef.current?.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!ready || !L || !map || !layer) return;
    layer.clearLayers();
    const bounds: [number, number][] = [];

    for (const r of races) {
      const th = typeThemes[r.race_type];
      const icon = L.divIcon({
        className: '',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        html: `<div style="width:28px;height:28px;border-radius:50%;background:linear-gradient(135deg,${th.gradient[0]},${th.gradient[1]});border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.4)"></div>`,
      });
      const marker = L.marker([r.lat, r.lng], { icon, title: r.name, alt: r.name });

      // Popup construit via le DOM (pas de HTML injecté depuis les données).
      const box = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = r.name;
      const sub = document.createElement('div');
      sub.textContent = `${r.city}, ${r.country_code}`;
      const link = document.createElement('a');
      link.href = `/race/${encodeURIComponent(r.slug)}`;
      link.textContent = t('map.viewRace');
      link.style.cssText = 'display:inline-block;margin-top:6px;color:#9A3412;font-weight:700';
      link.addEventListener('click', (e) => {
        e.preventDefault();
        router.push({ pathname: '/race/[slug]', params: { slug: r.slug } });
      });
      box.append(title, sub, link);
      marker.bindPopup(box);
      marker.addTo(layer);
      bounds.push([r.lat, r.lng]);
    }

    if (userLocation) {
      L.circleMarker([userLocation.lat, userLocation.lng], { radius: 8, color: '#fff', weight: 3, fillColor: '#2563EB', fillOpacity: 1 }).addTo(layer);
      bounds.push([userLocation.lat, userLocation.lng]);
    }
    if (bounds.length > 0) map.fitBounds(bounds, { padding: [40, 40], maxZoom: 11 });
  }, [races, userLocation, ready, t]);

  return <div ref={elRef} role="region" aria-label={t('map.title')} style={{ flex: 1, width: '100%', height: '100%', minHeight: 360, zIndex: 0 }} />;
}
