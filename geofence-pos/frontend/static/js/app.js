// ── Config ────────────────────────────────────────────────────────────────
const API = '';  // Same origin
const GEOFENCE_RADIUS = 100; // meters
const CHECK_INTERVAL = 1500; // ms between geofence checks
const SIM_INTERVAL = 800;    // ms between customer movement steps

// ── State ─────────────────────────────────────────────────────────────────
let map, customerMarker, geofenceCircles = [], storeMarkers = [];
let stores = [], customers = [], currentCustomer = null;
let simRunning = false, simTimer = null, checkTimer = null;
let simPath = [], simIndex = 0;
let toastQueue = [], toastActive = false;
let eventCount = 0, notifCount = 0;
let activePromos = [];

// ── Init ──────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  initMap();
  await loadStores();
  await loadCustomers();
  await refreshDashboard();
  setInterval(refreshDashboard, 8000);
});

// ── Map ───────────────────────────────────────────────────────────────────
function initMap() {
  map = L.map('map', {
    center: [17.4400, 78.5000],
    zoom: 15,
    zoomControl: true,
    attributionControl: false
  });

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
  }).addTo(map);

  // Allow manual customer placement by click
  map.on('click', (e) => {
    if (!simRunning) {
      moveCustomerTo(e.latlng.lat, e.latlng.lng);
      checkGeofence(e.latlng.lat, e.latlng.lng);
    }
  });
}

// ── Store Icons ───────────────────────────────────────────────────────────
const CATEGORY_ICONS = {
  'Sports & Fitness': '👟',
  'Electronics': '💻',
  'Grocery & Food': '🛒',
  'Fashion & Apparel': '👗',
  'Books & Stationery': '📚',
};

function createStoreIcon(store) {
  const emoji = CATEGORY_ICONS[store.category] || '🏪';
  return L.divIcon({
    html: `
      <div style="
        width:38px;height:38px;
        background:${store.color}22;
        border:2px solid ${store.color};
        border-radius:50% 50% 50% 0;
        transform:rotate(-45deg);
        display:flex;align-items:center;justify-content:center;
        box-shadow:0 0 12px ${store.color}66;
      ">
        <span style="transform:rotate(45deg);font-size:16px;">${emoji}</span>
      </div>`,
    iconSize: [38, 38],
    iconAnchor: [19, 38],
    popupAnchor: [0, -40],
    className: ''
  });
}

function createCustomerIcon() {
  return L.divIcon({
    html: `
      <div style="
        width:18px;height:18px;
        background:#2563eb;
        border:3px solid #fff;
        border-radius:50%;
        box-shadow:0 0 0 3px rgba(37,99,235,0.25), 0 2px 6px rgba(37,99,235,0.4);
        animation:markerPulse 2s infinite;
      "></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
    className: ''
  });
}

// ── Load Data ─────────────────────────────────────────────────────────────
async function loadStores() {
  const res = await fetch(`${API}/api/stores`);
  stores = await res.json();
  renderStores();
}

async function loadCustomers() {
  const res = await fetch(`${API}/api/customers`);
  customers = await res.json();
  const sel = document.getElementById('customerSelect');
  sel.innerHTML = customers.map(c =>
    `<option value="${c.id}">${c.name} (${c.loyalty_tier})</option>`
  ).join('');
  if (customers.length) {
    currentCustomer = customers[0];
    sel.value = customers[0].id;
  }
  sel.addEventListener('change', (e) => {
    currentCustomer = customers.find(c => c.id === e.target.value);
  });
}

function renderStores() {
  storeMarkers.forEach(m => map.removeLayer(m));
  geofenceCircles.forEach(c => map.removeLayer(c));
  storeMarkers = []; geofenceCircles = [];

  stores.forEach(store => {
    // Geofence circle
    const circle = L.circle([store.lat, store.lng], {
      radius: GEOFENCE_RADIUS,
      color: store.color,
      fillColor: store.color,
      fillOpacity: 0.07,
      weight: 1.5,
      dashArray: '4 4',
    }).addTo(map);
    geofenceCircles.push(circle);

    // Store marker
    const marker = L.marker([store.lat, store.lng], {
      icon: createStoreIcon(store)
    }).addTo(map);

    marker.bindPopup(`
      <div class="store-popup">
        <h3>${CATEGORY_ICONS[store.category] || '🏪'} ${store.name}</h3>
        <p>📍 ${store.address}</p>
        <p>🏷️ ${store.category}</p>
        <p>⭐ ${store.rating}/5.0</p>
        <p style="color:#8899bb;font-size:11px;margin-top:6px;">Geofence: ${GEOFENCE_RADIUS}m radius</p>
      </div>
    `);
    storeMarkers.push(marker);
  });

  // Place customer marker at center
  placeCustomerMarker(17.4360, 78.4940);

  // Render store performance cards
  renderStoreCards();
}

function placeCustomerMarker(lat, lng) {
  if (customerMarker) map.removeLayer(customerMarker);
  customerMarker = L.marker([lat, lng], {
    icon: createCustomerIcon(),
    zIndexOffset: 1000
  }).addTo(map);
  customerMarker.bindTooltip('📍 Customer', { permanent: false, className: 'customer-tooltip' });
}

function moveCustomerTo(lat, lng) {
  if (!customerMarker) {
    placeCustomerMarker(lat, lng);
  } else {
    customerMarker.setLatLng([lat, lng]);
  }
  updateDistanceReadout(lat, lng);
}

function updateDistanceReadout(lat, lng) {
  if (!stores.length) return;
  let nearest = null, minDist = Infinity;
  stores.forEach(s => {
    const d = haversine(lat, lng, s.lat, s.lng);
    if (d < minDist) { minDist = d; nearest = s; }
  });
  document.getElementById('nearestStore').textContent = nearest?.name || '—';
  const distEl = document.getElementById('nearestDist');
  const dist = Math.round(minDist);
  distEl.textContent = dist + 'm';
  distEl.style.color = dist <= GEOFENCE_RADIUS ? '#e05a00' : '#2563eb';
}

// ── Haversine Distance ─────────────────────────────────────────────────────
function haversine(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const dLat = (lat2-lat1)*Math.PI/180;
  const dLng = (lng2-lng1)*Math.PI/180;
  const a = Math.sin(dLat/2)**2 +
    Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLng/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

// ── Geofence Check ────────────────────────────────────────────────────────
async function checkGeofence(lat, lng) {
  if (!currentCustomer) return;
  try {
    const res = await fetch(`${API}/api/check-geofence`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customer_id: currentCustomer.id, lat, lng })
    });
    const data = await res.json();
    if (data.triggered?.length) {
      data.triggered.forEach(event => {
        showOfferToast(event);
        addNotification(event);
        addLogEntry(event);
        addActivePromo(event);
        flashGeofenceCircle(event.store_id);
      });
      await refreshDashboard();
    }
  } catch(e) {
    console.error('Geofence check failed:', e);
  }
}

function flashGeofenceCircle(storeId) {
  const idx = stores.findIndex(s => s.id === storeId);
  if (idx < 0) return;
  const circle = geofenceCircles[idx];
  const store = stores[idx];
  let flashes = 0;
  const iv = setInterval(() => {
    circle.setStyle({ fillOpacity: flashes % 2 === 0 ? 0.35 : 0.07, weight: flashes % 2 === 0 ? 3 : 1.5 });
    if (++flashes > 5) { clearInterval(iv); circle.setStyle({ fillOpacity: 0.07, weight: 1.5 }); }
  }, 250);
}

// ── Simulation ────────────────────────────────────────────────────────────
function generateSimPath() {
  // Start far from stores, walk toward one
  const target = stores[Math.floor(Math.random() * stores.length)];
  const startLat = target.lat + (Math.random() - 0.5) * 0.006;
  const startLng = target.lng + (Math.random() - 0.5) * 0.006;

  const steps = 60;
  const path = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    // Walk towards target with slight wobble
    const wobbleLat = (Math.random() - 0.5) * 0.0001;
    const wobbleLng = (Math.random() - 0.5) * 0.0001;
    path.push({
      lat: startLat + (target.lat - startLat) * t + wobbleLat,
      lng: startLng + (target.lng - startLng) * t + wobbleLng
    });
  }
  // After reaching target, wander to another store
  const target2 = stores[(stores.findIndex(s=>s.id===target.id)+1) % stores.length];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    path.push({
      lat: target.lat + (target2.lat - target.lat) * t + (Math.random()-0.5)*0.0001,
      lng: target.lng + (target2.lng - target.lng) * t + (Math.random()-0.5)*0.0001
    });
  }
  return path;
}

function toggleSimulation() {
  if (simRunning) stopSimulation();
  else startSimulation();
}

function startSimulation() {
  simRunning = true;
  simPath = generateSimPath();
  simIndex = 0;

  const btn = document.getElementById('simBtn');
  btn.innerHTML = '<span class="btn-icon">■</span> Stop';
  btn.classList.add('running');

  const dot = document.getElementById('statusDot');
  dot.classList.add('active');
  document.getElementById('statusText').textContent = 'Simulating Movement';

  // Step through path
  simTimer = setInterval(() => {
    if (simIndex >= simPath.length) {
      // Loop: generate new path
      simPath = generateSimPath();
      simIndex = 0;
      return;
    }
    const pos = simPath[simIndex++];
    moveCustomerTo(pos.lat, pos.lng);

    // Check geofence every ~3 steps
    if (simIndex % 3 === 0) {
      checkGeofence(pos.lat, pos.lng);
    }
  }, SIM_INTERVAL);
}

function stopSimulation() {
  simRunning = false;
  clearInterval(simTimer);
  clearInterval(checkTimer);
  simTimer = null;

  const btn = document.getElementById('simBtn');
  btn.innerHTML = '<span class="btn-icon">▶</span> Simulate';
  btn.classList.remove('running');

  document.getElementById('statusDot').classList.remove('active');
  document.getElementById('statusText').textContent = 'System Ready';
}

// ── Toast ─────────────────────────────────────────────────────────────────
function showOfferToast(event) {
  toastQueue.push(event);
  if (!toastActive) processToastQueue();
}

function processToastQueue() {
  if (!toastQueue.length) { toastActive = false; return; }
  toastActive = true;
  const event = toastQueue.shift();
  const toast = document.getElementById('offerToast');
  const offer = event.offer;

  document.getElementById('toastBody').innerHTML = `
    <div style="font-weight:700;font-size:15px;margin-bottom:6px;">${offer.offer_text}</div>
    <div style="color:#8899bb;font-size:12px;">📍 ${offer.store_name}</div>
    <div style="color:#8899bb;font-size:12px;">👤 ${event.customer_name}</div>
    <div style="margin-top:8px;font-size:12px;color:#ffd740;">${offer.personalization_tag}</div>
  `;
  document.getElementById('toastFooter').innerHTML = `
    ⏱ Valid for next ${offer.valid_minutes} minutes &nbsp;|&nbsp; ${Math.round(event.distance_m)}m away
  `;

  toast.classList.add('visible');

  // Auto-hide and process next
  setTimeout(() => {
    toast.classList.remove('visible');
    setTimeout(processToastQueue, 400);
  }, 6000);
}

function closeToast() {
  document.getElementById('offerToast').classList.remove('visible');
  setTimeout(processToastQueue, 400);
}

// ── Notifications ─────────────────────────────────────────────────────────
function addNotification(event) {
  const offer = event.offer;
  notifCount++;
  document.getElementById('notifCount').textContent = notifCount;

  const list = document.getElementById('notifList');
  const empty = list.querySelector('.notif-empty');
  if (empty) empty.remove();

  const time = new Date(event.timestamp).toLocaleTimeString('en-IN', {
    hour: '2-digit', minute: '2-digit', second: '2-digit'
  });

  const item = document.createElement('div');
  item.className = 'notif-item';
  item.innerHTML = `
    <div class="notif-item-top">
      <span class="notif-store">${CATEGORY_ICONS[event.store_category] || '🏪'} ${event.store_name}</span>
      <span class="notif-time">${time}</span>
    </div>
    <div class="notif-offer">${offer.offer_text}</div>
    <div class="notif-meta">👤 ${event.customer_name} &nbsp;·&nbsp; ${Math.round(event.distance_m)}m away</div>
  `;
  list.insertBefore(item, list.firstChild);

  // Keep max 20
  const items = list.querySelectorAll('.notif-item');
  if (items.length > 20) items[items.length-1].remove();
}

// ── Event Log ─────────────────────────────────────────────────────────────
function addLogEntry(event) {
  eventCount++;
  document.getElementById('logCount').textContent = eventCount + ' events';

  const log = document.getElementById('eventLog');
  const empty = log.querySelector('.log-empty');
  if (empty) empty.remove();

  const time = new Date(event.timestamp).toLocaleTimeString('en-IN', { hour12: false });
  const entry = document.createElement('div');
  entry.className = 'log-entry';
  entry.innerHTML = `<span class="log-ts">[${time}]</span> <span class="log-event">OFFER</span> → <span class="log-customer">${event.customer_name}</span> @ <span class="log-store">${event.store_name}</span>`;
  log.insertBefore(entry, log.firstChild);

  const entries = log.querySelectorAll('.log-entry');
  if (entries.length > 30) entries[entries.length-1].remove();
}

// ── Active Promos ─────────────────────────────────────────────────────────
function addActivePromo(event) {
  const offer = event.offer;
  activePromos.unshift({ event, expiresAt: Date.now() + offer.valid_minutes * 60000 });

  renderPromos();

  // Remove expired
  setTimeout(() => {
    activePromos = activePromos.filter(p => p.expiresAt > Date.now());
    renderPromos();
  }, offer.valid_minutes * 60000);
}

function renderPromos() {
  const list = document.getElementById('promoList');
  if (!activePromos.length) {
    list.innerHTML = '<div style="color:var(--text-muted);font-size:12px;text-align:center;padding:16px;">No active promotions</div>';
    return;
  }

  list.innerHTML = activePromos.slice(0, 5).map(p => {
    const offer = p.event.offer;
    const minsLeft = Math.max(0, Math.round((p.expiresAt - Date.now()) / 60000));
    return `
      <div class="promo-item">
        <div class="promo-top">
          <span class="promo-store">${offer.store_name}</span>
          <span class="promo-valid">⏱ ${minsLeft}m left</span>
        </div>
        <div class="promo-offer">${offer.offer_text}</div>
        <div class="promo-customer">👤 ${p.event.customer_name}</div>
        <div class="promo-tag">${offer.personalization_tag}</div>
      </div>`;
  }).join('');
}

// ── Store Performance Cards ───────────────────────────────────────────────
function renderStoreCards() {
  const container = document.getElementById('storePerformance');
  container.innerHTML = stores.map(s => `
    <div class="store-perf-item" id="perf-${s.id}">
      <div class="store-perf-top">
        <span class="store-perf-name">${CATEGORY_ICONS[s.category] || '🏪'} ${s.name}</span>
        <span class="store-perf-count" id="count-${s.id}">0 offers</span>
      </div>
      <div class="store-perf-bar-bg">
        <div class="store-perf-bar" id="bar-${s.id}" style="width:0%;background:linear-gradient(90deg,${s.color},${s.color}88)"></div>
      </div>
      <div class="store-perf-cat">${s.category} &nbsp;·&nbsp; ⭐ ${s.rating}</div>
    </div>
  `).join('');
}

// ── Dashboard Refresh ─────────────────────────────────────────────────────
async function refreshDashboard() {
  try {
    const res = await fetch(`${API}/api/analytics`);
    const data = await res.json();

    document.getElementById('statTriggers').textContent = data.total_triggers;
    document.getElementById('statCustomers').textContent = data.unique_customers;
    document.getElementById('statStores').textContent = data.active_stores;

    // Update store bars
    const storeCounts = {};
    data.store_stats.forEach(s => { storeCounts[s.name] = s.count; });
    const maxCount = Math.max(1, ...Object.values(storeCounts));

    stores.forEach(s => {
      const cnt = storeCounts[s.name] || 0;
      const countEl = document.getElementById(`count-${s.id}`);
      const barEl = document.getElementById(`bar-${s.id}`);
      if (countEl) countEl.textContent = cnt + ' offers';
      if (barEl) barEl.style.width = (cnt / maxCount * 100) + '%';
    });
  } catch(e) {
    console.error('Dashboard refresh failed:', e);
  }
}

// ── Clear Events ──────────────────────────────────────────────────────────
async function clearEvents() {
  if (!confirm('Reset all events?')) return;
  await fetch(`${API}/api/events/clear`, { method: 'DELETE' });

  eventCount = 0; notifCount = 0;
  document.getElementById('notifCount').textContent = '0';
  document.getElementById('logCount').textContent = '0 events';
  document.getElementById('notifList').innerHTML = '<div class="notif-empty"><span>📍 Move the customer marker near a store to trigger offers</span></div>';
  document.getElementById('eventLog').innerHTML = '<div class="log-empty">No events yet. Start simulation.</div>';
  activePromos = [];
  renderPromos();
  await refreshDashboard();
}
