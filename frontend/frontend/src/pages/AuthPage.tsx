import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Lock,
  MailCheck,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useMailMind } from '../context/MailMindContext';
import { GlassInboxCanvas } from '../components/ui/GlassInboxCanvas';
import { UserRole } from '../types/mailmind';

export const AuthPage: React.FC<{ initialMode?: 'login' | 'register' }> = ({
  initialMode = 'login',
}) => {
  const { login, register, quickDemoLogin } = useMailMind();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [error, setError] = useState<string | null>(null);

  // Login & Quick Demo fields
  const [loginEmail, setLoginEmail] = useState('admin@acme.com');
  const [loginPassword, setLoginPassword] = useState('demo123');
  const [demoRole, setDemoRole] = useState<UserRole>('Organisation Admin');

  // Register fields
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regRole, setRegRole] = useState<UserRole>('Individual User');
  const [regOrgName, setRegOrgName] = useState('');
  const [regInviteCode, setRegInviteCode] = useState('');

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = login(loginEmail, loginPassword);
    if (!res.ok) setError(res.error || 'Could not sign in.');
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = register({
      name: regName,
      email: regEmail,
      password: regPassword,
      role: regRole,
      orgName: regOrgName,
      inviteCode: regInviteCode,
    });
    if (!res.ok) setError(res.error || 'Could not create account.');
  };

  const demoRoles: { role: UserRole; tag: string }[] = [
    { role: 'Organisation Admin', tag: 'Full Org Control' },
    { role: 'Support Manager', tag: 'Assign & SLA Monitor' },
    { role: 'Support Agent', tag: 'Triage & Reply' },
    { role: 'Individual User', tag: 'Solo Workspace' },
  ];

  return (
    <div className="min-h-screen bg-[#FAF9F7] flex flex-col justify-center py-10 px-4 sm:px-6">
      <div className="mx-auto w-full max-w-5xl grid gap-8 lg:grid-cols-12 items-center">
        {/* Left Value Summary + Mail Visual */}
        <div className="lg:col-span-6 space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-3 py-1 text-xs font-medium text-neutral-700 shadow-2xs">
            <MailCheck className="h-3.5 w-3.5 text-lime-600" />
            MailMind Support Intelligence
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-neutral-900 sm:text-4xl">
            Complex customer-support intelligence, made simple.
          </h1>
          <p className="text-sm leading-relaxed text-neutral-600 sm:text-base">
            Import customer emails in CSV, JSON, or EML. MailMind classifies intent, blocks
            duplicates, merges follow-ups, clusters incidents, and drafts replies.
          </p>

          <div className="h-56 overflow-hidden rounded-2xl border border-neutral-200 bg-[#F6F1E9] shadow-xs">
            <GlassInboxCanvas />
          </div>

          <div className="space-y-2">
            {[
              'Guided first-time onboarding with one-click demo dataset',
              'Split-screen AI Triage with transparent priority reasoning',
            ].map((item) => (
              <div key={item} className="flex items-start gap-2 text-xs text-neutral-700">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{item}</span>
              </div>
            ))}
          </div>

          {/* Single Compact Demo Role Launcher */}
          <div className="rounded-xl border border-neutral-200 bg-white p-3.5 shadow-2xs">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                Instant Demo Role (Password: demo123)
              </span>
              <ShieldCheck className="h-4 w-4 text-neutral-700" />
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label="Select demo role"
                value={demoRole}
                onChange={(e) => setDemoRole(e.target.value as UserRole)}
                className="flex-1 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs font-medium text-neutral-800 focus:border-neutral-400 focus:outline-none"
              >
                {demoRoles.map((d) => (
                  <option key={d.role} value={d.role}>
                    {d.role} — {d.tag}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => quickDemoLogin(demoRole)}
                className="rounded-lg bg-lime-400 px-3.5 py-2 text-xs font-semibold text-neutral-900 hover:bg-lime-300 border border-lime-500/30 whitespace-nowrap"
              >
                Launch Demo
              </button>
            </div>
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="lg:col-span-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="mb-6 flex rounded-lg border border-slate-200 bg-slate-50 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`flex-1 rounded-md py-2 text-sm font-medium transition ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`flex-1 rounded-md py-2 text-sm font-medium transition ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Create Account
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {mode === 'login' ? (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label htmlFor="login-email" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Work Email
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="admin@acme.com"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="login-password" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Password
                  </label>
                  <input
                    id="login-password"
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
                >
                  <span>Sign in to Workspace</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegisterSubmit} className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                      Full Name
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Neha Verma"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-email" className="block text-xs font-medium text-slate-700 mb-1.5">
                      Work Email
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="neha@company.com"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-password" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Password (min. 6 characters)
                  </label>
                  <input
                    id="reg-password"
                    type="password"
                    required
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Create a strong password"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="reg-role" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Workspace Role
                  </label>
                  <select
                    id="reg-role"
                    value={regRole}
                    onChange={(e) => setRegRole(e.target.value as UserRole)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="Individual User">Individual User (Solo Workspace)</option>
                    <option value="Organisation Admin">Organisation Admin (Create New Organisation)</option>
                    <option value="Support Agent">Support Agent (Join Organisation)</option>
                    <option value="Support Manager">Support Manager (Invite Code Required)</option>
                  </select>
                </div>

                {regRole === 'Organisation Admin' && (
                  <div>
                    <label htmlFor="reg-org" className="flex items-center gap-1.5 text-xs font-medium text-slate-700 mb-1.5">
                      <Building2 className="h-3.5 w-3.5 text-slate-500" />
                      New Organisation Name
                    </label>
                    <input
                      id="reg-org"
                      type="text"
                      required
                      value={regOrgName}
                      onChange={(e) => setRegOrgName(e.target.value)}
                      placeholder="e.g., Horizon Retail Desk"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                    <p className="mt-1 text-[11px] text-slate-500">
                      Creates a separate isolated workspace where you are the Admin.
                    </p>
                  </div>
                )}

                {(regRole === 'Support Agent' || regRole === 'Support Manager') && (
                  <div>
                    <label htmlFor="reg-invite" className="flex items-center gap-1.5 text-xs font-medium text-slate-700 mb-1.5">
                      <Lock className="h-3.5 w-3.5 text-slate-500" />
                      {regRole === 'Support Manager'
                        ? 'Admin Invite Code (Required for Manager)'
                        : 'Organisation Invite Code (Optional)'}
                    </label>
                    <input
                      id="reg-invite"
                      type="text"
                      required={regRole === 'Support Manager'}
                      value={regInviteCode}
                      onChange={(e) => setRegInviteCode(e.target.value)}
                      placeholder={regRole === 'Support Manager' ? 'e.g., INV-7392' : 'e.g., INV-4821'}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm uppercase focus:border-indigo-500 focus:outline-none"
                    />
                    <p className="mt-1 text-[11px] text-slate-500">
                      Privileged roles require an Admin-issued invite code. Demo codes: INV-4821 (Agent), INV-7392 (Manager).
                    </p>
                  </div>
                )}

                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700"
                >
                  <UserCheck className="h-4 w-4" />
                  <span>Create Account &amp; Enter MailMind</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Bottom FAQ Section */}
      <div className="mx-auto mt-10 w-full max-w-5xl rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xs">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold text-neutral-900">Frequently Asked Questions</h2>
          <span className="text-xs text-neutral-500">Quick answers before you enter the workspace</span>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {[
            {
              q: 'What email formats can I import?',
              a: 'Upload batches in .CSV, .JSON, or .EML, paste raw emails individually, or click Load Demo Data during onboarding.',
            },
            {
              q: 'How are duplicates & follow-ups handled?',
              a: 'Exact duplicate payloads are blocked via content hashing, while customer follow-ups merge into the active thread and escalate priority.',
            },
            {
              q: 'How does the Split-Screen AI Inspector work?',
              a: 'Classified tickets appear on the left while full threads, AI priority reasoning, extracted order details, and editable drafts stay visible on the right.',
            },
            {
              q: 'Which roles are supported?',
              a: 'Organisation Admin, Support Manager, Support Agent, and Individual User—each with role-scoped assignment and team permissions.',
            },
          ].map((faq) => (
            <div key={faq.q} className="rounded-xl border border-neutral-200 bg-[#FAF6F0]/60 p-4">
              <div className="text-xs font-semibold text-neutral-900">{faq.q}</div>
              <p className="mt-1 text-xs leading-relaxed text-neutral-600">{faq.a}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
