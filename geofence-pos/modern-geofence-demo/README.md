# Geofence Marketing SaaS Demo

A complete, demo-ready geofence marketing system with:
- React + Tailwind + Mapbox + Chart.js frontend
- FastAPI backend
- PostgreSQL database
- SMS integration (Twilio or Fast2SMS)
- Docker deployment support

## Project Structure

```text
modern-geofence-demo/
  docker-compose.yml
  .env.example
  backend/
    Dockerfile
    requirements.txt
    .env.example
    app/
      main.py
      config.py
      database.py
      models.py
      schemas.py
      geofence.py
      ai.py
      sms.py
      seed.py
      routers/
        stores.py
        events.py
        analytics.py
        recommendations.py
        demo.py
    sql/
      schema.sql
  frontend/
    Dockerfile
    package.json
    vite.config.js
    tailwind.config.cjs
    postcss.config.cjs
    .env.example
    src/
      main.jsx
      App.jsx
      api.js
      index.css
      components/
        KpiCard.jsx
        MapView.jsx
        TrafficChart.jsx
        OfferPanel.jsx
```

## Core Capabilities

- Geofence detection around owned stores using Haversine distance.
- Competitor geofencing with conquesting offers.
- Foot traffic heatmap data generation from event stream.
- Smart timing logic by time-of-day.
- Dynamic discounts based on recent demand.
- Demo mode for synthetic customer movement and offer triggers.
- Real location event ingestion from browser geolocation.
- AI-style offer recommendation endpoint.

## Database Schema

See `backend/sql/schema.sql` for full PostgreSQL schema:
- `stores`
- `customer_events`
- `offer_logs`

## Run With Docker

1. Copy `.env.example` to `.env` and fill secrets (Mapbox token, Twilio credentials).
2. From `modern-geofence-demo/`, run:

```bash
docker compose up --build
```

3. Access apps:
- Frontend: `http://localhost:5173`
- Backend: `http://localhost:8000`
- Health: `http://localhost:8000/health`

## Run Locally (No Docker)

### Backend

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

## API Endpoints

- `GET /health`
- `GET /api/stores`
- `POST /api/stores`
- `POST /api/events/ingest`
- `GET /api/analytics/overview`
- `GET /api/recommendations`
- `POST /api/demo/run`

## Environment Variables

### Backend

- `DATABASE_URL`
- `CORS_ORIGINS`
- `DEFAULT_GEOFENCE_RADIUS_M`
- `COMPETITOR_GEOFENCE_RADIUS_M`
- `SMS_PROVIDER` (`twilio` or `fast2sms`)
- `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`
- `FAST2SMS_API_KEY`, `FAST2SMS_SENDER_ID`

### Frontend

- `VITE_API_BASE_URL`
- `VITE_MAPBOX_TOKEN`

## Notes

- If no SMS credentials are set, offers are logged and API still functions.
- If no Mapbox token is set, map panel shows guidance while the dashboard remains usable.
- Seed data is auto-created on first startup.
