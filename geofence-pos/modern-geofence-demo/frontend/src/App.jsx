import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';

import {
  connectCluster,
  connectMongo,
  fetchClusterState,
  fetchMongoDocuments,
  fetchMongoState,
  fetchOverview,
  fetchRecommendation,
  fetchStores,
  ingestEvent,
  insertMongoDocument,
  runDemo,
} from './api';
import ClusterPanel from './components/ClusterPanel';
import KpiCard from './components/KpiCard';
import OfferPanel from './components/OfferPanel';

const MapView = lazy(() => import('./components/MapView'));
const TrafficChart = lazy(() => import('./components/TrafficChart'));

const REFRESH_MS = 12000;

export default function App() {
  const [stores, setStores] = useState([]);
  const [overview, setOverview] = useState(null);
  const [recommendation, setRecommendation] = useState(null);
  const [clusterState, setClusterState] = useState(null);
  const [mongoState, setMongoState] = useState(null);
  const [mongoDocs, setMongoDocs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('Ready');
  const [isStoreStreamLive, setIsStoreStreamLive] = useState(false);

  const loadCoreData = useCallback(async () => {
    const [overviewRes, recommendationRes, clusterRes, mongoRes, docsRes] = await Promise.all([
      fetchOverview(),
      fetchRecommendation(),
      fetchClusterState(),
      fetchMongoState(),
      fetchMongoDocuments(20),
    ]);
    setOverview(overviewRes);
    setRecommendation(recommendationRes);
    setClusterState(clusterRes);
    setMongoState(mongoRes);
    setMongoDocs(docsRes);
  }, []);

  const loadStoresFallback = useCallback(async () => {
    const storesRes = await fetchStores();
    setStores(storesRes);
  }, []);

  const loadData = useCallback(async () => {
    await Promise.all([loadCoreData(), loadStoresFallback()]);
  }, [loadCoreData, loadStoresFallback]);

  useEffect(() => {
    loadData().catch(() => setStatus('Failed to fetch dashboard data.'));
  }, [loadData]);

  useEffect(() => {
    const intervalId = setInterval(() => {
      loadCoreData().catch(() => {
        // Keep silent for background refresh to avoid status flicker.
      });
      if (!isStoreStreamLive) {
        loadStoresFallback().catch(() => {
          // Keep silent for background refresh to avoid status flicker.
        });
      }
    }, REFRESH_MS);

    return () => clearInterval(intervalId);
  }, [isStoreStreamLive, loadCoreData, loadStoresFallback]);

  useEffect(() => {
    const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';
    const parsed = new URL(apiBaseUrl);
    const wsProtocol = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsPath = `${parsed.pathname.replace(/\/$/, '')}/stores/ws`;
    const wsUrl = `${wsProtocol}//${parsed.host}${wsPath}`;

    let isUnmounted = false;
    let reconnectTimer;
    let socket;

    const connect = () => {
      if (isUnmounted) return;
      try {
        socket = new WebSocket(wsUrl);
      } catch {
        reconnectTimer = setTimeout(connect, 3000);
        return;
      }

      socket.onopen = () => {
        setIsStoreStreamLive(true);
      };

      socket.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (payload.type === 'stores_snapshot' && Array.isArray(payload.stores)) {
            setStores(payload.stores);
          }
        } catch {
          // Ignore malformed stream messages.
        }
      };

      socket.onclose = () => {
        setIsStoreStreamLive(false);
        if (!isUnmounted) {
          reconnectTimer = setTimeout(connect, 3000);
        }
      };

      socket.onerror = () => {
        setIsStoreStreamLive(false);
      };
    };

    connect();

    return () => {
      isUnmounted = true;
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
      }
      if (socket && socket.readyState < 2) {
        socket.close();
      }
    };
  }, []);

  const handleDemoRun = async () => {
    try {
      setLoading(true);
      setStatus('Running demo simulation...');
      const result = await runDemo(40);
      await loadData();
      setStatus(`Demo completed. Events: ${result.processed}, Offers: ${result.offers}`);
    } catch {
      setStatus('Demo simulation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleLiveLocationEvent = async () => {
    if (!navigator.geolocation) {
      setStatus('Geolocation is not supported in this browser.');
      return;
    }

    setStatus('Detecting your location...');

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const payload = {
            customer_id: 'live-user',
            phone_number: null,
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            source: 'live',
          };
          const result = await ingestEvent(payload);
          await loadData();
          setStatus(`Live location ingested. Triggered offers: ${result.offers.length}`);
        } catch {
          setStatus('Unable to process live location event.');
        }
      },
      () => {
        setStatus('Location permission denied or unavailable.');
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 2000,
      }
    );
  };

  const handleClusterConnect = async (payload) => {
    try {
      const result = await connectCluster(payload);
      setClusterState(result);
      setStatus(result.connected ? 'Cluster connected and shown on dashboard.' : 'Cluster saved, but host was unreachable.');
    } catch {
      setStatus('Failed to connect cluster.');
    }
  };

  const handleMongoConnect = async (payload) => {
    try {
      const result = await connectMongo(payload);
      setMongoState(result);
      const docs = await fetchMongoDocuments(20);
      setMongoDocs(docs);
      setStatus(result.connected ? 'MongoDB connected. You can now insert records.' : 'MongoDB connect failed.');
    } catch {
      setStatus('Failed to connect MongoDB cluster.');
    }
  };

  const handleMongoInsert = async (payload) => {
    try {
      await insertMongoDocument(payload);
      const docs = await fetchMongoDocuments(20);
      setMongoDocs(docs);
      setStatus('MongoDB updated and reflected in dashboard.');
    } catch {
      setStatus('Failed to insert into MongoDB.');
    }
  };

  const kpis = useMemo(() => {
    if (!overview) return [];
    return [
      {
        title: 'Total Events',
        value: overview.total_events,
        subtitle: 'Customer location pings captured',
      },
      {
        title: 'Offers Triggered',
        value: overview.triggered_offers,
        subtitle: 'Geofence + competitor logic',
      },
      {
        title: 'Unique Customers',
        value: overview.unique_customers,
        subtitle: 'Deduplicated customer IDs',
      },
      {
        title: 'Active Stores',
        value: overview.active_stores,
        subtitle: 'Brand-owned store locations',
      },
    ];
  }, [overview]);

  return (
    <main className="mx-auto max-w-[1600px] p-5 lg:p-7">
      <header className="mb-5 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900 lg:text-2xl">Geofence Marketing Command Center</h1>
            <p className="mt-1 text-sm text-slate-500">
              Real-time geofence analytics, AI recommendations, and competitor conquest campaigns.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDemoRun}
              disabled={loading}
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? 'Running Demo...' : 'Run Demo Mode'}
            </button>
          </div>
        </div>
      </header>

      <section className="dashboard-grid">
        {kpis.map((kpi) => (
          <div key={kpi.title} className="col-span-12 md:col-span-3">
            <KpiCard {...kpi} />
          </div>
        ))}

        <div className="col-span-12 lg:col-span-8">
          <Suspense fallback={<div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft text-sm text-slate-500">Loading map...</div>}>
            <MapView stores={stores} heatmap={overview?.heatmap_points || []} onUseLocation={handleLiveLocationEvent} />
          </Suspense>
        </div>

        <div className="col-span-12 lg:col-span-4 space-y-4">
          <OfferPanel recommendation={recommendation} />
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
            <h3 className="text-base font-semibold text-slate-900">Status</h3>
            <p className="mt-3 text-sm text-slate-600">{status}</p>
            <p className="mt-3 text-xs text-slate-400">
              {isStoreStreamLive
                ? 'Store sync is live via MongoDB stream.'
                : 'Store stream offline, using periodic sync fallback.'}
            </p>
          </div>
        </div>

        <div className="col-span-12 lg:col-span-7">
          <Suspense fallback={<div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft text-sm text-slate-500">Loading chart...</div>}>
            <TrafficChart points={overview?.hourly_traffic || []} />
          </Suspense>
        </div>

        <div className="col-span-12 lg:col-span-5 space-y-4">
          <ClusterPanel
            clusterState={clusterState}
            mongoState={mongoState}
            mongoDocs={mongoDocs}
            onConnect={handleClusterConnect}
            onMongoConnect={handleMongoConnect}
            onMongoInsert={handleMongoInsert}
          />
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
            <h3 className="text-base font-semibold text-slate-900">Store Portfolio</h3>
            <div className="mt-4 space-y-2">
              {stores.map((store) => (
                <div
                  key={store.id ?? `${store.name}-${store.lat}-${store.lng}`}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{store.name}</p>
                    <p className="text-xs text-slate-500">{store.category}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-semibold text-slate-700">{store.geofence_radius_m}m</p>
                    <p className={`text-[11px] ${store.is_competitor ? 'text-rose-600' : 'text-emerald-600'}`}>
                      {store.is_competitor ? 'Competitor' : 'Owned'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
