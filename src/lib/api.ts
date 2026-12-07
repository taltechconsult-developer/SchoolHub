import type {
  AcademicSession,
  AccountTransfer,
  AuditLog,
  AuthUser,
  BankReconciliation,
  CashAccount,
  CustomRole,
  Department,
  EBook,
  ExpenseTransaction,
  FeeStructure,
  IncomeTransaction,
  Invoice,
  NotificationItem,
  PaymentRecord,
  Permission,
  PlatformAnnouncement,
  ReportCard,
  School,
  SchoolClass,
  ScoreSubmission,
  StaffAttendanceRecord,
  Student,
  StudentAttendanceRecord,
  Subject,
  SubscriptionPayment,
  SubscriptionPlan,
  SupportRequest,
  TeacherAssignment,
  Term,
} from '../shared/types';

export interface CashAccountWithBalance extends CashAccount {
  totalInflowNgn: number;
  totalOutflowNgn: number;
  currentBalanceNgn: number;
}

export interface SchoolSummary extends School {
  studentCount: number;
  staffCount: number;
}

export interface WorkspaceData {
  mode: 'school' | 'platform';
  user: AuthUser;
  school: School | null;
  platform?: {
    schools: SchoolSummary[];
    supportRequests: SupportRequest[];
    platformAnnouncements?: PlatformAnnouncement[];
    subscriptionPayments?: SubscriptionPayment[];
    auditLogs: AuditLog[];
  };
  customRoles?: CustomRole[];
  departments?: Department[];
  classes?: SchoolClass[];
  subjects?: Subject[];
  sessions?: AcademicSession[];
  terms?: Term[];
  teacherAssignments?: TeacherAssignment[];
  students?: Student[];
  staff?: AuthUser[];
  scoreSubmissions?: ScoreSubmission[];
  reportCards?: ReportCard[];
  books?: EBook[];
  bookmarkedIds?: string[];
  recentBookIds?: string[];
  studentAttendance?: StudentAttendanceRecord[];
  staffAttendance?: StaffAttendanceRecord[];
  cashAccounts?: CashAccountWithBalance[];
  accountTransfers?: AccountTransfer[];
  bankReconciliations?: BankReconciliation[];
  feeStructures?: FeeStructure[];
  invoices?: Invoice[];
  payments?: PaymentRecord[];
  incomeTransactions?: IncomeTransaction[];
  expenseTransactions?: ExpenseTransaction[];
  notifications?: NotificationItem[];
  supportRequests?: SupportRequest[];
  platformAnnouncements?: PlatformAnnouncement[];
  subscriptionPayments?: SubscriptionPayment[];
  auditLogs?: AuditLog[];
}

export const SUBSCRIPTION_CATALOG: Record<
  SubscriptionPlan,
  {
    name: string;
    monthlyPriceNgn: number;
    annualPriceNgn: number;
    maxActiveStudents: number | null;
    summary: string;
    highlights: string[];
  }
> = {
  Starter: {
    name: 'Starter Plan',
    monthlyPriceNgn: 15000,
    annualPriceNgn: 150000,
    maxActiveStudents: 350,
    summary: 'Early-stage primary & day schools (up to 350 active students)',
    highlights: [
      'Up to 350 active student records',
      'Classes, arms, subjects & teacher allocations',
      'Score submission & PDF report cards',
      'School-uploaded teaching resources',
    ],
  },
  Professional: {
    name: 'Professional Plan',
    monthlyPriceNgn: 35000,
    annualPriceNgn: 350000,
    maxActiveStudents: null,
    summary: 'Full-operations private schools with bursary & NERDC library',
    highlights: [
      'Unlimited students & full custom RBAC roles',
      'Complete fees, invoicing, receipts & reversals',
      'Income, expenses, bank transfers & reconciliation',
      'Central NERDC E-Book Library + audit trails',
    ],
  },
  Enterprise: {
    name: 'Enterprise Plan',
    monthlyPriceNgn: 85000,
    annualPriceNgn: 850000,
    maxActiveStudents: null,
    summary: 'Custom agreements, multi-campus governance & priority SLA',
    highlights: [
      'Custom contract rate or standard multi-campus billing',
      'Unlimited students across all school arms & departments',
      'Custom report templates, crest branding & NDPA archive',
      'Dedicated onboarding & priority SLA support desk',
    ],
  },
};

export const PERMISSION_CATALOG: { key: Permission; label: string; group: string }[] = [
  { key: 'students:read', label: 'View Student Directory', group: 'Students' },
  { key: 'students:write', label: 'Admit, Edit & Promote Students', group: 'Students' },
  { key: 'students:medical', label: 'View Medical & Guardian Notes', group: 'Students' },
  { key: 'academics:manage', label: 'Manage Classes, Subjects & Grading', group: 'Academics' },
  { key: 'scores:submit', label: 'Enter & Submit Subject Scores', group: 'Academics' },
  { key: 'scores:review', label: 'Approve / Return Teacher Scores', group: 'Academics' },
  { key: 'reports:approve', label: 'Generate & Approve Report Cards', group: 'Reports' },
  { key: 'reports:publish', label: 'Publish & Lock Report Cards', group: 'Reports' },
  { key: 'reports:reopen', label: 'Reopen Published Reports (Audited)', group: 'Reports' },
  { key: 'finance:read', label: 'View Ledgers & Fee Balances', group: 'Finance' },
  { key: 'finance:write', label: 'Record Income, Expenses & Transfers', group: 'Finance' },
  { key: 'fees:manage', label: 'Manage Fees, Invoices & Payments', group: 'Finance' },
  { key: 'elibrary:read', label: 'Read E-Library Resources', group: 'Library' },
  { key: 'elibrary:upload', label: 'Upload & Assign E-Library Books', group: 'Library' },
  { key: 'attendance:manage', label: 'Mark Student Attendance', group: 'Attendance' },
  { key: 'staff:manage', label: 'Manage Staff, Roles & Staff Attendance', group: 'Admin' },
  { key: 'settings:manage', label: 'School Settings & NDPA Archive', group: 'Admin' },
  { key: 'audit:read', label: 'View Audit Trail Logs', group: 'Admin' },
];

export async function apiRequest<T>(
  path: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }

  const res = await fetch(path, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export function formatNgn(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  return `${sign}₦${Math.abs(Math.round(amount)).toLocaleString('en-NG')}`;
}

export function formatShortDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function canUser(user: AuthUser | null | undefined, perm: Permission): boolean {
  if (!user) return false;
  return user.permissions.includes(perm);
}

export const ROLE_LABELS: Record<string, string> = {
  super_admin: 'Super Administrator',
  principal: 'Principal / Owner',
  school_admin: 'School Administrator',
  teacher: 'Teacher',
  bursar: 'Bursar / Accountant',
};
