import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { EventItem } from '../types';

const CATEGORIES = [
  { label: 'All', value: '' },
  { label: 'Shows', value: 'shows' },
  { label: 'Conferences', value: 'conference' },
  { label: 'Workshops', value: 'workshop' },
  { label: 'Concert', value: 'concert' },
  { label: 'Sports', value: 'sports' },
  { label: 'Theatre', value: 'theatre' },
];

const CATEGORY_GRADIENTS: Record<string, string> = {
  concert: 'from-emerald-400 to-teal-600',
  conference: 'from-slate-800 to-slate-950',
  sports: 'from-lime-400 to-emerald-600',
  theatre: 'from-amber-400 to-orange-500',
  workshop: 'from-cyan-400 to-blue-600',
  shows: 'from-emerald-500 to-green-700',
};

export default function EventsPage() {
  const { token } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [feedback, setFeedback] = useState<string | null>(null);
  const [pendingBooking, setPendingBooking] = useState<{
    eventId: string;
    eventName: string;
    tickets: number;
  } | null>(null);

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
      setFeedback('Booking confirmed! View it in My Bookings.');
      void queryClient.invalidateQueries({ queryKey: ['events'] });
      void queryClient.invalidateQueries({ queryKey: ['bookings', 'me'] });
    },
    onError: (err: Error) => {
      setFeedback(err.message);
    },
  });

  const applyFilters = (nextCategory = category) => {
    const params = new URLSearchParams();
    if (name.trim()) params.set('name', name.trim());
    if (venue.trim()) params.set('venue', venue.trim());
    if (nextCategory.trim()) params.set('category', nextCategory.trim());
    if (minPrice.trim()) params.set('minPrice', minPrice.trim());
    if (maxPrice.trim()) params.set('maxPrice', maxPrice.trim());
    setAppliedQuery(params.toString());
  };

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    applyFilters();
  };

  const handleBookClick = (eventId: string, tickets: number) => {
    if (!token) {
      navigate('/login', { state: { from: '/events' } });
      return;
    }
    const event = events.find((item) => item.id === eventId);
    setPendingBooking({
      eventId,
      eventName: event?.name ?? 'this event',
      tickets,
    });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      {/* Hero Section */}
      <section className="mb-10 grid gap-8 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-7">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            Live Event Ticketing &amp; Discovery
          </span>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
            Where Events Begin, and Memories{' '}
            <span className="text-[#00c853]">Get Made</span>
          </h1>
          <p className="mt-4 max-w-xl text-base text-slate-600">
            Discover concerts, tech conferences, workshops, and live shows. Instant seat
            confirmation with transparent pricing.
          </p>
        </div>

        {/* Promotional Bento Cards */}
        <div className="grid grid-cols-2 gap-3 lg:col-span-5">
          <div className="rounded-2xl bg-slate-900 p-5 text-white shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#00c853]">
              Instant Passes
            </p>
            <p className="mt-2 text-lg font-bold">Zero-hassle check-ins &amp; live seat counts</p>
          </div>
          <div className="rounded-2xl bg-[#00c853] p-5 text-slate-950 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider">
              Flexible Plans
            </p>
            <p className="mt-2 text-lg font-bold">Cancel anytime before the event starts</p>
          </div>
        </div>
      </section>

      {/* Category Chips */}
      <div className="mb-6 flex flex-wrap gap-2">
        {CATEGORIES.map((cat) => {
          const active = category === cat.value;
          return (
            <button
              key={cat.label}
              type="button"
              onClick={() => {
                setCategory(cat.value);
                applyFilters(cat.value);
              }}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Search & Filter Bar */}
      <form
        onSubmit={handleSearch}
        className="mb-8 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-6"
      >
        <input
          type="text"
          placeholder="Search by name..."
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder-slate-400"
        />
        <input
          type="text"
          placeholder="Venue"
          value={venue}
          onChange={(e) => setVenue(e.target.value)}
          className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder-slate-400"
        />
        <input
          type="text"
          placeholder="Category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder-slate-400"
        />
        <input
          type="number"
          min="0"
          placeholder="Min price"
          value={minPrice}
          onChange={(e) => setMinPrice(e.target.value)}
          className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder-slate-400"
        />
        <input
          type="number"
          min="0"
          placeholder="Max price"
          value={maxPrice}
          onChange={(e) => setMaxPrice(e.target.value)}
          className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder-slate-400"
        />
        <button
          type="submit"
          className="rounded-lg bg-[#00c853] px-4 py-2 text-sm font-bold text-slate-950 hover:bg-[#00b248]"
        >
          Search
        </button>
      </form>

      {feedback && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xl">
            <h3 className="text-xl font-bold text-slate-900">
              {feedback.toLowerCase().includes('confirmed')
                ? 'Booking Confirmed!'
                : 'Booking Notice'}
            </h3>
            <p className="mt-2 text-sm text-slate-600">{feedback}</p>
            <div className="mt-6 flex justify-center gap-3">
              {feedback.toLowerCase().includes('confirmed') && (
                <button
                  type="button"
                  onClick={() => {
                    setFeedback(null);
                    navigate('/bookings');
                  }}
                  className="rounded-lg bg-[#00c853] px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-[#00b248]"
                >
                  View My Bookings
                </button>
              )}
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {pendingBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xl">
            <h3 className="text-xl font-bold text-slate-900">
              Confirm Booking?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to book {pendingBooking.tickets} ticket(s) for{' '}
              {pendingBooking.eventName}?
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <button
                type="button"
                disabled={bookMutation.isPending}
                onClick={() => {
                  const booking = pendingBooking;
                  setPendingBooking(null);
                  bookMutation.mutate({
                    eventId: booking.eventId,
                    tickets: booking.tickets,
                  });
                }}
                className="rounded-lg bg-[#00c853] px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-[#00b248]"
              >
                Confirm Booking
              </button>
              <button
                type="button"
                onClick={() => setPendingBooking(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Keep Browsing
              </button>
            </div>
          </div>
        </div>
      )}

      {isLoading && <p className="text-slate-500">Loading upcoming events...</p>}
      {error && (
        <p className="text-rose-600">
          {error instanceof Error ? error.message : 'Failed to load events'}
        </p>
      )}

      {!isLoading && !error && events.length === 0 && (
        <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-500">
          No upcoming events found.
        </p>
      )}

      {/* Event Cards Grid */}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {events.map((event) => {
          const isStarted = new Date(event.dateTime).getTime() <= Date.now();
          const isSoldOut = event.seatsAvailable === 0;
          const disabled = isStarted || isSoldOut || bookMutation.isPending;
          const qty = quantities[event.id] ?? 1;
          const gradient =
            CATEGORY_GRADIENTS[event.category.toLowerCase()] ??
            'from-emerald-500 to-slate-900';
          const normalizedCode = event.eventCode.trim().toUpperCase();
          const posterUrl =
            localStorage.getItem(`bookmyspot_poster_${normalizedCode}`) ??
            `/posters/${normalizedCode}.jpg`;

          return (
            <article
              key={event.id}
              className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md"
            >
              <div>
                <div
                  className={`relative aspect-[3/4] w-full overflow-hidden bg-gradient-to-br ${gradient}`}
                >
                  <img
                    src={posterUrl}
                    alt={event.name}
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-black/75 px-3 py-2 text-xs text-white backdrop-blur-sm">
                    <span className="font-mono font-semibold text-[#00c853]">
                      {event.eventCode}
                    </span>
                    <span className="capitalize">{event.category}</span>
                  </div>
                </div>

                <div className="p-4">
                  <h2 className="text-base font-bold text-slate-900">{event.name}</h2>
                  <p className="mt-0.5 text-sm text-slate-600">{event.venue}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {new Date(event.dateTime).toLocaleString()}
                  </p>
                </div>
              </div>

              <div className="border-t border-slate-100 px-5 py-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-base font-extrabold text-slate-900">
                    {Number(event.ticketPrice) === 0
                      ? 'Free'
                      : `$${Number(event.ticketPrice).toFixed(2)}`}
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      isSoldOut ? 'text-rose-600' : 'text-[#00a844]'
                    }`}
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
                    className="w-20 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-sm text-slate-900"
                    aria-label={`Tickets for ${event.name}`}
                  />
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => handleBookClick(event.id, qty)}
                    className="flex-1 rounded-lg bg-[#00c853] py-2 text-sm font-bold text-slate-950 hover:bg-[#00b248] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                  >
                    Book Now
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
