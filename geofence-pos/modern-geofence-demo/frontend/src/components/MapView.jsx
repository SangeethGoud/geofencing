import { useEffect, useRef } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';

const token = import.meta.env.VITE_MAPBOX_TOKEN || '';
mapboxgl.accessToken = token;

export default function MapView({ stores = [], heatmap = [], onUseLocation }) {
  const mapRef = useRef(null);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || !token) return;

    mapRef.current = new mapboxgl.Map({
      container: containerRef.current,
      style: 'mapbox://styles/mapbox/light-v11',
      center: [78.5, 17.44],
      zoom: 12.8,
    });

    mapRef.current.addControl(new mapboxgl.NavigationControl(), 'top-right');

    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !token) return;

    const markers = stores.map((store) => {
      const color = store.is_competitor ? '#ef4444' : '#2563eb';
      const marker = new mapboxgl.Marker({ color })
        .setLngLat([store.lng, store.lat])
        .setPopup(
          new mapboxgl.Popup({ offset: 18 }).setHTML(
            `<strong>${store.name}</strong><br/>${store.category}<br/>Radius: ${store.geofence_radius_m}m`
          )
        )
        .addTo(map);
      return marker;
    });

    return () => markers.forEach((m) => m.remove());
  }, [stores]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !token) return;

    const sourceId = 'traffic-heat';
    const layerId = 'traffic-heat-layer';

    const geojson = {
      type: 'FeatureCollection',
      features: heatmap.map((point) => ({
        type: 'Feature',
        properties: { weight: point.weight },
        geometry: {
          type: 'Point',
          coordinates: [point.lng, point.lat],
        },
      })),
    };

    const applyHeatmap = () => {
      if (map.getLayer(layerId)) map.removeLayer(layerId);
      if (map.getSource(sourceId)) map.removeSource(sourceId);

      map.addSource(sourceId, { type: 'geojson', data: geojson });
      map.addLayer({
        id: layerId,
        type: 'heatmap',
        source: sourceId,
        maxzoom: 15,
        paint: {
          'heatmap-weight': ['interpolate', ['linear'], ['get', 'weight'], 0, 0, 20, 1],
          'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 0, 1, 15, 3],
          'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 0, 2, 15, 26],
          'heatmap-opacity': 0.55,
        },
      });
    };

    if (map.isStyleLoaded()) {
      applyHeatmap();
    } else {
      map.once('load', applyHeatmap);
    }
  }, [heatmap]);

  if (!token) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
        <h3 className="text-base font-semibold text-slate-900">Geofence Map</h3>
        <p className="mt-3 text-sm text-slate-500">
          Add <code>VITE_MAPBOX_TOKEN</code> in frontend <code>.env</code> to render Mapbox map.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-base font-semibold text-slate-900">Geofence + Competitor Map</h3>
        <button
          type="button"
          onClick={onUseLocation}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
        >
          Use Real Location
        </button>
      </div>
      <div ref={containerRef} className="h-[460px] w-full overflow-hidden rounded-xl border border-slate-200" />
      <p className="mt-2 text-xs text-slate-400">Blue markers are your stores. Red markers are competitors.</p>
    </div>
  );
}
