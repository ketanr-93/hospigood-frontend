import { describe, expect, it, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { api } from '../utils/api';
import Login from './Login';

function renderLogin() {
  return render(
    <MemoryRouter>
      <AuthProvider>
        <Login />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('Login — clinic code step', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders only the clinic code field first', () => {
    renderLogin();
    expect(screen.getByLabelText(/clinic code/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/user code or email/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^password/i)).not.toBeInTheDocument();
  });

  it('shows a validation error when submitted empty', async () => {
    renderLogin();
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    await waitFor(() => {
      expect(screen.getByText(/clinic code is required/i)).toBeInTheDocument();
    });
  });

  it('shows the server error when the clinic code is not found', async () => {
    vi.spyOn(api, 'post').mockRejectedValue(new Error('Clinic not found or inactive'));
    renderLogin();

    fireEvent.change(screen.getByLabelText(/clinic code/i), { target: { value: 'NOPE' } });
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    await waitFor(() => {
      expect(screen.getByText(/clinic not found or inactive/i)).toBeInTheDocument();
    });
  });
});

describe('Login — password tab', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  async function advanceToCredentialsStep() {
    vi.spyOn(api, 'post').mockResolvedValueOnce({
      clinicId: 'clinic-1',
      clinicName: 'Sunrise Clinic',
      clinicCode: 'HG001',
    });
    renderLogin();
    fireEvent.change(screen.getByLabelText(/clinic code/i), { target: { value: 'HG001' } });
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    await screen.findByRole('button', { name: /password login/i });
  }

  it('defaults to the password tab with clinic name shown', async () => {
    await advanceToCredentialsStep();
    expect(screen.getByText('Sunrise Clinic')).toBeInTheDocument();
    expect(screen.getByLabelText(/user code or email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^password/i)).toBeInTheDocument();
  });

  it('shows validation errors when submitted empty', async () => {
    await advanceToCredentialsStep();
    fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }));

    await waitFor(() => {
      expect(screen.getByText(/user code or email is required/i)).toBeInTheDocument();
      expect(screen.getByText(/password is required/i)).toBeInTheDocument();
    });
  });

  it('returns to the clinic code step via "Change clinic"', async () => {
    await advanceToCredentialsStep();
    fireEvent.click(screen.getByRole('button', { name: /change clinic/i }));

    expect(screen.getByLabelText(/clinic code/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/user code or email/i)).not.toBeInTheDocument();
  });

  it('toggles password visibility', async () => {
    await advanceToCredentialsStep();
    const passwordInput = screen.getByLabelText(/^password/i);
    expect(passwordInput).toHaveAttribute('type', 'password');

    fireEvent.click(screen.getByRole('button', { name: /show password/i }));
    expect(passwordInput).toHaveAttribute('type', 'text');
  });
});

describe('Login — OTP tab', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  async function openOtpTab() {
    vi.spyOn(api, 'post').mockResolvedValueOnce({
      clinicId: 'clinic-1',
      clinicName: 'Sunrise Clinic',
      clinicCode: 'HG001',
    });
    renderLogin();
    fireEvent.change(screen.getByLabelText(/clinic code/i), { target: { value: 'HG001' } });
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    await screen.findByRole('button', { name: /otp login/i });
    fireEvent.click(screen.getByRole('button', { name: /otp login/i }));
  }

  it('shows the email field and Send OTP button', async () => {
    await openOtpTab();
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /send otp/i })).toBeInTheDocument();
  });

  it('requests a code, then shows the 6-digit code field', async () => {
    await openOtpTab();
    vi.spyOn(api, 'post').mockResolvedValueOnce({ message: 'ok' });

    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'doc@hg001.hospigood.local' } });
    fireEvent.click(screen.getByRole('button', { name: /send otp/i }));

    await waitFor(() => {
      expect(screen.getByLabelText(/6-digit code/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /verify & sign in/i })).toBeInTheDocument();
    });
  });
});
