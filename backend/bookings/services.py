
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError, NotFound

from events.models import Event
from .models import Booking


@transaction.atomic
def create_booking(*, user, event_id, tickets):
    # bool is a subclass of int in Python, so reject it explicitly.
    if isinstance(tickets, bool) or not isinstance(tickets, int) or tickets < 1:
        raise ValidationError({
            "tickets": "Ticket count must be a whole number of at least 1."
        })

    try:
        event = Event.objects.select_for_update().get(pk=event_id)
    except Event.DoesNotExist:
        raise NotFound("Event not found.")

    if event.starts_at <= timezone.now():
        raise ValidationError("An event that has started cannot be booked.")

    if tickets > event.available_seats:
        raise ValidationError({
            "tickets": f"Only {event.available_seats} seats are available."
        })

    unit_price = event.ticket_price
    event.available_seats -= tickets
    event.save(update_fields=["available_seats", "updated_at"])

    return Booking.objects.create(
        user=user,
        event=event,
        tickets=tickets,
        unit_price_at_booking=unit_price,
        total_price=unit_price * tickets,
        status=Booking.Status.CONFIRMED,
    )


@transaction.atomic
def cancel_booking(*, user, booking_id):
    # Read the event ID without locking the booking first.
    # The booking's event relationship is immutable in this application.
    try:
        event_id = Booking.objects.values_list(
            "event_id", flat=True
        ).get(pk=booking_id)
    except Booking.DoesNotExist:
        raise NotFound("Booking not found.")

    # Always lock Event before Booking.
    try:
        event = Event.objects.select_for_update().get(pk=event_id)
    except Event.DoesNotExist:
        raise NotFound("Event not found.")

    try:
        booking = Booking.objects.select_for_update().get(
            pk=booking_id,
            event_id=event_id,
        )
    except Booking.DoesNotExist:
        raise NotFound("Booking not found.")

    if booking.user_id != user.id:
        raise NotFound("Booking not found.")

    if booking.status != Booking.Status.CONFIRMED:
        raise ValidationError("This booking is already cancelled.")

    if event.starts_at <= timezone.now():
        raise ValidationError(
            "A booking cannot be cancelled after the event starts."
        )

    booking.status = Booking.Status.CANCELLED
    booking.save(update_fields=["status"])

    event.available_seats += booking.tickets
    event.save(update_fields=["available_seats", "updated_at"])

    return booking
