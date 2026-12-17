from django.urls import path
from bookings.views import BookEventView

urlpatterns = [
    path("<int:event_id>/book/", BookEventView.as_view(), name="book-event"),
]
