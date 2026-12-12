import React, { useState } from 'react';
import { CheckCircle2, MailPlus, Shield, UserPlus, Users } from 'lucide-react';
import { useMailMind } from '../context/MailMindContext';
import { ROLE_PERMISSIONS } from '../services/authService';
import { UserRole } from '../types/mailmind';

export const TeamPage: React.FC = () => {
  const {
    currentUser,
    orgUsers,
    orgTickets,
    invites,
    switchMember,
    addTeamMember,
    createInvite,
    acceptInvite,
  } = useMailMind();

  const [memberName, setMemberName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [memberRole, setMemberRole] = useState<UserRole>('Support Agent');
  const [formError, setFormError] = useState<string | null>(null);

  const [invName, setInvName] = useState('');
  const [invEmail, setInvEmail] = useState('');
  const [invRole, setInvRole] = useState<'Support Manager' | 'Support Agent'>('Support Agent');

  if (!currentUser) return null;

  const perms = ROLE_PERMISSIONS[currentUser.role];
  const orgInvites = invites.filter((i) => i.orgId === currentUser.orgId);

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const res = addTeamMember(memberName, memberEmail, memberRole);
    if (!res.ok) {
      setFormError(res.error || 'Could not add member.');
      return;
    }
    setMemberName('');
    setMemberEmail('');
  };

  const handleCreateInvite = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const res = createInvite(invName, invEmail, invRole);
    if (!res.ok) {
      setFormError(res.error || 'Could not send invite.');
      return;
    }
    setInvName('');
    setInvEmail('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-slate-900">
          Team &amp; Organisation
        </h2>
        <p className="mt-0.5 text-sm text-slate-500">
          Manage members sharing the <strong>{currentUser.orgName}</strong> ({currentUser.orgId})
          queue.
        </p>
      </div>

      {/* Current Role Banner */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-slate-900">{currentUser.name}</span>
              <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-medium text-white">
                {currentUser.role}
              </span>
              <span className="font-mono text-xs text-slate-400">{currentUser.id}</span>
            </div>
            <p className="mt-1 text-xs text-slate-500">{perms.description}</p>
          </div>
        </div>
        <div className="text-xs text-slate-500 shrink-0">
          Shared Queue: <strong className="text-slate-900">{orgTickets.length} tickets</strong>
        </div>
      </div>

      {formError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
          {formError}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Members List */}
        <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Users className="h-4 w-4 text-indigo-600" />
              Workspace Members ({orgUsers.length})
            </h3>
          </div>
          <div className="space-y-2.5">
            {orgUsers.map((m) => {
              const isSelf = m.id === currentUser.id;
              const assignedCount = orgTickets.filter((t) => t.assignedTo === m.name).length;
              return (
                <div
                  key={m.id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 ${
                    isSelf ? 'border-indigo-200 bg-indigo-50/50' : 'border-slate-200 bg-white'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-slate-900">{m.name}</span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                        {m.role}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      {m.email} &bull; {assignedCount} assigned
                    </div>
                  </div>
                  {isSelf ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 border border-emerald-200">
                      <CheckCircle2 className="h-3 w-3" />
                      Active
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => switchMember(m.id)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Operate as {m.name.split(' ')[0]}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Admin Only: Add Member & Invite Codes */}
        <div className="lg:col-span-6 space-y-5">
          {perms.canInviteMembers ? (
            <>
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
                <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 mb-3">
                  <UserPlus className="h-4 w-4 text-indigo-600" />
                  Add Team Member Directly
                </h3>
                <form onSubmit={handleAddMember} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      required
                      value={memberName}
                      onChange={(e) => setMemberName(e.target.value)}
                      placeholder="Full Name"
                      aria-label="New member name"
                      className="rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                    />
                    <input
                      type="email"
                      required
                      value={memberEmail}
                      onChange={(e) => setMemberEmail(e.target.value)}
                      placeholder="Work Email"
                      aria-label="New member email"
                      className="rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div className="flex gap-2">
                    <select
                      aria-label="New member role"
                      value={memberRole}
                      onChange={(e) => setMemberRole(e.target.value as UserRole)}
                      className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                    >
                      <option value="Support Agent">Support Agent</option>
                      <option value="Support Manager">Support Manager</option>
                      <option value="Organisation Admin">Organisation Admin</option>
                    </select>
                    <button
                      type="submit"
                      className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
                    >
                      Add Member
                    </button>
                  </div>
                </form>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
                <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 mb-3">
                  <MailPlus className="h-4 w-4 text-indigo-600" />
                  Generate Invite Code
                </h3>
                <form onSubmit={handleCreateInvite} className="space-y-3 mb-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      required
                      value={invName}
                      onChange={(e) => setInvName(e.target.value)}
                      placeholder="Employee Name"
                      aria-label="Invite name"
                      className="rounded-lg border border-slate-200 px-3 py-2 text-xs"
                    />
                    <input
                      type="email"
                      required
                      value={invEmail}
                      onChange={(e) => setInvEmail(e.target.value)}
                      placeholder="Employee Email"
                      aria-label="Invite email"
                      className="rounded-lg border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="flex gap-2">
                    <select
                      aria-label="Invite role"
                      value={invRole}
                      onChange={(e) =>
                        setInvRole(e.target.value as 'Support Manager' | 'Support Agent')
                      }
                      className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                    >
                      <option value="Support Agent">Support Agent</option>
                      <option value="Support Manager">Support Manager</option>
                    </select>
                    <button
                      type="submit"
                      className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
                    >
                      Create Invite
                    </button>
                  </div>
                </form>

                <div className="space-y-2">
                  {orgInvites.map((inv) => (
                    <div
                      key={inv.code}
                      className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-900">{inv.name}</span>{' '}
                        <span className="text-slate-500">({inv.role})</span> &bull;{' '}
                        <code className="rounded bg-white px-1.5 py-0.5 border border-slate-200 font-semibold">
                          {inv.code}
                        </code>
                      </div>
                      {inv.status === 'Pending' ? (
                        <button
                          type="button"
                          onClick={() => acceptInvite(inv.code)}
                          className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Simulate Accept
                        </button>
                      ) : (
                        <span className="text-emerald-700 font-medium">Accepted</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs">
              <h3 className="text-sm font-semibold text-slate-900">Role-Based Restrictions</h3>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                You are signed in as <strong>{currentUser.role}</strong>. Adding members and
                generating organisation invite codes is restricted to{' '}
                <strong>Organisation Admin</strong> accounts.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
