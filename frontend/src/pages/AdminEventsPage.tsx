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
  const [customCategory, setCustomCategory] = useState('');
  const [dateTime, setDateTime] = useState('');
  const [ticketPrice, setTicketPrice] = useState('0');
  const [seatsAvailable, setSeatsAvailable] = useState('50');
  const [posterPreview, setPosterPreview] = useState<string | null>(null);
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

  const resolvedCategory =
    category === 'other' ? customCategory.trim() || 'other' : category;

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch('/events', {
        method: 'POST',
        body: JSON.stringify({
          eventCode,
          name,
          venue,
          category: resolvedCategory,
          dateTime: new Date(dateTime).toISOString(),
          ticketPrice: Number(ticketPrice),
          seatsAvailable: Number(seatsAvailable),
        }),
      }),
    onSuccess: () => {
      if (posterPreview && eventCode.trim()) {
        localStorage.setItem(
          `bookmyspot_poster_${eventCode.trim().toUpperCase()}`,
          posterPreview,
        );
      }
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
      <h1 className="text-3xl font-bold text-slate-900">Admin Event Management</h1>
      {message && (
        <div className="mt-4 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-800">
          {message}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="mt-6 grid gap-4 rounded-2xl border border-slate-200 bg-slate-100 p-6 shadow-sm sm:grid-cols-2"
      >
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Event Code
          </label>
          <input
            placeholder="e.g. EVT-101"
            required
            value={eventCode}
            onChange={(e) => setEventCode(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Event Name
          </label>
          <input
            placeholder="Event Name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Venue
          </label>
          <input
            placeholder="Venue"
            required
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Event Type
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="concert">Concert</option>
            <option value="conference">Conference</option>
            <option value="workshop">Workshop</option>
            <option value="shows">Shows</option>
            <option value="sports">Sports</option>
            <option value="theatre">Theatre</option>
            <option value="other">Other (Specify)</option>
          </select>
          {category === 'other' && (
            <input
              placeholder="Specify event type"
              required
              value={customCategory}
              onChange={(e) => setCustomCategory(e.target.value)}
              className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            />
          )}
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Date &amp; Time
          </label>
          <input
            type="datetime-local"
            required
            value={dateTime}
            onChange={(e) => setDateTime(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Ticket Price ($)
          </label>
          <input
            type="number"
            min="0"
            step="0.01"
            placeholder="Ticket Price"
            required
            value={ticketPrice}
            onChange={(e) => setTicketPrice(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          />
        </div>

        {!editingId && (
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Seats Available
            </label>
            <input
              type="number"
              min="0"
              placeholder="Seats Available"
              required
              value={seatsAvailable}
              onChange={(e) => setSeatsAvailable(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            />
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Event Poster (Vertical / Portrait)
          </label>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => setPosterPreview(String(reader.result));
              reader.readAsDataURL(file);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700"
          />
          {posterPreview && (
            <img
              src={posterPreview}
              alt="Poster preview"
              className="mt-2 aspect-[3/4] w-24 rounded-lg border border-slate-300 object-cover"
            />
          )}
        </div>

        <div className="sm:col-span-2">
          <button
            type="submit"
            className="w-full rounded-lg bg-[#00c853] py-2.5 text-sm font-semibold text-slate-950 hover:bg-[#00b248]"
          >
            {editingId ? 'Update Event' : 'Create Event'}
          </button>
        </div>
      </form>

      <div className="mt-8 space-y-3">
        {events.map((ev) => (
          <div
            key={ev.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-100 p-4 shadow-sm"
          >
            <div>
              <p className="font-semibold text-slate-900">
                {ev.name} ({ev.eventCode})
              </p>
              <p className="text-xs text-slate-600">
                {ev.venue} • {ev.seatsAvailable} seats left
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => startEdit(ev)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => addSeatsMutation.mutate({ id: ev.id, seats: 10 })}
                className="rounded-lg border border-emerald-400 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
              >
                +10 Seats
              </button>
              <button
                type="button"
                onClick={() => deleteMutation.mutate(ev.id)}
                className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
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
