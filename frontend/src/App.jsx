
import { useEffect, useState } from "react";
import AuthPanel from "./components/AuthPanel";
import EventsPage from "./pages/EventsPage";
import BookingsPage from "./pages/BookingsPage";
import { clearTokens, getAccessToken, api } from "./api/client";
import AdminPage from "./pages/AdminPage";

export default function App() {
  const [user, setUser] = useState(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [page, setPage] = useState("events");
  const [message, setMessage] = useState("");
  const [eventsRefreshKey, setEventsRefreshKey] = useState(0);

  // Restore the user's session and role after a browser refresh.
  useEffect(() => {
    async function restoreSession() {
      if (!getAccessToken()) {
        setAuthLoading(false);
        return;
      }

      try {
        const profile = await api("/auth/me/");
        setUser(profile);
        setAuthenticated(true);
      } catch {
        clearTokens();
        setUser(null);
        setAuthenticated(false);
      } finally {
        setAuthLoading(false);
      }
    }

    restoreSession();
  }, []);

  function handleAuthenticated(profile) {
    setUser(profile);
    setAuthenticated(true);
    setPage("events");
  }

  function logout() {
    clearTokens();
    setUser(null);
    setAuthenticated(false);
    setPage("events");
    setMessage("");
  }

  async function book(event) {
    const raw = window.prompt(
      `How many tickets for ${event.name}?`,
      "1"
    );

    if (raw === null) return;

    const tickets = Number(raw);

    if (!Number.isInteger(tickets) || tickets < 1) {
      setMessage("Enter a whole number of at least 1.");
      return;
    }

    try {
      const booking = await api(`/events/${event.id}/book/`, {
        method: "POST",
        body: JSON.stringify({ tickets }),
      });

      setMessage(
        `Booking confirmed. Total: ₹${Number(booking.total_price).toFixed(2)}`
      );

      setEventsRefreshKey((current) => current + 1);
    } catch (e) {
      setMessage(e.message);
    }
  }

  if (authLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-slate-500">Checking your session...</p>
      </main>
    );
  }

  if (!authenticated) {
    return (
      <main className="min-h-screen px-4 py-8">
        <AuthPanel onAuthenticated={handleAuthenticated} />
      </main>
    );
  }

  return (
    <main className="min-h-screen">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4">
          <h1 className="text-xl font-black">
            Event<span className="text-indigo-600">Book</span>
          </h1>

          <nav className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setPage("events")}
              className="rounded-lg px-3 py-2 hover:bg-slate-100"
            >
              Events
            </button>

            {!user?.is_staff && (
              <button
                onClick={() => setPage("bookings")}
                className="rounded-lg px-3 py-2 hover:bg-slate-100"
              >
                My bookings
              </button>
            )}

            {user?.is_staff && (
              <button
                onClick={() => setPage("admin")}
                className="rounded-lg px-3 py-2 hover:bg-slate-100"
              >
                Admin Dashboard
              </button>
            )}

            <span className="px-2 text-sm text-slate-500">
              {user?.username}
            </span>

            <button
              onClick={logout}
              className="rounded-lg border px-3 py-2"
            >
              Logout
            </button>
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-5 py-8">
        {message && (
          <div
            role="status"
            className="mb-5 flex justify-between rounded-xl bg-indigo-50 p-4 text-indigo-900"
          >
            {message}

            <button
              onClick={() => setMessage("")}
              aria-label="Dismiss"
            >
              ×
            </button>
          </div>
        )}

        {page === "events" && (
          <>
            <div className="mb-6">
              <h2 className="text-3xl font-black">
                Discover events
              </h2>
              <p className="mt-1 text-slate-500">
                Find your next experience.
              </p>
            </div>

            <EventsPage
              onBook={book}
              refreshKey={eventsRefreshKey}
            />
          </>
        )}

        {page === "bookings" && !user?.is_staff && (
          <BookingsPage />
        )}

        {page === "admin" && user?.is_staff && (
          <AdminPage />
        )}
      </div>
    </main>
  );
}
