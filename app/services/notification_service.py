import logging
import os
import smtplib
from email.message import EmailMessage

logger = logging.getLogger(__name__)

SMTP_HOST = os.environ.get("SMTP_HOST")
SMTP_PORT = int(os.environ.get("SMTP_PORT", "587"))
SMTP_USERNAME = os.environ.get("SMTP_USERNAME")
SMTP_PASSWORD = os.environ.get("SMTP_PASSWORD")
FROM_EMAIL = os.environ.get("NOTIFICATIONS_FROM_EMAIL", "no-reply@bookingapp.local")


def send_email(to_email, subject, body) -> bool:
    """Sends via SMTP if configured; otherwise logs the email so notifications
    are still visible/testable on a local setup with no mail server."""
    if not to_email:
        return False

    if not SMTP_HOST:
        logger.info("EMAIL (SMTP not configured, logging only) to=%s subject=%r\n%s", to_email, subject, body)
        return True

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = FROM_EMAIL
    msg["To"] = to_email
    msg.set_content(body)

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


def send_booking_confirmation_email(customer, business, offering, slot) -> bool:
    subject = f"Booking confirmed: {offering.name} at {business.business_name}"
    body = (
        f"Hi {customer.username},\n\n"
        f"Your booking is confirmed:\n"
        f"  Service: {offering.name}\n"
        f"  Business: {business.business_name}\n"
        f"  When: {slot.start_time.strftime('%A, %B %d, %Y at %I:%M %p')}\n"
        f"  Price: ${offering.price}\n\n"
        f"See you then!"
    )
    return send_email(getattr(customer, "email", None), subject, body)


def send_reschedule_proposed_email(customer, business, offering, old_slot, new_slot) -> bool:
    subject = f"Reschedule requested: {offering.name} at {business.business_name}"
    body = (
        f"Hi {customer.username},\n\n"
        f"{business.business_name} would like to move your booking:\n"
        f"  Service: {offering.name}\n"
        f"  Current time: {old_slot.start_time.strftime('%A, %B %d, %Y at %I:%M %p')}\n"
        f"  Proposed new time: {new_slot.start_time.strftime('%A, %B %d, %Y at %I:%M %p')}\n\n"
        f"Log in to your account to confirm or decline this change."
    )
    return send_email(getattr(customer, "email", None), subject, body)


def send_new_booking_owner_email(business, offering, slot, customer) -> bool:
    owner = getattr(business, "owner", None)
    if not owner:
        return False

    subject = f"New booking: {offering.name}"
    body = (
        f"You have a new booking for {business.business_name}:\n\n"
        f"  Service: {offering.name}\n"
        f"  Customer: {customer.username}\n"
        f"  When: {slot.start_time.strftime('%A, %B %d, %Y at %I:%M %p')}\n"
    )
    return send_email(getattr(owner, "email", None), subject, body)
