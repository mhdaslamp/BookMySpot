import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../api/client';
import type { BookingItem } from '../types';

export default function MyBookingsPage() {
  const queryClient = useQueryClient();

  const { data: bookings = [], isLoading, error } = useQuery({
    queryKey: ['bookings', 'me'],
    queryFn: () => apiFetch<BookingItem[]>('/bookings/me'),
  });

  const cancelMutation = useMutation({
    mutationFn: (bookingId: string) =>
      apiFetch(`/bookings/${bookingId}/cancel`, { method: 'POST' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['bookings', 'me'] });
      void queryClient.invalidateQueries({ queryKey: ['events'] });
    },
  });

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-3xl font-bold text-white">My Bookings</h1>
      <p className="mt-1 text-sm text-slate-400">
        View your ticket history and cancel upcoming reservations.
      </p>

      {isLoading && <p className="mt-6 text-slate-400">Loading bookings...</p>}
      {error && (
        <p className="mt-6 text-rose-400">
          {error instanceof Error ? error.message : 'Failed to load bookings'}
        </p>
      )}

      {!isLoading && !error && bookings.length === 0 && (
        <p className="mt-6 rounded-xl border border-slate-800 bg-slate-900 p-6 text-center text-slate-400">
          You have no bookings yet.
        </p>
      )}

      <div className="mt-6 space-y-4">
        {bookings.map((b) => {
          const canCancel =
            b.status === 'confirmed' &&
            new Date(b.event.dateTime).getTime() > Date.now();

          return (
            <div
              key={b.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-semibold text-white">
                    {b.event.name}
                  </h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      b.status === 'confirmed'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    {b.status}
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-400">
                  {b.event.venue} • {new Date(b.event.dateTime).toLocaleString()}
                </p>
                <p className="mt-1 text-sm text-slate-300">
                  {b.tickets} ticket(s) • Total: ${Number(b.totalPrice).toFixed(2)}
                </p>
              </div>

              {canCancel && (
                <button
                  type="button"
                  disabled={cancelMutation.isPending}
                  onClick={() => cancelMutation.mutate(b.id)}
                  className="rounded-lg border border-rose-500/50 px-4 py-2 text-sm font-medium text-rose-300 hover:bg-rose-500/10"
                >
                  Cancel
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
