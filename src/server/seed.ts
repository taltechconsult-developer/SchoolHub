import type {
  AcademicSession,
  AccountTransfer,
  AuditLog,
  BankReconciliation,
  CashAccount,
  CustomRole,
  Department,
  EBook,
  ExpenseTransaction,
  FeeStructure,
  GradeBoundary,
  IncomeTransaction,
  Invoice,
  NotificationItem,
  NotificationPreferences,
  PaymentRecord,
  PlatformAnnouncement,
  ReportCard,
  School,
  SchoolClass,
  SchoolReportTemplate,
  ScoreSubmission,
  StaffAttendanceRecord,
  Student,
  StudentAttendanceRecord,
  Subject,
  SubscriptionPayment,
  SupportRequest,
  TeacherAssignment,
  Term,
} from '../shared/types.ts';
import { getDefaultPermissionsForRole, hashPassword, type StoredUser } from './auth.ts';

export interface SchoolHubDatabase {
  schools: School[];
  users: StoredUser[];
  customRoles: CustomRole[];
  departments: Department[];
  classes: SchoolClass[];
  subjects: Subject[];
  sessions: AcademicSession[];
  terms: Term[];
  teacherAssignments: TeacherAssignment[];
  students: Student[];
  scoreSubmissions: ScoreSubmission[];
  reportCards: ReportCard[];
  books: EBook[];
  bookmarks: Record<string, string[]>; // userId -> bookId[]
  recentBooks: Record<string, string[]>; // userId -> bookId[]
  studentAttendance: StudentAttendanceRecord[];
  staffAttendance: StaffAttendanceRecord[];
  cashAccounts: CashAccount[];
  accountTransfers: AccountTransfer[];
  bankReconciliations: BankReconciliation[];
  feeStructures: FeeStructure[];
  invoices: Invoice[];
  payments: PaymentRecord[];
  incomeTransactions: IncomeTransaction[];
  expenseTransactions: ExpenseTransaction[];
  notifications: NotificationItem[];
  supportRequests: SupportRequest[];
  platformAnnouncements: PlatformAnnouncement[];
  subscriptionPayments: SubscriptionPayment[];
  auditLogs: AuditLog[];
}

export const DEFAULT_ASSESSMENT_CONFIG = [
  { id: 'ca1', name: 'First Test', maxScore: 10 },
  { id: 'ca2', name: 'Second Test', maxScore: 10 },
  { id: 'assignment', name: 'Assignment', maxScore: 10 },
  { id: 'exam', name: 'Examination', maxScore: 70 },
];

export const DEFAULT_GRADE_SCALE: GradeBoundary[] = [
  { id: 'g1', grade: 'A1', minScore: 75, maxScore: 100, remark: 'Excellent' },
  { id: 'g2', grade: 'B2', minScore: 70, maxScore: 74, remark: 'Very Good' },
  { id: 'g3', grade: 'B3', minScore: 65, maxScore: 69, remark: 'Good' },
  { id: 'g4', grade: 'C4', minScore: 60, maxScore: 64, remark: 'Credit' },
  { id: 'g5', grade: 'C5', minScore: 55, maxScore: 59, remark: 'Credit' },
  { id: 'g6', grade: 'C6', minScore: 50, maxScore: 54, remark: 'Credit' },
  { id: 'g7', grade: 'D7', minScore: 45, maxScore: 49, remark: 'Pass' },
  { id: 'g8', grade: 'E8', minScore: 40, maxScore: 44, remark: 'Pass' },
  { id: 'g9', grade: 'F9', minScore: 0, maxScore: 39, remark: 'Needs Improvement' },
];

export const DEFAULT_REPORT_TEMPLATE: SchoolReportTemplate = {
  layout: 'classic',
  accentColor: 'emerald',
  showClassAverage: true,
  showTeacherComments: true,
  showAttendanceSummary: true,
  showGradingKey: true,
  principalTitle: 'Principal',
};

export const DEFAULT_NOTIFICATION_PREFS: NotificationPreferences = {
  emailEnabled: true,
  smsEnabled: true,
  inAppEnabled: true,
  academicEvents: true,
  financeEvents: true,
  adminEvents: true,
};

export const DEFAULT_INCOME_CATEGORIES = [
  'Tuition & School Fees',
  'Admission Fees',
  'Uniform Sales',
  'Book & Lab Fees',
  'Extracurricular Activities',
  'Donations / Grants',
  'Other Income',
];

export const DEFAULT_EXPENSE_CATEGORIES = [
  'Staff Salaries',
  'Electricity & Utilities',
  'Maintenance',
  'Learning Materials',
  'Security & Cleaning',
  'Administrative Costs',
  'Equipment & Furniture',
  'Other Expenses',
];

export function createDefaultCustomRolesForSchool(schoolId: string): CustomRole[] {
  return [
    {
      id: `role_${schoolId}_hod`,
      schoolId,
      name: 'Department Head',
      description: 'Oversees departmental curriculum, reviews submitted scores, and monitors student progress.',
      baseRole: 'school_admin',
      permissions: ['students:read', 'academics:manage', 'scores:submit', 'scores:review', 'elibrary:read', 'elibrary:upload', 'attendance:manage'],
    },
    {
      id: `role_${schoolId}_librarian`,
      schoolId,
      name: 'School Librarian',
      description: 'Curates digital library resources, assigns class reading lists, and assists teachers.',
      baseRole: 'teacher',
      permissions: ['students:read', 'elibrary:read', 'elibrary:upload'],
    },
    {
      id: `role_${schoolId}_registrar`,
      schoolId,
      name: 'Admissions Registrar',
      description: 'Manages admissions, student profiles, class transfers, and attendance records.',
      baseRole: 'school_admin',
      permissions: ['students:read', 'students:write', 'students:medical', 'attendance:manage', 'elibrary:read'],
    },
  ];
}

const STANDARD_CLASS_BLUEPRINT: Array<{
  name: string;
  slug: string;
  departmentName: 'Nursery' | 'Primary' | 'Junior Secondary' | 'Senior Secondary';
  arms: string[];
  capacity: number;
}> = [
  { name: 'Creche', slug: 'creche', departmentName: 'Nursery', arms: ['A'], capacity: 20 },
  { name: 'Nursery 1', slug: 'nur1', departmentName: 'Nursery', arms: ['A'], capacity: 25 },
  { name: 'Nursery 2', slug: 'nur2', departmentName: 'Nursery', arms: ['A'], capacity: 25 },
  { name: 'KG 1', slug: 'kg1', departmentName: 'Nursery', arms: ['A'], capacity: 25 },
  { name: 'KG 2', slug: 'kg2', departmentName: 'Nursery', arms: ['A'], capacity: 25 },
  { name: 'Primary 1', slug: 'pry1', departmentName: 'Primary', arms: ['A'], capacity: 30 },
  { name: 'Primary 2', slug: 'pry2', departmentName: 'Primary', arms: ['A'], capacity: 30 },
  { name: 'Primary 3', slug: 'pry3', departmentName: 'Primary', arms: ['A'], capacity: 30 },
  { name: 'Primary 4', slug: 'pry4', departmentName: 'Primary', arms: ['A'], capacity: 30 },
  { name: 'Primary 5', slug: 'pry5', departmentName: 'Primary', arms: ['A'], capacity: 30 },
  { name: 'Primary 6', slug: 'pry6', departmentName: 'Primary', arms: ['A'], capacity: 30 },
  { name: 'JSS 1', slug: 'jss1', departmentName: 'Junior Secondary', arms: ['A'], capacity: 35 },
  { name: 'JSS 2', slug: 'jss2', departmentName: 'Junior Secondary', arms: ['A'], capacity: 35 },
  { name: 'JSS 3', slug: 'jss3', departmentName: 'Junior Secondary', arms: ['A'], capacity: 35 },
  { name: 'SSS 1', slug: 'sss1', departmentName: 'Senior Secondary', arms: ['Science', 'Arts', 'Commercial'], capacity: 35 },
  { name: 'SSS 2', slug: 'sss2', departmentName: 'Senior Secondary', arms: ['Science', 'Arts', 'Commercial'], capacity: 35 },
  { name: 'SSS 3', slug: 'sss3', departmentName: 'Senior Secondary', arms: ['Science', 'Arts', 'Commercial'], capacity: 35 },
];

const CRECHE_AND_NURSERY_CLASSES = ['Creche', 'Nursery 1', 'Nursery 2', 'KG 1', 'KG 2'];
const NURSERY_KG_ONLY_CLASSES = ['Nursery 1', 'Nursery 2', 'KG 1', 'KG 2'];
const PRIMARY_CLASSES = ['Primary 1', 'Primary 2', 'Primary 3', 'Primary 4', 'Primary 5', 'Primary 6'];
const JSS_CLASSES = ['JSS 1', 'JSS 2', 'JSS 3'];
const SSS_CLASSES = ['SSS 1', 'SSS 2', 'SSS 3'];

const STANDARD_SUBJECT_BLUEPRINT: Array<{
  name: string;
  code: string;
  departmentName: 'Nursery' | 'Primary' | 'Junior Secondary' | 'Senior Secondary';
  compulsory: boolean;
  classNames: string[];
  arms?: string[];
}> = [
  // Creche & Nursery Subjects
  { name: 'Number Work (Early Numeracy)', code: 'NMW', departmentName: 'Nursery', compulsory: true, classNames: CRECHE_AND_NURSERY_CLASSES },
  { name: 'Letter Work & Phonics', code: 'LTW', departmentName: 'Nursery', compulsory: true, classNames: CRECHE_AND_NURSERY_CLASSES },
  { name: 'Rhymes, Songs & Storytelling', code: 'RHY', departmentName: 'Nursery', compulsory: true, classNames: CRECHE_AND_NURSERY_CLASSES },
  { name: 'Colouring & Creative Play', code: 'CCP', departmentName: 'Nursery', compulsory: true, classNames: CRECHE_AND_NURSERY_CLASSES },
  { name: 'Health Habits & Hygiene', code: 'HLH', departmentName: 'Nursery', compulsory: true, classNames: CRECHE_AND_NURSERY_CLASSES },
  { name: 'Social Habits & Manners', code: 'SOH', departmentName: 'Nursery', compulsory: true, classNames: CRECHE_AND_NURSERY_CLASSES },
  { name: 'Basic Science & Discovery', code: 'BSD', departmentName: 'Nursery', compulsory: true, classNames: NURSERY_KG_ONLY_CLASSES },
  { name: 'Handwriting & Motor Skills', code: 'HWT', departmentName: 'Nursery', compulsory: true, classNames: NURSERY_KG_ONLY_CLASSES },

  // Shared Core Subjects across Primary, JSS & SSS
  { name: 'Mathematics', code: 'MTH', departmentName: 'Senior Secondary', compulsory: true, classNames: [...PRIMARY_CLASSES, ...JSS_CLASSES, ...SSS_CLASSES] },
  { name: 'English Language', code: 'ENG', departmentName: 'Junior Secondary', compulsory: true, classNames: [...PRIMARY_CLASSES, ...JSS_CLASSES, ...SSS_CLASSES] },
  { name: 'Civic Education', code: 'CVC', departmentName: 'Junior Secondary', compulsory: true, classNames: [...PRIMARY_CLASSES, ...JSS_CLASSES, ...SSS_CLASSES] },
  { name: 'Computer Studies / ICT', code: 'ICT', departmentName: 'Junior Secondary', compulsory: true, classNames: [...PRIMARY_CLASSES, ...JSS_CLASSES, ...SSS_CLASSES] },

  // Primary & Junior Secondary Subjects
  { name: 'Basic Science', code: 'BSC', departmentName: 'Junior Secondary', compulsory: true, classNames: [...PRIMARY_CLASSES, ...JSS_CLASSES] },
  { name: 'Social Studies', code: 'SOS', departmentName: 'Primary', compulsory: true, classNames: [...PRIMARY_CLASSES, ...JSS_CLASSES] },
  { name: 'Agricultural Science', code: 'AGR', departmentName: 'Primary', compulsory: false, classNames: [...PRIMARY_CLASSES, ...JSS_CLASSES, ...SSS_CLASSES] },
  { name: 'Cultural & Creative Arts', code: 'CCA', departmentName: 'Primary', compulsory: true, classNames: [...PRIMARY_CLASSES, ...JSS_CLASSES] },
  { name: 'Home Economics', code: 'HEC', departmentName: 'Primary', compulsory: false, classNames: [...PRIMARY_CLASSES, ...JSS_CLASSES] },
  { name: 'Quantitative Reasoning', code: 'QNR', departmentName: 'Primary', compulsory: true, classNames: PRIMARY_CLASSES },
  { name: 'Verbal Reasoning', code: 'VBR', departmentName: 'Primary', compulsory: true, classNames: PRIMARY_CLASSES },
  { name: 'Religious & National Values', code: 'RNV', departmentName: 'Primary', compulsory: true, classNames: PRIMARY_CLASSES },

  // JSS-Specific Subjects
  { name: 'Basic Technology', code: 'BTC', departmentName: 'Junior Secondary', compulsory: true, classNames: JSS_CLASSES },
  { name: 'Business Studies', code: 'BUS', departmentName: 'Junior Secondary', compulsory: true, classNames: JSS_CLASSES },
  { name: 'Physical & Health Education', code: 'PHE', departmentName: 'Junior Secondary', compulsory: true, classNames: JSS_CLASSES },
  { name: 'French Language', code: 'FRE', departmentName: 'Junior Secondary', compulsory: false, classNames: JSS_CLASSES },

  // Senior Secondary — Science Arm
  { name: 'Physics', code: 'PHY', departmentName: 'Senior Secondary', compulsory: false, classNames: SSS_CLASSES, arms: ['Science'] },
  { name: 'Chemistry', code: 'CHM', departmentName: 'Senior Secondary', compulsory: false, classNames: SSS_CLASSES, arms: ['Science'] },
  { name: 'Biology', code: 'BIO', departmentName: 'Senior Secondary', compulsory: false, classNames: SSS_CLASSES, arms: ['Science'] },
  { name: 'Further Mathematics', code: 'FMT', departmentName: 'Senior Secondary', compulsory: false, classNames: SSS_CLASSES, arms: ['Science'] },

  // Senior Secondary — Arts Arm
  { name: 'Literature in English', code: 'LIT', departmentName: 'Senior Secondary', compulsory: false, classNames: SSS_CLASSES, arms: ['Arts'] },
  { name: 'Government', code: 'GOV', departmentName: 'Senior Secondary', compulsory: false, classNames: SSS_CLASSES, arms: ['Arts', 'Commercial'] },
  { name: 'History', code: 'HIS', departmentName: 'Senior Secondary', compulsory: false, classNames: SSS_CLASSES, arms: ['Arts'] },
  { name: 'Christian Religious Studies', code: 'CRS', departmentName: 'Senior Secondary', compulsory: false, classNames: SSS_CLASSES, arms: ['Arts'] },
  { name: 'Visual Arts', code: 'VSA', departmentName: 'Senior Secondary', compulsory: false, classNames: SSS_CLASSES, arms: ['Arts'] },

  // Senior Secondary — Commercial Arm
  { name: 'Financial Accounting', code: 'ACC', departmentName: 'Senior Secondary', compulsory: false, classNames: SSS_CLASSES, arms: ['Commercial'] },
  { name: 'Commerce', code: 'COM', departmentName: 'Senior Secondary', compulsory: false, classNames: SSS_CLASSES, arms: ['Commercial'] },
  { name: 'Economics', code: 'ECN', departmentName: 'Senior Secondary', compulsory: false, classNames: SSS_CLASSES, arms: ['Commercial', 'Arts', 'Science'] },
  { name: 'Marketing', code: 'MKT', departmentName: 'Senior Secondary', compulsory: false, classNames: SSS_CLASSES, arms: ['Commercial'] },
  { name: 'Office Practice & Bookkeeping', code: 'BKP', departmentName: 'Senior Secondary', compulsory: false, classNames: SSS_CLASSES, arms: ['Commercial'] },
];

export function ensureStandardClassesForSchool(
  db: SchoolHubDatabase,
  schoolId: string,
  defaultTeacherId?: string
): boolean {
  let changed = false;
  const schoolDepartments = db.departments.filter((d) => d.schoolId === schoolId);
  const findOrCreateDepartment = (depName: 'Nursery' | 'Primary' | 'Junior Secondary' | 'Senior Secondary') => {
    const existing = schoolDepartments.find(
      (d) => d.name.trim().toLowerCase() === depName.toLowerCase()
    );
    if (existing) return existing.id;

    const slugMap: Record<typeof depName, string> = {
      Nursery: 'nur',
      Primary: 'pry',
      'Junior Secondary': 'jss',
      'Senior Secondary': 'sss',
    };
    const depId = `dep_${schoolId}_${slugMap[depName]}`;
    const newDep: Department = {
      id: db.departments.some((d) => d.id === depId) ? `${depId}_${Date.now()}` : depId,
      schoolId,
      name: depName,
      headStaffId: defaultTeacherId,
    };
    db.departments.push(newDep);
    schoolDepartments.push(newDep);
    changed = true;
    return newDep.id;
  };

  const existingSchoolClasses = db.classes.filter((c) => c.schoolId === schoolId);
  const existingByKey = new Map(
    existingSchoolClasses.map((c) => [c.name.trim().toLowerCase().replace(/\s+/g, ''), c])
  );

  for (const tpl of STANDARD_CLASS_BLUEPRINT) {
    const key = tpl.name.trim().toLowerCase().replace(/\s+/g, '');
    const existingCls = existingByKey.get(key);
    if (existingCls) {
      for (const requiredArm of tpl.arms) {
        if (!existingCls.arms.includes(requiredArm)) {
          existingCls.arms.push(requiredArm);
          changed = true;
        }
      }
      continue;
    }

    const depId = findOrCreateDepartment(tpl.departmentName);
    const baseId = `cls_${schoolId}_${tpl.slug}`;
    const clsId = db.classes.some((c) => c.id === baseId) ? `${baseId}_${Date.now()}` : baseId;
    const created: SchoolClass = {
      id: clsId,
      schoolId,
      name: tpl.name,
      departmentId: depId,
      arms: [...tpl.arms],
      capacity: tpl.capacity,
      classTeacherId: defaultTeacherId,
    };
    db.classes.push(created);
    existingByKey.set(key, created);
    changed = true;
  }

  return changed;
}

export function ensureStandardSubjectsForSchool(
  db: SchoolHubDatabase,
  schoolId: string
): boolean {
  let changed = false;
  const schoolClasses = db.classes.filter((c) => c.schoolId === schoolId && !c.archived);
  const classIdByKey = new Map(
    schoolClasses.map((c) => [c.name.trim().toLowerCase().replace(/\s+/g, ''), c.id])
  );
  const schoolDepartments = db.departments.filter((d) => d.schoolId === schoolId);
  const depIdByName = new Map(
    schoolDepartments.map((d) => [d.name.trim().toLowerCase(), d.id])
  );
  const fallbackDepId = schoolDepartments[0]?.id || '';
  const schoolSubjects = db.subjects.filter((s) => s.schoolId === schoolId);

  for (const tpl of STANDARD_SUBJECT_BLUEPRINT) {
    const targetClassIds = tpl.classNames
      .map((name) => classIdByKey.get(name.trim().toLowerCase().replace(/\s+/g, '')))
      .filter((id): id is string => Boolean(id));
    if (targetClassIds.length === 0) continue;

    const existing = schoolSubjects.find(
      (s) =>
        s.name.trim().toLowerCase() === tpl.name.toLowerCase() ||
        s.code.trim().toUpperCase() === tpl.code.toUpperCase()
    );

    if (existing) {
      for (const cid of targetClassIds) {
        if (!existing.classIds.includes(cid)) {
          existing.classIds.push(cid);
          changed = true;
        }
      }
      if (tpl.arms && tpl.arms.length > 0 && (!existing.arms || existing.arms.length === 0)) {
        const sssIdSet = new Set(
          SSS_CLASSES.map((n) => classIdByKey.get(n.toLowerCase().replace(/\s+/g, ''))).filter(Boolean)
        );
        if (existing.classIds.every((id) => sssIdSet.has(id))) {
          existing.arms = [...tpl.arms];
          changed = true;
        }
      }
      continue;
    }

    const depId = depIdByName.get(tpl.departmentName.toLowerCase()) || fallbackDepId;
    const baseSubId = `sub_${schoolId}_${tpl.code.toLowerCase()}`;
    const subId = db.subjects.some((s) => s.id === baseSubId)
      ? `${baseSubId}_${Date.now()}_${Math.floor(Math.random() * 1000)}`
      : baseSubId;
    const created: Subject = {
      id: subId,
      schoolId,
      name: tpl.name,
      code: tpl.code,
      departmentId: depId,
      compulsory: tpl.compulsory,
      classIds: targetClassIds,
      ...(tpl.arms ? { arms: [...tpl.arms] } : {}),
    };
    db.subjects.push(created);
    schoolSubjects.push(created);
    changed = true;
  }

  return changed;
}

export function createInitialDatabase(): SchoolHubDatabase {
  const demoCreds = () => hashPassword('PilotDemo#2026');

  const schools: School[] = [
    {
      id: 'sch_oakridge',
      name: 'Oakridge Royal Academy',
      code: 'ORA',
      schoolType: 'Nursery, Primary & Secondary',
      email: 'admin@oakridgeroyal.edu.ng',
      phone: '+234 803 412 8890',
      address: '14 Admiralty Way, Lekki Phase 1',
      state: 'Lagos',
      lga: 'Eti-Osa',
      website: 'https://oakridgeroyal.edu.ng',
      ownerName: 'Dr. Adewale Ogunleye',
      motto: 'Character, Diligence & Scholarship',
      subscriptionPlan: 'Professional',
      monthlyPriceNgn: 35000,
      renewalDate: '2027-01-15',
      verificationStatus: 'Verified',
      status: 'Active',
      createdAt: '2026-01-10T09:00:00.000Z',
      assessmentConfig: DEFAULT_ASSESSMENT_CONFIG,
      gradeScale: DEFAULT_GRADE_SCALE,
      showClassPosition: true,
      reportFooterNote: 'Next term resumes Monday, 11 January 2027. Fees are payable prior to resumption.',
    },
    {
      id: 'sch_crescent',
      name: 'Crescent Heights College',
      code: 'CHC',
      schoolType: 'Secondary (JSS 1 - SSS 3)',
      email: 'office@crescentheights.edu.ng',
      phone: '+234 809 771 2044',
      address: '28 Aminu Kano Crescent, Wuse II',
      state: 'FCT Abuja',
      lga: 'AMAC',
      website: 'https://crescentheights.edu.ng',
      ownerName: 'Mallam Ibrahim Danjuma',
      motto: 'Knowledge Illuminates',
      subscriptionPlan: 'Starter',
      monthlyPriceNgn: 15000,
      renewalDate: '2027-01-22',
      verificationStatus: 'Verified',
      status: 'Active',
      createdAt: '2026-02-18T11:30:00.000Z',
      assessmentConfig: DEFAULT_ASSESSMENT_CONFIG,
      gradeScale: DEFAULT_GRADE_SCALE,
      showClassPosition: false,
      reportFooterNote: 'Official academic record issued by Crescent Heights College Management.',
    },
    {
      id: 'sch_emerald',
      name: 'Emerald Crest Montessori',
      code: 'ECM',
      schoolType: 'Nursery & Primary',
      email: 'hello@emeraldcrest.ng',
      phone: '+234 805 339 1120',
      address: '7 Awolowo Avenue, Bodija',
      state: 'Oyo',
      lga: 'Ibadan North',
      ownerName: 'Mrs. Folake Adeyemi',
      motto: 'Nurturing Curious Minds',
      subscriptionPlan: 'Professional',
      monthlyPriceNgn: 35000,
      renewalDate: '2027-02-01',
      verificationStatus: 'Pending',
      status: 'Active',
      createdAt: '2026-12-03T14:20:00.000Z',
      assessmentConfig: DEFAULT_ASSESSMENT_CONFIG,
      gradeScale: DEFAULT_GRADE_SCALE,
      showClassPosition: false,
      reportFooterNote: 'Prepared by Emerald Crest Montessori.',
    },
  ];

  const users: StoredUser[] = [
    {
      id: 'usr_super',
      schoolId: null,
      fullName: 'Chukwuma Nwosu',
      email: 'superadmin@schoolhub.ng',
      phone: '+234 802 100 0001',
      role: 'super_admin',
      jobTitle: 'Platform Owner',
      staffCode: 'SH-PLATFORM-01',
      permissions: getDefaultPermissionsForRole('super_admin'),
      assignedClassIds: [],
      assignedSubjectIds: [],
      status: 'Active',
      isDemoAccount: true,
      passwordHash: demoCreds().hash,
      passwordSalt: demoCreds().salt,
    },
    {
      id: 'usr_ora_principal',
      schoolId: 'sch_oakridge',
      fullName: 'Dr. Adewale Ogunleye',
      email: 'principal@oakridgeroyal.edu.ng',
      phone: '+234 803 412 8891',
      role: 'principal',
      jobTitle: 'School Owner & Principal',
      staffCode: 'ORA-STF-001',
      departmentName: 'Management',
      permissions: getDefaultPermissionsForRole('principal'),
      assignedClassIds: [],
      assignedSubjectIds: [],
      status: 'Active',
      isDemoAccount: true,
      passwordHash: demoCreds().hash,
      passwordSalt: demoCreds().salt,
    },
    {
      id: 'usr_ora_admin',
      schoolId: 'sch_oakridge',
      fullName: 'Mrs. Chidinma Okafor',
      email: 'registrar@oakridgeroyal.edu.ng',
      phone: '+234 803 558 1902',
      role: 'school_admin',
      jobTitle: 'Vice Principal (Academics)',
      staffCode: 'ORA-STF-002',
      departmentName: 'Academics',
      permissions: getDefaultPermissionsForRole('school_admin'),
      assignedClassIds: [],
      assignedSubjectIds: [],
      status: 'Active',
      isDemoAccount: true,
      passwordHash: demoCreds().hash,
      passwordSalt: demoCreds().salt,
    },
    {
      id: 'usr_ora_teacher1',
      schoolId: 'sch_oakridge',
      fullName: 'Mr. Tunde Balogun',
      email: 't.balogun@oakridgeroyal.edu.ng',
      phone: '+234 806 221 4401',
      role: 'teacher',
      jobTitle: 'Senior Mathematics & Physics Teacher',
      staffCode: 'ORA-STF-004',
      departmentName: 'Senior Secondary',
      permissions: getDefaultPermissionsForRole('teacher'),
      assignedClassIds: ['cls_ora_jss1', 'cls_ora_sss1'],
      assignedSubjectIds: ['sub_ora_math', 'sub_ora_phy'],
      status: 'Active',
      isDemoAccount: true,
      passwordHash: demoCreds().hash,
      passwordSalt: demoCreds().salt,
    },
    {
      id: 'usr_ora_teacher2',
      schoolId: 'sch_oakridge',
      fullName: 'Mrs. Zainab Musa',
      email: 'z.musa@oakridgeroyal.edu.ng',
      phone: '+234 805 991 3380',
      role: 'teacher',
      jobTitle: 'English Language & Civic Teacher',
      staffCode: 'ORA-STF-005',
      departmentName: 'Junior Secondary',
      permissions: getDefaultPermissionsForRole('teacher'),
      assignedClassIds: ['cls_ora_jss1', 'cls_ora_pry5'],
      assignedSubjectIds: ['sub_ora_eng', 'sub_ora_civic'],
      status: 'Active',
      isDemoAccount: true,
      passwordHash: demoCreds().hash,
      passwordSalt: demoCreds().salt,
    },
    {
      id: 'usr_ora_bursar',
      schoolId: 'sch_oakridge',
      fullName: 'Mr. Babatunde Fashola',
      email: 'bursar@oakridgeroyal.edu.ng',
      phone: '+234 803 771 9920',
      role: 'bursar',
      jobTitle: 'Chief Bursar & Accountant',
      staffCode: 'ORA-STF-003',
      departmentName: 'Finance & Accounts',
      permissions: getDefaultPermissionsForRole('bursar'),
      assignedClassIds: [],
      assignedSubjectIds: [],
      status: 'Active',
      isDemoAccount: true,
      passwordHash: demoCreds().hash,
      passwordSalt: demoCreds().salt,
    },
    {
      id: 'usr_chc_principal',
      schoolId: 'sch_crescent',
      fullName: 'Mallam Ibrahim Danjuma',
      email: 'principal@crescentheights.edu.ng',
      phone: '+234 809 771 2045',
      role: 'principal',
      jobTitle: 'Principal',
      staffCode: 'CHC-STF-001',
      departmentName: 'Management',
      permissions: getDefaultPermissionsForRole('principal'),
      assignedClassIds: [],
      assignedSubjectIds: [],
      status: 'Active',
      isDemoAccount: true,
      passwordHash: demoCreds().hash,
      passwordSalt: demoCreds().salt,
    },
  ];

  const departments: Department[] = [
    { id: 'dep_ora_nur', schoolId: 'sch_oakridge', name: 'Nursery', headStaffId: 'usr_ora_admin' },
    { id: 'dep_ora_pry', schoolId: 'sch_oakridge', name: 'Primary', headStaffId: 'usr_ora_teacher2' },
    { id: 'dep_ora_jss', schoolId: 'sch_oakridge', name: 'Junior Secondary', headStaffId: 'usr_ora_teacher2' },
    { id: 'dep_ora_sss', schoolId: 'sch_oakridge', name: 'Senior Secondary', headStaffId: 'usr_ora_teacher1' },
    { id: 'dep_chc_jss', schoolId: 'sch_crescent', name: 'Junior Secondary', headStaffId: 'usr_chc_principal' },
    { id: 'dep_chc_sss', schoolId: 'sch_crescent', name: 'Senior Secondary', headStaffId: 'usr_chc_principal' },
  ];

  const classes: SchoolClass[] = [
    { id: 'cls_ora_kg1', schoolId: 'sch_oakridge', name: 'KG 1', departmentId: 'dep_ora_nur', arms: ['Gold'], capacity: 25 },
    { id: 'cls_ora_pry5', schoolId: 'sch_oakridge', name: 'Primary 5', departmentId: 'dep_ora_pry', arms: ['A', 'B'], capacity: 30, classTeacherId: 'usr_ora_teacher2' },
    { id: 'cls_ora_jss1', schoolId: 'sch_oakridge', name: 'JSS 1', departmentId: 'dep_ora_jss', arms: ['A', 'B'], capacity: 35, classTeacherId: 'usr_ora_teacher1' },
    { id: 'cls_ora_sss1', schoolId: 'sch_oakridge', name: 'SSS 1', departmentId: 'dep_ora_sss', arms: ['Science', 'Arts', 'Commercial'], capacity: 35, classTeacherId: 'usr_ora_teacher1' },
    { id: 'cls_chc_jss1', schoolId: 'sch_crescent', name: 'JSS 1', departmentId: 'dep_chc_jss', arms: ['Crescent'], capacity: 35, classTeacherId: 'usr_chc_principal' },
    { id: 'cls_chc_sss1', schoolId: 'sch_crescent', name: 'SSS 1', departmentId: 'dep_chc_sss', arms: ['Science', 'Arts', 'Commercial'], capacity: 30, classTeacherId: 'usr_chc_principal' },
  ];

  const subjects: Subject[] = [
    { id: 'sub_ora_math', schoolId: 'sch_oakridge', name: 'Mathematics', code: 'MTH', departmentId: 'dep_ora_sss', compulsory: true, classIds: ['cls_ora_pry5', 'cls_ora_jss1', 'cls_ora_sss1'] },
    { id: 'sub_ora_eng', schoolId: 'sch_oakridge', name: 'English Language', code: 'ENG', departmentId: 'dep_ora_jss', compulsory: true, classIds: ['cls_ora_pry5', 'cls_ora_jss1', 'cls_ora_sss1'] },
    { id: 'sub_ora_phy', schoolId: 'sch_oakridge', name: 'Physics', code: 'PHY', departmentId: 'dep_ora_sss', compulsory: false, classIds: ['cls_ora_sss1'] },
    { id: 'sub_ora_civic', schoolId: 'sch_oakridge', name: 'Civic Education', code: 'CVC', departmentId: 'dep_ora_jss', compulsory: true, classIds: ['cls_ora_jss1', 'cls_ora_sss1'] },
    { id: 'sub_ora_bsc', schoolId: 'sch_oakridge', name: 'Basic Science', code: 'BSC', departmentId: 'dep_ora_jss', compulsory: true, classIds: ['cls_ora_pry5', 'cls_ora_jss1'] },
    { id: 'sub_chc_math', schoolId: 'sch_crescent', name: 'Mathematics', code: 'MTH', departmentId: 'dep_chc_jss', compulsory: true, classIds: ['cls_chc_jss1', 'cls_chc_sss1'] },
    { id: 'sub_chc_eng', schoolId: 'sch_crescent', name: 'English Language', code: 'ENG', departmentId: 'dep_chc_jss', compulsory: true, classIds: ['cls_chc_jss1', 'cls_chc_sss1'] },
  ];

  const sessions: AcademicSession[] = [
    { id: 'ses_ora_26', schoolId: 'sch_oakridge', name: '2026/2027', isCurrent: true },
    { id: 'ses_ora_25', schoolId: 'sch_oakridge', name: '2025/2026', isCurrent: false },
    { id: 'ses_chc_26', schoolId: 'sch_crescent', name: '2026/2027', isCurrent: true },
  ];

  const terms: Term[] = [
    { id: 'trm_ora_26_1', schoolId: 'sch_oakridge', sessionId: 'ses_ora_26', name: 'First Term', isCurrent: true, totalSchoolDays: 64, scoreDeadline: '2026-12-14' },
    { id: 'trm_ora_26_2', schoolId: 'sch_oakridge', sessionId: 'ses_ora_26', name: 'Second Term', isCurrent: false, totalSchoolDays: 60, scoreDeadline: '2027-04-02' },
    { id: 'trm_chc_26_1', schoolId: 'sch_crescent', sessionId: 'ses_chc_26', name: 'First Term', isCurrent: true, totalSchoolDays: 62, scoreDeadline: '2026-12-16' },
  ];

  const teacherAssignments: TeacherAssignment[] = [
    { id: 'ta_1', schoolId: 'sch_oakridge', teacherId: 'usr_ora_teacher1', classId: 'cls_ora_jss1', arm: 'A', subjectId: 'sub_ora_math' },
    { id: 'ta_2', schoolId: 'sch_oakridge', teacherId: 'usr_ora_teacher1', classId: 'cls_ora_sss1', arm: 'Science', subjectId: 'sub_ora_math' },
    { id: 'ta_3', schoolId: 'sch_oakridge', teacherId: 'usr_ora_teacher1', classId: 'cls_ora_sss1', arm: 'Science', subjectId: 'sub_ora_phy' },
    { id: 'ta_4', schoolId: 'sch_oakridge', teacherId: 'usr_ora_teacher2', classId: 'cls_ora_jss1', arm: 'A', subjectId: 'sub_ora_eng' },
    { id: 'ta_5', schoolId: 'sch_oakridge', teacherId: 'usr_ora_teacher2', classId: 'cls_ora_jss1', arm: 'A', subjectId: 'sub_ora_civic' },
    { id: 'ta_6', schoolId: 'sch_oakridge', teacherId: 'usr_ora_teacher2', classId: 'cls_ora_pry5', arm: 'A', subjectId: 'sub_ora_eng' },
  ];

  const students: Student[] = [
    {
      id: 'stu_ora_1', schoolId: 'sch_oakridge', admissionNo: 'ORA/2026/0101', fullName: 'Adaeze Chukwuemeka',
      gender: 'Female', dob: '2014-04-12', admissionDate: '2026-09-07', classId: 'cls_ora_jss1', arm: 'A', sessionId: 'ses_ora_26',
      guardianName: 'Engr. Emeka Chukwuemeka', guardianPhone: '+234 803 201 9912', guardianEmail: 'emeka.c@example.ng',
      emergencyContact: '+234 803 201 9913', address: '19 Chevron Drive, Lekki, Lagos', medicalNotes: 'Mild peanut allergy; inhaler kept with clinic', status: 'Active',
    },
    {
      id: 'stu_ora_2', schoolId: 'sch_oakridge', admissionNo: 'ORA/2026/0102', fullName: 'Oluwatobi Adeyemi',
      gender: 'Male', dob: '2014-08-23', admissionDate: '2026-09-07', classId: 'cls_ora_jss1', arm: 'A', sessionId: 'ses_ora_26',
      guardianName: 'Mrs. Funke Adeyemi', guardianPhone: '+234 802 440 7721', guardianEmail: 'funke.a@example.ng',
      emergencyContact: '+234 802 440 7722', address: '8 Ikate Elegushi, Lekki, Lagos', status: 'Active',
    },
    {
      id: 'stu_ora_3', schoolId: 'sch_oakridge', admissionNo: 'ORA/2026/0103', fullName: 'Khadijah Abdullahi',
      gender: 'Female', dob: '2014-01-17', admissionDate: '2026-09-07', classId: 'cls_ora_jss1', arm: 'A', sessionId: 'ses_ora_26',
      guardianName: 'Alhaji Musa Abdullahi', guardianPhone: '+234 809 118 5520', guardianEmail: 'musa.abd@example.ng',
      emergencyContact: '+234 809 118 5521', address: '22 Bourdillon Road, Ikoyi, Lagos', status: 'Active',
    },
    {
      id: 'stu_ora_4', schoolId: 'sch_oakridge', admissionNo: 'ORA/2026/0104', fullName: 'Chisom Nwachukwu',
      gender: 'Female', dob: '2014-11-03', admissionDate: '2026-09-07', classId: 'cls_ora_jss1', arm: 'A', sessionId: 'ses_ora_26',
      guardianName: 'Dr. Ngozi Nwachukwu', guardianPhone: '+234 803 884 3190', guardianEmail: 'ngozi.n@example.ng',
      emergencyContact: '+234 803 884 3191', address: '42 Adeola Odeku, Victoria Island, Lagos', status: 'Active',
    },
    {
      id: 'stu_ora_5', schoolId: 'sch_oakridge', admissionNo: 'ORA/2024/0042', fullName: 'Damilola Ogundipe',
      gender: 'Male', dob: '2011-06-19', admissionDate: '2024-09-09', classId: 'cls_ora_sss1', arm: 'Science', sessionId: 'ses_ora_26',
      guardianName: 'Mr. Segun Ogundipe', guardianPhone: '+234 805 310 6624', guardianEmail: 'segun.og@example.ng',
      emergencyContact: '+234 805 310 6625', address: '11 Banana Island Road, Ikoyi, Lagos', status: 'Active',
    },
    {
      id: 'stu_ora_6', schoolId: 'sch_oakridge', admissionNo: 'ORA/2024/0043', fullName: 'Amara Eze',
      gender: 'Female', dob: '2011-02-28', admissionDate: '2024-09-09', classId: 'cls_ora_sss1', arm: 'Science', sessionId: 'ses_ora_26',
      guardianName: 'Mrs. Uche Eze', guardianPhone: '+234 803 912 0041', guardianEmail: 'uche.eze@example.ng',
      emergencyContact: '+234 803 912 0042', address: '3 Freedom Way, Lekki Phase 1, Lagos', status: 'Active',
    },
    {
      id: 'stu_ora_7', schoolId: 'sch_oakridge', admissionNo: 'ORA/2025/0077', fullName: 'Oreoluwa Banjo',
      gender: 'Female', dob: '2016-09-05', admissionDate: '2025-09-08', classId: 'cls_ora_pry5', arm: 'A', sessionId: 'ses_ora_26',
      guardianName: 'Mr. Kunle Banjo', guardianPhone: '+234 802 770 4123', guardianEmail: 'kunle.b@example.ng',
      emergencyContact: '+234 802 770 4124', address: '16 Oniru Estate, Victoria Island, Lagos', status: 'Active',
    },
    {
      id: 'stu_ora_8', schoolId: 'sch_oakridge', admissionNo: 'ORA/2026/0118', fullName: 'Zara Williams',
      gender: 'Female', dob: '2021-03-14', admissionDate: '2026-09-07', classId: 'cls_ora_kg1', arm: 'Gold', sessionId: 'ses_ora_26',
      guardianName: 'Mrs. Lola Williams', guardianPhone: '+234 803 662 1809', guardianEmail: 'lola.w@example.ng',
      emergencyContact: '+234 803 662 1810', address: '5 Gerald Road, Ikoyi, Lagos', status: 'Active',
    },
    // Isolated tenant 2 students (Crescent Heights College, Abuja)
    {
      id: 'stu_chc_1', schoolId: 'sch_crescent', admissionNo: 'CHC/2026/0011', fullName: 'Sadiq Bello',
      gender: 'Male', dob: '2014-05-10', admissionDate: '2026-09-07', classId: 'cls_chc_jss1', arm: 'Crescent', sessionId: 'ses_chc_26',
      guardianName: 'Alhaji Yusuf Bello', guardianPhone: '+234 809 331 0901', guardianEmail: 'ybello@example.ng',
      emergencyContact: '+234 809 331 0902', address: '12 Maitama District, Abuja', status: 'Active',
    },
    {
      id: 'stu_chc_2', schoolId: 'sch_crescent', admissionNo: 'CHC/2026/0012', fullName: 'Fatima Usman',
      gender: 'Female', dob: '2011-09-21', admissionDate: '2026-09-07', classId: 'cls_chc_sss1', arm: 'Science', sessionId: 'ses_chc_26',
      guardianName: 'Dr. Amina Usman', guardianPhone: '+234 803 442 1801', guardianEmail: 'ausman@example.ng',
      emergencyContact: '+234 803 442 1802', address: '44 Gwarinpa Estate, Abuja', status: 'Active',
    },
  ];

  const scoreSubmissions: ScoreSubmission[] = [
    {
      id: 'subm_ora_jss1_math',
      schoolId: 'sch_oakridge',
      sessionId: 'ses_ora_26',
      termId: 'trm_ora_26_1',
      classId: 'cls_ora_jss1',
      arm: 'A',
      subjectId: 'sub_ora_math',
      teacherId: 'usr_ora_teacher1',
      status: 'Approved',
      submittedAt: '2026-12-02T10:15:00.000Z',
      reviewedAt: '2026-12-03T14:20:00.000Z',
      reviewedBy: 'usr_ora_admin',
      rows: [
        { studentId: 'stu_ora_1', scores: { ca1: 9, ca2: 9, assignment: 10, exam: 62 }, total: 90, teacherComment: 'Exceptional analytical accuracy.' },
        { studentId: 'stu_ora_2', scores: { ca1: 8, ca2: 7, assignment: 9, exam: 52 }, total: 76, teacherComment: 'Consistent effort in algebra.' },
        { studentId: 'stu_ora_3', scores: { ca1: 9, ca2: 8, assignment: 9, exam: 57 }, total: 83, teacherComment: 'Strong problem-solving grasp.' },
        { studentId: 'stu_ora_4', scores: { ca1: 7, ca2: 7, assignment: 8, exam: 44 }, total: 66, teacherComment: 'Good progress; practice word problems.' },
      ],
    },
    {
      id: 'subm_ora_jss1_eng',
      schoolId: 'sch_oakridge',
      sessionId: 'ses_ora_26',
      termId: 'trm_ora_26_1',
      classId: 'cls_ora_jss1',
      arm: 'A',
      subjectId: 'sub_ora_eng',
      teacherId: 'usr_ora_teacher2',
      status: 'Approved',
      submittedAt: '2026-12-02T11:30:00.000Z',
      reviewedAt: '2026-12-03T14:35:00.000Z',
      reviewedBy: 'usr_ora_admin',
      rows: [
        { studentId: 'stu_ora_1', scores: { ca1: 9, ca2: 9, assignment: 9, exam: 59 }, total: 86, teacherComment: 'Articulate essay composition.' },
        { studentId: 'stu_ora_2', scores: { ca1: 7, ca2: 8, assignment: 8, exam: 48 }, total: 71, teacherComment: 'Very good comprehension skills.' },
        { studentId: 'stu_ora_3', scores: { ca1: 10, ca2: 9, assignment: 9, exam: 60 }, total: 88, teacherComment: 'Outstanding vocabulary and grammar.' },
        { studentId: 'stu_ora_4', scores: { ca1: 8, ca2: 8, assignment: 8, exam: 51 }, total: 75, teacherComment: 'Commendable oral fluency.' },
      ],
    },
    {
      id: 'subm_ora_jss1_civic',
      schoolId: 'sch_oakridge',
      sessionId: 'ses_ora_26',
      termId: 'trm_ora_26_1',
      classId: 'cls_ora_jss1',
      arm: 'A',
      subjectId: 'sub_ora_civic',
      teacherId: 'usr_ora_teacher2',
      status: 'Submitted',
      submittedAt: '2026-12-06T16:10:00.000Z',
      rows: [
        { studentId: 'stu_ora_1', scores: { ca1: 9, ca2: 10, assignment: 9, exam: 61 }, total: 89, teacherComment: 'Active in civic debates.' },
        { studentId: 'stu_ora_2', scores: { ca1: 8, ca2: 8, assignment: 9, exam: 54 }, total: 79, teacherComment: 'Thoughtful citizenship reflections.' },
        { studentId: 'stu_ora_3', scores: { ca1: 9, ca2: 9, assignment: 9, exam: 58 }, total: 85, teacherComment: 'Well-organized project work.' },
        { studentId: 'stu_ora_4', scores: { ca1: 8, ca2: 7, assignment: 8, exam: 49 }, total: 72, teacherComment: 'Good participation.' },
      ],
    },
    {
      id: 'subm_ora_sss1_phy',
      schoolId: 'sch_oakridge',
      sessionId: 'ses_ora_26',
      termId: 'trm_ora_26_1',
      classId: 'cls_ora_sss1',
      arm: 'Science',
      subjectId: 'sub_ora_phy',
      teacherId: 'usr_ora_teacher1',
      status: 'Returned',
      submittedAt: '2026-12-04T09:00:00.000Z',
      reviewedAt: '2026-12-05T10:15:00.000Z',
      reviewedBy: 'usr_ora_admin',
      returnReason: 'Please verify Amara Eze practical lab component (CA2) before final approval.',
      rows: [
        { studentId: 'stu_ora_5', scores: { ca1: 8, ca2: 9, assignment: 9, exam: 56 }, total: 82, teacherComment: 'Strong mechanics mastery.' },
        { studentId: 'stu_ora_6', scores: { ca1: 9, ca2: 6, assignment: 9, exam: 58 }, total: 82, teacherComment: 'Verify practical script.' },
      ],
    },
    {
      id: 'subm_ora_sss1_math',
      schoolId: 'sch_oakridge',
      sessionId: 'ses_ora_26',
      termId: 'trm_ora_26_1',
      classId: 'cls_ora_sss1',
      arm: 'Science',
      subjectId: 'sub_ora_math',
      teacherId: 'usr_ora_teacher1',
      status: 'Draft',
      rows: [
        { studentId: 'stu_ora_5', scores: { ca1: 8, ca2: 8, assignment: 9, exam: 0 }, total: 25, teacherComment: '' },
        { studentId: 'stu_ora_6', scores: { ca1: 9, ca2: 9, assignment: 10, exam: 0 }, total: 28, teacherComment: '' },
      ],
    },
  ];

  const reportCards: ReportCard[] = [
    {
      id: 'rc_ora_stu1_t1',
      schoolId: 'sch_oakridge',
      studentId: 'stu_ora_1',
      sessionId: 'ses_ora_26',
      termId: 'trm_ora_26_1',
      classId: 'cls_ora_jss1',
      arm: 'A',
      status: 'Published',
      subjects: [
        {
          subjectId: 'sub_ora_math',
          subjectName: 'Mathematics',
          scores: { ca1: 9, ca2: 9, assignment: 10, exam: 62 },
          total: 90,
          grade: 'A1',
          remark: 'Excellent',
          teacherComment: 'Exceptional analytical accuracy.',
          classAverage: 78.8,
        },
        {
          subjectId: 'sub_ora_eng',
          subjectName: 'English Language',
          scores: { ca1: 9, ca2: 9, assignment: 9, exam: 59 },
          total: 86,
          grade: 'A1',
          remark: 'Excellent',
          teacherComment: 'Articulate essay composition.',
          classAverage: 80.0,
        },
      ],
      overallTotal: 176,
      overallAverage: 88.0,
      positionInClass: 1,
      totalStudentsInClass: 4,
      attendanceDaysPresent: 62,
      attendanceDaysAbsent: 2,
      attendanceTotalDays: 64,
      classTeacherComment: 'Adaeze is focused, respectful, and leads by example.',
      principalComment: 'An exemplary First Term performance. Keep soaring.',
      generatedAt: '2026-12-04T15:00:00.000Z',
      approvedAt: '2026-12-04T16:10:00.000Z',
      approvedBy: 'Mrs. Chidinma Okafor',
      publishedAt: '2026-12-05T09:00:00.000Z',
      publishedBy: 'Dr. Adewale Ogunleye',
      version: 1,
    },
    {
      id: 'rc_ora_stu3_t1',
      schoolId: 'sch_oakridge',
      studentId: 'stu_ora_3',
      sessionId: 'ses_ora_26',
      termId: 'trm_ora_26_1',
      classId: 'cls_ora_jss1',
      arm: 'A',
      status: 'Approved',
      subjects: [
        {
          subjectId: 'sub_ora_math',
          subjectName: 'Mathematics',
          scores: { ca1: 9, ca2: 8, assignment: 9, exam: 57 },
          total: 83,
          grade: 'A1',
          remark: 'Excellent',
          teacherComment: 'Strong problem-solving grasp.',
          classAverage: 78.8,
        },
        {
          subjectId: 'sub_ora_eng',
          subjectName: 'English Language',
          scores: { ca1: 10, ca2: 9, assignment: 9, exam: 60 },
          total: 88,
          grade: 'A1',
          remark: 'Excellent',
          teacherComment: 'Outstanding vocabulary and grammar.',
          classAverage: 80.0,
        },
      ],
      overallTotal: 171,
      overallAverage: 85.5,
      positionInClass: 2,
      totalStudentsInClass: 4,
      attendanceDaysPresent: 63,
      attendanceDaysAbsent: 1,
      attendanceTotalDays: 64,
      classTeacherComment: 'Khadijah maintains high academic curiosity across subjects.',
      principalComment: 'A very impressive result. Well done.',
      generatedAt: '2026-12-04T15:05:00.000Z',
      approvedAt: '2026-12-04T16:15:00.000Z',
      approvedBy: 'Mrs. Chidinma Okafor',
      version: 1,
    },
  ];

  const books: EBook[] = [
    {
      id: 'bk_cen_phy',
      schoolId: null,
      scope: 'Central',
      title: 'Senior Secondary Physics: Mechanics, Waves & Optics',
      author: 'Prof. Olufemi Adebayo (NERDC Aligned)',
      category: 'Senior Secondary',
      subject: 'Physics',
      classLevel: 'SSS 1 - SSS 3',
      topic: 'Kinematics, Newton Laws & Wave Motion',
      resourceType: 'EPUB',
      licenseInfo: 'SchoolHub Central Licensed Curriculum Resource',
      downloadAllowed: true,
      coverUrl: '/src/assets/images/ebook_stem_cover_1796672958631.jpg',
      summary: 'Structured senior secondary physics text aligned to WAEC & NECO syllabi with worked quantitative examples and practical laboratory guides.',
      chapters: [
        {
          title: 'Chapter 1: Scalars, Vectors & Motion in a Plane',
          content: 'Physical quantities are classified into scalar quantities (magnitude only, e.g., mass, time, temperature) and vector quantities (magnitude and direction, e.g., velocity, force, displacement). Resultant vectors are resolved into perpendicular horizontal (Fx = F cos θ) and vertical (Fy = F sin θ) components for accurate laboratory measurements.',
        },
        {
          title: 'Chapter 2: Uniformly Accelerated Motion',
          content: 'For motion along a straight line under constant acceleration a, the four kinematic equations relate initial velocity u, final velocity v, displacement s, and time t: v = u + at; s = ut + ½at²; v² = u² + 2as; and s = ½(u + v)t. Free-fall near the Earth surface uses g ≈ 9.81 m/s².',
        },
      ],
      uploadedBy: 'SchoolHub Curriculum Desk',
      createdAt: '2026-09-01T08:00:00.000Z',
    },
    {
      id: 'bk_cen_eng',
      schoolId: null,
      scope: 'Central',
      title: 'West African Oral & Written English Mastery',
      author: 'Dr. Ngozi Nwosu',
      category: 'Junior Secondary',
      subject: 'English Language',
      classLevel: 'JSS 1 - JSS 3',
      topic: 'Essay Structure, Comprehension & Concord',
      resourceType: 'PDF',
      licenseInfo: 'Open Educational Resource (CC-BY-NC)',
      downloadAllowed: true,
      coverUrl: '/src/assets/images/ebook_humanities_cover_1796672959793.jpg',
      summary: 'Practical guide to formal letter writing, narrative essays, summary extraction, and oral vowel/consonant drills for Junior Secondary classes.',
      chapters: [
        {
          title: 'Unit 1: Principles of Subject-Verb Agreement',
          content: 'A singular subject takes a singular verb, while a plural subject takes a plural verb. Collective nouns such as "the committee" or "the class" take singular verbs when acting as a single unit, and plural verbs when members act individually.',
        },
        {
          title: 'Unit 2: Structuring Formal Letters',
          content: 'Formal letters in Nigerian secondary examinations require two addresses (writer address at top right, recipient address at left), date, salutation ("Dear Sir/Madam"), a concise underlined heading, clear paragraphs without contractions, and a formal subscription ("Yours faithfully," followed by signature and full name).',
        },
      ],
      uploadedBy: 'SchoolHub Curriculum Desk',
      createdAt: '2026-09-02T08:00:00.000Z',
    },
    {
      id: 'bk_cen_math',
      schoolId: null,
      scope: 'Central',
      title: 'Foundations of Junior Algebra & Geometry',
      author: 'Dr. Musa Ibrahim',
      category: 'Junior Secondary',
      subject: 'Mathematics',
      classLevel: 'JSS 1 - JSS 3',
      topic: 'Linear Equations, Fractions & Plane Shapes',
      resourceType: 'PDF',
      licenseInfo: 'SchoolHub Central Licensed Curriculum Resource',
      downloadAllowed: false,
      coverUrl: '/src/assets/images/ebook_stem_cover_1796672958631.jpg',
      summary: 'Step-by-step algebraic reasoning, directed numbers, and geometric construction exercises designed for classroom instruction.',
      chapters: [
        {
          title: 'Module 1: Simplifying Algebraic Expressions',
          content: 'Like terms share identical variables raised to the same power. Always collect like terms carefully while preserving negative signs before grouping parentheses.',
        },
      ],
      uploadedBy: 'SchoolHub Curriculum Desk',
      createdAt: '2026-09-04T08:00:00.000Z',
    },
    {
      id: 'bk_ora_civic',
      schoolId: 'sch_oakridge',
      scope: 'School',
      title: 'Oakridge Civic Values & Nigerian Constitutional Studies',
      author: 'Mrs. Zainab Musa',
      category: 'Junior Secondary',
      subject: 'Civic Education',
      classLevel: 'JSS 1',
      topic: 'Citizenship, Rights & National Symbols',
      resourceType: 'PDF',
      licenseInfo: 'School-Authored Teaching Pack (Oakridge Royal Academy)',
      downloadAllowed: true,
      coverUrl: '/src/assets/images/ebook_humanities_cover_1796672959793.jpg',
      summary: 'Custom internal workbook prepared by the Oakridge Humanities Department covering civic duties, rule of law, and community service.',
      chapters: [
        {
          title: 'Week 1-3: Duties and Obligations of a Citizen',
          content: 'Citizenship carries reciprocal responsibilities: obeying laws, paying taxes promptly, protecting public infrastructure, and participating constructively in community life.',
        },
      ],
      uploadedBy: 'Mrs. Zainab Musa',
      createdAt: '2026-10-12T11:00:00.000Z',
    },
    {
      id: 'bk_ora_pry_num',
      schoolId: 'sch_oakridge',
      scope: 'School',
      title: 'Primary 5 Quantitative Reasoning Workbook',
      author: 'Oakridge Primary Maths Panel',
      category: 'Primary',
      subject: 'Mathematics',
      classLevel: 'Primary 5',
      topic: 'Common Entrance Verbal & Quantitative Prep',
      resourceType: 'PDF',
      licenseInfo: 'School-Owned Workbook',
      downloadAllowed: true,
      summary: 'Internal practice sheets for Primary 5 Common Entrance preparation.',
      chapters: [
        {
          title: 'Pattern Recognition & Ratios',
          content: 'Examine the relationship between the top and bottom numbers in each sample grid before solving unknown cells.',
        },
      ],
      uploadedBy: 'Mrs. Chidinma Okafor',
      createdAt: '2026-10-18T09:30:00.000Z',
    },
  ];

  const studentAttendance: StudentAttendanceRecord[] = [
    { id: 'att_1', schoolId: 'sch_oakridge', studentId: 'stu_ora_1', classId: 'cls_ora_jss1', arm: 'A', sessionId: 'ses_ora_26', termId: 'trm_ora_26_1', date: '2026-12-07', status: 'Present', recordedBy: 'usr_ora_teacher1' },
    { id: 'att_2', schoolId: 'sch_oakridge', studentId: 'stu_ora_2', classId: 'cls_ora_jss1', arm: 'A', sessionId: 'ses_ora_26', termId: 'trm_ora_26_1', date: '2026-12-07', status: 'Present', recordedBy: 'usr_ora_teacher1' },
    { id: 'att_3', schoolId: 'sch_oakridge', studentId: 'stu_ora_3', classId: 'cls_ora_jss1', arm: 'A', sessionId: 'ses_ora_26', termId: 'trm_ora_26_1', date: '2026-12-07', status: 'Late', note: 'Traffic on Lekki-Epe Expressway', recordedBy: 'usr_ora_teacher1' },
    { id: 'att_4', schoolId: 'sch_oakridge', studentId: 'stu_ora_4', classId: 'cls_ora_jss1', arm: 'A', sessionId: 'ses_ora_26', termId: 'trm_ora_26_1', date: '2026-12-07', status: 'Absent', note: 'Parent notified clinic', recordedBy: 'usr_ora_teacher1' },
  ];

  const staffAttendance: StaffAttendanceRecord[] = [
    { id: 'satt_1', schoolId: 'sch_oakridge', staffId: 'usr_ora_principal', date: '2026-12-07', status: 'Present', checkInTime: '07:25' },
    { id: 'satt_2', schoolId: 'sch_oakridge', staffId: 'usr_ora_admin', date: '2026-12-07', status: 'Present', checkInTime: '07:32' },
    { id: 'satt_3', schoolId: 'sch_oakridge', staffId: 'usr_ora_teacher1', date: '2026-12-07', status: 'Present', checkInTime: '07:40' },
    { id: 'satt_4', schoolId: 'sch_oakridge', staffId: 'usr_ora_teacher2', date: '2026-12-07', status: 'Present', checkInTime: '07:44' },
    { id: 'satt_5', schoolId: 'sch_oakridge', staffId: 'usr_ora_bursar', date: '2026-12-07', status: 'Present', checkInTime: '07:50' },
  ];

  const cashAccounts: CashAccount[] = [
    {
      id: 'acc_ora_zenith',
      schoolId: 'sch_oakridge',
      name: 'Main Operations Bank Account',
      accountType: 'Bank',
      bankName: 'Zenith Bank Plc',
      accountNumberMasked: '****4821',
      openingBalanceNgn: 4250000,
    },
    {
      id: 'acc_ora_petty',
      schoolId: 'sch_oakridge',
      name: 'Bursary Petty Cash Safe',
      accountType: 'Cash',
      openingBalanceNgn: 280000,
    },
    {
      id: 'acc_chc_gtb',
      schoolId: 'sch_crescent',
      name: 'Crescent Tuition Account',
      accountType: 'Bank',
      bankName: 'GTBank',
      accountNumberMasked: '****9104',
      openingBalanceNgn: 1650000,
    },
  ];

  const feeStructures: FeeStructure[] = [
    { id: 'fee_ora_jss_tuition', schoolId: 'sch_oakridge', name: 'Junior Secondary Tuition (Term 1)', classId: 'cls_ora_jss1', termId: 'trm_ora_26_1', amountNgn: 280000, optional: false },
    { id: 'fee_ora_sss_tuition', schoolId: 'sch_oakridge', name: 'Senior Secondary Tuition & Lab Levy', classId: 'cls_ora_sss1', termId: 'trm_ora_26_1', amountNgn: 345000, optional: false },
    { id: 'fee_ora_pry_tuition', schoolId: 'sch_oakridge', name: 'Primary Tuition (Term 1)', classId: 'cls_ora_pry5', termId: 'trm_ora_26_1', amountNgn: 225000, optional: false },
    { id: 'fee_ora_bus', schoolId: 'sch_oakridge', name: 'Lekki/Ikoyi School Bus Service', classId: 'ALL', termId: 'trm_ora_26_1', amountNgn: 85000, optional: true },
    { id: 'fee_chc_tuition', schoolId: 'sch_crescent', name: 'College Tuition (Term 1)', classId: 'ALL', termId: 'trm_chc_26_1', amountNgn: 190000, optional: false },
  ];

  const invoices: Invoice[] = [
    {
      id: 'inv_ora_1',
      schoolId: 'sch_oakridge',
      invoiceNo: 'INV-ORA-2026-0101',
      studentId: 'stu_ora_1',
      termId: 'trm_ora_26_1',
      sessionId: 'ses_ora_26',
      items: [
        { description: 'Junior Secondary Tuition (Term 1)', amountNgn: 280000 },
        { description: 'Lekki/Ikoyi School Bus Service', amountNgn: 85000 },
      ],
      subtotalNgn: 365000,
      discountNgn: 0,
      totalDueNgn: 365000,
      amountPaidNgn: 365000,
      balanceNgn: 0,
      status: 'Paid',
      dueDate: '2026-10-15',
      createdAt: '2026-09-07T09:00:00.000Z',
    },
    {
      id: 'inv_ora_2',
      schoolId: 'sch_oakridge',
      invoiceNo: 'INV-ORA-2026-0102',
      studentId: 'stu_ora_2',
      termId: 'trm_ora_26_1',
      sessionId: 'ses_ora_26',
      items: [{ description: 'Junior Secondary Tuition (Term 1)', amountNgn: 280000 }],
      subtotalNgn: 280000,
      discountNgn: 0,
      totalDueNgn: 280000,
      amountPaidNgn: 180000,
      balanceNgn: 100000,
      status: 'Partial',
      dueDate: '2026-10-15',
      createdAt: '2026-09-07T09:10:00.000Z',
    },
    {
      id: 'inv_ora_3',
      schoolId: 'sch_oakridge',
      invoiceNo: 'INV-ORA-2026-0103',
      studentId: 'stu_ora_3',
      termId: 'trm_ora_26_1',
      sessionId: 'ses_ora_26',
      items: [{ description: 'Junior Secondary Tuition (Term 1)', amountNgn: 280000 }],
      subtotalNgn: 280000,
      discountNgn: 28000,
      totalDueNgn: 252000,
      amountPaidNgn: 252000,
      balanceNgn: 0,
      status: 'Paid',
      dueDate: '2026-10-15',
      createdAt: '2026-09-07T09:15:00.000Z',
    },
    {
      id: 'inv_ora_4',
      schoolId: 'sch_oakridge',
      invoiceNo: 'INV-ORA-2026-0104',
      studentId: 'stu_ora_4',
      termId: 'trm_ora_26_1',
      sessionId: 'ses_ora_26',
      items: [
        { description: 'Junior Secondary Tuition (Term 1)', amountNgn: 280000 },
        { description: 'Lekki/Ikoyi School Bus Service', amountNgn: 85000 },
      ],
      subtotalNgn: 365000,
      discountNgn: 0,
      totalDueNgn: 365000,
      amountPaidNgn: 0,
      balanceNgn: 365000,
      status: 'Overdue',
      dueDate: '2026-10-15',
      createdAt: '2026-09-07T09:20:00.000Z',
    },
    {
      id: 'inv_ora_5',
      schoolId: 'sch_oakridge',
      invoiceNo: 'INV-ORA-2026-0105',
      studentId: 'stu_ora_5',
      termId: 'trm_ora_26_1',
      sessionId: 'ses_ora_26',
      items: [{ description: 'Senior Secondary Tuition & Lab Levy', amountNgn: 345000 }],
      subtotalNgn: 345000,
      discountNgn: 0,
      totalDueNgn: 345000,
      amountPaidNgn: 345000,
      balanceNgn: 0,
      status: 'Paid',
      dueDate: '2026-10-15',
      createdAt: '2026-09-08T10:00:00.000Z',
    },
    {
      id: 'inv_ora_6',
      schoolId: 'sch_oakridge',
      invoiceNo: 'INV-ORA-2026-0106',
      studentId: 'stu_ora_6',
      termId: 'trm_ora_26_1',
      sessionId: 'ses_ora_26',
      items: [{ description: 'Senior Secondary Tuition & Lab Levy', amountNgn: 345000 }],
      subtotalNgn: 345000,
      discountNgn: 0,
      totalDueNgn: 345000,
      amountPaidNgn: 200000,
      balanceNgn: 145000,
      status: 'Partial',
      dueDate: '2026-10-15',
      createdAt: '2026-09-08T10:15:00.000Z',
    },
    {
      id: 'inv_chc_1',
      schoolId: 'sch_crescent',
      invoiceNo: 'INV-CHC-2026-0011',
      studentId: 'stu_chc_1',
      termId: 'trm_chc_26_1',
      sessionId: 'ses_chc_26',
      items: [{ description: 'College Tuition (Term 1)', amountNgn: 190000 }],
      subtotalNgn: 190000,
      discountNgn: 0,
      totalDueNgn: 190000,
      amountPaidNgn: 190000,
      balanceNgn: 0,
      status: 'Paid',
      dueDate: '2026-10-20',
      createdAt: '2026-09-10T10:00:00.000Z',
    },
  ];

  const payments: PaymentRecord[] = [
    { id: 'pay_1', schoolId: 'sch_oakridge', receiptNo: 'RCP-ORA-2026-0001', invoiceId: 'inv_ora_1', studentId: 'stu_ora_1', cashAccountId: 'acc_ora_zenith', amountNgn: 365000, method: 'Bank Transfer', reference: 'NIP-20260914-8821', date: '2026-09-14', recordedBy: 'Mr. Babatunde Fashola' },
    { id: 'pay_2', schoolId: 'sch_oakridge', receiptNo: 'RCP-ORA-2026-0002', invoiceId: 'inv_ora_2', studentId: 'stu_ora_2', cashAccountId: 'acc_ora_zenith', amountNgn: 180000, method: 'POS', reference: 'POS-99124-ORA', date: '2026-09-19', recordedBy: 'Mr. Babatunde Fashola' },
    { id: 'pay_3', schoolId: 'sch_oakridge', receiptNo: 'RCP-ORA-2026-0003', invoiceId: 'inv_ora_3', studentId: 'stu_ora_3', cashAccountId: 'acc_ora_zenith', amountNgn: 252000, method: 'Paystack', reference: 'PSK_live_849201a', date: '2026-10-03', recordedBy: 'Mr. Babatunde Fashola' },
    { id: 'pay_4', schoolId: 'sch_oakridge', receiptNo: 'RCP-ORA-2026-0004', invoiceId: 'inv_ora_5', studentId: 'stu_ora_5', cashAccountId: 'acc_ora_zenith', amountNgn: 345000, method: 'Bank Transfer', reference: 'NIP-20261011-3194', date: '2026-10-11', recordedBy: 'Mr. Babatunde Fashola' },
    { id: 'pay_5', schoolId: 'sch_oakridge', receiptNo: 'RCP-ORA-2026-0005', invoiceId: 'inv_ora_6', studentId: 'stu_ora_6', cashAccountId: 'acc_ora_zenith', amountNgn: 200000, method: 'Bank Transfer', reference: 'NIP-20261108-7730', date: '2026-11-08', recordedBy: 'Mr. Babatunde Fashola' },
    { id: 'pay_chc_1', schoolId: 'sch_crescent', receiptNo: 'RCP-CHC-2026-0001', invoiceId: 'inv_chc_1', studentId: 'stu_chc_1', cashAccountId: 'acc_chc_gtb', amountNgn: 190000, method: 'Bank Transfer', reference: 'NIP-CHC-1022', date: '2026-09-18', recordedBy: 'Mallam Ibrahim Danjuma' },
  ];

  const incomeTransactions: IncomeTransaction[] = [
    { id: 'inc_1', schoolId: 'sch_oakridge', date: '2026-09-14', category: 'Tuition & School Fees', payer: 'Engr. Emeka Chukwuemeka', amountNgn: 365000, method: 'Bank Transfer', cashAccountId: 'acc_ora_zenith', reference: 'RCP-ORA-2026-0001', notes: 'Full Term 1 settlement (Adaeze)', invoiceId: 'inv_ora_1', recordedBy: 'Mr. Babatunde Fashola' },
    { id: 'inc_2', schoolId: 'sch_oakridge', date: '2026-09-19', category: 'Tuition & School Fees', payer: 'Mrs. Funke Adeyemi', amountNgn: 180000, method: 'POS', cashAccountId: 'acc_ora_zenith', reference: 'RCP-ORA-2026-0002', notes: 'First installment (Oluwatobi)', invoiceId: 'inv_ora_2', recordedBy: 'Mr. Babatunde Fashola' },
    { id: 'inc_3', schoolId: 'sch_oakridge', date: '2026-09-24', category: 'Uniform Sales', payer: 'Parents Walk-in Batch', amountNgn: 145000, method: 'Cash', cashAccountId: 'acc_ora_petty', reference: 'UNI-2026-09B', notes: '12 sets school blazers & PE kits', recordedBy: 'Mr. Babatunde Fashola' },
    { id: 'inc_4', schoolId: 'sch_oakridge', date: '2026-10-03', category: 'Tuition & School Fees', payer: 'Alhaji Musa Abdullahi', amountNgn: 252000, method: 'Paystack', cashAccountId: 'acc_ora_zenith', reference: 'RCP-ORA-2026-0003', notes: 'Staff ward 10% scholarship applied', invoiceId: 'inv_ora_3', recordedBy: 'Mr. Babatunde Fashola' },
    { id: 'inc_5', schoolId: 'sch_oakridge', date: '2026-10-11', category: 'Tuition & School Fees', payer: 'Mr. Segun Ogundipe', amountNgn: 345000, method: 'Bank Transfer', cashAccountId: 'acc_ora_zenith', reference: 'RCP-ORA-2026-0004', notes: 'Full SSS 1 tuition & lab levy', invoiceId: 'inv_ora_5', recordedBy: 'Mr. Babatunde Fashola' },
    { id: 'inc_6', schoolId: 'sch_oakridge', date: '2026-11-08', category: 'Tuition & School Fees', payer: 'Mrs. Uche Eze', amountNgn: 200000, method: 'Bank Transfer', cashAccountId: 'acc_ora_zenith', reference: 'RCP-ORA-2026-0005', notes: 'Part payment SSS 1', invoiceId: 'inv_ora_6', recordedBy: 'Mr. Babatunde Fashola' },
    { id: 'inc_7', schoolId: 'sch_oakridge', date: '2026-11-22', category: 'Admission Fees', payer: 'Mid-Term Entrance Applicants', amountNgn: 120000, method: 'POS', cashAccountId: 'acc_ora_zenith', reference: 'ADM-2026-11', notes: '8 entrance assessment forms @ ₦15,000', recordedBy: 'Mr. Babatunde Fashola' },
    { id: 'inc_8', schoolId: 'sch_oakridge', date: '2026-12-04', category: 'Extracurricular Activities', payer: 'STEM Robotics Club Cohort', amountNgn: 165000, method: 'Bank Transfer', cashAccountId: 'acc_ora_zenith', reference: 'EXT-2026-12', notes: 'Term 1 robotics workshop levy', recordedBy: 'Mr. Babatunde Fashola' },
  ];

  const expenseTransactions: ExpenseTransaction[] = [
    { id: 'exp_1', schoolId: 'sch_oakridge', date: '2026-09-28', category: 'Staff Salaries', payee: 'September Payroll Batch (18 Staff)', amountNgn: 540000, method: 'Bank Transfer', cashAccountId: 'acc_ora_zenith', reference: 'PAY-2026-09', description: 'Teaching and non-teaching staff salaries', approvalStatus: 'Approved', recordedBy: 'Mr. Babatunde Fashola' },
    { id: 'exp_2', schoolId: 'sch_oakridge', date: '2026-10-08', category: 'Electricity & Utilities', payee: 'Eko Electricity & Diesel Supply', amountNgn: 185000, method: 'Bank Transfer', cashAccountId: 'acc_ora_zenith', reference: 'UTL-2026-10', description: 'Generator AGO 150L + EKEDC prepaid token', approvalStatus: 'Approved', recordedBy: 'Mr. Babatunde Fashola' },
    { id: 'exp_3', schoolId: 'sch_oakridge', date: '2026-10-29', category: 'Staff Salaries', payee: 'October Payroll Batch (18 Staff)', amountNgn: 540000, method: 'Bank Transfer', cashAccountId: 'acc_ora_zenith', reference: 'PAY-2026-10', description: 'Monthly staff remuneration', approvalStatus: 'Approved', recordedBy: 'Mr. Babatunde Fashola' },
    { id: 'exp_4', schoolId: 'sch_oakridge', date: '2026-11-12', category: 'Learning Materials', payee: 'Evans Brothers & Lab Glassware', amountNgn: 112000, method: 'POS', cashAccountId: 'acc_ora_zenith', reference: 'LAB-2026-11', description: 'Titration burettes and whiteboard markers', approvalStatus: 'Approved', recordedBy: 'Mr. Babatunde Fashola' },
    { id: 'exp_5', schoolId: 'sch_oakridge', date: '2026-11-28', category: 'Maintenance', payee: 'Lekki Facility Artisans', amountNgn: 68000, method: 'Cash', cashAccountId: 'acc_ora_petty', reference: 'MNT-2026-11', description: 'Classroom AC servicing & plumbing repair', approvalStatus: 'Approved', recordedBy: 'Mr. Babatunde Fashola' },
    { id: 'exp_6', schoolId: 'sch_oakridge', date: '2026-12-03', category: 'Security & Cleaning', payee: 'ShieldGuard Facilities Ltd', amountNgn: 95000, method: 'Bank Transfer', cashAccountId: 'acc_ora_zenith', reference: 'SEC-2026-12', description: 'Campus security and janitorial retainer', approvalStatus: 'Pending', recordedBy: 'Mr. Babatunde Fashola' },
  ];

  const notifications: NotificationItem[] = [
    {
      id: 'not_1',
      schoolId: 'sch_oakridge',
      title: 'First Term Score Submission Deadline: 14 Dec 2026',
      message: 'All subject teachers must submit JSS 1 and SSS 1 continuous assessment and exam scores before 5:00 PM on Monday, 14 December.',
      channel: 'In-App',
      category: 'Academic',
      createdAt: '2026-12-05T08:00:00.000Z',
      readByUserIds: ['usr_ora_principal'],
    },
    {
      id: 'not_2',
      schoolId: 'sch_oakridge',
      title: 'SSS 1 Physics Scores Returned for Correction',
      message: 'Mrs. Chidinma Okafor returned SSS 1 Science Physics scores: Please verify Amara Eze practical lab component (CA2).',
      channel: 'In-App',
      category: 'Academic',
      createdAt: '2026-12-05T10:15:00.000Z',
      readByUserIds: [],
    },
    {
      id: 'not_3',
      schoolId: 'sch_oakridge',
      title: 'Overdue Fee Reminder Sent (1 Student)',
      message: 'Invoice INV-ORA-2026-0104 for Chisom Nwachukwu (₦365,000) remains unpaid past due date 15 Oct 2026.',
      channel: 'Email',
      category: 'Finance',
      createdAt: '2026-12-06T09:30:00.000Z',
      readByUserIds: [],
    },
  ];

  const supportRequests: SupportRequest[] = [
    {
      id: 'sup_1',
      schoolId: 'sch_oakridge',
      schoolName: 'Oakridge Royal Academy',
      subject: 'Custom school crest watermark placement on PDF report template',
      priority: 'Normal',
      status: 'In Review',
      createdBy: 'Dr. Adewale Ogunleye',
      createdAt: '2026-12-04T12:15:00.000Z',
    },
    {
      id: 'sup_2',
      schoolId: 'sch_emerald',
      schoolName: 'Emerald Crest Montessori',
      subject: 'CAC & Ministry of Education approval document verification',
      priority: 'High',
      status: 'Open',
      createdBy: 'Mrs. Folake Adeyemi',
      createdAt: '2026-12-06T14:00:00.000Z',
    },
  ];

  const auditLogs: AuditLog[] = [
    {
      id: 'aud_1',
      schoolId: 'sch_oakridge',
      actorId: 'usr_ora_principal',
      actorName: 'Dr. Adewale Ogunleye',
      actorRole: 'principal',
      action: 'PUBLISH_REPORT_CARD',
      targetType: 'ReportCard',
      targetId: 'rc_ora_stu1_t1',
      reason: 'Verified First Term approved results for Adaeze Chukwuemeka',
      beforeSummary: 'Status: Approved',
      afterSummary: 'Status: Published (v1)',
      timestamp: '2026-12-05T09:00:00.000Z',
    },
    {
      id: 'aud_2',
      schoolId: 'sch_oakridge',
      actorId: 'usr_ora_admin',
      actorName: 'Mrs. Chidinma Okafor',
      actorRole: 'school_admin',
      action: 'RETURN_SCORE_SUBMISSION',
      targetType: 'ScoreSubmission',
      targetId: 'subm_ora_sss1_phy',
      reason: 'Please verify Amara Eze practical lab component (CA2) before final approval.',
      beforeSummary: 'Status: Submitted',
      afterSummary: 'Status: Returned',
      timestamp: '2026-12-05T10:15:00.000Z',
    },
    {
      id: 'aud_3',
      schoolId: 'sch_oakridge',
      actorId: 'usr_ora_bursar',
      actorName: 'Mr. Babatunde Fashola',
      actorRole: 'bursar',
      action: 'RECORD_FEE_PAYMENT',
      targetType: 'Payment',
      targetId: 'RCP-ORA-2026-0005',
      beforeSummary: 'Invoice inv_ora_6 balance: ₦345,000',
      afterSummary: 'Paid ₦200,000 · Balance: ₦145,000',
      timestamp: '2026-11-08T13:45:00.000Z',
    },
  ];

  const customRoles: CustomRole[] = [
    ...createDefaultCustomRolesForSchool('sch_oakridge'),
    ...createDefaultCustomRolesForSchool('sch_crescent'),
    ...createDefaultCustomRolesForSchool('sch_emerald'),
  ];

  const accountTransfers: AccountTransfer[] = [
    {
      id: 'trf_1',
      schoolId: 'sch_oakridge',
      date: '2026-10-01',
      fromAccountId: 'acc_ora_zenith',
      toAccountId: 'acc_ora_petty',
      amountNgn: 100000,
      reference: 'TRF-ORA-2026-001',
      notes: 'Monthly petty cash float replenishment',
      recordedBy: 'Mr. Babatunde Fashola',
    },
  ];

  const bankReconciliations: BankReconciliation[] = [
    {
      id: 'rec_1',
      schoolId: 'sch_oakridge',
      cashAccountId: 'acc_ora_zenith',
      statementDate: '2026-11-30',
      bankStatementBalanceNgn: 4430000,
      ledgerBalanceNgn: 4430000,
      discrepancyNgn: 0,
      status: 'Balanced',
      notes: 'November Zenith Bank statement matched against tuition & payroll postings.',
      reconciledBy: 'Mr. Babatunde Fashola',
      reconciledAt: '2026-12-01T10:30:00.000Z',
    },
  ];

  const platformAnnouncements: PlatformAnnouncement[] = [
    {
      id: 'pann_1',
      title: 'End-of-Term Academic Lock & NDPA Backup Advisory',
      message: 'All schools are encouraged to run full CSV/JSON data exports and verify approved score submissions prior to First Term publication.',
      targetPlan: 'ALL',
      publishedBy: 'Chukwuma Nwosu',
      createdAt: '2026-12-05T09:00:00.000Z',
    },
  ];

  const subscriptionPayments: SubscriptionPayment[] = [
    {
      id: 'subp_ora_1',
      schoolId: 'sch_oakridge',
      plan: 'Professional',
      billingCycle: 'Monthly',
      amountNgn: 35000,
      monthlyEquivalentNgn: 35000,
      gateway: 'Paystack',
      reference: 'PSK_SUB_ORA_202612',
      receiptNo: 'SUB-ORA-2026-0001',
      status: 'Paid',
      paidBy: 'Dr. Adewale Ogunleye',
      paidAt: '2026-12-01T10:00:00.000Z',
      periodStart: '2026-12-15',
      periodEnd: '2027-01-15',
    },
    {
      id: 'subp_chc_1',
      schoolId: 'sch_crescent',
      plan: 'Starter',
      billingCycle: 'Monthly',
      amountNgn: 15000,
      monthlyEquivalentNgn: 15000,
      gateway: 'Bank Transfer',
      reference: 'TRF_SUB_CHC_202612',
      receiptNo: 'SUB-CHC-2026-0001',
      status: 'Paid',
      paidBy: 'Mallam Ibrahim Danjuma',
      paidAt: '2026-12-02T11:15:00.000Z',
      periodStart: '2026-12-22',
      periodEnd: '2027-01-22',
    },
  ];

  const initialDb: SchoolHubDatabase = {
    schools,
    users,
    customRoles,
    departments,
    classes,
    subjects,
    sessions,
    terms,
    teacherAssignments,
    students,
    scoreSubmissions,
    reportCards,
    books,
    bookmarks: {
      usr_ora_teacher1: ['bk_cen_phy', 'bk_cen_math'],
      usr_ora_teacher2: ['bk_cen_eng', 'bk_ora_civic'],
    },
    recentBooks: {
      usr_ora_teacher1: ['bk_cen_phy'],
      usr_ora_teacher2: ['bk_cen_eng'],
    },
    studentAttendance,
    staffAttendance,
    cashAccounts,
    accountTransfers,
    bankReconciliations,
    feeStructures,
    invoices,
    payments,
    incomeTransactions,
    expenseTransactions,
    notifications,
    supportRequests,
    platformAnnouncements,
    subscriptionPayments,
    auditLogs,
  };

  for (const sch of initialDb.schools) {
    ensureStandardClassesForSchool(initialDb, sch.id);
    ensureStandardSubjectsForSchool(initialDb, sch.id);
  }

  return initialDb;
}
