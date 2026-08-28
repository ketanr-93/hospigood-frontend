import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../utils/api';
import Button from '../components/ui/Button';
import { getClinicLogo, hospigoodLogo } from '../utils/clinicLogos';

const clinicCodeSchema = z.object({
  clinicCode: z.string().min(1, 'Clinic code is required'),
});

const credentialsSchema = z.object({
  userCodeOrEmail: z.string().min(1, 'User code or email is required'),
  password: z.string().min(1, 'Password is required'),
});

const otpRequestSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Enter a valid email'),
});

const otpVerifySchema = z.object({
  code: z.string().length(6, 'Enter the 6-digit code'),
});

const forgotRequestSchema = otpRequestSchema;

const forgotResetSchema = z.object({
  code: z.string().length(6, 'Enter the 6-digit code'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters'),
});

export default function Login() {
  const [clinic, setClinic] = useState(null); // { clinicId, clinicName, clinicCode } once validated

  return (
    <div className="flex min-h-screen">
      <BrandPanel clinicName={clinic?.clinicName} clinicCode={clinic?.clinicCode} />
      <div className="flex flex-1 items-center justify-center bg-slate-50 px-4">
        {clinic ? (
          <CredentialsCard clinic={clinic} onChangeClinic={() => setClinic(null)} />
        ) : (
          <ClinicCodeStep onValidated={setClinic} />
        )}
      </div>
    </div>
  );
}

function BrandPanel({ clinicName, clinicCode }) {
  // Before a clinic is resolved, the generic HospiGood mark is the only sensible identity to
  // show — once validate-clinic-code succeeds, switch to that clinic's own logo instead.
  const logo = clinicCode ? getClinicLogo(clinicCode) : hospigoodLogo;
  return (
    <div className="hidden w-1/2 flex-col justify-center bg-brand-700 px-16 text-white sm:flex">
      <img src={logo} alt={clinicName ?? 'HospiGood'} className="mb-8 h-40 w-40 rounded-xl bg-white/95 object-contain p-3" />
      {clinicName && <h1 className="text-3xl font-bold">{clinicName}</h1>}
      <p className="mt-4 max-w-sm text-brand-100">
        Access patient records, scheduling, and clinical documentation through your clinic's secure,
        unified EMR platform.
      </p>
    </div>
  );
}

function IdIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
      <rect x="2.5" y="5" width="19" height="14" rx="2" />
      <circle cx="8.5" cy="12" r="2" />
      <path strokeLinecap="round" d="M13.5 10h5M13.5 14h3.5" />
    </svg>
  );
}

function LockIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
      <rect x="4" y="10" width="16" height="10" rx="2" />
      <path strokeLinecap="round" d="M7.5 10V7a4.5 4.5 0 0 1 9 0v3" />
    </svg>
  );
}

function MailIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
      <rect x="2.5" y="5" width="19" height="14" rx="2" />
      <path strokeLinecap="round" strokeLinejoin="round" d="m3 6.5 9 6.5 9-6.5" />
    </svg>
  );
}

function ArrowRightIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function EyeIcon({ className, off }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
      {off && <path strokeLinecap="round" d="M3 3l18 18" />}
    </svg>
  );
}

function IconField({ icon: Icon, error, right, ...props }) {
  return (
    <span className="relative block">
      <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        className={`w-full rounded-md border py-2 pl-9 text-sm outline-none transition-colors focus:border-brand-500 focus:ring-1 focus:ring-brand-500 ${
          right ? 'pr-9' : 'pr-3'
        } ${error ? 'border-red-400' : 'border-slate-300'}`}
        {...props}
      />
      {right}
    </span>
  );
}

function ClinicCodeStep({ onValidated }) {
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(clinicCodeSchema) });

  const onSubmit = async ({ clinicCode }) => {
    setServerError('');
    setSubmitting(true);
    try {
      const data = await api.post('/auth/validate-clinic-code', { clinicCode }, { skipAuth: true });
      onValidated(data);
    } catch (err) {
      setServerError(err.message || 'Clinic not found');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-8 shadow-sm">
      <h2 className="text-xl font-bold text-slate-900">Welcome back</h2>
      <p className="mt-1 text-sm text-slate-500">Enter your clinic code to continue.</p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">Clinic code</span>
          <IconField icon={IdIcon} error={errors.clinicCode} placeholder="E.G. HG001" autoFocus {...register('clinicCode')} />
          {errors.clinicCode && <span className="mt-1 block text-xs text-red-600">{errors.clinicCode.message}</span>}
        </label>

        {serverError && <p className="text-sm text-red-600">{serverError}</p>}

        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? 'Checking…' : 'Continue'}
        </Button>
      </form>
    </div>
  );
}

function CredentialsCard({ clinic, onChangeClinic }) {
  const [mode, setMode] = useState('password'); // 'password' | 'otp' | 'forgot'

  return (
    <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white shadow-sm">
      {mode !== 'forgot' && (
        <div className="flex border-b border-slate-200">
          <TabButton active={mode === 'password'} onClick={() => setMode('password')}>
            Password Login
          </TabButton>
          <TabButton active={mode === 'otp'} onClick={() => setMode('otp')}>
            OTP Login
          </TabButton>
        </div>
      )}

      <div className="p-6">
        {mode === 'password' && (
          <PasswordLoginForm clinic={clinic} onChangeClinic={onChangeClinic} onForgot={() => setMode('forgot')} />
        )}
        {mode === 'otp' && <OtpLoginForm clinic={clinic} onChangeClinic={onChangeClinic} />}
        {mode === 'forgot' && <ForgotCredentialsForm clinic={clinic} onBack={() => setMode('password')} />}
      </div>
    </div>
  );
}

function TabButton({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex-1 border-b-2 py-3 text-sm font-medium transition-colors ${
        active ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-700'
      }`}
    >
      {children}
    </button>
  );
}

function PasswordLoginForm({ clinic, onChangeClinic, onForgot }) {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(credentialsSchema) });

  const onSubmit = async (data) => {
    setServerError('');
    setSubmitting(true);
    try {
      await login({ clinicCode: clinic.clinicCode, ...data });
      navigate(location.state?.from?.pathname ?? '/dashboard', { replace: true });
    } catch (err) {
      setServerError(err.message || 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-slate-700">User code or email</span>
        <IconField
          icon={IdIcon}
          error={errors.userCodeOrEmail}
          placeholder="Enter user code or email"
          autoFocus
          {...register('userCodeOrEmail')}
        />
        {errors.userCodeOrEmail && <span className="mt-1 block text-xs text-red-600">{errors.userCodeOrEmail.message}</span>}
      </label>

      <label className="block text-sm">
        <span className="mb-1 block font-medium text-slate-700">Password</span>
        <IconField
          icon={LockIcon}
          error={errors.password}
          type={showPassword ? 'text' : 'password'}
          placeholder="Enter password"
          right={
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              <EyeIcon className="h-4 w-4" off={showPassword} />
            </button>
          }
          {...register('password')}
        />
        {errors.password && <span className="mt-1 block text-xs text-red-600">{errors.password.message}</span>}
      </label>

      <div className="flex items-center justify-between text-sm">
        <button type="button" onClick={onChangeClinic} className="text-brand-600 hover:underline">
          ← Change clinic
        </button>
        <button type="button" onClick={onForgot} className="font-medium text-brand-600 hover:underline">
          Forgot credentials?
        </button>
      </div>

      {serverError && <p className="text-sm text-red-600">{serverError}</p>}

      <Button type="submit" className="flex w-full items-center justify-center gap-2" disabled={submitting}>
        {submitting ? 'Signing in…' : 'Sign in'}
        {!submitting && <ArrowRightIcon className="h-4 w-4" />}
      </Button>
    </form>
  );
}

function OtpLoginForm({ clinic, onChangeClinic }) {
  const { loginWithOtp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [stage, setStage] = useState('request'); // 'request' | 'verify'
  const [email, setEmail] = useState('');
  const [serverError, setServerError] = useState('');
  const [info, setInfo] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const requestForm = useForm({ resolver: zodResolver(otpRequestSchema) });
  const verifyForm = useForm({ resolver: zodResolver(otpVerifySchema) });

  const sendOtp = async (data) => {
    setServerError('');
    setSubmitting(true);
    try {
      await api.post('/auth/otp/request', { clinicCode: clinic.clinicCode, email: data.email }, { skipAuth: true });
      setEmail(data.email);
      setInfo(`If an account exists for ${data.email}, a 6-digit code has been sent.`);
      setStage('verify');
    } catch (err) {
      setServerError(err.message || 'Could not send code');
    } finally {
      setSubmitting(false);
    }
  };

  const verifyOtp = async (data) => {
    setServerError('');
    setSubmitting(true);
    try {
      await loginWithOtp({ clinicCode: clinic.clinicCode, email, code: data.code });
      navigate(location.state?.from?.pathname ?? '/dashboard', { replace: true });
    } catch (err) {
      setServerError(err.message || 'Invalid or expired code');
    } finally {
      setSubmitting(false);
    }
  };

  if (stage === 'request') {
    return (
      <form onSubmit={requestForm.handleSubmit(sendOtp)} className="space-y-4" noValidate>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">Email</span>
          <IconField
            icon={MailIcon}
            error={requestForm.formState.errors.email}
            placeholder="you@clinic.com"
            autoFocus
            {...requestForm.register('email')}
          />
          {requestForm.formState.errors.email && (
            <span className="mt-1 block text-xs text-red-600">{requestForm.formState.errors.email.message}</span>
          )}
        </label>

        <div className="text-sm">
          <button type="button" onClick={onChangeClinic} className="text-brand-600 hover:underline">
            ← Change clinic
          </button>
        </div>

        {serverError && <p className="text-sm text-red-600">{serverError}</p>}

        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? 'Sending…' : 'Send OTP'}
        </Button>
      </form>
    );
  }

  return (
    <form onSubmit={verifyForm.handleSubmit(verifyOtp)} className="space-y-4" noValidate>
      <p className="text-sm text-slate-600">{info}</p>

      <label className="block text-sm">
        <span className="mb-1 block font-medium text-slate-700">6-digit code</span>
        <input
          maxLength={6}
          inputMode="numeric"
          placeholder="123456"
          autoFocus
          className={`w-full rounded-md border px-3 py-2 text-center text-lg tracking-[0.5em] outline-none transition-colors focus:border-brand-500 focus:ring-1 focus:ring-brand-500 ${
            verifyForm.formState.errors.code ? 'border-red-400' : 'border-slate-300'
          }`}
          {...verifyForm.register('code')}
        />
        {verifyForm.formState.errors.code && (
          <span className="mt-1 block text-xs text-red-600">{verifyForm.formState.errors.code.message}</span>
        )}
      </label>

      <div className="flex items-center justify-between text-sm">
        <button type="button" onClick={() => setStage('request')} className="text-brand-600 hover:underline">
          ← Use a different email
        </button>
        <button
          type="button"
          onClick={() => requestForm.handleSubmit(sendOtp)()}
          className="font-medium text-brand-600 hover:underline"
        >
          Resend code
        </button>
      </div>

      {serverError && <p className="text-sm text-red-600">{serverError}</p>}

      <Button type="submit" className="flex w-full items-center justify-center gap-2" disabled={submitting}>
        {submitting ? 'Verifying…' : 'Verify & sign in'}
        {!submitting && <ArrowRightIcon className="h-4 w-4" />}
      </Button>
    </form>
  );
}

function ForgotCredentialsForm({ clinic, onBack }) {
  const [stage, setStage] = useState('request'); // 'request' | 'reset' | 'done'
  const [email, setEmail] = useState('');
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const requestForm = useForm({ resolver: zodResolver(forgotRequestSchema) });
  const resetForm = useForm({ resolver: zodResolver(forgotResetSchema) });

  const sendCode = async (data) => {
    setServerError('');
    setSubmitting(true);
    try {
      await api.post('/auth/forgot-password', { clinicCode: clinic.clinicCode, email: data.email }, { skipAuth: true });
      setEmail(data.email);
      setStage('reset');
    } catch (err) {
      setServerError(err.message || 'Could not send reset code');
    } finally {
      setSubmitting(false);
    }
  };

  const resetPassword = async (data) => {
    setServerError('');
    setSubmitting(true);
    try {
      await api.post(
        '/auth/reset-password',
        { clinicCode: clinic.clinicCode, email, code: data.code, newPassword: data.newPassword },
        { skipAuth: true },
      );
      setStage('done');
    } catch (err) {
      setServerError(err.message || 'Could not reset password');
    } finally {
      setSubmitting(false);
    }
  };

  if (stage === 'done') {
    return (
      <div className="space-y-4 text-sm">
        <p className="text-slate-700">Your password has been reset. You can now sign in with your new password.</p>
        <Button onClick={onBack} className="w-full">
          Back to sign in
        </Button>
      </div>
    );
  }

  if (stage === 'reset') {
    return (
      <form onSubmit={resetForm.handleSubmit(resetPassword)} className="space-y-4" noValidate>
        <p className="text-sm text-slate-600">If an account exists for {email}, a 6-digit reset code has been sent.</p>

        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">6-digit code</span>
          <input
            maxLength={6}
            inputMode="numeric"
            placeholder="123456"
            autoFocus
            className={`w-full rounded-md border px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 ${
              resetForm.formState.errors.code ? 'border-red-400' : 'border-slate-300'
            }`}
            {...resetForm.register('code')}
          />
          {resetForm.formState.errors.code && (
            <span className="mt-1 block text-xs text-red-600">{resetForm.formState.errors.code.message}</span>
          )}
        </label>

        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">New password</span>
          <input
            type="password"
            placeholder="At least 8 characters"
            className={`w-full rounded-md border px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 ${
              resetForm.formState.errors.newPassword ? 'border-red-400' : 'border-slate-300'
            }`}
            {...resetForm.register('newPassword')}
          />
          {resetForm.formState.errors.newPassword && (
            <span className="mt-1 block text-xs text-red-600">{resetForm.formState.errors.newPassword.message}</span>
          )}
        </label>

        <div className="text-sm">
          <button type="button" onClick={() => setStage('request')} className="text-brand-600 hover:underline">
            ← Use a different email
          </button>
        </div>

        {serverError && <p className="text-sm text-red-600">{serverError}</p>}

        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? 'Resetting…' : 'Reset password'}
        </Button>
      </form>
    );
  }

  return (
    <form onSubmit={requestForm.handleSubmit(sendCode)} className="space-y-4" noValidate>
      <p className="text-sm text-slate-500">Enter your account email and we'll send a reset code.</p>

      <label className="block text-sm">
        <span className="mb-1 block font-medium text-slate-700">Email</span>
        <IconField
          icon={MailIcon}
          error={requestForm.formState.errors.email}
          placeholder="you@clinic.com"
          autoFocus
          {...requestForm.register('email')}
        />
        {requestForm.formState.errors.email && (
          <span className="mt-1 block text-xs text-red-600">{requestForm.formState.errors.email.message}</span>
        )}
      </label>

      <div className="text-sm">
        <button type="button" onClick={onBack} className="text-brand-600 hover:underline">
          ← Back to sign in
        </button>
      </div>

      {serverError && <p className="text-sm text-red-600">{serverError}</p>}

      <Button type="submit" className="w-full" disabled={submitting}>
        {submitting ? 'Sending…' : 'Send reset code'}
      </Button>
    </form>
  );
}
