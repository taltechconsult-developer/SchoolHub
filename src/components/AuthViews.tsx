import React, { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Building2, Check, CreditCard, Lock, Shield, ShieldCheck, UserCheck } from 'lucide-react';
import type { AuthUser, DemoAccountSummary, School, SubscriptionPlan } from '../shared/types';
import { apiRequest, formatNgn, ROLE_LABELS, SUBSCRIPTION_CATALOG } from '../lib/api';

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

interface AuthSuccessPayload {
  token: string;
  user: AuthUser;
  school: School | null;
}

interface LoginResponsePayload extends Partial<AuthSuccessPayload> {
  mfaRequired?: boolean;
  challengeId?: string;
  previewCode?: string;
  message?: string;
}

interface LoginViewProps {
  onBack: () => void;
  onGoRegister: () => void;
  onAuthenticated: (payload: AuthSuccessPayload) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  onBack,
  onGoRegister,
  onAuthenticated,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mfaChallenge, setMfaChallenge] = useState<{ challengeId: string; previewCode?: string } | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [showReset, setShowReset] = useState(false);
  const [resetForm, setResetForm] = useState({ email: '', phone: '', newPassword: '' });
  const [resetSuccess, setResetSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccountSummary[]>([]);

  useEffect(() => {
    apiRequest<{ accounts: DemoAccountSummary[] }>('/api/auth/demo-accounts')
      .then((res) => setDemoAccounts(res.accounts))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const payload = await apiRequest<LoginResponsePayload>('/api/auth/login', {
        method: 'POST',
        body: mfaChallenge
          ? { challengeId: mfaChallenge.challengeId, mfaCode }
          : { email, password },
      });
      if (payload.mfaRequired && payload.challengeId) {
        setMfaChallenge({ challengeId: payload.challengeId, previewCode: payload.previewCode });
        return;
      }
      if (payload.token && payload.user) {
        onAuthenticated({
          token: payload.token,
          user: payload.user,
          school: payload.school ?? null,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResetSuccess(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: resetForm,
      });
      setResetSuccess(res.message);
      setEmail(resetForm.email);
      setResetForm({ email: '', phone: '', newPassword: '' });
      setShowReset(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoAccess = async (userId: string) => {
    setError(null);
    setLoading(true);
    try {
      const payload = await apiRequest<AuthSuccessPayload>('/api/auth/demo', {
        method: 'POST',
        body: { userId },
      });
      onAuthenticated(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open demo workspace.');
    } finally {
      setLoading(false);
    }
  };

  const groupedDemos = demoAccounts.reduce<Record<string, DemoAccountSummary[]>>((acc, item) => {
    const key = item.schoolName;
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen bg-[#FAFBFC] flex flex-col">
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 sm:py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-medium text-slate-600 hover:text-slate-950 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Back to SchoolHub</span>
          </button>
          <button
            onClick={onGoRegister}
            className="text-xs sm:text-sm font-semibold text-[#0F4C46] hover:text-[#0B3B36] cursor-pointer whitespace-nowrap"
          >
            Register School
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 grid lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-8 shadow-xs">
          <div className="flex items-center gap-2 text-[#0F4C46] text-xs font-semibold uppercase tracking-wide mb-3">
            <Lock className="w-3.5 h-3.5" />
            <span>Workspace Sign In</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-950 mb-2">Sign in to your school</h1>
          <p className="text-sm text-slate-600 mb-6">
            Enter your school administrator, teacher, or bursar credentials.
          </p>

          {error && (
            <div className="mb-5 p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
              {error}
            </div>
          )}
          {resetSuccess && (
            <div className="mb-5 p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-900">
              {resetSuccess}
            </div>
          )}

          <AnimatePresence mode="wait" initial={false}>
          {showReset ? (
            <motion.form
              key="reset-form"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: EASE_OUT }}
              onSubmit={handleResetPassword}
              className="space-y-4"
            >
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600">
                Verify your registered account email and phone number to set a new password.
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Registered Email</label>
                <input
                  required
                  type="email"
                  value={resetForm.email}
                  onChange={(e) => setResetForm({ ...resetForm, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
                  placeholder="principal@yourschool.edu.ng"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Registered Phone Number</label>
                <input
                  required
                  value={resetForm.phone}
                  onChange={(e) => setResetForm({ ...resetForm, phone: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
                  placeholder="+234 803 000 0000"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">New Password (min 8 chars)</label>
                <input
                  required
                  minLength={8}
                  type="password"
                  value={resetForm.newPassword}
                  onChange={(e) => setResetForm({ ...resetForm, newPassword: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
                />
              </div>
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setShowReset(false)}
                  className="text-xs font-medium text-slate-600 hover:text-slate-950 cursor-pointer"
                >
                  Back to Sign In
                </button>
                <button
                  disabled={loading}
                  type="submit"
                  className="py-2.5 px-4 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] active:scale-[0.98] rounded-lg transition-all duration-150 cursor-pointer disabled:opacity-60"
                >
                  {loading ? 'Updating...' : 'Reset Password'}
                </button>
              </div>
            </motion.form>
          ) : mfaChallenge ? (
            <motion.form
              key="mfa-form"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: EASE_OUT }}
              onSubmit={handleSubmit}
              className="space-y-4"
            >
              <div className="p-3.5 bg-teal-50 border border-teal-200 rounded-lg text-xs text-teal-950 space-y-1">
                <p className="font-semibold">Two-Step Verification Required</p>
                <p>Enter the 6-digit verification code issued for your account.</p>
                {mfaChallenge.previewCode && (
                  <p className="font-mono font-bold pt-1">Security Code: {mfaChallenge.previewCode}</p>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">6-Digit Security Code</label>
                <input
                  required
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value)}
                  placeholder="Enter 6-digit code"
                  className="w-full px-3.5 py-2.5 text-sm font-mono tracking-widest border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
                />
              </div>
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setMfaChallenge(null);
                    setMfaCode('');
                  }}
                  className="text-xs font-medium text-slate-600 hover:text-slate-950 cursor-pointer"
                >
                  Use another account
                </button>
                <button
                  disabled={loading}
                  type="submit"
                  className="py-2.5 px-4 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] active:scale-[0.98] rounded-lg transition-all duration-150 cursor-pointer disabled:opacity-60"
                >
                  {loading ? 'Verifying...' : 'Verify & Sign In'}
                </button>
              </div>
            </motion.form>
          ) : (
            <motion.form
              key="login-form"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: EASE_OUT }}
              onSubmit={handleSubmit}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email Address</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
                  placeholder="principal@yourschool.edu.ng"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700">Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setResetForm({ ...resetForm, email });
                      setShowReset(true);
                    }}
                    className="text-xs font-medium text-[#0F4C46] hover:text-[#0B3B36] cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <input
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
                  placeholder="Enter your password"
                />
              </div>
              <button
                disabled={loading}
                type="submit"
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] active:scale-[0.98] rounded-lg transition-all duration-150 cursor-pointer disabled:opacity-60"
              >
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
            </motion.form>
          )}
          </AnimatePresence>

          <div className="mt-6 pt-5 border-t border-slate-100 flex items-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-[#0F4C46] shrink-0" />
            <span>Tenant-isolated sessions verified on every server request.</span>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-5">
          <div>
            <div className="flex items-center gap-2 text-slate-900 text-sm font-bold mb-1">
              <UserCheck className="w-4 h-4 text-[#0F4C46]" />
              <span>Pilot School Workspaces (Role-Based Explorer)</span>
            </div>
            <p className="text-sm text-slate-600">
              Select any sample school role below to inspect multi-tenant isolation, teacher score constraints, report card publishing, bursar cash flow, or platform governance.
            </p>
          </div>

          <div className="space-y-4">
            {Object.entries(groupedDemos).map(([schoolName, members]) => (
              <div key={schoolName} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
                  <div className="flex items-center gap-2">
                    {schoolName.includes('Platform') ? (
                      <Shield className="w-4 h-4 text-slate-700" />
                    ) : (
                      <Building2 className="w-4 h-4 text-[#0F4C46]" />
                    )}
                    <h2 className="text-sm font-bold text-slate-950">{schoolName}</h2>
                  </div>
                  <span className="text-xs text-slate-500">
                    {members.length} {members.length === 1 ? 'role' : 'roles'}
                  </span>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  {members.map((m) => (
                    <button
                      key={m.id}
                      disabled={loading}
                      onClick={() => handleDemoAccess(m.id)}
                      className="group text-left p-3.5 border border-slate-200 rounded-xl hover:border-[#0F4C46] hover:bg-teal-50/35 hover:-translate-y-0.5 hover:shadow-xs active:scale-[0.99] transition-all duration-150 cursor-pointer flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-950 truncate">{m.fullName}</p>
                        <p className="text-xs text-[#0F4C46] font-semibold mt-0.5">
                          {ROLE_LABELS[m.role] || m.role}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">{m.jobTitle}</p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-[#0F4C46] group-hover:translate-x-0.5 shrink-0 transition-all duration-150" />
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
    </MotionConfig>
  );
};

interface RegisterSchoolViewProps {
  initialPlan: SubscriptionPlan;
  onBack: () => void;
  onGoLogin: () => void;
  onRegistered: (payload: AuthSuccessPayload) => void;
}

const NIGERIAN_STATES = [
  'Lagos',
  'FCT Abuja',
  'Oyo',
  'Rivers',
  'Ogun',
  'Kano',
  'Enugu',
  'Kaduna',
  'Delta',
  'Anambra',
  'Edo',
  'Akwa Ibom',
];

export const RegisterSchoolView: React.FC<RegisterSchoolViewProps> = ({
  initialPlan,
  onBack,
  onGoLogin,
  onRegistered,
}) => {
  const [form, setForm] = useState({
    schoolName: '',
    schoolType: 'Nursery, Primary & Secondary',
    schoolEmail: '',
    schoolPhone: '',
    address: '',
    state: 'Lagos',
    lga: '',
    website: '',
    ownerName: '',
    adminName: '',
    adminEmail: '',
    adminPhone: '',
    password: '',
    plan: initialPlan,
    billingCycle: 'Monthly' as 'Monthly' | 'Annual',
    paymentMethod: 'Paystack' as 'Paystack' | 'Flutterwave' | 'Bank Transfer' | 'Trial',
    customAmountNgn: '85000',
    customAgreementRef: '',
    verificationCode: '',
  });
  const [verificationStatus, setVerificationStatus] = useState<{
    message: string;
    previewCode?: string;
  } | null>(null);
  const [sendingCode, setSendingCode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const selectedCatalog = SUBSCRIPTION_CATALOG[form.plan];
  const payableNow =
    form.paymentMethod === 'Trial'
      ? 0
      : form.plan === 'Enterprise'
        ? Math.max(50000, Number(form.customAmountNgn) || (form.billingCycle === 'Annual' ? selectedCatalog.annualPriceNgn : selectedCatalog.monthlyPriceNgn))
        : form.billingCycle === 'Annual'
          ? selectedCatalog.annualPriceNgn
          : selectedCatalog.monthlyPriceNgn;

  const handleRequestCode = async () => {
    const targetEmail = (form.adminEmail || form.schoolEmail).trim();
    if (!targetEmail || !targetEmail.includes('@')) {
      setError('Enter an Administrator or Official School Email before requesting a verification code.');
      return;
    }
    setError(null);
    setSendingCode(true);
    try {
      const res = await apiRequest<{ message: string; deliveryPreviewCode?: string }>(
        '/api/auth/request-verification',
        {
          method: 'POST',
          body: { email: targetEmail },
        }
      );
      setVerificationStatus({
        message: res.message,
        previewCode: res.deliveryPreviewCode,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to dispatch verification code.');
    } finally {
      setSendingCode(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const payload = await apiRequest<AuthSuccessPayload>('/api/auth/register-school', {
        method: 'POST',
        body: {
          ...form,
          customAmountNgn:
            form.plan === 'Enterprise' && form.paymentMethod !== 'Trial'
              ? Number(form.customAmountNgn) || undefined
              : undefined,
        },
      });
      onRegistered(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen bg-[#FAFBFC] flex flex-col">
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 sm:py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-medium text-slate-600 hover:text-slate-950 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Back to SchoolHub</span>
          </button>
          <button
            onClick={onGoLogin}
            className="text-xs sm:text-sm font-semibold text-[#0F4C46] hover:text-[#0B3B36] cursor-pointer whitespace-nowrap"
          >
            <span className="sm:hidden">Sign In</span>
            <span className="hidden sm:inline">Already registered? Sign In</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="mb-6 sm:mb-8">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#0F4C46] mb-2">
            School Onboarding
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-950 mb-2">Register Your School</h1>
          <p className="text-sm text-slate-600">
            Provision an isolated multi-tenant workspace with default academic sessions, classes, grading rules, and an initial administrator account.
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800">
            {error}
          </div>
        )}

        <motion.form
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: EASE_OUT }}
          onSubmit={handleSubmit}
          className="space-y-8 bg-white border border-slate-200 rounded-2xl p-5 sm:p-8 shadow-xs"
        >
          <div>
            <h2 className="text-base font-bold text-slate-950 pb-3 border-b border-slate-100 mb-5">
              1. School Profile & Location
            </h2>
            <div className="grid sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">School Name</label>
                <input
                  required
                  value={form.schoolName}
                  onChange={(e) => setForm({ ...form, schoolName: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
                  placeholder="e.g. Victoria Island Preparatory School"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">School Type</label>
                <select
                  value={form.schoolType}
                  onChange={(e) => setForm({ ...form, schoolType: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option>Nursery, Primary & Secondary</option>
                  <option>Nursery & Primary</option>
                  <option>Secondary (JSS 1 - SSS 3)</option>
                  <option>Primary Only</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Official School Email</label>
                <input
                  required
                  type="email"
                  value={form.schoolEmail}
                  onChange={(e) => setForm({ ...form, schoolEmail: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
                  placeholder="info@vipschool.edu.ng"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">School Phone</label>
                <input
                  required
                  value={form.schoolPhone}
                  onChange={(e) => setForm({ ...form, schoolPhone: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
                  placeholder="+234 803 000 0000"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Street Address</label>
                <input
                  required
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
                  placeholder="24 Akin Adesola Street, Victoria Island"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">State</label>
                <select
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {NIGERIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Local Government Area (LGA)</label>
                <input
                  required
                  value={form.lga}
                  onChange={(e) => setForm({ ...form, lga: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
                  placeholder="Eti-Osa"
                />
              </div>
            </div>
          </div>

          <div>
            <h2 className="text-base font-bold text-slate-950 pb-3 border-b border-slate-100 mb-5">
              2. Main Administrator & Security
            </h2>
            <div className="grid sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Owner / Proprietor Name</label>
                <input
                  value={form.ownerName}
                  onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
                  placeholder="Chief (Mrs.) Sade Williams"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Main Administrator Full Name</label>
                <input
                  required
                  value={form.adminName}
                  onChange={(e) => setForm({ ...form, adminName: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
                  placeholder="Mr. Kunle Martins"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Administrator Email</label>
                <input
                  required
                  type="email"
                  value={form.adminEmail}
                  onChange={(e) => setForm({ ...form, adminEmail: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
                  placeholder="principal@vipschool.edu.ng"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Administrator Phone</label>
                <input
                  required
                  value={form.adminPhone}
                  onChange={(e) => setForm({ ...form, adminPhone: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
                  placeholder="+234 802 111 2233"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password (min 8 chars)</label>
                <input
                  required
                  minLength={8}
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
                  placeholder="Create a strong password"
                />
              </div>
              <div className="sm:col-span-2 p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-800">
                      Instant Email Verification (Optional)
                    </p>
                    <p className="text-xs text-slate-500">
                      Verify your administrator email or complete subscription payment below for immediate Verified status.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={sendingCode}
                    onClick={handleRequestCode}
                    className="px-3.5 py-1.5 text-xs font-semibold text-[#0F4C46] bg-white border border-[#0F4C46]/30 rounded-lg hover:bg-teal-50 cursor-pointer shrink-0 w-fit"
                  >
                    {sendingCode ? 'Sending Code...' : 'Send Verification Code'}
                  </button>
                </div>
                {verificationStatus && (
                  <div className="text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span>{verificationStatus.message}</span>
                    {verificationStatus.previewCode && (
                      <span className="font-mono font-bold">Code: {verificationStatus.previewCode}</span>
                    )}
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    6-Digit Verification Code
                  </label>
                  <input
                    value={form.verificationCode}
                    onChange={(e) => setForm({ ...form, verificationCode: e.target.value })}
                    placeholder="Enter 6-digit verification code"
                    className="w-full sm:max-w-xs px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
                  />
                </div>
              </div>
            </div>
          </div>

          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 mb-5">
              <h2 className="text-base font-bold text-slate-950">
                3. Subscription Plan & Payment Activation
              </h2>
              <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg w-fit">
                {(['Monthly', 'Annual'] as const).map((cycle) => (
                  <button
                    key={cycle}
                    type="button"
                    onClick={() => {
                      const std =
                        cycle === 'Annual'
                          ? SUBSCRIPTION_CATALOG[form.plan].annualPriceNgn
                          : SUBSCRIPTION_CATALOG[form.plan].monthlyPriceNgn;
                      setForm({
                        ...form,
                        billingCycle: cycle,
                        customAmountNgn: String(std),
                      });
                    }}
                    className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                      form.billingCycle === cycle
                        ? 'bg-white text-slate-950 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cycle === 'Annual' ? 'Annual (2 Months Free)' : 'Monthly Billing'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4 mb-5">
              {(['Starter', 'Professional', 'Enterprise'] as SubscriptionPlan[]).map((planKey) => {
                const info = SUBSCRIPTION_CATALOG[planKey];
                const isSelected = form.plan === planKey;
                const priceDisplay =
                  planKey === 'Enterprise'
                    ? 'Custom'
                    : formatNgn(form.billingCycle === 'Annual' ? info.annualPriceNgn : info.monthlyPriceNgn);
                return (
                  <button
                    key={planKey}
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        plan: planKey,
                        customAmountNgn: String(
                          form.billingCycle === 'Annual'
                            ? SUBSCRIPTION_CATALOG[planKey].annualPriceNgn
                            : SUBSCRIPTION_CATALOG[planKey].monthlyPriceNgn
                        ),
                      })
                    }
                    className={`text-left p-4 rounded-xl border transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.99] cursor-pointer flex flex-col justify-between gap-3 ${
                      isSelected
                        ? 'border-[#0F4C46] bg-teal-50/40 ring-2 ring-[#0F4C46]/20 shadow-xs'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-sm font-bold text-slate-950">{info.name}</span>
                        {isSelected && (
                          <span className="w-5 h-5 rounded-full bg-[#0F4C46] text-white flex items-center justify-center shrink-0">
                            <Check className="w-3 h-3" />
                          </span>
                        )}
                      </div>
                      <p className="text-lg font-bold font-display text-[#0F4C46]">
                        {priceDisplay}
                        {planKey !== 'Enterprise' && (
                          <span className="text-xs font-normal text-slate-500">
                            {form.billingCycle === 'Annual' ? ' / yr' : ' / mo'}
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1 leading-snug">{info.summary}</p>
                    </div>
                    <ul className="space-y-1 text-[11px] text-slate-700 pt-2 border-t border-slate-100">
                      {info.highlights.slice(0, 3).map((h) => (
                        <li key={h} className="flex items-start gap-1.5">
                          <Check className="w-3 h-3 text-[#0F4C46] shrink-0 mt-0.5" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </button>
                );
              })}
            </div>

            <AnimatePresence initial={false}>
            {form.plan === 'Enterprise' && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: EASE_OUT }}
                className="p-4 bg-slate-50 border border-slate-200 rounded-xl grid sm:grid-cols-2 gap-4 mb-5"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Agreed Custom Amount (NGN · min ₦50,000)
                  </label>
                  <input
                    type="number"
                    min={50000}
                    step={1000}
                    value={form.customAmountNgn}
                    onChange={(e) => setForm({ ...form, customAmountNgn: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Custom Proposal / SLA Reference (optional)
                  </label>
                  <input
                    value={form.customAgreementRef}
                    onChange={(e) => setForm({ ...form, customAgreementRef: e.target.value })}
                    placeholder="e.g. ENT-LAGOS-2026-04"
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
                  />
                </div>
              </motion.div>
            )}
            </AnimatePresence>

            <div className="p-4 bg-slate-950 text-white rounded-xl space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <CreditCard className="w-4 h-4 text-teal-300" />
                  <span>Select Subscription Checkout Method</span>
                </div>
                <span className="text-xs text-teal-300 font-mono">
                  {form.paymentMethod === 'Trial'
                    ? '14-Day Trial (₦0 due now)'
                    : `Total Due: ${formatNgn(payableNow)}`}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {(
                  [
                    ['Paystack', 'Paystack Instant'],
                    ['Flutterwave', 'Flutterwave Checkout'],
                    ['Bank Transfer', 'Verified Transfer'],
                    ['Trial', '14-Day Trial (Later)'],
                  ] as const
                ).map(([method, label]) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setForm({ ...form, paymentMethod: method })}
                    className={`px-3 py-2 text-xs font-semibold rounded-lg border cursor-pointer transition-colors text-center ${
                      form.paymentMethod === method
                        ? 'bg-[#0F4C46] border-teal-400 text-white'
                        : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3 sm:gap-4">
            <button
              type="button"
              onClick={onBack}
              className="w-full sm:w-auto px-5 py-2.5 text-sm font-medium text-slate-700 hover:text-slate-950 border border-slate-200 sm:border-transparent rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              disabled={loading}
              type="submit"
              className="w-full sm:w-auto px-6 py-2.5 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] active:scale-[0.98] rounded-lg transition-all duration-150 cursor-pointer disabled:opacity-60"
            >
              {loading
                ? 'Processing & Provisioning...'
                : form.paymentMethod === 'Trial'
                  ? `Start 14-Day ${form.plan} Trial`
                  : `Pay ${formatNgn(payableNow)} & Activate ${form.plan}`}
            </button>
          </div>
        </motion.form>
      </main>
    </div>
    </MotionConfig>
  );
};
