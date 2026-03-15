from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "Geofence SaaS API"
    environment: str = "development"
    api_prefix: str = "/api"

    database_url: str = "postgresql+psycopg2://postgres:postgres@db:5432/geofence"

    cors_origins: str = "http://localhost:5173,http://localhost:3000"

    map_center_lat: float = 17.4400
    map_center_lng: float = 78.5000

    default_geofence_radius_m: int = 100
    competitor_geofence_radius_m: int = 150

    sms_provider: str = "twilio"  # twilio or fast2sms
    twilio_account_sid: str = ""
    twilio_auth_token: str = ""
    twilio_from_number: str = ""

    fast2sms_api_key: str = ""
    fast2sms_sender_id: str = "GEOFNC"

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")


settings = Settings()
