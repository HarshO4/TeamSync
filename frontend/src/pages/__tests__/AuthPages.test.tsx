import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { LoginPage } from '@/pages/LoginPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { authApi } from '@/api/auth';
import { useAuthStore } from '@/store/authStore';

vi.mock('@/api/auth', () => ({
  authApi: {
    login: vi.fn(),
    register: vi.fn(),
  },
}));

describe('Auth Pages', () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession();
    vi.clearAllMocks();
  });

  it('submits login form and stores session in memory', async () => {
    vi.mocked(authApi.login).mockResolvedValueOnce({
      accessToken: 'jwt-123',
      tokenType: 'Bearer',
      expiresInMs: 900000,
      user: {
        id: 'u1',
        email: 'alex@teamsync.dev',
        fullName: 'Alex Rivera',
        globalRole: 'MEMBER',
        presence: 'ONLINE',
        createdAt: new Date().toISOString(),
      },
    });

    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );

    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/email address/i), 'alex@teamsync.dev');
    await user.type(screen.getByLabelText(/password/i), 'Demo@1234');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(authApi.login).toHaveBeenCalledWith({
        email: 'alex@teamsync.dev',
        password: 'Demo@1234',
      });
    });
    expect(useAuthStore.getState().accessToken).toBe('jwt-123');
    expect(window.localStorage.getItem('teamsync_access_token')).toBeNull();
  });

  it('validates weak password during registration', async () => {
    render(
      <MemoryRouter>
        <RegisterPage />
      </MemoryRouter>
    );

    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/full name/i), 'Maya Chen');
    await user.type(screen.getByLabelText(/work email/i), 'maya@teamsync.dev');
    await user.type(screen.getByLabelText(/password/i), 'weak');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/at least 8 characters/i);
    expect(authApi.register).not.toHaveBeenCalled();
  });
});
