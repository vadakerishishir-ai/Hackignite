export type UserRole =
  | 'Organisation Admin'
  | 'Support Manager'
  | 'Support Agent'
  | 'Individual User';

export type PriorityLevel = 'Critical' | 'High' | 'Medium' | 'Low';

export type TicketCategory =
  | 'Refund Request'
  | 'Bug Report'
  | 'Delivery Complaint'
  | 'Billing & Invoice'
  | 'General Inquiry'
  | 'Spam';

export type TicketStatus =
  | 'New'
  | 'In Progress'
  | 'Waiting for Customer'
  | 'Resolved';

export type SentimentTone = 'Frustrated' | 'Neutral' | 'Positive';

export interface RawEmailInput {
  senderName?: string;
  senderEmail?: string;
  subject?: string;
  body?: string;
  timestamp?: number;
  sourceType?: 'Paste' | 'CSV' | 'JSON' | 'EML' | 'Demo';
}

export interface TicketEmail {
  id: string;
  senderName: string;
  senderEmail: string;
  subject: string;
  body: string;
  timestamp: number;
  isFollowUp?: boolean;
}

export interface TicketActivity {
  id: string;
  by: string;
  role: string;
  userId: string;
  action: string;
  at: number;
}

export interface Ticket {
  id: string;
  orgId: string;
  senderName: string;
  senderEmail: string;
  subject: string;
  category: TicketCategory;
  confidence: number;
  priority: PriorityLevel;
  sentiment: SentimentTone;
  orderId: string;
  amount: string;
  explainability: string;
  reasonSummary: string;
  suggestedAction: string;
  slaHours: number;
  status: TicketStatus;
  createdAt: number;
  slaDeadline: number;
  assignedTo: string;
  emails: TicketEmail[];
  draftReply: string;
  activity: TicketActivity[];
  sourceType: 'Paste' | 'CSV' | 'JSON' | 'EML' | 'Demo';
  incidentId?: string;
}

export interface Incident {
  id: string;
  title: string;
  category: TicketCategory;
  severity: 'Critical' | 'High' | 'Medium';
  suspectedCause: string;
  status: 'Investigating' | 'Mitigating' | 'Monitoring' | 'Resolved';
  recommendedAction: string;
  ticketIds: string[];
  affectedCustomers: number;
  detectedAt: number;
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  orgId: string;
  orgName: string;
}

export interface InviteRecord {
  code: string;
  name: string;
  email: string;
  role: 'Support Manager' | 'Support Agent';
  orgId: string;
  status: 'Pending' | 'Accepted';
  createdAt: number;
}

export interface CompletedRecord {
  ticketId: string;
  orgId: string;
  orgName: string;
  senderName: string;
  senderEmail: string;
  subject: string;
  category: TicketCategory;
  priority: PriorityLevel;
  orderId: string;
  amount: string;
  emails: TicketEmail[];
  sentReply: string;
  resolvedBy: string;
  completedAt: number;
  resolutionMinutes: number;
}

export interface IngestSummary {
  createdCount: number;
  mergedCount: number;
  duplicateCount: number;
  spamCount: number;
  createdTicketIds: string[];
  mergedTicketIds: string[];
}

export interface SlaStatus {
  label: string;
  shortLabel: string;
  tone: 'ok' | 'warn' | 'breach' | 'resolved';
  atRisk: boolean;
  overdue: boolean;
  remainingMs: number;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  title: string;
  description?: string;
}

export interface OnboardingProgress {
  importedEmails: boolean;
  reviewedTriage: boolean;
  managedTicket: boolean;
  dismissed: boolean;
}
