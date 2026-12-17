from django.urls import path
from .views import MyBookingsView, CancelBookingView

urlpatterns = [
    path("me/", MyBookingsView.as_view(), name="my-bookings"),
    path("<int:booking_id>/cancel/", CancelBookingView.as_view(), name="cancel-booking"),
]
