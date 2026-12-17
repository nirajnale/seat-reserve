
import { useEffect, useState } from "react";
import { api } from "../api/client";

const emptyForm = {
  event_code: "",
  name: "",
  venue: "",
  category: "conference",
  starts_at: "",
  ticket_price: "",
  available_seats: "",
};

function toLocalDateTime(value) {
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export default function AdminPage() {
  const [events, setEvents] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [addSeatsId, setAddSeatsId] = useState(null);
  const [seatCount, setSeatCount] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadEvents() {
    setLoading(true);
    setError("");

    try {
      const data = await api("/events/");
      setEvents(data.results || data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadEvents();
  }, []);

  function updateField(e) {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  }

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
  }

  async function saveEvent(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    const payload = {
      ...form,
      starts_at: new Date(form.starts_at).toISOString(),
      ticket_price: Number(form.ticket_price),
      available_seats: Number(form.available_seats),
    };

    try {
      if (editingId) {
        await api(`/events/${editingId}/`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        setMessage("Event updated successfully.");
      } else {
        await api("/events/", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setMessage("Event created successfully.");
      }

      resetForm();
      await loadEvents();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  function editEvent(event) {
    setForm({
      event_code: event.event_code,
      name: event.name,
      venue: event.venue,
      category: event.category,
      starts_at: toLocalDateTime(event.starts_at),
      ticket_price: event.ticket_price,
      available_seats: event.available_seats,
    });

    setEditingId(event.id);
    setAddSeatsId(null);
    setMessage("");
    setError("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function deleteEvent(event) {
    const confirmed = window.confirm(
      `Delete "${event.name}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    try {
      await api(`/events/${event.id}/`, {
        method: "DELETE",
      });

      setMessage("Event deleted successfully.");
      if (editingId === event.id) resetForm();
      await loadEvents();
    } catch (e) {
      setError(e.message);
    }
  }

  async function addSeats(eventId) {
    const seats = Number(seatCount);

    if (!Number.isInteger(seats) || seats < 1) {
      setError("Enter a whole number of at least 1.");
      return;
    }

    setError("");
    setMessage("");

    try {
      await api(`/events/${eventId}/add-seats/`, {
        method: "POST",
        body: JSON.stringify({ seats }),
      });

      setMessage(`${seats} seats added successfully.`);
      setAddSeatsId(null);
      setSeatCount("");
      await loadEvents();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <section>
      <div className="mb-6">
        <h2 className="text-3xl font-black">Admin Dashboard</h2>
        <p className="mt-1 text-slate-500">
          Create, update and manage your events.
        </p>
      </div>

      {message && (
        <div role="status" className="mb-4 rounded-xl bg-green-50 p-4 text-green-700">
          {message}
        </div>
      )}

      {error && (
        <div role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-red-700">
          {error}
        </div>
      )}

      <div className="mb-8 rounded-2xl border bg-white p-6">
        <h3 className="mb-5 text-xl font-bold">
          {editingId ? "Update Event" : "Create New Event"}
        </h3>

        <form onSubmit={saveEvent}>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium">
              Event Code
              <input
                name="event_code"
                required
                maxLength={40}
                value={form.event_code}
                onChange={updateField}
                className="mt-1 w-full rounded-lg border p-3"
              />
            </label>

            <label className="text-sm font-medium">
              Event Name
              <input
                name="name"
                required
                maxLength={200}
                value={form.name}
                onChange={updateField}
                className="mt-1 w-full rounded-lg border p-3"
              />
            </label>

            <label className="text-sm font-medium">
              Venue
              <input
                name="venue"
                required
                maxLength={200}
                value={form.venue}
                onChange={updateField}
                className="mt-1 w-full rounded-lg border p-3"
              />
            </label>

            <label className="text-sm font-medium">
              Category
              <select
                name="category"
                value={form.category}
                onChange={updateField}
                className="mt-1 w-full rounded-lg border bg-white p-3"
              >
                <option value="concert">Concert</option>
                <option value="conference">Conference</option>
                <option value="sports">Sports</option>
                <option value="theatre">Theatre</option>
                <option value="other">Other</option>
              </select>
            </label>

            <label className="text-sm font-medium">
              Date and Time
              <input
                type="datetime-local"
                name="starts_at"
                required
                value={form.starts_at}
                onChange={updateField}
                className="mt-1 w-full rounded-lg border p-3"
              />
            </label>

            <label className="text-sm font-medium">
              Ticket Price (₹)
              <input
                type="number"
                name="ticket_price"
                required
                min="0"
                step="0.01"
                value={form.ticket_price}
                onChange={updateField}
                className="mt-1 w-full rounded-lg border p-3"
              />
            </label>

            <label className="text-sm font-medium">
              Available Seats
              <input
                type="number"
                name="available_seats"
                required
                min="0"
                step="1"
                value={form.available_seats}
                onChange={updateField}
                className="mt-1 w-full rounded-lg border p-3"
              />
            </label>
          </div>

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-indigo-600 px-5 py-3 font-semibold text-white disabled:opacity-50"
            >
              {saving
                ? "Saving..."
                : editingId
                  ? "Update Event"
                  : "Create Event"}
            </button>

            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg border px-5 py-3"
              >
                Cancel Edit
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-xl font-bold">Manage Events</h3>
        <button
          onClick={loadEvents}
          className="rounded-lg border bg-white px-4 py-2"
        >
          Refresh
        </button>
      </div>

      {loading ? (
        <p className="py-8 text-center text-slate-500">Loading events...</p>
      ) : events.length === 0 ? (
        <p className="rounded-xl border bg-white p-8 text-center text-slate-500">
          No events found. Create your first event above.
        </p>
      ) : (
        <div className="space-y-4">
          {events.map((event) => (
            <article
              key={event.id}
              className="rounded-xl border bg-white p-5"
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row">
                <div>
                  <h4 className="text-lg font-bold">{event.name}</h4>
                  <p className="text-sm text-slate-500">
                    {event.event_code} · {event.venue}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    {event.category} · ₹{event.ticket_price} ·{" "}
                    {event.available_seats} seats
                  </p>
                  <p className="text-xs text-slate-500">
                    {new Date(event.starts_at).toLocaleString()}
                  </p>
                </div>

                <div className="flex flex-wrap items-start gap-2">
                  <button
                    onClick={() => editEvent(event)}
                    className="rounded-lg border px-3 py-2 text-sm hover:bg-slate-50"
                  >
                    Edit
                  </button>

                  <button
                    onClick={() => {
                      setAddSeatsId(
                        addSeatsId === event.id ? null : event.id
                      );
                      setSeatCount("");
                      setError("");
                    }}
                    className="rounded-lg border px-3 py-2 text-sm hover:bg-slate-50"
                  >
                    Add Seats
                  </button>

                  <button
                    onClick={() => deleteEvent(event)}
                    className="rounded-lg border border-red-200 px-3 py-2 text-sm text-red-700 hover:bg-red-50"
                  >
                    Delete
                  </button>
                </div>
              </div>

              {addSeatsId === event.id && (
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-4">
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={seatCount}
                    onChange={(e) => setSeatCount(e.target.value)}
                    placeholder="Number of seats"
                    className="w-48 rounded-lg border p-2"
                  />

                  <button
                    onClick={() => addSeats(event.id)}
                    className="rounded-lg bg-indigo-600 px-4 py-2 text-white"
                  >
                    Confirm
                  </button>

                  <button
                    onClick={() => setAddSeatsId(null)}
                    className="rounded-lg border px-4 py-2"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
