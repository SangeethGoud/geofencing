import httpx
from twilio.rest import Client

from app.config import settings


async def send_sms(phone_number: str, message: str) -> str:
    if not phone_number:
        return "none"

    provider = settings.sms_provider.lower().strip()
    if provider == "twilio":
        if not (settings.twilio_account_sid and settings.twilio_auth_token and settings.twilio_from_number):
            return "none"

        client = Client(settings.twilio_account_sid, settings.twilio_auth_token)
        client.messages.create(
            body=message,
            from_=settings.twilio_from_number,
            to=phone_number,
        )
        return "twilio"

    if provider == "fast2sms":
        if not settings.fast2sms_api_key:
            return "none"

        payload = {
            "route": "q",
            "message": message,
            "language": "english",
            "flash": 0,
            "numbers": phone_number.replace("+", ""),
            "sender_id": settings.fast2sms_sender_id,
        }
        headers = {
            "authorization": settings.fast2sms_api_key,
            "Content-Type": "application/json",
        }
        async with httpx.AsyncClient(timeout=10) as client:
            await client.post("https://www.fast2sms.com/dev/bulkV2", json=payload, headers=headers)
        return "fast2sms"

    return "none"
