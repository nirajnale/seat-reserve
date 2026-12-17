
import { useEffect, useState } from "react";
import { api } from "../api/client";

export default function BookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState(null);

  async function load() {
    setLoading(true);
    setError("");

    try {
      const data = await api("/bookings/me/");
      setBookings(data.results || data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function cancel(id) {
    if (!window.confirm("Are you sure you want to cancel this booking?")) {
      return;
    }

    setCancellingId(id);
    setError("");
    setMessage("");

    try {
      await api(`/bookings/${id}/cancel/`, {
        method: "POST",
      });

      setMessage("Booking cancelled successfully.");
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <section>
      <div className="mb-6">
        <h2 className="text-2xl font-bold">My bookings</h2>
        <p className="mt-1 text-slate-500">
          View and manage your event bookings.
        </p>
      </div>

      {message && (
        <div
          role="status"
          className="mb-4 rounded-xl bg-green-50 p-4 text-green-700"
        >
          {message}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between rounded-xl bg-red-50 p-4 text-red-700"
        >
          <span>{error}</span>

          <button
            onClick={load}
            className="font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <p className="py-10 text-center text-slate-500">
          Loading your bookings...
        </p>
      ) : (
        <div className="space-y-3">
          {bookings.map((booking) => {
            const canCancel =
              booking.status === "confirmed" &&
              new Date(booking.event_starts_at) > new Date();

            return (
              <article
                key={booking.id}
                className="flex flex-col justify-between gap-4 rounded-xl border bg-white p-5 sm:flex-row sm:items-center"
              >
                <div>
                  <h3 className="font-semibold text-lg">
                    {booking.event_name}
                  </h3>

                  <p className="mt-1 text-sm text-slate-500">
                    Booking ID: #{booking.id}
                  </p>

                  <p className="text-sm text-slate-500">
                    {booking.tickets} ticket(s) · ₹
                    {Number(booking.total_price).toFixed(2)}
                  </p>

                  <p className="mt-2 text-sm">
                    Status:{" "}
                    <span
                      className={
                        booking.status === "confirmed"
                          ? "font-semibold text-green-700"
                          : "font-semibold text-slate-500"
                      }
                    >
                      {booking.status.toUpperCase()}
                    </span>
                  </p>
                </div>

                {canCancel && (
                  <button
                    onClick={() => cancel(booking.id)}
                    disabled={cancellingId !== null}
                    className="rounded-lg border border-red-200 px-4 py-2 text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {cancellingId === booking.id
                      ? "Cancelling..."
                      : "Cancel booking"}
                  </button>
                )}
              </article>
            );
          })}

          {bookings.length === 0 && (
            <p className="rounded-xl border bg-white py-10 text-center text-slate-500">
              You have no bookings yet.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
