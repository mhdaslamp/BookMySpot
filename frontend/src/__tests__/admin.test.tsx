import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import AdminEventsPage from '../pages/AdminEventsPage';

describe('Admin Events Page & Role UI', () => {
  it('renders event creation form and management actions for ADMIN', async () => {
    localStorage.setItem('bookmyspot_token', 'admin.jwt.token');
    localStorage.setItem(
      'bookmyspot_user',
      JSON.stringify({ id: 'a1', name: 'Admin', email: 'admin@b.com', role: 'ADMIN' }),
    );

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify([]), { status: 200 }),
    );

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <MemoryRouter>
            <AdminEventsPage />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /create event/i })).toBeInTheDocument();
    });
  });

  it('blocks non-admin USER from AdminEventsPage', () => {
    localStorage.setItem('bookmyspot_token', 'user.jwt.token');
    localStorage.setItem(
      'bookmyspot_user',
      JSON.stringify({ id: 'u1', name: 'User', email: 'u@b.com', role: 'USER' }),
    );

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <MemoryRouter>
            <AdminEventsPage />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    expect(screen.getByText(/access denied|admin only/i)).toBeInTheDocument();
  });
});
