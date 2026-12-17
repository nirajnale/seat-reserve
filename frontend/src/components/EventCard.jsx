export default function EventCard({ event, onBook }) {
  const started = new Date(event.starts_at).getTime() <= Date.now();
  const soldOut = event.available_seats <= 0;
  const disabled = started || soldOut;

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">{event.category}</p>
          <h2 className="mt-1 text-lg font-bold">{event.name}</h2>
          <p className="text-sm text-slate-500">{event.venue}</p>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs">{event.event_code}</span>
      </div>
      <p className="mt-4 text-sm text-slate-600">{new Date(event.starts_at).toLocaleString()}</p>
      <div className="mt-3 flex items-center justify-between">
        <strong>₹{Number(event.ticket_price).toFixed(2)}</strong>
        <span className="text-sm text-slate-500">{soldOut ? "Sold out" : `${event.available_seats} seats left`}</span>
      </div>
      <button
        className="mt-4 w-full rounded-xl bg-indigo-600 px-4 py-2.5 font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
        disabled={disabled}
        onClick={() => onBook(event)}
      >
        {started ? "Event started" : soldOut ? "Sold out" : "Book tickets"}
      </button>
    </article>
  );
}
