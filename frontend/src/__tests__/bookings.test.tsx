import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import MyBookingsPage from '../pages/MyBookingsPage';

describe('My Bookings Page', () => {
  it('shows Cancel button only for confirmed future bookings and cancels on click', async () => {
    localStorage.setItem('bookmyspot_token', 'test.jwt.token');
    localStorage.setItem(
      'bookmyspot_user',
      JSON.stringify({ id: 'u1', name: 'Alice', email: 'a@b.com', role: 'USER' }),
    );

    const future = new Date(Date.now() + 86400000).toISOString();
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              id: 'b1',
              tickets: 2,
              ticketPriceAtBooking: '25.00',
              totalPrice: '50.00',
              bookedAt: new Date().toISOString(),
              status: 'confirmed',
              event: {
                id: 'e1',
                name: 'Future Concert',
                venue: 'Arena',
                dateTime: future,
              },
            },
            {
              id: 'b2',
              tickets: 1,
              ticketPriceAtBooking: '20.00',
              totalPrice: '20.00',
              bookedAt: new Date().toISOString(),
              status: 'cancelled',
              event: {
                id: 'e2',
                name: 'Cancelled Concert',
                venue: 'Club',
                dateTime: future,
              },
            },
          ]),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 'b1', status: 'cancelled' }), {
          status: 200,
        }),
      );

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <MemoryRouter>
            <MyBookingsPage />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Future Concert')).toBeInTheDocument();
      expect(screen.getByText('Cancelled Concert')).toBeInTheDocument();
    });

    const cancelButtons = screen.getAllByRole('button', { name: /cancel/i });
    expect(cancelButtons).toHaveLength(1);

    fireEvent.click(cancelButtons[0]);
    fireEvent.click(screen.getByRole('button', { name: /confirm cancel/i }));
    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringContaining('/bookings/b1/cancel'),
        expect.objectContaining({ method: 'POST' }),
      );
    });
  });
});
