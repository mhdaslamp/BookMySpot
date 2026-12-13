import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FormEvent, useState } from 'react';
import { apiFetch } from '../api/client';
import type { EventItem } from '../types';

export default function EventsPage() {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: events = [], isLoading, error } = useQuery({
    queryKey: ['events', appliedQuery],
    queryFn: () =>
      apiFetch<EventItem[]>(
        appliedQuery ? `/events/search?${appliedQuery}` : '/events',
      ),
  });

  const bookMutation = useMutation({
    mutationFn: ({ eventId, tickets }: { eventId: string; tickets: number }) =>
      apiFetch(`/events/${eventId}/book`, {
        method: 'POST',
        body: JSON.stringify({ tickets }),
      }),
    onSuccess: () => {
      setFeedback('Booking confirmed!');
      void queryClient.invalidateQueries({ queryKey: ['events'] });
      void queryClient.invalidateQueries({ queryKey: ['bookings', 'me'] });
    },
    onError: (err: Error) => {
      setFeedback(err.message);
    },
  });

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (name.trim()) params.set('name', name.trim());
    if (venue.trim()) params.set('venue', venue.trim());
    if (category.trim()) params.set('category', category.trim());
    if (minPrice.trim()) params.set('minPrice', minPrice.trim());
    if (maxPrice.trim()) params.set('maxPrice', maxPrice.trim());
    setAppliedQuery(params.toString());
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-8 rounded-2xl border border-slate-800 bg-gradient-to-r from-slate-900 via-slate-900 to-emerald-950/40 p-6">
        <h1 className="text-3xl font-bold text-white">Upcoming Events</h1>
        <p className="mt-1 text-sm text-slate-300">
          Discover concerts, conferences, sports, and theatre near you.
        </p>

        <form onSubmit={handleSearch} className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <input
            type="text"
            placeholder="Search by name..."
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500"
          />
          <input
            type="text"
            placeholder="Venue"
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500"
          />
          <input
            type="text"
            placeholder="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500"
          />
          <input
            type="number"
            min="0"
            placeholder="Min price"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500"
          />
          <input
            type="number"
            min="0"
            placeholder="Max price"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500"
          />
          <button
            type="submit"
            className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
          >
            Search
          </button>
        </form>
      </div>

      {feedback && (
        <div className="mb-4 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-200">
          {feedback}
        </div>
      )}

      {isLoading && <p className="text-slate-400">Loading events...</p>}
      {error && (
        <p className="text-rose-400">
          {error instanceof Error ? error.message : 'Failed to load events'}
        </p>
      )}

      {!isLoading && !error && events.length === 0 && (
        <p className="rounded-xl border border-slate-800 bg-slate-900 p-6 text-center text-slate-400">
          No upcoming events found.
        </p>
      )}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {events.map((event) => {
          const isStarted = new Date(event.dateTime).getTime() <= Date.now();
          const isSoldOut = event.seatsAvailable === 0;
          const disabled = isStarted || isSoldOut || bookMutation.isPending;
          const qty = quantities[event.id] ?? 1;

          return (
            <div
              key={event.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-lg"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-emerald-400">
                    {event.eventCode}
                  </span>
                  <span className="capitalize">{event.category}</span>
                </div>
                <h2 className="mt-3 text-lg font-bold text-white">{event.name}</h2>
                <p className="mt-1 text-sm text-slate-400">{event.venue}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {new Date(event.dateTime).toLocaleString()}
                </p>
              </div>

              <div className="mt-5 border-t border-slate-800 pt-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-white">
                    ${Number(event.ticketPrice).toFixed(2)}
                  </span>
                  <span
                    className={
                      isSoldOut ? 'text-rose-400' : 'text-emerald-400'
                    }
                  >
                    {isSoldOut ? 'Sold Out' : `${event.seatsAvailable} seats left`}
                  </span>
                </div>

                <div className="mt-3 flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={Math.max(1, event.seatsAvailable)}
                    value={qty}
                    onChange={(e) =>
                      setQuantities((prev) => ({
                        ...prev,
                        [event.id]: Math.max(1, Number(e.target.value) || 1),
                      }))
                    }
                    className="w-20 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-sm text-white"
                    aria-label={`Tickets for ${event.name}`}
                  />
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      bookMutation.mutate({ eventId: event.id, tickets: qty })
                    }
                    className="flex-1 rounded-lg bg-emerald-500 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
                  >
                    Book
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
