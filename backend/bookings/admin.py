from django.contrib import admin
from .models import Booking

@admin.register(Booking)
class BookingAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "event", "tickets", "total_price", "status", "booked_at")
    list_filter = ("status",)
    search_fields = ("user__username", "event__name")
