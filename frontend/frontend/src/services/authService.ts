import { InviteRecord, UserAccount, UserRole } from '../types/mailmind';

export interface RolePermissions {
  label: string;
  description: string;
  canInviteMembers: boolean;
  canAssignTickets: boolean;
  canManageOrgSettings: boolean;
  canManageIncidents: boolean;
  canViewAnalytics: boolean;
}

export const ROLE_PERMISSIONS: Record<UserRole, RolePermissions> = {
  'Organisation Admin': {
    label: 'Organisation Admin',
    description: 'Full access: manage organisation, invite team members, assign tickets, view analytics and resolve SLAs.',
    canInviteMembers: true,
    canAssignTickets: true,
    canManageOrgSettings: true,
    canManageIncidents: true,
    canViewAnalytics: true,
  },
  'Support Manager': {
    label: 'Support Manager',
    description: 'Manager access: monitor agent workload, assign tickets, oversee incidents and track SLA compliance.',
    canInviteMembers: false,
    canAssignTickets: true,
    canManageOrgSettings: false,
    canManageIncidents: true,
    canViewAnalytics: true,
  },
  'Support Agent': {
    label: 'Support Agent',
    description: 'Agent access: inspect AI triage, edit reply drafts, manage ticket status and collaborate on threads.',
    canInviteMembers: false,
    canAssignTickets: false,
    canManageOrgSettings: false,
    canManageIncidents: false,
    canViewAnalytics: true,
  },
  'Individual User': {
    label: 'Individual User',
    description: 'Solo workspace: personal email triage, AI reply drafting, Kanban action board and SLA tracking.',
    canInviteMembers: false,
    canAssignTickets: false,
    canManageOrgSettings: false,
    canManageIncidents: false,
    canViewAnalytics: true,
  },
};

export const INITIAL_USERS: UserAccount[] = [
  {
    id: 'USR-1001',
    name: 'Sarah Kapoor',
    email: 'admin@acme.com',
    password: 'demo123',
    role: 'Organisation Admin',
    orgId: 'ORG-8810',
    orgName: 'Acme Support Corp',
  },
  {
    id: 'USR-2004',
    name: 'Vikram Rao',
    email: 'manager@acme.com',
    password: 'demo123',
    role: 'Support Manager',
    orgId: 'ORG-8810',
    orgName: 'Acme Support Corp',
  },
  {
    id: 'USR-3018',
    name: 'Aarav Mehta',
    email: 'agent@acme.com',
    password: 'demo123',
    role: 'Support Agent',
    orgId: 'ORG-8810',
    orgName: 'Acme Support Corp',
  },
  {
    id: 'USR-4099',
    name: 'Priya Solo',
    email: 'priya@freelance.io',
    password: 'demo123',
    role: 'Individual User',
    orgId: 'SOLO-4099',
    orgName: 'Personal Workspace',
  },
];

export const INITIAL_INVITES: InviteRecord[] = [
  {
    code: 'INV-4821',
    name: 'Diya Nair',
    email: 'diya@acme.com',
    role: 'Support Agent',
    orgId: 'ORG-8810',
    status: 'Pending',
    createdAt: Date.now() - 1000 * 60 * 180,
  },
  {
    code: 'INV-7392',
    name: 'Kabir Sen',
    email: 'kabir@acme.com',
    role: 'Support Manager',
    orgId: 'ORG-8810',
    status: 'Pending',
    createdAt: Date.now() - 1000 * 60 * 90,
  },
];

export function generateShortId(prefix: string): string {
  const chars = Math.random().toString(36).slice(2, 6).toUpperCase();
  const nums = Math.floor(10 + Math.random() * 89);
  return `${prefix}-${chars}${nums}`;
}
