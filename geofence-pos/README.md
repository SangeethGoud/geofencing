# ⬡ GeoFence POS — AI Offer Recommendation System

A hackathon prototype of an AI-Driven Geofencing-Based Intelligent Offer Recommendation System for Retail POS.

---

## 🚀 Quick Start

### Prerequisites
- Python 3.8+
- pip

### Run the Project

```bash
# 1. Clone / unzip the project
cd geofence-pos

# 2. Install dependencies
pip install -r requirements.txt

# 3. Run from the backend directory
cd backend
python main.py
```

Open your browser at: **http://localhost:8000**

---

## 📁 Project Structure

```
geofence-pos/
├── backend/
│   └── main.py              # FastAPI server, geofence logic, AI offers
├── frontend/
│   ├── index.html           # Main UI
│   └── static/
│       ├── css/style.css    # Dark futuristic theme
│       └── js/app.js        # Map, simulation, geofencing, dashboard
├── data/
│   ├── stores.json          # 5 demo stores in Hyderabad
│   ├── customers.json       # 3 demo customers with purchase history
│   └── events.json          # Auto-generated event log
├── requirements.txt
├── run.sh
└── README.md
```

---

## 🎮 How to Use

### 1. Simulate Customer Movement
- Click **▶ Simulate** button — customer marker auto-walks toward stores
- Watch geofence circles light up when entered
- Offer notifications pop up automatically

### 2. Manual Mode
- Click anywhere on the map to place the customer marker
- When within 100m of a store, an offer is triggered automatically

### 3. Switch Customers
- Use the dropdown to switch between Arjun, Priya, or Rahul
- Each gets personalized offers based on their purchase history

### 4. Dashboard
- Right panel shows store performance, event log, active promos
- Analytics strip shows total triggers and customers reached

### 5. Reset
- Click **Reset** to clear all events and start fresh

---

## 🔧 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/stores` | List all stores |
| GET | `/api/customers` | List all customers |
| GET | `/api/events` | Get recent events |
| GET | `/api/analytics` | Dashboard analytics |
| POST | `/api/check-geofence` | Check if customer is in any geofence |
| DELETE | `/api/events/clear` | Clear all events |

### POST `/api/check-geofence`
```json
{
  "customer_id": "cust_001",
  "lat": 17.4401,
  "lng": 78.4987
}
```

---

## 🤖 AI Offer Logic

The offer engine uses **rule-based AI** with personalization:

1. **Category Matching** — If the store category matches customer's preferred categories, relevance is boosted
2. **Purchase History Matching** — Finds products in the store that match past purchases
3. **Loyalty Tier Discounts** — Platinum (25-35%), Gold (15-25%), Silver (10-20%)
4. **Anti-Spam Cooldown** — Same store won't trigger again within 5 minutes
5. **Personalization Tags** — Messages like "Based on your love for Sports & Fitness"

---

## 🗺️ Demo Stores (Hyderabad)

| Store | Category | Location |
|-------|----------|----------|
| Nike Sports Hub | Sports & Fitness | Banjara Hills |
| TechZone Electronics | Electronics | Jubilee Hills |
| FreshMart Grocery | Grocery & Food | Road No. 12 |
| Fashion Forward | Fashion & Apparel | Panjagutta |
| BookWorld | Books & Stationery | Somajiguda |

---

## 👥 Demo Customers

| Customer | Tier | Interests |
|----------|------|-----------|
| Arjun Sharma | Gold | Sports, Fitness |
| Priya Reddy | Platinum | Electronics, Gadgets |
| Rahul Mehta | Silver | Grocery, Organic |

---

## 🛠️ Tech Stack

- **Backend**: Python + FastAPI
- **Frontend**: Vanilla HTML/CSS/JS
- **Map**: Leaflet.js (OpenStreetMap)
- **Database**: JSON files (SQLite-ready)
- **AI**: Rule-based offer engine (LLM-ready via `/api/check-geofence`)

---

## 📊 System Flow

```
Customer moves on map
       ↓
Every 3 steps → POST /api/check-geofence
       ↓
Haversine distance < 100m?
       ↓ YES
AI generates personalized offer
(loyalty tier + purchase history + store category)
       ↓
Toast notification appears
       ↓
POS dashboard logs event
```
