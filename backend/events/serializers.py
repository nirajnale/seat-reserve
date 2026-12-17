from rest_framework import serializers
from .models import Event


class EventSerializer(serializers.ModelSerializer):
    class Meta:
        model = Event
        fields = (
            "id", "event_code", "name", "venue", "category", "starts_at",
            "ticket_price", "available_seats", "created_at", "updated_at",
        )
        read_only_fields = ("id", "created_at", "updated_at")

    def validate_ticket_price(self, value):
        if value < 0:
            raise serializers.ValidationError("Ticket price cannot be negative.")
        return value


class AddSeatsSerializer(serializers.Serializer):
    seats = serializers.IntegerField(min_value=1)


class EventSearchSerializer(serializers.Serializer):
    name = serializers.CharField(required=False, allow_blank=True)
    venue = serializers.CharField(required=False, allow_blank=True)
    category = serializers.ChoiceField(choices=Event.Category.choices, required=False)
    from_date = serializers.DateTimeField(required=False)
    to_date = serializers.DateTimeField(required=False)
    min_price = serializers.DecimalField(max_digits=10, decimal_places=2, required=False, min_value=0)
    max_price = serializers.DecimalField(max_digits=10, decimal_places=2, required=False, min_value=0)

    def validate(self, attrs):
        if attrs.get("from_date") and attrs.get("to_date") and attrs["from_date"] > attrs["to_date"]:
            raise serializers.ValidationError({"to_date": "Must be after from_date."})
        if attrs.get("min_price") is not None and attrs.get("max_price") is not None:
            if attrs["min_price"] > attrs["max_price"]:
                raise serializers.ValidationError({"max_price": "Must be >= min_price."})
        return attrs
