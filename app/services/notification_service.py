import logging
import os
import smtplib
import time
from collections import deque
from email.message import EmailMessage
from html import escape

logger = logging.getLogger(__name__)

SMTP_HOST = os.environ.get("SMTP_HOST")
SMTP_PORT = int(os.environ.get("SMTP_PORT", "587"))
SMTP_USERNAME = os.environ.get("SMTP_USERNAME")
SMTP_PASSWORD = os.environ.get("SMTP_PASSWORD")
FROM_EMAIL = os.environ.get("NOTIFICATIONS_FROM_EMAIL", "no-reply@bookingapp.local")

# Gmail allows about 500 messages per rolling 24 hours and suspends accounts that exceed it, so stop sending below that.
# shortcut: the count lives in memory, so a restart resets it; keep it in the database if mail volume ever nears the cap.
EMAIL_DAILY_LIMIT = int(os.environ.get("EMAIL_DAILY_LIMIT", "400"))
_sent_at = deque()  # monotonic times of the emails sent in the last 24 hours


def _daily_limit_reached() -> bool:
    now = time.monotonic()
    while _sent_at and now - _sent_at[0] > 24 * 3600:
        _sent_at.popleft()
    return len(_sent_at) >= EMAIL_DAILY_LIMIT


def send_email(to_email, subject, body, html=None) -> bool:
    """Sends via SMTP if configured; otherwise logs the email so notifications
    are still visible/testable on a local setup with no mail server."""
    if not to_email:
        return False

    if not SMTP_HOST:
        logger.info("EMAIL (SMTP not configured, logging only) to=%s subject=%r\n%s", to_email, subject, body)
        return True

    if _daily_limit_reached():
        logger.warning("Daily email limit (%d) reached, not sending to %s", EMAIL_DAILY_LIMIT, to_email)
        return False
    _sent_at.append(time.monotonic())

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = FROM_EMAIL
    msg["To"] = to_email
    msg.set_content(body)
    if html:
        msg.add_alternative(html, subtype="html")

    try:
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=10) as server:
            server.starttls()
            if SMTP_USERNAME and SMTP_PASSWORD:
                server.login(SMTP_USERNAME, SMTP_PASSWORD)
            server.send_message(msg)
        return True
    except Exception:
        logger.exception("Failed to send email to %s", to_email)
        return False


def _notify(to_email, subject, heading, intro, details, outro="") -> bool:
    """One layout for every notification: a white card on a light page, the facts in a tinted block.
    The plain-text part and the HTML part are built from the same pieces. Colours match the customer screens."""
    text = f"{intro}\n\n" + "\n".join(f"  {label}: {value}" for label, value in details) + (f"\n\n{outro}" if outro else "")
    rows = "".join(
        f'<tr><td style="padding:5px 20px 5px 0;font-size:14px;color:#5f6672;white-space:nowrap">{escape(label)}</td>'
        f'<td style="padding:5px 0;font-size:14px;font-weight:600;color:#111827">{escape(value)}</td></tr>'
        for label, value in details
    )
    html = f"""<!doctype html>
<html><body style="margin:0;padding:24px 12px;background:#f8fafc;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px">
<tr><td style="padding:28px 28px 8px">
<div style="font-size:13px;font-weight:600;color:#1f5fd6">Booking App</div>
<h1 style="margin:12px 0 8px;font-size:22px;line-height:1.3;color:#111827">{escape(heading)}</h1>
<p style="margin:0;font-size:15px;line-height:1.6;color:#5f6672">{escape(intro)}</p>
</td></tr>
<tr><td style="padding:16px 28px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef4fd;border-radius:8px"><tr><td style="padding:12px 16px"><table role="presentation" cellpadding="0" cellspacing="0">{rows}</table></td></tr></table></td></tr>
<tr><td style="padding:0 28px 28px;font-size:14px;line-height:1.6;color:#5f6672">{escape(outro)}</td></tr>
</table></td></tr></table></body></html>"""
    return send_email(to_email, subject, text, html)


def _when(slot) -> str:
    return slot.start_time.strftime("%A, %B %d, %Y at %I:%M %p")


def send_booking_confirmation_email(customer, business, offering, slot) -> bool:
    return _notify(
        getattr(customer, "email", None),
        f"Booking confirmed: {offering.name} at {business.business_name}",
        "Your booking is confirmed",
        f"Hi {customer.username}, you're all set.",
        [("Service", offering.name), ("Business", business.business_name), ("When", _when(slot)), ("Price", f"${offering.price}")],
        "See you then!",
    )


def send_reschedule_proposed_email(customer, business, offering, old_slot, new_slot) -> bool:
    return _notify(
        getattr(customer, "email", None),
        f"Reschedule requested: {offering.name} at {business.business_name}",
        "A new time is proposed",
        f"Hi {customer.username}, {business.business_name} would like to move your booking.",
        [("Service", offering.name), ("Current time", _when(old_slot)), ("Proposed time", _when(new_slot))],
        "Log in to your account to confirm or decline this change.",
    )


def send_new_booking_owner_email(business, offering, slot, customer) -> bool:
    owner = getattr(business, "owner", None)
    if not owner:
        return False

    return _notify(
        getattr(owner, "email", None),
        f"New booking: {offering.name}",
        "You have a new booking",
        f"Someone just booked {business.business_name}.",
        [("Service", offering.name), ("Customer", customer.username), ("When", _when(slot))],
    )
