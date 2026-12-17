from django.db import models
from django.db.models import Q


class Event(models.Model):
    class Category(models.TextChoices):
        CONCERT = "concert", "Concert"
        CONFERENCE = "conference", "Conference"
        SPORTS = "sports", "Sports"
        THEATRE = "theatre", "Theatre"
        OTHER = "other", "Other"

    event_code = models.CharField(max_length=40, unique=True)
    name = models.CharField(max_length=200)
    venue = models.CharField(max_length=200)
    category = models.CharField(max_length=30, choices=Category.choices)
    starts_at = models.DateTimeField()
    ticket_price = models.DecimalField(max_digits=10, decimal_places=2)
    available_seats = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["starts_at"]
        constraints = [
            models.CheckConstraint(condition=Q(ticket_price__gte=0), name="event_price_nonnegative"),
            models.CheckConstraint(condition=Q(available_seats__gte=0), name="event_seats_nonnegative"),
        ]
        indexes = [
            models.Index(fields=["starts_at"]),
            models.Index(fields=["category", "starts_at"]),
        ]

    def __str__(self):
        return f"{self.name} ({self.event_code})"
