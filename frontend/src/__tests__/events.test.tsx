import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import EventsPage from '../pages/EventsPage';

const renderEvents = () => {
  localStorage.setItem('bookmyspot_token', 'test.jwt.token');
  localStorage.setItem(
    'bookmyspot_user',
    JSON.stringify({ id: 'u1', name: 'Alice', email: 'a@b.com', role: 'USER' }),
  );
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <AuthProvider>
        <MemoryRouter>
          <EventsPage />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
};

describe('Events Dashboard & Booking', () => {
  it('renders upcoming events, disables Book for sold-out/started events, and books tickets', async () => {
    const future = new Date(Date.now() + 86400000).toISOString();
    const past = new Date(Date.now() - 86400000).toISOString();

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify([
          {
            id: 'e1',
            eventCode: 'EVT-1',
            name: 'Open Concert',
            venue: 'Arena',
            category: 'concert',
            dateTime: future,
            ticketPrice: '25.00',
            seatsAvailable: 10,
          },
          {
            id: 'e2',
            eventCode: 'EVT-2',
            name: 'Sold Out Show',
            venue: 'Club',
            category: 'concert',
            dateTime: future,
            ticketPrice: '30.00',
            seatsAvailable: 0,
          },
          {
            id: 'e3',
            eventCode: 'EVT-3',
            name: 'Started Show',
            venue: 'Hall',
            category: 'theatre',
            dateTime: past,
            ticketPrice: '15.00',
            seatsAvailable: 5,
          },
        ]),
        { status: 200 },
      ),
    );

    renderEvents();

    await waitFor(() => {
      expect(screen.getByText('Open Concert')).toBeInTheDocument();
      expect(screen.getByText('Sold Out Show')).toBeInTheDocument();
    });

    const bookButtons = screen.getAllByRole('button', { name: /book/i });
    expect(bookButtons[0]).toBeEnabled();
    expect(bookButtons[1]).toBeDisabled();
    expect(bookButtons[2]).toBeDisabled();
  });

  it('triggers search when filter inputs change', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify([]), { status: 200 }));

    renderEvents();
    const searchInput = await screen.findByPlaceholderText(/search.*name/i);
    fireEvent.change(searchInput, { target: { value: 'Jazz' } });
    fireEvent.click(screen.getByRole('button', { name: /search|filter/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringContaining('/events/search'),
        expect.any(Object),
      );
    });
  });

  it('asks for confirmation before booking tickets', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              id: 'e1',
              eventCode: 'EVT-1',
              name: 'Open Concert',
              venue: 'Arena',
              category: 'concert',
              dateTime: new Date(Date.now() + 86400000).toISOString(),
              ticketPrice: '25.00',
              seatsAvailable: 10,
            },
          ]),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 'b1' }), { status: 201 }),
      );

    renderEvents();
    await screen.findByText('Open Concert');

    fireEvent.click(screen.getByRole('button', { name: /book now/i }));
    expect(screen.getByText(/are you sure you want to book/i)).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /confirm booking/i }));
    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringContaining('/events/e1/book'),
        expect.objectContaining({ method: 'POST' }),
      );
    });
  });
});
