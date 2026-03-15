CREATE TABLE IF NOT EXISTS stores (
    id SERIAL PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    category VARCHAR(80) NOT NULL,
    lat DOUBLE PRECISION NOT NULL,
    lng DOUBLE PRECISION NOT NULL,
    geofence_radius_m INTEGER NOT NULL DEFAULT 100,
    is_competitor BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS customer_events (
    id SERIAL PRIMARY KEY,
    customer_id VARCHAR(64) NOT NULL,
    phone_number VARCHAR(20),
    lat DOUBLE PRECISION NOT NULL,
    lng DOUBLE PRECISION NOT NULL,
    source VARCHAR(40) NOT NULL DEFAULT 'live',
    event_time TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_customer_events_customer_id ON customer_events(customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_events_event_time ON customer_events(event_time);

CREATE TABLE IF NOT EXISTS offer_logs (
    id SERIAL PRIMARY KEY,
    customer_event_id INTEGER NOT NULL REFERENCES customer_events(id),
    store_id INTEGER REFERENCES stores(id),
    offer_type VARCHAR(40) NOT NULL,
    offer_message TEXT NOT NULL,
    discount_percent INTEGER NOT NULL,
    sent_via VARCHAR(20) NOT NULL DEFAULT 'none',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_offer_logs_created_at ON offer_logs(created_at);
