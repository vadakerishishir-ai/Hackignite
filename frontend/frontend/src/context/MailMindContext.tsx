import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  CompletedRecord,
  Incident,
  IngestSummary,
  InviteRecord,
  OnboardingProgress,
  PriorityLevel,
  RawEmailInput,
  Ticket,
  TicketStatus,
  ToastMessage,
  UserAccount,
  UserRole,
} from '../types/mailmind';
import {
  analyzeEmail,
  computeEmailHash,
  detectIncidents,
  generateReplyDraft,
  getSampleEmails,
} from '../services/mailMindEngine';
import {
  generateShortId,
  INITIAL_INVITES,
  INITIAL_USERS,
  ROLE_PERMISSIONS,
} from '../services/authService';

interface MailMindContextValue {
  // Auth
  currentUser: UserAccount | null;
  users: UserAccount[];
  orgUsers: UserAccount[];
  invites: InviteRecord[];
  login: (email: string, password: string) => { ok: boolean; error?: string };
  register: (payload: {
    name: string;
    email: string;
    password: string;
    role: 'Organisation Admin' | 'Support Agent' | 'Support Manager' | 'Individual User';
    orgName?: string;
    inviteCode?: string;
  }) => { ok: boolean; error?: string };
  quickDemoLogin: (role: UserRole) => void;
  logout: () => void;
  switchMember: (userId: string) => void;
  addTeamMember: (name: string, email: string, role: UserRole) => { ok: boolean; error?: string };
  createInvite: (name: string, email: string, role: 'Support Manager' | 'Support Agent') => { ok: boolean; error?: string };
  acceptInvite: (code: string) => void;

  // Tickets & Operations
  tickets: Ticket[];
  orgTickets: Ticket[];
  incidents: Incident[];
  completedHistory: CompletedRecord[];
  mergedCount: number;
  duplicateCount: number;
  ingestEmails: (rawList: RawEmailInput[]) => IngestSummary;
  loadDemoData: () => IngestSummary;
  clearWorkspaceData: () => void;
  updateTicketStatus: (ticketId: string, nextStatus: TicketStatus) => void;
  saveTicketReply: (ticketId: string, draftReply: string, resolveNow: boolean) => boolean;
  assignTicket: (ticketId: string, assigneeName: string) => void;
  updateTicketPriority: (ticketId: string, priority: PriorityLevel) => void;
  reopenTicket: (ticketId: string) => void;
  clearCompletedHistory: () => void;
  updateIncidentStatus: (incidentId: string, status: Incident['status']) => void;

  // Selection & Drawers
  detailTicketId: string | null;
  openTicketDetail: (ticketId: string) => void;
  closeTicketDetail: () => void;
  assistantOpen: boolean;
  setAssistantOpen: (open: boolean) => void;

  // Onboarding
  onboarding: OnboardingProgress;
  markTriageReviewed: () => void;
  markTicketManaged: () => void;
  dismissOnboardingBanner: () => void;

  // Live clock & Toasts
  nowMs: number;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const MailMindContext = createContext<MailMindContextValue | null>(null);

const STORAGE_KEYS = {
  history: 'mailmind_saas_history_v2',
  onboarding: 'mailmind_saas_onboarding_v2',
};

export const MailMindProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [users, setUsers] = useState<UserAccount[]>(INITIAL_USERS);
  const [invites, setInvites] = useState<InviteRecord[]>(INITIAL_INVITES);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [hashes, setHashes] = useState<Set<string>>(() => new Set());
  const [mergedCount, setMergedCount] = useState(0);
  const [duplicateCount, setDuplicateCount] = useState(0);
  const [incidentOverrides, setIncidentOverrides] = useState<Record<string, Incident['status']>>({});

  const [completedHistory, setCompletedHistory] = useState<CompletedRecord[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.history) || '[]');
    } catch {
      return [];
    }
  });

  const [onboarding, setOnboarding] = useState<OnboardingProgress>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.onboarding);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore storage errors
    }
    return {
      importedEmails: false,
      reviewedTriage: false,
      managedTicket: false,
      dismissed: false,
    };
  });

  const [detailTicketId, setDetailTicketId] = useState<string | null>(null);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // 1-second live SLA ticker
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.onboarding, JSON.stringify(onboarding));
    } catch {
      // ignore
    }
  }, [onboarding]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 3600);
    },
    [dismissToast]
  );

  const orgTickets = useMemo(() => {
    if (!currentUser) return [];
    return tickets.filter((t) => t.orgId === currentUser.orgId);
  }, [tickets, currentUser]);

  const orgUsers = useMemo(() => {
    if (!currentUser) return [];
    return users.filter((u) => u.orgId === currentUser.orgId);
  }, [users, currentUser]);

  const orgCompletedHistory = useMemo(() => {
    if (!currentUser) return [];
    return completedHistory.filter((h) => h.orgId === currentUser.orgId);
  }, [completedHistory, currentUser]);

  const incidents = useMemo(() => {
    const detected = detectIncidents(orgTickets);
    return detected.map((inc) => ({
      ...inc,
      status: incidentOverrides[inc.id] ?? inc.status,
    }));
  }, [orgTickets, incidentOverrides]);

  const ticketsWithIncidents = useMemo(() => {
    if (!incidents.length) return orgTickets;
    const map = new Map<string, string>();
    incidents.forEach((inc) => {
      inc.ticketIds.forEach((tid) => map.set(tid, inc.id));
    });
    return orgTickets.map((t) => ({
      ...t,
      incidentId: map.get(t.id),
    }));
  }, [orgTickets, incidents]);

  const archiveResolvedTicket = useCallback(
    (ticket: Ticket, actor: UserAccount | null) => {
      const by = actor ? `${actor.name} (${actor.role} • ${actor.id})` : 'Auto Spam Filter';
      const orgName = actor?.orgName || 'MailMind Workspace';
      const elapsedMins = Math.max(1, Math.round((Date.now() - ticket.createdAt) / 60000));
      const record: CompletedRecord = {
        ticketId: ticket.id,
        orgId: ticket.orgId,
        orgName,
        senderName: ticket.senderName,
        senderEmail: ticket.senderEmail,
        subject: ticket.subject,
        category: ticket.category,
        priority: ticket.priority,
        orderId: ticket.orderId,
        amount: ticket.amount,
        emails: ticket.emails,
        sentReply: ticket.draftReply,
        resolvedBy: by,
        completedAt: Date.now(),
        resolutionMinutes: elapsedMins,
      };
      setCompletedHistory((prev) => {
        const next = [
          record,
          ...prev.filter((h) => !(h.ticketId === ticket.id && h.orgId === ticket.orgId)),
        ].slice(0, 100);
        try {
          localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    []
  );

  // Auth actions
  const login = useCallback(
    (email: string, password: string) => {
      const cleanEmail = email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return { ok: false, error: 'Please enter a valid work email address.' };
      }
      if (!password) {
        return { ok: false, error: 'Password is required to sign in.' };
      }
      const match = users.find((u) => u.email.toLowerCase() === cleanEmail);
      if (!match) {
        return { ok: false, error: 'No account found with that email. Use a demo account or register.' };
      }
      if (match.password !== password) {
        return { ok: false, error: 'Incorrect password. Demo accounts use password: demo123' };
      }
      setCurrentUser(match);
      pushToast({
        type: 'success',
        title: `Signed in as ${match.name}`,
        description: `${match.role} • ${match.orgName}`,
      });
      return { ok: true };
    },
    [users, pushToast]
  );

  const register = useCallback(
    (payload: {
      name: string;
      email: string;
      password: string;
      role: 'Organisation Admin' | 'Support Agent' | 'Support Manager' | 'Individual User';
      orgName?: string;
      inviteCode?: string;
    }) => {
      const name = payload.name.trim();
      const email = payload.email.trim().toLowerCase();
      const password = payload.password;
      const orgNameInput = (payload.orgName || '').trim();
      const inviteCode = (payload.inviteCode || '').trim().toUpperCase();

      if (name.length < 2) {
        return { ok: false, error: 'Full name must be at least 2 characters.' };
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return { ok: false, error: 'Please enter a valid email address.' };
      }
      if (password.length < 6) {
        return { ok: false, error: 'Password must be at least 6 characters long.' };
      }
      if (users.some((u) => u.email.toLowerCase() === email)) {
        return { ok: false, error: 'An account with this email already exists.' };
      }

      // Prevent privilege escalation:
      // - Support Manager requires a valid Admin-issued invite code matching Support Manager.
      // - Organisation Admin always creates a brand new isolated organisation (cannot join an existing org as admin).
      let assignedRole: UserRole = payload.role;
      let orgId = 'ORG-8810';
      let orgName = 'Acme Support Corp';

      if (payload.role === 'Individual User') {
        const uid = generateShortId('USR');
        orgId = `SOLO-${uid.slice(4)}`;
        orgName = `${name.split(' ')[0]}'s Solo Workspace`;
        const newUser: UserAccount = { id: uid, name, email, password, role: 'Individual User', orgId, orgName };
        setUsers((prev) => [...prev, newUser]);
        setCurrentUser(newUser);
        pushToast({ type: 'success', title: 'Workspace created', description: `Welcome, ${name}` });
        return { ok: true };
      }

      if (payload.role === 'Organisation Admin') {
        if (!orgNameInput) {
          return { ok: false, error: 'Organisation name is required when creating an Organisation Admin workspace.' };
        }
        orgId = generateShortId('ORG');
        orgName = orgNameInput;
      } else {
        // Support Agent or Support Manager joining an organisation
        if (inviteCode) {
          const invite = invites.find((i) => i.code === inviteCode && i.status === 'Pending');
          if (!invite) {
            return {
              ok: false,
              error: `Invite code "${inviteCode}" is invalid or already used. Try INV-4821 or leave blank for Support Agent.`,
            };
          }
          if (payload.role === 'Support Manager' && invite.role !== 'Support Manager') {
            return {
              ok: false,
              error: `Invite code "${inviteCode}" only authorises the ${invite.role} role.`,
            };
          }
          assignedRole = invite.role;
          orgId = invite.orgId;
          const existingOrgOwner = users.find((u) => u.orgId === orgId);
          orgName = existingOrgOwner?.orgName || 'Acme Support Corp';
          setInvites((prev) =>
            prev.map((i) => (i.code === inviteCode ? { ...i, status: 'Accepted' } : i))
          );
        } else if (payload.role === 'Support Manager') {
          return {
            ok: false,
            error: 'A valid Admin-issued Invite Code (e.g. INV-7392) is required to register as Support Manager.',
          };
        } else {
          assignedRole = 'Support Agent';
          orgId = 'ORG-8810';
          orgName = 'Acme Support Corp';
        }
      }

      const newUser: UserAccount = {
        id: generateShortId('USR'),
        name,
        email,
        password,
        role: assignedRole,
        orgId,
        orgName,
      };
      setUsers((prev) => [...prev, newUser]);
      setCurrentUser(newUser);
      pushToast({
        type: 'success',
        title: `Registered as ${assignedRole}`,
        description: `${orgName} (${orgId})`,
      });
      return { ok: true };
    },
    [users, invites, pushToast]
  );

  const quickDemoLogin = useCallback(
    (role: UserRole) => {
      const target = users.find((u) => u.role === role) || users[0];
      setCurrentUser(target);
      pushToast({
        type: 'info',
        title: `Signed in as ${target.name}`,
        description: `${target.role} • ${target.orgName}`,
      });
    },
    [users, pushToast]
  );

  const logout = useCallback(() => {
    setCurrentUser(null);
    setDetailTicketId(null);
    setAssistantOpen(false);
    pushToast({ type: 'info', title: 'Signed out' });
  }, [pushToast]);

  const switchMember = useCallback(
    (userId: string) => {
      const target = users.find((u) => u.id === userId);
      if (!target) return;
      setCurrentUser(target);
      pushToast({
        type: 'info',
        title: `Switched perspective to ${target.name}`,
        description: target.role,
      });
    },
    [users, pushToast]
  );

  const addTeamMember = useCallback(
    (name: string, email: string, role: UserRole) => {
      if (!currentUser) return { ok: false, error: 'Not signed in.' };
      if (!ROLE_PERMISSIONS[currentUser.role].canInviteMembers) {
        return { ok: false, error: 'Only Organisation Admins can add members.' };
      }
      const cleanName = name.trim();
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return { ok: false, error: 'Enter a valid name and work email.' };
      }
      if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
        return { ok: false, error: 'A member with this email already exists.' };
      }
      const newMember: UserAccount = {
        id: generateShortId('USR'),
        name: cleanName,
        email: cleanEmail,
        password: 'demo123',
        role,
        orgId: currentUser.orgId,
        orgName: currentUser.orgName,
      };
      setUsers((prev) => [...prev, newMember]);
      pushToast({
        type: 'success',
        title: `Added ${cleanName}`,
        description: `${role} added to ${currentUser.orgName}`,
      });
      return { ok: true };
    },
    [currentUser, users, pushToast]
  );

  const createInvite = useCallback(
    (name: string, email: string, role: 'Support Manager' | 'Support Agent') => {
      if (!currentUser || !ROLE_PERMISSIONS[currentUser.role].canInviteMembers) {
        return { ok: false, error: 'Only Organisation Admins can generate invites.' };
      }
      const cleanName = name.trim();
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return { ok: false, error: 'Enter a valid employee name and email.' };
      }
      const code = generateShortId('INV');
      const rec: InviteRecord = {
        code,
        name: cleanName,
        email: cleanEmail,
        role,
        orgId: currentUser.orgId,
        status: 'Pending',
        createdAt: Date.now(),
      };
      setInvites((prev) => [rec, ...prev]);
      pushToast({ type: 'success', title: `Invite ${code} created`, description: `For ${cleanName} (${role})` });
      return { ok: true };
    },
    [currentUser, pushToast]
  );

  const acceptInvite = useCallback(
    (code: string) => {
      if (!currentUser) return;
      const invite = invites.find((i) => i.code === code && i.status === 'Pending');
      if (!invite) return;
      setInvites((prev) => prev.map((i) => (i.code === code ? { ...i, status: 'Accepted' } : i)));
      const joined: UserAccount = {
        id: generateShortId('USR'),
        name: invite.name,
        email: invite.email,
        password: 'demo123',
        role: invite.role,
        orgId: currentUser.orgId,
        orgName: currentUser.orgName,
      };
      setUsers((prev) => [...prev, joined]);
      pushToast({ type: 'success', title: `${invite.name} joined`, description: invite.role });
    },
    [currentUser, invites, pushToast]
  );

  // Email ingestion
  const ingestEmails = useCallback(
    (rawList: RawEmailInput[]): IngestSummary => {
      const orgId = currentUser?.orgId || 'ORG-8810';
      const defaultAssignee =
        users.find((u) => u.orgId === orgId && u.role === 'Support Agent')?.name ||
        currentUser?.name ||
        'Unassigned';

      const workingHashes = new Set(hashes);
      const workingTickets = [...tickets];

      let createdCount = 0;
      let mergedCount = 0;
      let duplicateCount = 0;
      let spamCount = 0;
      const createdTicketIds: string[] = [];
      const mergedTicketIds: string[] = [];

      rawList.forEach((raw) => {
        const senderEmail = (raw.senderEmail || 'customer@mail.com').trim();
        const senderName = (raw.senderName || senderEmail.split('@')[0]).trim();
        const subject = (raw.subject || '(No Subject)').trim();
        const body = (raw.body || '').trim();
        const ts = raw.timestamp || Date.now();
        const sourceType = raw.sourceType || 'Paste';

        const hashKey = `${orgId}|${computeEmailHash(senderEmail, subject, body)}`;
        if (workingHashes.has(hashKey)) {
          duplicateCount += 1;
          return;
        }
        workingHashes.add(hashKey);

        const ai = analyzeEmail({ senderName, senderEmail, subject, body });

        // Check for existing thread from same sender + order/category
        const existingIdx = workingTickets.findIndex(
          (t) =>
            t.orgId === orgId &&
            t.senderEmail.toLowerCase() === senderEmail.toLowerCase() &&
            ((ai.orderId !== 'N/A' && t.orderId === ai.orderId) || t.category === ai.category)
        );

        if (existingIdx !== -1) {
          const prev = workingTickets[existingIdx];
          let nextPriority = prev.priority;
          if (prev.priority === 'Medium') nextPriority = 'High';
          else if (prev.priority === 'High') nextPriority = 'Critical';

          const updated: Ticket = {
            ...prev,
            priority: nextPriority,
            explainability: prev.explainability.includes('Follow-up escalation')
              ? prev.explainability
              : `${prev.explainability} • Follow-up escalation`,
            reasonSummary:
              nextPriority === 'Critical'
                ? `${prev.reasonSummary} Customer sent an escalated follow-up.`
                : prev.reasonSummary,
            emails: [
              ...prev.emails,
              {
                id: `msg-${prev.emails.length + 1}-${ts}`,
                senderName,
                senderEmail,
                subject,
                body,
                timestamp: ts,
                isFollowUp: true,
              },
            ],
            activity: [
              {
                id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                by: currentUser?.name || 'MailMind Engine',
                role: currentUser?.role || 'Auto Triage',
                userId: currentUser?.id || 'SYS',
                action: `Merged follow-up email (priority ${prev.priority} → ${nextPriority})`,
                at: Date.now(),
              },
              ...prev.activity,
            ],
          };
          updated.draftReply = generateReplyDraft(updated);
          workingTickets[existingIdx] = updated;
          mergedCount += 1;
          mergedTicketIds.push(updated.id);
          return;
        }

        const id = `TKT-${101 + workingTickets.length}`;
        const isSpam = ai.category === 'Spam';
        if (isSpam) spamCount += 1;

        const initialStatus: TicketStatus = isSpam
          ? 'Resolved'
          : ai.priority === 'Critical'
          ? 'In Progress'
          : 'New';

        const newTicket: Ticket = {
          id,
          orgId,
          senderName,
          senderEmail,
          subject,
          category: ai.category,
          confidence: ai.confidence,
          priority: ai.priority,
          sentiment: ai.sentiment,
          orderId: ai.orderId,
          amount: ai.amount,
          explainability: ai.explainability,
          reasonSummary: ai.reasonSummary,
          suggestedAction: ai.suggestedAction,
          slaHours: ai.slaHours,
          status: initialStatus,
          createdAt: ts,
          slaDeadline: ts + ai.slaHours * 3600000,
          assignedTo: isSpam ? 'Auto Filter' : defaultAssignee,
          emails: [
            {
              id: `msg-1-${ts}`,
              senderName,
              senderEmail,
              subject,
              body,
              timestamp: ts,
            },
          ],
          draftReply: '',
          activity: [
            {
              id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              by: currentUser?.name || 'MailMind AI',
              role: currentUser?.role || 'Auto Triage',
              userId: currentUser?.id || 'SYS',
              action: `Ingested via ${sourceType} and classified as ${ai.category} (${ai.priority})`,
              at: Date.now(),
            },
          ],
          sourceType,
        };
        newTicket.draftReply = generateReplyDraft(newTicket);
        workingTickets.push(newTicket);
        if (isSpam) {
          archiveResolvedTicket(newTicket, currentUser);
        }
        createdCount += 1;
        createdTicketIds.push(id);
      });

      setHashes(workingHashes);
      setTickets(workingTickets);
      if (mergedCount) setMergedCount((prev) => prev + mergedCount);
      if (duplicateCount) setDuplicateCount((prev) => prev + duplicateCount);

      if (createdCount > 0 || mergedCount > 0) {
        setOnboarding((prev) => ({ ...prev, importedEmails: true }));
      }

      pushToast({
        type: createdCount > 0 || mergedCount > 0 ? 'success' : 'info',
        title: `Processed ${rawList.length} email${rawList.length === 1 ? '' : 's'}`,
        description: `+${createdCount} tickets • ${mergedCount} follow-ups merged • ${duplicateCount} duplicates blocked`,
      });

      return {
        createdCount,
        mergedCount,
        duplicateCount,
        spamCount,
        createdTicketIds,
        mergedTicketIds,
      };
    },
    [currentUser, users, hashes, tickets, archiveResolvedTicket, pushToast]
  );

  const loadDemoData = useCallback(() => {
    return ingestEmails(getSampleEmails());
  }, [ingestEmails]);

  const clearWorkspaceData = useCallback(() => {
    if (!currentUser) return;
    setTickets((prev) => prev.filter((t) => t.orgId !== currentUser.orgId));
    setHashes((prev) => {
      const next = new Set<string>();
      prev.forEach((h) => {
        if (!h.startsWith(`${currentUser.orgId}|`)) next.add(h);
      });
      return next;
    });
    setMergedCount(0);
    setDuplicateCount(0);
    setDetailTicketId(null);
    setOnboarding({
      importedEmails: false,
      reviewedTriage: false,
      managedTicket: false,
      dismissed: false,
    });
    pushToast({ type: 'info', title: 'Workspace queue cleared', description: 'Returned to empty onboarding state.' });
  }, [currentUser, pushToast]);

  const updateTicketStatus = useCallback(
    (ticketId: string, nextStatus: TicketStatus) => {
      let resolvedTicket: Ticket | null = null;
      setTickets((prev) =>
        prev.map((t) => {
          if (t.id !== ticketId) return t;
          const updated: Ticket = {
            ...t,
            status: nextStatus,
            activity: [
              {
                id: `act-${Date.now()}`,
                by: currentUser?.name || 'User',
                role: currentUser?.role || 'Agent',
                userId: currentUser?.id || 'USR',
                action: `Changed status from ${t.status} to ${nextStatus}`,
                at: Date.now(),
              },
              ...t.activity,
            ],
          };
          if (nextStatus === 'Resolved') resolvedTicket = updated;
          return updated;
        })
      );
      if (resolvedTicket) {
        archiveResolvedTicket(resolvedTicket, currentUser);
      }
      setOnboarding((prev) => ({ ...prev, managedTicket: true }));
      pushToast({ type: 'success', title: `${ticketId} moved to ${nextStatus}` });
    },
    [currentUser, archiveResolvedTicket, pushToast]
  );

  const saveTicketReply = useCallback(
    (ticketId: string, draftReply: string, resolveNow: boolean) => {
      if (resolveNow && !draftReply.trim()) {
        pushToast({
          type: 'error',
          title: 'Reply cannot be empty',
          description: 'Please enter a response before sending and resolving.',
        });
        return false;
      }
      let resolvedTicket: Ticket | null = null;
      setTickets((prev) =>
        prev.map((t) => {
          if (t.id !== ticketId) return t;
          const nextStatus: TicketStatus = resolveNow
            ? 'Resolved'
            : t.status === 'New'
            ? 'In Progress'
            : t.status;
          const updated: Ticket = {
            ...t,
            draftReply,
            status: nextStatus,
            activity: [
              {
                id: `act-${Date.now()}`,
                by: currentUser?.name || 'User',
                role: currentUser?.role || 'Agent',
                userId: currentUser?.id || 'USR',
                action: resolveNow ? 'Sent reply and marked Resolved' : 'Saved AI reply draft',
                at: Date.now(),
              },
              ...t.activity,
            ],
          };
          if (resolveNow) resolvedTicket = updated;
          return updated;
        })
      );
      if (resolvedTicket) {
        archiveResolvedTicket(resolvedTicket, currentUser);
      }
      setOnboarding((prev) => ({ ...prev, managedTicket: true }));
      pushToast({
        type: 'success',
        title: resolveNow ? `${ticketId} resolved & archived` : `Draft saved for ${ticketId}`,
      });
      return true;
    },
    [currentUser, archiveResolvedTicket, pushToast]
  );

  const assignTicket = useCallback(
    (ticketId: string, assigneeName: string) => {
      setTickets((prev) =>
        prev.map((t) => {
          if (t.id !== ticketId) return t;
          return {
            ...t,
            assignedTo: assigneeName,
            activity: [
              {
                id: `act-${Date.now()}`,
                by: currentUser?.name || 'User',
                role: currentUser?.role || 'Manager',
                userId: currentUser?.id || 'USR',
                action: `Assigned ticket to ${assigneeName}`,
                at: Date.now(),
              },
              ...t.activity,
            ],
          };
        })
      );
      setOnboarding((prev) => ({ ...prev, managedTicket: true }));
      pushToast({ type: 'info', title: `${ticketId} assigned to ${assigneeName}` });
    },
    [currentUser, pushToast]
  );

  const updateTicketPriority = useCallback(
    (ticketId: string, priority: PriorityLevel) => {
      setTickets((prev) =>
        prev.map((t) => {
          if (t.id !== ticketId) return t;
          return {
            ...t,
            priority,
            activity: [
              {
                id: `act-${Date.now()}`,
                by: currentUser?.name || 'User',
                role: currentUser?.role || 'Agent',
                userId: currentUser?.id || 'USR',
                action: `Updated priority to ${priority}`,
                at: Date.now(),
              },
              ...t.activity,
            ],
          };
        })
      );
      setOnboarding((prev) => ({ ...prev, managedTicket: true }));
      pushToast({ type: 'info', title: `${ticketId} priority set to ${priority}` });
    },
    [currentUser, pushToast]
  );

  const reopenTicket = useCallback(
    (ticketId: string) => {
      if (!currentUser) return;
      setTickets((prev) =>
        prev.map((t) => {
          if (t.id !== ticketId || t.orgId !== currentUser.orgId) return t;
          return {
            ...t,
            status: 'In Progress',
            activity: [
              {
                id: `act-${Date.now()}`,
                by: currentUser.name,
                role: currentUser.role,
                userId: currentUser.id,
                action: 'Reopened ticket from Resolved archive',
                at: Date.now(),
              },
              ...t.activity,
            ],
          };
        })
      );
      setCompletedHistory((prev) => {
        const next = prev.filter((h) => !(h.ticketId === ticketId && h.orgId === currentUser.orgId));
        try {
          localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      pushToast({ type: 'info', title: `${ticketId} reopened to In Progress` });
    },
    [currentUser, pushToast]
  );

  const clearCompletedHistory = useCallback(() => {
    if (!currentUser) return;
    setCompletedHistory((prev) => {
      const next = prev.filter((h) => h.orgId !== currentUser.orgId);
      try {
        localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    pushToast({ type: 'info', title: 'Cleared resolved archive for this workspace' });
  }, [currentUser, pushToast]);

  const updateIncidentStatus = useCallback(
    (incidentId: string, status: Incident['status']) => {
      setIncidentOverrides((prev) => ({ ...prev, [incidentId]: status }));
      pushToast({ type: 'success', title: `${incidentId} marked ${status}` });
    },
    [pushToast]
  );

  const openTicketDetail = useCallback((ticketId: string) => {
    setDetailTicketId(ticketId);
  }, []);

  const closeTicketDetail = useCallback(() => {
    setDetailTicketId(null);
  }, []);

  const markTriageReviewed = useCallback(() => {
    setOnboarding((prev) => (prev.reviewedTriage ? prev : { ...prev, reviewedTriage: true }));
  }, []);

  const markTicketManaged = useCallback(() => {
    setOnboarding((prev) => (prev.managedTicket ? prev : { ...prev, managedTicket: true }));
  }, []);

  const dismissOnboardingBanner = useCallback(() => {
    setOnboarding((prev) => ({ ...prev, dismissed: true }));
  }, []);

  const value: MailMindContextValue = {
    currentUser,
    users,
    orgUsers,
    invites,
    login,
    register,
    quickDemoLogin,
    logout,
    switchMember,
    addTeamMember,
    createInvite,
    acceptInvite,
    tickets,
    orgTickets: ticketsWithIncidents,
    incidents,
    completedHistory: orgCompletedHistory,
    mergedCount,
    duplicateCount,
    ingestEmails,
    loadDemoData,
    clearWorkspaceData,
    updateTicketStatus,
    saveTicketReply,
    assignTicket,
    updateTicketPriority,
    reopenTicket,
    clearCompletedHistory,
    updateIncidentStatus,
    detailTicketId,
    openTicketDetail,
    closeTicketDetail,
    assistantOpen,
    setAssistantOpen,
    onboarding,
    markTriageReviewed,
    markTicketManaged,
    dismissOnboardingBanner,
    nowMs,
    toasts,
    pushToast,
    dismissToast,
  };

  return <MailMindContext.Provider value={value}>{children}</MailMindContext.Provider>;
};

export function useMailMind(): MailMindContextValue {
  const ctx = useContext(MailMindContext);
  if (!ctx) throw new Error('useMailMind must be used inside MailMindProvider');
  return ctx;
}
