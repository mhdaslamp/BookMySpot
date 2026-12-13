import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FormEvent, useState } from 'react';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { EventItem } from '../types';

export default function AdminEventsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [eventCode, setEventCode] = useState('');
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState('concert');
  const [dateTime, setDateTime] = useState('');
  const [ticketPrice, setTicketPrice] = useState('0');
  const [seatsAvailable, setSeatsAvailable] = useState('50');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  if (user?.role !== 'ADMIN') {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center text-rose-400">
        Access denied — Admin only.
      </div>
    );
  }

  const { data: events = [] } = useQuery({
    queryKey: ['events'],
    queryFn: () => apiFetch<EventItem[]>('/events'),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch('/events', {
        method: 'POST',
        body: JSON.stringify({
          eventCode,
          name,
          venue,
          category,
          dateTime: new Date(dateTime).toISOString(),
          ticketPrice: Number(ticketPrice),
          seatsAvailable: Number(seatsAvailable),
        }),
      }),
    onSuccess: () => {
      setMessage('Event created.');
      void queryClient.invalidateQueries({ queryKey: ['events'] });
    },
    onError: (err: Error) => setMessage(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/events/${id}`, { method: 'DELETE' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['events'] }),
    onError: (err: Error) => setMessage(err.message),
  });

  const addSeatsMutation = useMutation({
    mutationFn: ({ id, seats }: { id: string; seats: number }) =>
      apiFetch(`/events/${id}/add-seats`, {
        method: 'POST',
        body: JSON.stringify({ seats }),
      }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['events'] }),
    onError: (err: Error) => setMessage(err.message),
  });

  const updateMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/events/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          eventCode,
          name,
          venue,
          category,
          dateTime: new Date(dateTime).toISOString(),
          ticketPrice: Number(ticketPrice),
        }),
      }),
    onSuccess: () => {
      setMessage('Event updated.');
      setEditingId(null);
      void queryClient.invalidateQueries({ queryKey: ['events'] });
    },
    onError: (err: Error) => setMessage(err.message),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setMessage(null);
    if (editingId) {
      updateMutation.mutate(editingId);
    } else {
      createMutation.mutate();
    }
  };

  const startEdit = (ev: EventItem) => {
    setEditingId(ev.id);
    setEventCode(ev.eventCode);
    setName(ev.name);
    setVenue(ev.venue);
    setCategory(ev.category);
    setDateTime(new Date(ev.dateTime).toISOString().slice(0, 16));
    setTicketPrice(String(ev.ticketPrice));
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-3xl font-bold text-white">Admin Event Management</h1>
      {message && (
        <div className="mt-4 rounded-lg border border-slate-700 bg-slate-900 p-3 text-sm text-emerald-300">
          {message}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="mt-6 grid gap-3 rounded-2xl border border-slate-800 bg-slate-900 p-6 sm:grid-cols-2"
      >
        <input
          placeholder="Event Code (e.g. EVT-101)"
          required
          value={eventCode}
          onChange={(e) => setEventCode(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
        />
        <input
          placeholder="Event Name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
        />
        <input
          placeholder="Venue"
          required
          value={venue}
          onChange={(e) => setVenue(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
        />
        <input
          placeholder="Category"
          required
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
        />
        <input
          type="datetime-local"
          required
          value={dateTime}
          onChange={(e) => setDateTime(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
        />
        <input
          type="number"
          min="0"
          step="0.01"
          placeholder="Ticket Price"
          required
          value={ticketPrice}
          onChange={(e) => setTicketPrice(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
        />
        {!editingId && (
          <input
            type="number"
            min="0"
            placeholder="Seats Available"
            required
            value={seatsAvailable}
            onChange={(e) => setSeatsAvailable(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          />
        )}
        <button
          type="submit"
          className="rounded-lg bg-emerald-500 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
        >
          {editingId ? 'Update Event' : 'Create Event'}
        </button>
      </form>

      <div className="mt-8 space-y-3">
        {events.map((ev) => (
          <div
            key={ev.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900 p-4"
          >
            <div>
              <p className="font-semibold text-white">
                {ev.name} ({ev.eventCode})
              </p>
              <p className="text-xs text-slate-400">
                {ev.venue} • {ev.seatsAvailable} seats left
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => startEdit(ev)}
                className="rounded-lg border border-slate-600 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => addSeatsMutation.mutate({ id: ev.id, seats: 10 })}
                className="rounded-lg border border-emerald-500/40 px-3 py-1.5 text-xs text-emerald-300 hover:bg-emerald-500/10"
              >
                +10 Seats
              </button>
              <button
                type="button"
                onClick={() => deleteMutation.mutate(ev.id)}
                className="rounded-lg border border-rose-500/40 px-3 py-1.5 text-xs text-rose-300 hover:bg-rose-500/10"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
