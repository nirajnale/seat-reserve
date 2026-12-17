import pytest
from datetime import timedelta
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework.test import APIClient
from .models import Event
from bookings.models import Booking

import threading
from concurrent.futures import ThreadPoolExecutor

from django.db import close_old_connections, connection

from django.db import connections

User = get_user_model()


@pytest.fixture
def user(db):
    return User.objects.create_user(username="alice", password="StrongPass123!")


@pytest.fixture
def admin_user(db):
    return User.objects.create_superuser(
        username="admin", email="admin@example.com", password="StrongPass123!"
    )


@pytest.fixture
def event(db):
    return Event.objects.create(
        event_code="EVT-001",
        name="Python Conference",
        venue="Pune",
        category="conference",
        starts_at=timezone.now() + timedelta(days=5),
        ticket_price="750.00",
        available_seats=5,
    )


@pytest.mark.django_db
def test_booking_reduces_inventory(user, event):
    client = APIClient()
    client.force_authenticate(user)
    response = client.post(f"/api/events/{event.id}/book/", {"tickets": 2}, format="json")
    assert response.status_code == 201
    event.refresh_from_db()
    assert event.available_seats == 3
    booking = Booking.objects.get()
    assert booking.total_price == 1500


@pytest.mark.django_db
@pytest.mark.parametrize("quantity", [0, -1, 1.5, "two", True])
def test_invalid_quantity_does_not_change_inventory(user, event, quantity):
    client = APIClient()
    client.force_authenticate(user)
    response = client.post(
        f"/api/events/{event.id}/book/", {"tickets": quantity}, format="json"
    )
    assert response.status_code == 400
    event.refresh_from_db()
    assert event.available_seats == 5


@pytest.mark.django_db
def test_cancellation_restores_inventory_once(user, event):
    client = APIClient()
    client.force_authenticate(user)
    created = client.post(
        f"/api/events/{event.id}/book/", {"tickets": 2}, format="json"
    )
    booking_id = created.data["id"]
    event.refresh_from_db()
    assert event.available_seats == 3

    cancelled = client.post(f"/api/bookings/{booking_id}/cancel/")
    assert cancelled.status_code == 200
    event.refresh_from_db()
    assert event.available_seats == 5

    second = client.post(f"/api/bookings/{booking_id}/cancel/")
    assert second.status_code == 400
    event.refresh_from_db()
    assert event.available_seats == 5


@pytest.mark.django_db
def test_user_cannot_cancel_another_users_booking(user, event):
    other = User.objects.create_user(username="bob", password="StrongPass123!")
    owner_client = APIClient()
    owner_client.force_authenticate(user)
    created = owner_client.post(
        f"/api/events/{event.id}/book/", {"tickets": 1}, format="json"
    )

    other_client = APIClient()
    other_client.force_authenticate(other)
    response = other_client.post(f"/api/bookings/{created.data['id']}/cancel/")
    assert response.status_code == 404


@pytest.mark.django_db
def test_booking_preserves_price_snapshot(user, event):
    client = APIClient()
    client.force_authenticate(user)
    response = client.post(
        f"/api/events/{event.id}/book/", {"tickets": 2}, format="json"
    )
    event.ticket_price = "999.00"
    event.save()
    booking = Booking.objects.get(id=response.data["id"])
    assert str(booking.total_price) == "1500.00"


@pytest.mark.django_db
def test_admin_can_create_event(admin_user):
    client = APIClient()
    client.force_authenticate(admin_user)
    response = client.post("/api/events/", {
        "event_code": "EVT-ADMIN",
        "name": "Tech Meetup",
        "venue": "Pune",
        "category": "conference",
        "starts_at": (timezone.now() + timedelta(days=10)).isoformat(),
        "ticket_price": "200.00",
        "available_seats": 20,
    }, format="json")
    assert response.status_code == 201


@pytest.mark.django_db
def test_regular_user_cannot_create_event(user):
    client = APIClient()
    client.force_authenticate(user)
    response = client.post("/api/events/", {
        "event_code": "EVT-NO",
        "name": "Nope",
        "venue": "Pune",
        "category": "other",
        "starts_at": (timezone.now() + timedelta(days=10)).isoformat(),
        "ticket_price": "200.00",
        "available_seats": 20,
    }, format="json")
    assert response.status_code == 403


@pytest.mark.django_db(transaction=True)
def test_concurrent_bookings_cannot_oversell(event):
    if connection.vendor != "postgresql":
        pytest.skip("This concurrency test requires PostgreSQL.")

    from bookings.services import create_booking

    # Leave only five seats for two simultaneous booking attempts.
    event.available_seats = 5
    event.save(update_fields=["available_seats"])

    user_a = User.objects.create_user(username="concurrent_a")
    user_b = User.objects.create_user(username="concurrent_b")

    barrier = threading.Barrier(2)

    def attempt_booking(user):
        close_old_connections()
        try:
            barrier.wait(timeout=10)
            from django.contrib.auth import get_user_model
            current_user = get_user_model().objects.get(pk=user.pk)

            try:
                booking = create_booking(
                    user=current_user,
                    event_id=event.pk,
                    tickets=4,
                )
                return ("success", booking.pk)
            except Exception as exc:
                from rest_framework.exceptions import ValidationError
                if isinstance(exc, ValidationError):
                    return ("rejected", str(exc))
                raise
        finally:
            connections.close_all()

    with ThreadPoolExecutor(max_workers=2) as executor:
        futures = [
            executor.submit(attempt_booking, user_a),
            executor.submit(attempt_booking, user_b),
        ]
        results = [future.result(timeout=30) for future in futures]

    assert [result[0] for result in results].count("success") == 1
    assert [result[0] for result in results].count("rejected") == 1

    event.refresh_from_db()
    assert event.available_seats == 1
    assert Booking.objects.filter(event=event).count() == 1


@pytest.mark.django_db(transaction=True)
def test_concurrent_cancellations_restore_inventory_once(event):
    if connection.vendor != "postgresql":
        pytest.skip("This concurrency test requires PostgreSQL.")

    from bookings.services import create_booking, cancel_booking
    from rest_framework.exceptions import ValidationError, NotFound

    user = User.objects.create_user(username="cancel_concurrent")

    # Create one confirmed booking for two tickets.
    booking = create_booking(
        user=user,
        event_id=event.pk,
        tickets=2,
    )

    event.refresh_from_db()
    assert event.available_seats == 3

    barrier = threading.Barrier(2)

    def attempt_cancellation():
        close_old_connections()
        try:
            barrier.wait(timeout=10)

            from django.contrib.auth import get_user_model
            current_user = get_user_model().objects.get(pk=user.pk)

            try:
                cancelled = cancel_booking(
                    user=current_user,
                    booking_id=booking.pk,
                )
                return ("success", cancelled.status)

            except (ValidationError, NotFound) as exc:
                return ("rejected", str(exc))

        finally:
            connections.close_all()

    with ThreadPoolExecutor(max_workers=2) as executor:
        futures = [
            executor.submit(attempt_cancellation),
            executor.submit(attempt_cancellation),
        ]
        results = [future.result(timeout=30) for future in futures]

    assert [result[0] for result in results].count("success") == 1
    assert [result[0] for result in results].count("rejected") == 1

    event.refresh_from_db()
    booking.refresh_from_db()

    assert event.available_seats == 5
    assert booking.status == Booking.Status.CANCELLED
    assert Booking.objects.filter(event=event).count() == 1


def test_event_list_only_returns_future_events_in_start_date_order(
    user, event
):
    client = APIClient()
    client.force_authenticate(user=user)

    later_event = Event.objects.create(
        event_code="INC2026002",
        name="Later Conference",
        venue="Pune",
        category=Event.Category.CONFERENCE,
        starts_at=timezone.now() + timedelta(days=10),
        ticket_price=500,
        available_seats=20,
    )

    past_event = Event.objects.create(
        event_code="INC2026003",
        name="Past Conference",
        venue="Mumbai",
        category=Event.Category.CONFERENCE,
        starts_at=timezone.now() - timedelta(days=1),
        ticket_price=300,
        available_seats=10,
    )

    response = client.get("/api/events/")

    assert response.status_code == 200

    returned_ids = [item["id"] for item in response.data["results"]]

    assert event.id in returned_ids
    assert later_event.id in returned_ids
    assert past_event.id not in returned_ids

    assert returned_ids.index(event.id) < returned_ids.index(later_event.id)



def test_event_search_by_name(user, event):
    client = APIClient()
    client.force_authenticate(user=user)

    response = client.get(
        "/api/events/search/",
        {"name": "python"},
    )

    assert response.status_code == 200

    returned_ids = [item["id"] for item in response.data["results"]]

    assert event.id in returned_ids



def test_event_search_rejects_invalid_price_range(user):
    client = APIClient()
    client.force_authenticate(user=user)

    response = client.get(
        "/api/events/search/",
        {
            "min_price": "1000",
            "max_price": "500",
        },
    )

    assert response.status_code == 400



def test_event_search_by_venue(user, event):
    client = APIClient()
    client.force_authenticate(user=user)

    response = client.get(
        "/api/events/search/",
        {"venue": "Pune"},
    )

    assert response.status_code == 200
    returned_ids = [item["id"] for item in response.data["results"]]
    assert event.id in returned_ids


def test_event_search_by_category(user, event):
    client = APIClient()
    client.force_authenticate(user=user)

    response = client.get(
        "/api/events/search/",
        {"category": Event.Category.CONFERENCE},
    )

    assert response.status_code == 200
    returned_ids = [item["id"] for item in response.data["results"]]
    assert event.id in returned_ids


def test_event_search_by_price_range(user, event):
    client = APIClient()
    client.force_authenticate(user=user)

    response = client.get(
        "/api/events/search/",
        {
            "min_price": "700",
            "max_price": "800",
        },
    )

    assert response.status_code == 200
    returned_ids = [item["id"] for item in response.data["results"]]
    assert event.id in returned_ids


def test_event_search_rejects_invalid_date_range(user):
    client = APIClient()
    client.force_authenticate(user=user)

    response = client.get(
        "/api/events/search/",
        {
            "from_date": "2026-12-30T10:00:00Z",
            "to_date": "2026-12-20T10:00:00Z",
        },
    )

    assert response.status_code == 400



def test_admin_can_add_seats(admin_user, event):
    client = APIClient()
    client.force_authenticate(user=admin_user)

    response = client.post(
        f"/api/events/{event.id}/add-seats/",
        {"seats": 10},
        format="json",
    )

    assert response.status_code == 200

    event.refresh_from_db()
    assert event.available_seats == 15


def test_regular_user_cannot_add_seats(user, event):
    client = APIClient()
    client.force_authenticate(user=user)

    response = client.post(
        f"/api/events/{event.id}/add-seats/",
        {"seats": 10},
        format="json",
    )

    assert response.status_code == 403

    event.refresh_from_db()
    assert event.available_seats == 5


@pytest.mark.parametrize("seats", [0, -1])
def test_invalid_seat_addition_does_not_change_inventory(
    admin_user, event, seats
):
    client = APIClient()
    client.force_authenticate(user=admin_user)

    response = client.post(
        f"/api/events/{event.id}/add-seats/",
        {"seats": seats},
        format="json",
    )

    assert response.status_code == 400

    event.refresh_from_db()
    assert event.available_seats == 5



def test_unauthenticated_user_cannot_list_events():
    client = APIClient()

    response = client.get("/api/events/")

    assert response.status_code == 401


def test_unauthenticated_user_cannot_search_events():
    client = APIClient()

    response = client.get(
        "/api/events/search/",
        {"name": "Python"},
    )

    assert response.status_code == 401



def test_booking_nonexistent_event_returns_404(user):
    client = APIClient()
    client.force_authenticate(user=user)

    response = client.post(
        "/api/events/999999/book/",
        {"tickets": 1},
        format="json",
    )

    assert response.status_code == 404


def test_booking_started_event_is_rejected(user):
    client = APIClient()
    client.force_authenticate(user=user)

    started_event = Event.objects.create(
        event_code="INC2026099",
        name="Completed Conference",
        venue="Pune",
        category=Event.Category.CONFERENCE,
        starts_at=timezone.now() - timedelta(days=1),
        ticket_price=500,
        available_seats=10,
    )

    response = client.post(
        f"/api/events/{started_event.id}/book/",
        {"tickets": 1},
        format="json",
    )

    assert response.status_code == 400

    started_event.refresh_from_db()
    assert started_event.available_seats == 10


def test_booking_exact_remaining_seats_succeeds(user, event):
    client = APIClient()
    client.force_authenticate(user=user)

    response = client.post(
        f"/api/events/{event.id}/book/",
        {"tickets": 5},
        format="json",
    )

    assert response.status_code == 201

    event.refresh_from_db()
    assert event.available_seats == 0



def test_booking_history_only_returns_current_users_bookings(user, event):
    client = APIClient()
    client.force_authenticate(user=user)

    another_user = User.objects.create_user(username="another_customer")

    from bookings.services import create_booking

    own_booking = create_booking(
        user=user,
        event_id=event.id,
        tickets=1,
    )

    create_booking(
        user=another_user,
        event_id=event.id,
        tickets=1,
    )

    response = client.get("/api/bookings/me/")

    assert response.status_code == 200

    returned_booking_ids = {
        item["id"] for item in response.data["results"]
    }

    assert returned_booking_ids == {own_booking.id}
