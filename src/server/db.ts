import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AuditLog,
  GradeBoundary,
  Invoice,
  NotificationItem,
  ReportCard,
  School,
  UserRole,
} from '../shared/types.ts';
import {
  createDefaultCustomRolesForSchool,
  createInitialDatabase,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  DEFAULT_NOTIFICATION_PREFS,
  DEFAULT_REPORT_TEMPLATE,
  ensureStandardClassesForSchool,
  ensureStandardSubjectsForSchool,
  type SchoolHubDatabase,
} from './seed.ts';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_PATH = path.join(DATA_DIR, 'schoolhub-db.json');

let cachedDb: SchoolHubDatabase | null = null;

function normalizeDb(db: SchoolHubDatabase): { db: SchoolHubDatabase; changed: boolean } {
  let changed = false;
  db.customRoles = Array.isArray(db.customRoles) ? db.customRoles : [];
  db.accountTransfers = Array.isArray(db.accountTransfers) ? db.accountTransfers : [];
  db.bankReconciliations = Array.isArray(db.bankReconciliations) ? db.bankReconciliations : [];
  db.platformAnnouncements = Array.isArray(db.platformAnnouncements) ? db.platformAnnouncements : [];
  db.subscriptionPayments = Array.isArray(db.subscriptionPayments) ? db.subscriptionPayments : [];

  for (const s of db.schools) {
    if (!s.roundingRule) {
      s.roundingRule = 'one_decimal';
      changed = true;
    }
    if (typeof s.promotionMinAverage !== 'number') {
      s.promotionMinAverage = 50;
      changed = true;
    }
    if (typeof s.promotionMinAttendancePct !== 'number') {
      s.promotionMinAttendancePct = 75;
      changed = true;
    }
    if (!s.reportTemplate) {
      s.reportTemplate = { ...DEFAULT_REPORT_TEMPLATE };
      changed = true;
    } else if (!s.reportTemplate.accentColor) {
      s.reportTemplate.accentColor = 'emerald';
      changed = true;
    }
    if (!s.notificationPreferences) {
      s.notificationPreferences = { ...DEFAULT_NOTIFICATION_PREFS };
      changed = true;
    }
    if (!Array.isArray(s.incomeCategories) || s.incomeCategories.length === 0) {
      s.incomeCategories = [...DEFAULT_INCOME_CATEGORIES];
      changed = true;
    }
    if (!Array.isArray(s.expenseCategories) || s.expenseCategories.length === 0) {
      s.expenseCategories = [...DEFAULT_EXPENSE_CATEGORIES];
      changed = true;
    }
    const hasRoles = db.customRoles.some((r) => r.schoolId === s.id);
    if (!hasRoles) {
      db.customRoles.push(...createDefaultCustomRolesForSchool(s.id));
      changed = true;
    }
    if (ensureStandardClassesForSchool(db, s.id)) {
      changed = true;
    }
    if (ensureStandardSubjectsForSchool(db, s.id)) {
      changed = true;
    }
  }
  return { db, changed };
}

export function getDb(): SchoolHubDatabase {
  if (cachedDb) return cachedDb;
  try {
    if (fs.existsSync(DB_PATH)) {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      const parsed = JSON.parse(raw) as SchoolHubDatabase;
      const result = normalizeDb(parsed);
      cachedDb = result.db;
      if (result.changed) {
        saveDb(cachedDb);
      }
      return cachedDb;
    }
  } catch (err) {
    console.error('Failed to load database file, initializing fresh store:', err);
  }
  cachedDb = normalizeDb(createInitialDatabase()).db;
  saveDb(cachedDb);
  return cachedDb;
}

export function saveDb(db: SchoolHubDatabase): void {
  cachedDb = normalizeDb(db).db;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${DB_PATH}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(cachedDb, null, 2), 'utf8');
    fs.renameSync(tmpPath, DB_PATH);
  } catch (err) {
    console.error('Failed to persist database:', err);
  }
}

export function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
}

export function addAuditLog(
  db: SchoolHubDatabase,
  entry: {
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
  }
): AuditLog {
  const log: AuditLog = {
    id: makeId('aud'),
    timestamp: new Date().toISOString(),
    ...entry,
  };
  db.auditLogs.unshift(log);
  return log;
}

export function emitSchoolNotification(
  db: SchoolHubDatabase,
  school: School,
  params: {
    title: string;
    message: string;
    category: NotificationItem['category'];
    channel?: NotificationItem['channel'];
    actorId?: string;
  }
): void {
  const prefs = school.notificationPreferences ?? DEFAULT_NOTIFICATION_PREFS;
  if (!prefs.inAppEnabled && !prefs.emailEnabled && !prefs.smsEnabled) return;
  if (params.category === 'Academic' && !prefs.academicEvents) return;
  if (params.category === 'Finance' && !prefs.financeEvents) return;
  if (params.category === 'Administration' && !prefs.adminEvents) return;

  const channel: NotificationItem['channel'] =
    params.channel ?? (prefs.inAppEnabled ? 'In-App' : prefs.emailEnabled ? 'Email' : 'SMS');

  db.notifications.unshift({
    id: makeId('not'),
    schoolId: school.id,
    title: params.title,
    message: params.message,
    channel,
    category: params.category,
    createdAt: new Date().toISOString(),
    readByUserIds: params.actorId ? [params.actorId] : [],
  });
}

export function resolveGrade(
  score: number,
  scale: GradeBoundary[],
  roundingRule: 'nearest_integer' | 'one_decimal' = 'nearest_integer'
): { grade: string; remark: string } {
  const normalized = roundingRule === 'one_decimal' ? Number(score.toFixed(1)) : Math.round(score);
  const sorted = [...scale].sort((a, b) => b.minScore - a.minScore);
  for (const b of sorted) {
    if (normalized >= b.minScore && normalized <= b.maxScore + 0.99) {
      return { grade: b.grade, remark: b.remark };
    }
  }
  return { grade: 'F9', remark: 'Needs Improvement' };
}

export function recalculateInvoiceStatus(inv: Invoice, db: SchoolHubDatabase): void {
  const netPaid = db.payments
    .filter((p) => p.invoiceId === inv.id && p.schoolId === inv.schoolId)
    .reduce((sum, p) => sum + p.amountNgn, 0);

  inv.amountPaidNgn = Math.max(0, netPaid);
  inv.balanceNgn = Math.max(0, inv.totalDueNgn - inv.amountPaidNgn);

  if (inv.balanceNgn === 0 && inv.totalDueNgn > 0) {
    inv.status = 'Paid';
  } else if (inv.amountPaidNgn > 0) {
    inv.status = 'Partial';
  } else {
    const today = new Date().toISOString().slice(0, 10);
    inv.status = inv.dueDate < today ? 'Overdue' : 'Unpaid';
  }
}

export function computeSchoolAccountBalances(db: SchoolHubDatabase, schoolId: string) {
  const accounts = db.cashAccounts.filter((a) => a.schoolId === schoolId);
  const incomes = db.incomeTransactions.filter((i) => i.schoolId === schoolId);
  const expenses = db.expenseTransactions.filter(
    (e) => e.schoolId === schoolId && e.approvalStatus !== 'Reversed'
  );
  const transfers = (db.accountTransfers ?? []).filter((t) => t.schoolId === schoolId);

  return accounts.map((acc) => {
    const directInflow = incomes
      .filter((i) => i.cashAccountId === acc.id)
      .reduce((s, i) => s + i.amountNgn, 0);
    const transfersIn = transfers
      .filter((t) => t.toAccountId === acc.id)
      .reduce((s, t) => s + t.amountNgn, 0);
    const directOutflow = expenses
      .filter((e) => e.cashAccountId === acc.id)
      .reduce((s, e) => s + e.amountNgn, 0);
    const transfersOut = transfers
      .filter((t) => t.fromAccountId === acc.id)
      .reduce((s, t) => s + t.amountNgn, 0);

    const totalInflow = directInflow + transfersIn;
    const totalOutflow = directOutflow + transfersOut;
    return {
      ...acc,
      totalInflowNgn: totalInflow,
      totalOutflowNgn: totalOutflow,
      currentBalanceNgn: acc.openingBalanceNgn + totalInflow - totalOutflow,
    };
  });
}

export function findSchoolById(db: SchoolHubDatabase, schoolId: string | null): School | null {
  if (!schoolId) return null;
  return db.schools.find((s) => s.id === schoolId) ?? null;
}

export function hasPublishedReportCardForStudent(
  db: SchoolHubDatabase,
  schoolId: string,
  studentId: string,
  sessionId: string,
  termId: string
): boolean {
  return db.reportCards.some(
    (r) =>
      r.schoolId === schoolId &&
      r.studentId === studentId &&
      r.sessionId === sessionId &&
      r.termId === termId &&
      r.status === 'Published'
  );
}

export function generateClassReportCards(
  db: SchoolHubDatabase,
  params: {
    school: School;
    classId: string;
    arm: string;
    sessionId: string;
    termId: string;
  }
): { generated: ReportCard[]; warnings: string[] } {
  const { school, classId, arm, sessionId, termId } = params;
  const roundingRule = school.roundingRule ?? 'one_decimal';
  const classStudents = db.students.filter(
    (s) =>
      s.schoolId === school.id &&
      s.classId === classId &&
      s.arm === arm &&
      s.status === 'Active'
  );
  const approvedSubmissions = db.scoreSubmissions.filter(
    (sub) =>
      sub.schoolId === school.id &&
      sub.sessionId === sessionId &&
      sub.termId === termId &&
      sub.classId === classId &&
      sub.arm === arm &&
      sub.status === 'Approved'
  );
  const classSubjects = db.subjects.filter(
    (sub) => sub.schoolId === school.id && !sub.archived && sub.classIds.includes(classId)
  );

  const warnings: string[] = [];
  for (const subj of classSubjects) {
    const hasApproved = approvedSubmissions.some((s) => s.subjectId === subj.id);
    if (!hasApproved) {
      warnings.push(`${subj.name} scores are not yet approved by management.`);
    }
  }

  const term = db.terms.find((t) => t.id === termId && t.schoolId === school.id);
  const totalSchoolDays = term?.totalSchoolDays ?? 64;

  const subjectAverages = new Map<string, number>();
  for (const sub of approvedSubmissions) {
    const avg =
      sub.rows.length > 0
        ? sub.rows.reduce((sum, r) => sum + r.total, 0) / sub.rows.length
        : 0;
    subjectAverages.set(
      sub.subjectId,
      roundingRule === 'nearest_integer' ? Math.round(avg) : Number(avg.toFixed(1))
    );
  }

  const draftCards: ReportCard[] = [];
  for (const student of classStudents) {
    const existing = db.reportCards.find(
      (r) =>
        r.schoolId === school.id &&
        r.studentId === student.id &&
        r.sessionId === sessionId &&
        r.termId === termId
    );
    if (existing && existing.status === 'Published') {
      warnings.push(`${student.fullName} report card is already published and locked.`);
      continue;
    }

    const subjectsEntries = approvedSubmissions
      .map((sub) => {
        const subjMeta = db.subjects.find((x) => x.id === sub.subjectId);
        const row = sub.rows.find((r) => r.studentId === student.id);
        if (!subjMeta || !row) return null;
        const { grade, remark } = resolveGrade(row.total, school.gradeScale, roundingRule);
        return {
          subjectId: subjMeta.id,
          subjectName: subjMeta.name,
          scores: row.scores,
          total: row.total,
          grade,
          remark,
          teacherComment: row.teacherComment || remark,
          classAverage: subjectAverages.get(subjMeta.id) ?? row.total,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (subjectsEntries.length === 0) continue;

    const overallTotal = subjectsEntries.reduce((s, e) => s + e.total, 0);
    const rawAvg = overallTotal / subjectsEntries.length;
    const overallAverage =
      roundingRule === 'nearest_integer' ? Math.round(rawAvg) : Number(rawAvg.toFixed(1));

    const stuAtt = db.studentAttendance.filter(
      (a) =>
        a.schoolId === school.id &&
        a.studentId === student.id &&
        a.termId === termId &&
        a.sessionId === sessionId
    );
    const recordedAbsent = stuAtt.filter((a) => a.status === 'Absent').length;
    const daysPresent = Math.max(0, totalSchoolDays - recordedAbsent);

    const card: ReportCard = {
      id: existing ? existing.id : makeId('rc'),
      schoolId: school.id,
      studentId: student.id,
      sessionId,
      termId,
      classId,
      arm,
      status: 'Generated',
      subjects: subjectsEntries,
      overallTotal,
      overallAverage,
      totalStudentsInClass: classStudents.length,
      attendanceDaysPresent: daysPresent,
      attendanceDaysAbsent: recordedAbsent,
      attendanceTotalDays: totalSchoolDays,
      classTeacherComment:
        existing?.classTeacherComment ||
        (overallAverage >= 75
          ? 'Consistent academic diligence and positive classroom conduct.'
          : 'Encouraging progress; maintain steady revision habits.'),
      principalComment:
        existing?.principalComment ||
        (overallAverage >= 75
          ? 'Commendable performance. Keep up the high standard.'
          : 'Good effort this term. Aim even higher next term.'),
      generatedAt: new Date().toISOString(),
      version: existing ? existing.version : 1,
      gradingScaleSnapshot: school.gradeScale.map((g) => ({ ...g })),
      assessmentConfigSnapshot: school.assessmentConfig.map((c) => ({ ...c })),
      previousVersions: existing?.previousVersions ?? [],
    };

    if (existing) {
      const idx = db.reportCards.findIndex((r) => r.id === existing.id);
      if (idx !== -1) db.reportCards[idx] = card;
    } else {
      db.reportCards.push(card);
    }
    draftCards.push(card);
  }

  if (school.showClassPosition) {
    const allClassCards = db.reportCards
      .filter(
        (r) =>
          r.schoolId === school.id &&
          r.classId === classId &&
          r.arm === arm &&
          r.sessionId === sessionId &&
          r.termId === termId
      )
      .sort((a, b) => b.overallAverage - a.overallAverage);

    allClassCards.forEach((card, idx) => {
      card.positionInClass = idx + 1;
    });
  }

  return { generated: draftCards, warnings };
}
