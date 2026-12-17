
import { useEffect, useState } from "react";
import { api } from "../api/client";
import EventCard from "../components/EventCard";

export default function EventsPage({ onBook, refreshKey }) {
  const [events, setEvents] = useState([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function load(search = "") {
    setLoading(true);
    setError("");

    try {
      const path = search
        ? `/events/search/?name=${encodeURIComponent(search)}`
        : "/events/";

      const data = await api(path);
      setEvents(data.results || data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [refreshKey]);

  return (
    <section>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && load(query)}
          placeholder="Search events by name"
          className="flex-1 rounded-xl border bg-white px-4 py-3"
        />

        <button
          onClick={() => load(query)}
          className="rounded-xl bg-slate-900 px-5 py-3 font-semibold text-white"
        >
          Search
        </button>

        <button
          onClick={() => {
            setQuery("");
            load("");
          }}
          className="rounded-xl border bg-white px-5 py-3"
        >
          Clear
        </button>
      </div>

      {loading && (
        <p className="py-10 text-center text-slate-500">
          Loading events...
        </p>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">
          {error}
        </p>
      )}

      {!loading && !error && events.length === 0 && (
        <p className="py-10 text-center text-slate-500">
          No upcoming events found.
        </p>
      )}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {events.map((event) => (
          <EventCard
            key={event.id}
            event={event}
            onBook={onBook}
          />
        ))}
      </div>
    </section>
  );
}
