from django.conf import settings
from django.db import models
from django.db.models import Q
from events.models import Event


class Booking(models.Model):
    class Status(models.TextChoices):
        CONFIRMED = "confirmed", "Confirmed"
        CANCELLED = "cancelled", "Cancelled"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="bookings")
    event = models.ForeignKey(Event, on_delete=models.PROTECT, related_name="bookings")
    tickets = models.PositiveIntegerField()
    unit_price_at_booking = models.DecimalField(max_digits=10, decimal_places=2)
    total_price = models.DecimalField(max_digits=12, decimal_places=2)
    booked_at = models.DateTimeField(auto_now_add=True)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.CONFIRMED)

    class Meta:
        ordering = ["-booked_at"]
        constraints = [
            models.CheckConstraint(condition=Q(tickets__gte=1), name="booking_tickets_positive"),
            models.CheckConstraint(condition=Q(total_price__gte=0), name="booking_total_nonnegative"),
        ]
        indexes = [
            models.Index(fields=["user", "booked_at"]),
            models.Index(fields=["event", "status"]),
        ]
