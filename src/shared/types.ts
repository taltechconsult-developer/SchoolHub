export type UserRole =
  | 'super_admin'
  | 'principal'
  | 'school_admin'
  | 'teacher'
  | 'bursar';

export type Permission =
  | 'students:read'
  | 'students:write'
  | 'students:medical'
  | 'academics:manage'
  | 'scores:submit'
  | 'scores:review'
  | 'reports:approve'
  | 'reports:publish'
  | 'reports:reopen'
  | 'finance:read'
  | 'finance:write'
  | 'fees:manage'
  | 'elibrary:read'
  | 'elibrary:upload'
  | 'attendance:manage'
  | 'staff:manage'
  | 'settings:manage'
  | 'audit:read'
  | 'platform:manage';

export type SubscriptionPlan = 'Starter' | 'Professional' | 'Enterprise';
export type SchoolVerificationStatus = 'Verified' | 'Pending' | 'Suspended';

export interface AssessmentComponent {
  id: string;
  name: string;
  maxScore: number;
}

export interface GradeBoundary {
  id: string;
  grade: string;
  minScore: number;
  maxScore: number;
  remark: string;
}

export type ReportTemplateLayout = 'classic' | 'modern' | 'royal' | 'minimal';
export type ReportTemplateAccent = 'emerald' | 'navy' | 'burgundy' | 'slate';

export interface SchoolReportTemplate {
  layout: ReportTemplateLayout;
  accentColor?: ReportTemplateAccent;
  showClassAverage: boolean;
  showTeacherComments: boolean;
  showAttendanceSummary: boolean;
  showGradingKey: boolean;
  principalTitle: string;
}

export interface NotificationPreferences {
  emailEnabled: boolean;
  smsEnabled: boolean;
  inAppEnabled: boolean;
  academicEvents: boolean;
  financeEvents: boolean;
  adminEvents: boolean;
}

export interface CustomRole {
  id: string;
  schoolId: string;
  name: string;
  description: string;
  baseRole: 'school_admin' | 'teacher' | 'bursar';
  permissions: Permission[];
  isSystem?: boolean;
}

export interface School {
  id: string;
  name: string;
  code: string;
  schoolType: string;
  email: string;
  phone: string;
  address: string;
  state: string;
  lga: string;
  website?: string;
  logoUrl?: string;
  ownerName: string;
  motto: string;
  subscriptionPlan: SubscriptionPlan;
  monthlyPriceNgn: number;
  billingCycle?: 'Monthly' | 'Annual';
  customAgreementRef?: string;
  renewalDate: string;
  verificationStatus: SchoolVerificationStatus;
  status: 'Active' | 'Suspended' | 'Closed';
  createdAt: string;
  assessmentConfig: AssessmentComponent[];
  gradeScale: GradeBoundary[];
  showClassPosition: boolean;
  roundingRule?: 'nearest_integer' | 'one_decimal';
  promotionMinAverage?: number;
  promotionMinAttendancePct?: number;
  reportFooterNote: string;
  reportTemplate?: SchoolReportTemplate;
  notificationPreferences?: NotificationPreferences;
  incomeCategories?: string[];
  expenseCategories?: string[];
  closureRequestedAt?: string;
  closureReason?: string;
}

export interface AuthUser {
  id: string;
  schoolId: string | null;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  customRoleId?: string;
  customRoleName?: string;
  jobTitle: string;
  staffCode: string;
  departmentName?: string;
  photoUrl?: string;
  permissions: Permission[];
  assignedClassIds: string[];
  assignedSubjectIds: string[];
  status: 'Active' | 'Suspended';
  mfaEnabled?: boolean;
  isDemoAccount?: boolean;
}

export interface Department {
  id: string;
  schoolId: string;
  name: string;
  headStaffId?: string;
}

export interface SchoolClass {
  id: string;
  schoolId: string;
  name: string;
  departmentId: string;
  arms: string[];
  capacity: number;
  classTeacherId?: string;
  archived?: boolean;
}

export interface Subject {
  id: string;
  schoolId: string;
  name: string;
  code: string;
  departmentId: string;
  compulsory: boolean;
  classIds: string[];
  arms?: string[];
  archived?: boolean;
}

export interface AcademicSession {
  id: string;
  schoolId: string;
  name: string;
  isCurrent: boolean;
}

export interface Term {
  id: string;
  schoolId: string;
  sessionId: string;
  name: string;
  isCurrent: boolean;
  totalSchoolDays: number;
  scoreDeadline: string;
}

export interface TeacherAssignment {
  id: string;
  schoolId: string;
  teacherId: string;
  classId: string;
  arm: string;
  subjectId: string;
}

export type StudentStatus = 'Active' | 'Graduated' | 'Withdrawn' | 'Transferred';

export interface Student {
  id: string;
  schoolId: string;
  admissionNo: string;
  fullName: string;
  gender: 'Female' | 'Male';
  dob: string;
  admissionDate: string;
  classId: string;
  arm: string;
  sessionId: string;
  guardianName: string;
  guardianPhone: string;
  guardianEmail: string;
  emergencyContact: string;
  address: string;
  photoUrl?: string;
  medicalNotes?: string;
  status: StudentStatus;
}

export type SubmissionStatus = 'Draft' | 'Submitted' | 'Returned' | 'Approved';

export interface StudentScoreRow {
  studentId: string;
  scores: Record<string, number>;
  total: number;
  teacherComment: string;
}

export interface ScoreSubmission {
  id: string;
  schoolId: string;
  sessionId: string;
  termId: string;
  classId: string;
  arm: string;
  subjectId: string;
  teacherId: string;
  status: SubmissionStatus;
  submittedAt?: string;
  reviewedAt?: string;
  reviewedBy?: string;
  returnReason?: string;
  rows: StudentScoreRow[];
}

export interface ReportCardSubjectEntry {
  subjectId: string;
  subjectName: string;
  scores: Record<string, number>;
  total: number;
  grade: string;
  remark: string;
  teacherComment: string;
  classAverage: number;
}

export type ReportCardStatus = 'Generated' | 'Approved' | 'Published';

export interface ReportCardVersionSnapshot {
  version: number;
  overallTotal: number;
  overallAverage: number;
  status: ReportCardStatus;
  archivedAt: string;
  reason?: string;
  subjects: ReportCardSubjectEntry[];
}

export interface ReportCard {
  id: string;
  schoolId: string;
  studentId: string;
  sessionId: string;
  termId: string;
  classId: string;
  arm: string;
  status: ReportCardStatus;
  subjects: ReportCardSubjectEntry[];
  overallTotal: number;
  overallAverage: number;
  positionInClass?: number;
  totalStudentsInClass: number;
  attendanceDaysPresent: number;
  attendanceDaysAbsent: number;
  attendanceTotalDays: number;
  classTeacherComment: string;
  principalComment: string;
  generatedAt: string;
  approvedAt?: string;
  approvedBy?: string;
  publishedAt?: string;
  publishedBy?: string;
  version: number;
  gradingScaleSnapshot?: GradeBoundary[];
  assessmentConfigSnapshot?: AssessmentComponent[];
  previousVersions?: ReportCardVersionSnapshot[];
}

export interface EBook {
  id: string;
  schoolId: string | null; // null = central SchoolHub library
  scope: 'Central' | 'School';
  title: string;
  author: string;
  category: 'Nursery' | 'Primary' | 'Junior Secondary' | 'Senior Secondary';
  subject: string;
  classLevel: string;
  topic: string;
  resourceType: 'PDF' | 'EPUB' | 'External Link';
  licenseInfo: string;
  downloadAllowed: boolean;
  coverUrl?: string;
  externalUrl?: string;
  fileName?: string;
  recommendedClassIds?: string[];
  downloadCount?: number;
  archived?: boolean;
  flaggedCopyright?: boolean;
  flagReason?: string;
  summary: string;
  chapters: { title: string; content: string }[];
  uploadedBy: string;
  createdAt: string;
}

export type AttendanceStatus = 'Present' | 'Absent' | 'Late' | 'Excused';

export interface StudentAttendanceRecord {
  id: string;
  schoolId: string;
  studentId: string;
  classId: string;
  arm: string;
  sessionId: string;
  termId: string;
  date: string;
  status: AttendanceStatus;
  note?: string;
  recordedBy: string;
}

export interface StaffAttendanceRecord {
  id: string;
  schoolId: string;
  staffId: string;
  date: string;
  status: AttendanceStatus;
  checkInTime?: string;
  note?: string;
}

export interface CashAccount {
  id: string;
  schoolId: string;
  name: string;
  accountType: 'Bank' | 'Cash';
  bankName?: string;
  accountNumberMasked?: string;
  openingBalanceNgn: number;
}

export interface AccountTransfer {
  id: string;
  schoolId: string;
  date: string;
  fromAccountId: string;
  toAccountId: string;
  amountNgn: number;
  reference: string;
  notes: string;
  recordedBy: string;
}

export interface BankReconciliation {
  id: string;
  schoolId: string;
  cashAccountId: string;
  statementDate: string;
  bankStatementBalanceNgn: number;
  ledgerBalanceNgn: number;
  discrepancyNgn: number;
  status: 'Balanced' | 'Discrepancy';
  notes: string;
  reconciledBy: string;
  reconciledAt: string;
}

export interface FeeStructure {
  id: string;
  schoolId: string;
  name: string;
  classId: string | 'ALL';
  termId: string;
  amountNgn: number;
  optional: boolean;
}

export interface InvoiceItem {
  description: string;
  amountNgn: number;
}

export interface Invoice {
  id: string;
  schoolId: string;
  invoiceNo: string;
  studentId: string;
  termId: string;
  sessionId: string;
  items: InvoiceItem[];
  subtotalNgn: number;
  discountNgn: number;
  totalDueNgn: number;
  amountPaidNgn: number;
  balanceNgn: number;
  status: 'Unpaid' | 'Partial' | 'Paid' | 'Overdue';
  dueDate: string;
  createdAt: string;
}

export type PaymentMethod = 'Bank Transfer' | 'POS' | 'Cash' | 'Paystack' | 'Flutterwave';

export interface PaymentRecord {
  id: string;
  schoolId: string;
  receiptNo: string;
  invoiceId: string;
  studentId: string;
  cashAccountId: string;
  amountNgn: number;
  method: PaymentMethod;
  reference: string;
  date: string;
  recordedBy: string;
  isReversal?: boolean;
  reversedPaymentId?: string;
  reversalReason?: string;
}

export interface IncomeTransaction {
  id: string;
  schoolId: string;
  date: string;
  category: string;
  payer: string;
  amountNgn: number;
  method: PaymentMethod;
  cashAccountId: string;
  reference: string;
  attachmentRef?: string;
  notes: string;
  invoiceId?: string;
  isReversal?: boolean;
  reversedId?: string;
  recordedBy: string;
}

export interface ExpenseTransaction {
  id: string;
  schoolId: string;
  date: string;
  category: string;
  payee: string;
  amountNgn: number;
  method: PaymentMethod;
  cashAccountId: string;
  reference: string;
  attachmentRef?: string;
  description: string;
  approvalStatus: 'Approved' | 'Pending' | 'Reversed';
  isReversal?: boolean;
  reversedId?: string;
  recordedBy: string;
}

export interface NotificationItem {
  id: string;
  schoolId: string | null;
  title: string;
  message: string;
  channel: 'In-App' | 'Email' | 'SMS';
  category: 'Academic' | 'Finance' | 'Administration' | 'Platform';
  createdAt: string;
  readByUserIds: string[];
}

export interface SupportRequest {
  id: string;
  schoolId: string;
  schoolName: string;
  subject: string;
  message?: string;
  priority: 'Normal' | 'High';
  status: 'Open' | 'In Review' | 'Resolved';
  createdBy: string;
  createdAt: string;
}

export interface PlatformAnnouncement {
  id: string;
  title: string;
  message: string;
  targetPlan: 'ALL' | SubscriptionPlan;
  publishedBy: string;
  createdAt: string;
}

export interface SubscriptionPayment {
  id: string;
  schoolId: string;
  plan: SubscriptionPlan;
  billingCycle: 'Monthly' | 'Annual';
  amountNgn: number;
  monthlyEquivalentNgn: number;
  gateway: 'Paystack' | 'Flutterwave' | 'Bank Transfer';
  reference: string;
  receiptNo: string;
  status: 'Paid';
  paidBy: string;
  paidAt: string;
  periodStart: string;
  periodEnd: string;
  customAgreementRef?: string;
}

export interface AuditLog {
  id: string;
  schoolId: string | null;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  targetType: string;
  targetId: string;
  reason?: string;
  beforeSummary?: string;
  afterSummary?: string;
  timestamp: string;
}

export interface DemoAccountSummary {
  id: string;
  schoolId: string | null;
  schoolName: string;
  fullName: string;
  email: string;
  role: UserRole;
  jobTitle: string;
}

export const STANDARD_CLASS_PROGRESSION = [
  'Creche',
  'Nursery 1',
  'Nursery 2',
  'KG 1',
  'KG 2',
  'Primary 1',
  'Primary 2',
  'Primary 3',
  'Primary 4',
  'Primary 5',
  'Primary 6',
  'JSS 1',
  'JSS 2',
  'JSS 3',
  'SSS 1',
  'SSS 2',
  'SSS 3',
] as const;

function normalizeClassKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, '');
}

const CLASS_ORDER_MAP = new Map<string, number>(
  STANDARD_CLASS_PROGRESSION.map((label, idx) => [normalizeClassKey(label), idx])
);

export function getClassProgressionIndex(name: string): number {
  const rank = CLASS_ORDER_MAP.get(normalizeClassKey(name));
  return rank !== undefined ? rank : STANDARD_CLASS_PROGRESSION.length;
}

export function sortSchoolClasses<T extends { name: string }>(classes: T[]): T[] {
  return [...classes].sort((a, b) => {
    const rankA = getClassProgressionIndex(a.name);
    const rankB = getClassProgressionIndex(b.name);
    if (rankA !== rankB) return rankA - rankB;
    return 0;
  });
}

