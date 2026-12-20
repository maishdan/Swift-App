import React, { useEffect, useMemo, useRef } from 'react';
import { Platform, View, StyleSheet } from 'react-native';
import { Coord, SpeedBump } from '@/utils/maps';

interface WebInteractiveMapProps {
  center?: Coord | null;
  pickup?: Coord | null;
  destination?: Coord | null;
  driver?: Coord | null;
  driverLabel?: string;
  routeCoords?: Coord[];
  etaLabel?: string;
  etaSubLabel?: string;
  speedBumps?: SpeedBump[];
  onMapPress?: (coord: Coord) => void;
  onDriverPress?: () => void;
  fitPaddingBottom?: number;
  style?: any;
}

const LEAFLET_HTML = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<style>
  html, body, #map { height: 100%; width: 100%; margin: 0; padding: 0; background: #e5e7eb; font-family: system-ui, -apple-system, sans-serif; }
  .leaflet-control-zoom { margin-top: 76px !important; margin-left: 14px !important; border: none !important; box-shadow: 0 2px 8px rgba(0,0,0,0.18) !important; border-radius: 10px !important; overflow: hidden; }
  .eta-bubble {
    background: #064e3b; color: #fff; padding: 4px 10px; border-radius: 12px;
    border: 2px solid #fff; text-align: center; box-shadow: 0 2px 8px rgba(0,0,0,0.28);
    white-space: nowrap; transform: translate(-50%, -50%);
  }
  .eta-main { font-size: 12px; font-weight: 800; line-height: 14px; }
  .eta-sub { font-size: 10px; font-weight: 600; color: #a7f3d0; line-height: 12px; }
  .bump-badge {
    width: 22px; height: 22px; border-radius: 11px; background: #fef08a;
    border: 2px solid #b45309; color: #78350f; font-size: 11px; font-weight: 800;
    display: flex; align-items: center; justify-content: center;
    box-shadow: 0 1px 4px rgba(0,0,0,0.25);
  }
  .pickup-dot {
    width: 32px; height: 32px; border-radius: 16px; background: #2563eb;
    border: 2px solid #fff; box-shadow: 0 2px 8px rgba(0,0,0,0.35);
    display: flex; align-items: center; justify-content: center;
  }
  .dest-pin {
    width: 32px; height: 32px; border-radius: 16px; background: #dc2626;
    border: 2px solid #fff; box-shadow: 0 2px 8px rgba(0,0,0,0.35);
    display: flex; align-items: center; justify-content: center;
  }
  .driver-dot {
    width: 28px; height: 28px; border-radius: 14px; background: #064e3b; color: #fff;
    border: 2px solid #fff; display: flex; align-items: center; justify-content: center;
    font-size: 13px; font-weight: 800; box-shadow: 0 2px 8px rgba(0,0,0,0.35); cursor: pointer;
  }
</style>
</head>
<body>
<div id="map"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
  const map = L.map('map', { zoomControl: true, attributionControl: true }).setView([0, 0], 2);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap'
  }).addTo(map);

  let hasCentered = false;
  let lastRouteKey = '';
  let pickupMarker = null;
  let destMarker = null;
  let driverMarker = null;
  let outerLine = null;
  let innerLine = null;
  let etaMarker = null;
  let bumpLayer = L.layerGroup().addTo(map);
  let lastBumps = [];

  function renderBumps() {
    bumpLayer.clearLayers();
    if (map.getZoom() < 15) return;
    lastBumps.forEach(function (b) {
      L.marker([b.latitude, b.longitude], {
        icon: L.divIcon({ className: '', html: '<div class="bump-badge">!</div>', iconSize: [22, 22], iconAnchor: [11, 11] })
      }).bindTooltip('Speed bump (' + b.kind + ')').addTo(bumpLayer);
    });
  }

  map.on('zoomend', renderBumps);

  map.on('click', function (e) {
    window.parent.postMessage({
      type: 'SWIFT_MAP_PRESS',
      latitude: e.latlng.lat,
      longitude: e.latlng.lng
    }, '*');
  });

  function midpoint(coords) {
    if (!coords || coords.length === 0) return null;
    return coords[Math.floor(coords.length / 2)];
  }

  window.addEventListener('message', function (ev) {
    const msg = ev.data;
    if (!msg || msg.type !== 'SWIFT_MAP_UPDATE') return;
    const p = msg.payload || {};

    if (!hasCentered && p.center && typeof p.center.latitude === 'number') {
      hasCentered = true;
      map.setView([p.center.latitude, p.center.longitude], 15);
    }

    if (p.recenter && p.center && typeof p.center.latitude === 'number') {
      map.flyTo([p.center.latitude, p.center.longitude], 16, { duration: 0.6 });
    }

    // Pickup marker
    if (p.pickup && typeof p.pickup.latitude === 'number') {
      const ll = [p.pickup.latitude, p.pickup.longitude];
      if (!pickupMarker) {
        pickupMarker = L.marker(ll, {
          icon: L.divIcon({ className: '', html: '<div class="pickup-dot"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg></div>', iconSize: [32, 32], iconAnchor: [16, 16] })
        }).addTo(map);
      } else {
        pickupMarker.setLatLng(ll);
      }
      if (p.pickup.label) pickupMarker.bindTooltip(p.pickup.label);
    } else if (pickupMarker) {
      map.removeLayer(pickupMarker);
      pickupMarker = null;
    }

    // Destination marker
    if (p.destination && typeof p.destination.latitude === 'number') {
      const ll = [p.destination.latitude, p.destination.longitude];
      if (!destMarker) {
        destMarker = L.marker(ll, {
          icon: L.divIcon({ className: '', html: '<div class="dest-pin"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg></div>', iconSize: [32, 32], iconAnchor: [16, 16] })
        }).addTo(map);
      } else {
        destMarker.setLatLng(ll);
      }
      if (p.destination.label) destMarker.bindTooltip(p.destination.label);
    } else if (destMarker) {
      map.removeLayer(destMarker);
      destMarker = null;
    }

    // Driver marker
    if (p.driver && typeof p.driver.latitude === 'number') {
      const ll = [p.driver.latitude, p.driver.longitude];
      if (!driverMarker) {
        driverMarker = L.marker(ll, {
          icon: L.divIcon({ className: '', html: '<div class="driver-dot">D</div>', iconSize: [28, 28], iconAnchor: [14, 14] })
        }).addTo(map);
        driverMarker.on('click', function () {
          window.parent.postMessage({ type: 'SWIFT_DRIVER_PRESS' }, '*');
        });
      } else {
        driverMarker.setLatLng(ll);
      }
      if (p.driverLabel) driverMarker.bindTooltip(p.driverLabel);
    } else if (driverMarker) {
      map.removeLayer(driverMarker);
      driverMarker = null;
    }

    // Double-layered rounded road polyline
    const coords = Array.isArray(p.routeCoords) ? p.routeCoords : [];
    const latlngs = coords.map(function (c) { return [c.latitude, c.longitude]; });

    if (outerLine) { map.removeLayer(outerLine); outerLine = null; }
    if (innerLine) { map.removeLayer(innerLine); innerLine = null; }
    if (etaMarker) { map.removeLayer(etaMarker); etaMarker = null; }

    if (latlngs.length >= 2) {
      outerLine = L.polyline(latlngs, { color: '#065f46', weight: 9, lineCap: 'round', lineJoin: 'round', opacity: 0.95 }).addTo(map);
      innerLine = L.polyline(latlngs, { color: '#22c55e', weight: 5, lineCap: 'round', lineJoin: 'round', opacity: 1 }).addTo(map);

      if (p.etaLabel) {
        const mid = midpoint(coords);
        if (mid) {
          const html = '<div class="eta-bubble"><div class="eta-main">' + p.etaLabel + '</div>' +
            (p.etaSubLabel ? '<div class="eta-sub">' + p.etaSubLabel + '</div>' : '') + '</div>';
          etaMarker = L.marker([mid.latitude, mid.longitude], {
            interactive: false,
            icon: L.divIcon({ className: '', html: html, iconSize: [0, 0] })
          }).addTo(map);
        }
      }

      const routeKey = latlngs.length + ':' + latlngs[0][0].toFixed(4) + ':' + latlngs[latlngs.length - 1][0].toFixed(4) + ':' + latlngs[latlngs.length - 1][1].toFixed(4);
      if (routeKey !== lastRouteKey) {
        lastRouteKey = routeKey;
        hasCentered = true;
        map.fitBounds(outerLine.getBounds(), {
          paddingTopLeft: [44, 96],
          paddingBottomRight: [44, p.fitPaddingBottom || 240]
        });
      }
    } else {
      lastRouteKey = '';
    }

    lastBumps = Array.isArray(p.speedBumps) ? p.speedBumps : [];
    renderBumps();
  });

  window.parent.postMessage({ type: 'SWIFT_MAP_READY' }, '*');
</script>
</body>
</html>`;

export function WebInteractiveMap({
  center,
  pickup,
  destination,
  driver,
  driverLabel,
  routeCoords = [],
  etaLabel,
  etaSubLabel,
  speedBumps = [],
  onMapPress,
  onDriverPress,
  fitPaddingBottom = 240,
  style,
}: WebInteractiveMapProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const readyRef = useRef(false);

  const payload = useMemo(
    () => ({
      center: center || pickup || destination || null,
      pickup: pickup || null,
      destination: destination || null,
      driver: driver || null,
      driverLabel: driverLabel || '',
      routeCoords,
      etaLabel: etaLabel || '',
      etaSubLabel: etaSubLabel || '',
      speedBumps,
      fitPaddingBottom,
    }),
    [
      center,
      pickup,
      destination,
      driver,
      driverLabel,
      routeCoords,
      etaLabel,
      etaSubLabel,
      speedBumps,
      fitPaddingBottom,
    ]
  );

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;

    const sendUpdate = () => {
      if (!readyRef.current || !iframeRef.current?.contentWindow) return;
      iframeRef.current.contentWindow.postMessage({ type: 'SWIFT_MAP_UPDATE', payload }, '*');
    };

    const handleMessage = (event: MessageEvent) => {
      const msg = event.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'SWIFT_MAP_READY') {
        readyRef.current = true;
        sendUpdate();
      } else if (
        msg.type === 'SWIFT_MAP_PRESS' &&
        typeof msg.latitude === 'number' &&
        typeof msg.longitude === 'number'
      ) {
        onMapPress?.({ latitude: msg.latitude, longitude: msg.longitude });
      } else if (msg.type === 'SWIFT_DRIVER_PRESS') {
        onDriverPress?.();
      }
    };

    window.addEventListener('message', handleMessage);
    sendUpdate();
    return () => {
      window.removeEventListener('message', handleMessage);
    };
  }, [payload, onMapPress, onDriverPress]);

  if (Platform.OS !== 'web') return null;

  return (
    <View style={[styles.wrapper, style]}>
      <iframe
        ref={iframeRef}
        srcDoc={LEAFLET_HTML}
        title="Interactive Map"
        style={{
          width: '100%',
          height: '100%',
          border: 'none',
          display: 'block',
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#e5e7eb',
  },
});
