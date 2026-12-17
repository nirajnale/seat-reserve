from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from .models import Event
from .serializers import EventSerializer, AddSeatsSerializer, EventSearchSerializer
from .permissions import IsAdminForWrite


class EventViewSet(viewsets.ModelViewSet):
    serializer_class = EventSerializer
    permission_classes = [IsAuthenticated, IsAdminForWrite]
    queryset = Event.objects.all()

    def get_queryset(self):
        queryset = Event.objects.all().order_by("starts_at")

        if self.request.user.is_staff:
            return queryset

        return queryset.filter(starts_at__gt=timezone.now())

    def perform_create(self, serializer):
        try:
            serializer.save()
        except IntegrityError:
            raise ValidationError({"event_code": "An event with this code already exists."})

    def perform_update(self, serializer):
        try:
            serializer.save()
        except IntegrityError:
            raise ValidationError({"event_code": "An event with this code already exists."})

    @action(detail=False, methods=["get"], url_path="search")
    def search(self, request):
        params = EventSearchSerializer(data=request.query_params)
        params.is_valid(raise_exception=True)
        data = params.validated_data
        qs = self.get_queryset()

        if data.get("name"):
            qs = qs.filter(name__icontains=data["name"])
        if data.get("venue"):
            qs = qs.filter(venue__icontains=data["venue"])
        if data.get("category"):
            qs = qs.filter(category=data["category"])
        if data.get("from_date"):
            qs = qs.filter(starts_at__gte=data["from_date"])
        if data.get("to_date"):
            qs = qs.filter(starts_at__lte=data["to_date"])
        if data.get("min_price") is not None:
            qs = qs.filter(ticket_price__gte=data["min_price"])
        if data.get("max_price") is not None:
            qs = qs.filter(ticket_price__lte=data["max_price"])

        page = self.paginate_queryset(qs)
        if page is not None:
            return self.get_paginated_response(self.get_serializer(page, many=True).data)
        return Response(self.get_serializer(qs, many=True).data)

    @action(detail=True, methods=["post"], url_path="add-seats")
    def add_seats(self, request, pk=None):
        if not request.user.is_staff:
            return Response({"detail": "Admin access required."}, status=status.HTTP_403_FORBIDDEN)
        event = self.get_object()
        serializer = AddSeatsSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        event.available_seats += serializer.validated_data["seats"]
        event.save(update_fields=["available_seats", "updated_at"])
        return Response(self.get_serializer(event).data)
