from rest_framework import serializers
from .models import Booking


class BookingCreateSerializer(serializers.Serializer):
    tickets = serializers.IntegerField(min_value=1)


class BookingSerializer(serializers.ModelSerializer):
    event_name = serializers.CharField(source="event.name", read_only=True)
    event_starts_at = serializers.DateTimeField(source="event.starts_at", read_only=True)

    class Meta:
        model = Booking
        fields = (
            "id", "event", "event_name", "event_starts_at", "tickets",
            "unit_price_at_booking", "total_price", "booked_at", "status",
        )
        read_only_fields = fields
