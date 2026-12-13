import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { apiFetch } from '../api/client';
import type { BookingItem } from '../types';

export default function MyBookingsPage() {
  const queryClient = useQueryClient();
  const [pendingCancelId, setPendingCancelId] = useState<string | null>(null);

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
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-3xl font-bold text-slate-900">My Bookings</h1>
      <p className="mt-1 text-sm text-slate-600">
        View your ticket history and cancel upcoming reservations.
      </p>

      {isLoading && <p className="mt-6 text-slate-500">Loading bookings...</p>}
      {error && (
        <p className="mt-6 text-rose-600">
          {error instanceof Error ? error.message : 'Failed to load bookings'}
        </p>
      )}

      {!isLoading && !error && bookings.length === 0 && (
        <p className="mt-6 rounded-xl border border-slate-200 bg-slate-100 p-6 text-center text-slate-600">
          You have no bookings yet.
        </p>
      )}

      <div className="mt-6 space-y-4">
        {bookings.map((b) => {
          const canCancel =
            b.status === 'confirmed' &&
            new Date(b.event.dateTime).getTime() > Date.now();
          const code = (b.event.eventCode ?? '').trim().toUpperCase();
          const posterUrl =
            (code && localStorage.getItem(`bookmyspot_poster_${code}`)) ||
            (code ? `/posters/${code}.jpg` : '');

          return (
            <div
              key={b.id}
              className="flex flex-col justify-between gap-5 rounded-2xl border border-slate-200 bg-slate-100 p-6 shadow-sm sm:flex-row sm:items-center"
            >
              <div className="flex items-center gap-5">
                {posterUrl && (
                  <img
                    src={posterUrl}
                    alt={b.event.name}
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                    className="aspect-[3/4] w-24 shrink-0 rounded-xl border border-slate-200 object-cover"
                  />
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-semibold text-slate-900">
                      {b.event.name}
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        b.status === 'confirmed'
                          ? 'bg-emerald-500/20 text-emerald-800'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {b.status}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">
                    {b.event.venue} • {new Date(b.event.dateTime).toLocaleString()}
                  </p>
                  <p className="mt-1 text-sm text-slate-700">
                    {b.tickets} ticket(s) • Total: ${Number(b.totalPrice).toFixed(2)}
                  </p>
                </div>
              </div>

              {canCancel && (
                <button
                  type="button"
                  disabled={cancelMutation.isPending}
                  onClick={() => setPendingCancelId(b.id)}
                  className="rounded-lg border border-rose-300 bg-rose-50 px-4 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100"
                >
                  Cancel
                </button>
              )}
            </div>
          );
        })}
      </div>

      {pendingCancelId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xl">
            <h3 className="text-xl font-bold text-slate-900">
              Cancel Booking?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to cancel this booking? Your seats will be
              returned to the event.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <button
                type="button"
                disabled={cancelMutation.isPending}
                onClick={() => {
                  const id = pendingCancelId;
                  setPendingCancelId(null);
                  cancelMutation.mutate(id);
                }}
                className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
              >
                Confirm Cancel
              </button>
              <button
                type="button"
                onClick={() => setPendingCancelId(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Keep Booking
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
