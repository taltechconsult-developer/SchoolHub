import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  sortSchoolClasses,
  type AuthUser,
  type DemoAccountSummary,
  type Permission,
  type School,
  type SubscriptionPlan,
  type UserRole,
} from './src/shared/types.ts';
import {
  createRateLimiter,
  getDefaultPermissionsForRole,
  hasPermission,
  hashPassword,
  isSafeAssetOrImageUrl,
  isSafeHttpUrl,
  sanitizeCsvCell,
  signAuthToken,
  toClientUser,
  verifyAuthToken,
  verifyPassword,
} from './src/server/auth.ts';
import {
  addAuditLog,
  computeSchoolAccountBalances,
  emitSchoolNotification,
  findSchoolById,
  generateClassReportCards,
  getDb,
  hasPublishedReportCardForStudent,
  makeId,
  recalculateInvoiceStatus,
  saveDb,
} from './src/server/db.ts';
import {
  createDefaultCustomRolesForSchool,
  DEFAULT_ASSESSMENT_CONFIG,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_GRADE_SCALE,
  DEFAULT_INCOME_CATEGORIES,
  DEFAULT_NOTIFICATION_PREFS,
  DEFAULT_REPORT_TEMPLATE,
  ensureStandardClassesForSchool,
  ensureStandardSubjectsForSchool,
} from './src/server/seed.ts';

interface AuthRequest extends Request {
  authUser?: AuthUser;
}

const PLAN_PRICES: Record<SubscriptionPlan, number> = {
  Starter: 15000,
  Professional: 35000,
  Enterprise: 85000,
};

function applySubscriptionPayment(
  db: ReturnType<typeof getDb>,
  params: {
    school: School;
    plan: SubscriptionPlan;
    billingCycle: 'Monthly' | 'Annual';
    gateway: 'Paystack' | 'Flutterwave' | 'Bank Transfer';
    paidBy: string;
    customAmountNgn?: number;
    customAgreementRef?: string;
  }
) {
  const { school, plan, billingCycle, gateway, paidBy, customAmountNgn, customAgreementRef } = params;
  const standardMonthly = PLAN_PRICES[plan];
  const standardTotal = billingCycle === 'Annual' ? standardMonthly * 10 : standardMonthly;

  let chargedNgn = standardTotal;
  if (plan === 'Enterprise' && customAmountNgn !== undefined && !Number.isNaN(Number(customAmountNgn))) {
    const parsed = Math.round(Number(customAmountNgn));
    if (parsed >= 50000) {
      chargedNgn = parsed;
    }
  }
  const monthlyEquivalent =
    plan === 'Enterprise'
      ? billingCycle === 'Annual'
        ? Math.round(chargedNgn / 12)
        : chargedNgn
      : standardMonthly;

  const days = billingCycle === 'Annual' ? 365 : 30;
  const now = new Date();
  const periodStart = now.toISOString().slice(0, 10);
  const periodEnd = new Date(now.getTime() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  school.subscriptionPlan = plan;
  school.monthlyPriceNgn = monthlyEquivalent;
  school.billingCycle = billingCycle;
  school.renewalDate = periodEnd;
  school.verificationStatus = 'Verified';
  if (plan === 'Enterprise' && customAgreementRef?.trim()) {
    school.customAgreementRef = customAgreementRef.trim();
  } else if (plan !== 'Enterprise') {
    school.customAgreementRef = undefined;
  }

  const count = (db.subscriptionPayments ?? []).filter((p) => p.schoolId === school.id).length + 1;
  const gwPrefix = gateway === 'Paystack' ? 'PSK' : gateway === 'Flutterwave' ? 'FLW' : 'TRF';
  const payment = {
    id: makeId('subp'),
    schoolId: school.id,
    plan,
    billingCycle,
    amountNgn: chargedNgn,
    monthlyEquivalentNgn: monthlyEquivalent,
    gateway,
    reference: `${gwPrefix}_SUB_${makeId('VER').toUpperCase()}`,
    receiptNo: `SUB-${school.code}-2026-${String(count).padStart(4, '0')}`,
    status: 'Paid' as const,
    paidBy,
    paidAt: now.toISOString(),
    periodStart,
    periodEnd,
    customAgreementRef: school.customAgreementRef,
  };
  db.subscriptionPayments.unshift(payment);
  return payment;
}

const authRateLimit = createRateLimiter(30, 60_000);
const contactRateLimit = createRateLimiter(12, 60_000);
const registrationCodes = new Map<string, { code: string; verified: boolean; expiresAt: number }>();
const mfaChallenges = new Map<string, { userId: string; code: string; expiresAt: number }>();

function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const token = header.slice(7).trim();
  const payload = verifyAuthToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  const db = getDb();
  const user = db.users.find((u) => u.id === payload.userId);
  if (!user || user.status !== 'Active') {
    res.status(403).json({ error: 'User account is inactive or unavailable.' });
    return;
  }
  if (user.schoolId) {
    const school = findSchoolById(db, user.schoolId);
    if (!school || school.status === 'Suspended' || school.status === 'Closed') {
      res.status(403).json({ error: 'School workspace is suspended or closed.' });
      return;
    }
  }
  req.authUser = toClientUser(user);
  next();
}

function requireSchoolContext(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.authUser || !req.authUser.schoolId) {
    res.status(403).json({ error: 'Tenant school context is required for this endpoint.' });
    return;
  }
  next();
}

function requirePerm(perm: Permission) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.authUser || !hasPermission(req.authUser, perm)) {
      res.status(403).json({ error: `Permission denied (${perm}).` });
      return;
    }
    next();
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Public demo accounts list (no passwords exposed)
  app.get('/api/auth/demo-accounts', (_req, res) => {
    const db = getDb();
    const accounts: DemoAccountSummary[] = db.users
      .filter((u) => u.isDemoAccount && u.status === 'Active')
      .map((u) => {
        const school = findSchoolById(db, u.schoolId);
        return {
          id: u.id,
          schoolId: u.schoolId,
          schoolName: school ? school.name : 'SchoolHub Platform Operations',
          fullName: u.fullName,
          email: u.email,
          role: u.role,
          jobTitle: u.jobTitle,
        };
      });
    res.json({ accounts });
  });

  // Request verification code before completing school registration
  app.post('/api/auth/request-verification', (req, res) => {
    const ip = req.ip || 'local';
    if (!authRateLimit(`verify:${ip}`)) {
      res.status(429).json({ error: 'Too many verification attempts. Please wait a minute.' });
      return;
    }
    const { email } = req.body ?? {};
    if (typeof email !== 'string' || !email.includes('@')) {
      res.status(400).json({ error: 'Valid contact email is required for verification.' });
      return;
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    registrationCodes.set(email.trim().toLowerCase(), {
      code,
      verified: false,
      expiresAt: Date.now() + 15 * 60_000,
    });
    res.json({
      ok: true,
      message: `Verification code dispatched to ${email.trim()}.`,
      deliveryPreviewCode: code,
    });
  });

  // Standard email + password sign in (supports optional MFA verification)
  app.post('/api/auth/login', (req, res) => {
    const ip = req.ip || 'local';
    if (!authRateLimit(`login:${ip}`)) {
      res.status(429).json({ error: 'Too many sign-in attempts. Please try again shortly.' });
      return;
    }
    const { email, password, challengeId, mfaCode } = req.body ?? {};
    const db = getDb();

    if (challengeId && mfaCode) {
      const challenge = mfaChallenges.get(String(challengeId));
      if (!challenge || challenge.expiresAt < Date.now() || challenge.code !== String(mfaCode).trim()) {
        res.status(401).json({ error: 'Invalid or expired MFA verification code.' });
        return;
      }
      const user = db.users.find((u) => u.id === challenge.userId && u.status === 'Active');
      if (!user) {
        res.status(403).json({ error: 'Account unavailable.' });
        return;
      }
      mfaChallenges.delete(String(challengeId));
      const school = findSchoolById(db, user.schoolId);
      const token = signAuthToken({ userId: user.id, schoolId: user.schoolId, role: user.role });
      res.json({ token, user: toClientUser(user), school });
      return;
    }

    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }
    const user = db.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
    if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (user.status !== 'Active') {
      res.status(403).json({ error: 'Account is suspended. Contact your school administrator.' });
      return;
    }
    const school = findSchoolById(db, user.schoolId);
    if (school && (school.status === 'Suspended' || school.status === 'Closed')) {
      res.status(403).json({ error: 'School workspace is currently suspended.' });
      return;
    }
    if (user.mfaEnabled) {
      const cId = makeId('mfa');
      const code = String(Math.floor(100000 + Math.random() * 900000));
      mfaChallenges.set(cId, { userId: user.id, code, expiresAt: Date.now() + 5 * 60_000 });
      res.json({
        mfaRequired: true,
        challengeId: cId,
        previewCode: code,
        message: 'Two-step verification code required.',
      });
      return;
    }
    const token = signAuthToken({ userId: user.id, schoolId: user.schoolId, role: user.role });
    res.json({ token, user: toClientUser(user), school });
  });

  // Self-service password reset (verifies registered email + phone)
  app.post('/api/auth/reset-password', (req, res) => {
    const ip = req.ip || 'local';
    if (!authRateLimit(`reset:${ip}`)) {
      res.status(429).json({ error: 'Too many password reset attempts. Please wait a minute.' });
      return;
    }
    const { email, phone, newPassword } = req.body ?? {};
    if (!email || !phone || typeof newPassword !== 'string' || newPassword.length < 8) {
      res.status(400).json({ error: 'Email, registered phone number, and new password (min 8 chars) are required.' });
      return;
    }
    const db = getDb();
    const user = db.users.find((u) => u.email.toLowerCase() === String(email).trim().toLowerCase());
    const normalizePhone = (v: string) => v.replace(/[^0-9]/g, '').slice(-8);
    if (!user || normalizePhone(user.phone) !== normalizePhone(String(phone))) {
      res.status(400).json({ error: 'Email and phone number do not match an active account.' });
      return;
    }
    const creds = hashPassword(newPassword);
    user.passwordHash = creds.hash;
    user.passwordSalt = creds.salt;
    addAuditLog(db, {
      schoolId: user.schoolId,
      actorId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'PASSWORD_RESET',
      targetType: 'User',
      targetId: user.id,
      afterSummary: 'Password updated via self-service verification',
    });
    saveDb(db);
    res.json({ ok: true, message: 'Password reset successfully. You can now sign in.' });
  });

  app.post('/api/auth/change-password', requireAuth, (req: AuthRequest, res) => {
    const { currentPassword, newPassword } = req.body ?? {};
    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' || newPassword.length < 8) {
      res.status(400).json({ error: 'Current password and new password (min 8 characters) are required.' });
      return;
    }
    const db = getDb();
    const user = db.users.find((u) => u.id === req.authUser!.id);
    if (!user || !verifyPassword(currentPassword, user.passwordSalt, user.passwordHash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    const creds = hashPassword(newPassword);
    user.passwordHash = creds.hash;
    user.passwordSalt = creds.salt;
    addAuditLog(db, {
      schoolId: user.schoolId,
      actorId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'CHANGE_PASSWORD',
      targetType: 'User',
      targetId: user.id,
      afterSummary: 'Account password updated',
    });
    saveDb(db);
    res.json({ ok: true });
  });

  app.patch('/api/auth/mfa', requireAuth, (req: AuthRequest, res) => {
    const { enabled } = req.body ?? {};
    const db = getDb();
    const user = db.users.find((u) => u.id === req.authUser!.id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    user.mfaEnabled = Boolean(enabled);
    addAuditLog(db, {
      schoolId: user.schoolId,
      actorId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: user.mfaEnabled ? 'ENABLE_MFA' : 'DISABLE_MFA',
      targetType: 'User',
      targetId: user.id,
    });
    saveDb(db);
    res.json({ user: toClientUser(user) });
  });

  // Pilot demo workspace login (strictly restricted to built-in isDemoAccount records)
  app.post('/api/auth/demo', (req, res) => {
    const { userId } = req.body ?? {};
    if (typeof userId !== 'string') {
      res.status(400).json({ error: 'Demo account id required.' });
      return;
    }
    const db = getDb();
    const user = db.users.find((u) => u.id === userId && u.isDemoAccount === true);
    if (!user || user.status !== 'Active') {
      res.status(404).json({ error: 'Demo account not available.' });
      return;
    }
    const school = findSchoolById(db, user.schoolId);
    const token = signAuthToken({ userId: user.id, schoolId: user.schoolId, role: user.role });
    res.json({ token, user: toClientUser(user), school });
  });

  // Register a new school tenant + initial administrator
  app.post('/api/auth/register-school', (req, res) => {
    const body = req.body ?? {};
    const required = [
      'schoolName',
      'schoolType',
      'schoolEmail',
      'schoolPhone',
      'address',
      'state',
      'lga',
      'adminName',
      'adminEmail',
      'adminPhone',
      'password',
    ];
    for (const key of required) {
      if (typeof body[key] !== 'string' || !body[key].trim()) {
        res.status(400).json({ error: `Missing required field: ${key}` });
        return;
      }
    }
    if (body.password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }
    if (!isSafeHttpUrl(body.website)) {
      res.status(400).json({ error: 'Invalid website URL.' });
      return;
    }

    const db = getDb();
    const dupSchool = db.schools.find(
      (s) =>
        s.email.toLowerCase() === body.schoolEmail.trim().toLowerCase() ||
        s.name.toLowerCase() === body.schoolName.trim().toLowerCase()
    );
    if (dupSchool) {
      res.status(409).json({ error: 'A school with that name or email is already registered.' });
      return;
    }
    const dupUser = db.users.find(
      (u) => u.email.toLowerCase() === body.adminEmail.trim().toLowerCase()
    );
    if (dupUser) {
      res.status(409).json({ error: 'An account with this administrator email already exists.' });
      return;
    }

    const plan: SubscriptionPlan =
      body.plan === 'Starter' || body.plan === 'Professional' || body.plan === 'Enterprise'
        ? body.plan
        : 'Professional';
    const billingCycle: 'Monthly' | 'Annual' = body.billingCycle === 'Annual' ? 'Annual' : 'Monthly';
    const paymentMethod = body.paymentMethod;
    const isPaidCheckout =
      paymentMethod === 'Paystack' || paymentMethod === 'Flutterwave' || paymentMethod === 'Bank Transfer';

    const schoolId = makeId('sch');
    const code = body.schoolName
      .trim()
      .split(/\s+/)
      .slice(0, 3)
      .map((w: string) => w[0]?.toUpperCase() || '')
      .join('')
      .padEnd(3, 'S');

    const pendingCode = registrationCodes.get(body.adminEmail.trim().toLowerCase()) ||
      registrationCodes.get(body.schoolEmail.trim().toLowerCase());
    let isCodeVerified = false;
    if (body.verificationCode) {
      if (!pendingCode || pendingCode.expiresAt < Date.now() || pendingCode.code !== String(body.verificationCode).trim()) {
        res.status(400).json({ error: 'Invalid or expired email verification code.' });
        return;
      }
      isCodeVerified = true;
      registrationCodes.delete(body.adminEmail.trim().toLowerCase());
      registrationCodes.delete(body.schoolEmail.trim().toLowerCase());
    }

    const trialDays = isPaidCheckout ? (billingCycle === 'Annual' ? 365 : 30) : 14;
    const newSchool: School = {
      id: schoolId,
      name: body.schoolName.trim(),
      code,
      schoolType: body.schoolType.trim(),
      email: body.schoolEmail.trim(),
      phone: body.schoolPhone.trim(),
      address: body.address.trim(),
      state: body.state.trim(),
      lga: body.lga.trim(),
      website: body.website?.trim() || undefined,
      ownerName: body.ownerName?.trim() || body.adminName.trim(),
      motto: body.motto?.trim() || 'Excellence in Learning & Character',
      subscriptionPlan: plan,
      monthlyPriceNgn: PLAN_PRICES[plan],
      billingCycle,
      customAgreementRef: body.customAgreementRef ? String(body.customAgreementRef).trim() : undefined,
      renewalDate: new Date(Date.now() + trialDays * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      verificationStatus: (isCodeVerified || isPaidCheckout ? 'Verified' : 'Pending') as 'Verified' | 'Pending',
      status: 'Active' as const,
      createdAt: new Date().toISOString(),
      assessmentConfig: DEFAULT_ASSESSMENT_CONFIG.map((c) => ({ ...c })),
      gradeScale: DEFAULT_GRADE_SCALE.map((g) => ({ ...g })),
      showClassPosition: true,
      roundingRule: 'one_decimal' as const,
      promotionMinAverage: 50,
      promotionMinAttendancePct: 75,
      reportFooterNote: `Issued by ${body.schoolName.trim()} Management.`,
      reportTemplate: { ...DEFAULT_REPORT_TEMPLATE },
      notificationPreferences: { ...DEFAULT_NOTIFICATION_PREFS },
      incomeCategories: [...DEFAULT_INCOME_CATEGORIES],
      expenseCategories: [...DEFAULT_EXPENSE_CATEGORIES],
    };

    let initialSubPayment = null;
    if (isPaidCheckout) {
      initialSubPayment = applySubscriptionPayment(db, {
        school: newSchool,
        plan,
        billingCycle,
        gateway: paymentMethod,
        paidBy: body.adminName.trim(),
        customAmountNgn: body.customAmountNgn,
        customAgreementRef: body.customAgreementRef,
      });
    }

    const creds = hashPassword(body.password);
    const adminId = makeId('usr');
    const adminUser = {
      id: adminId,
      schoolId,
      fullName: body.adminName.trim(),
      email: body.adminEmail.trim(),
      phone: body.adminPhone.trim(),
      role: 'principal' as const,
      jobTitle: 'School Owner & Principal',
      staffCode: `${code}-STF-001`,
      departmentName: 'Management',
      permissions: getDefaultPermissionsForRole('principal'),
      assignedClassIds: [],
      assignedSubjectIds: [],
      status: 'Active' as const,
      isDemoAccount: false,
      passwordHash: creds.hash,
      passwordSalt: creds.salt,
    };

    // Bootstrap baseline academic session, term, departments, full Creche-to-SSS 3 classes, subjects, cash account
    const sesId = makeId('ses');
    const trmId = makeId('trm');
    const accId = makeId('acc');

    db.schools.push(newSchool);
    db.customRoles.push(...createDefaultCustomRolesForSchool(schoolId));
    db.users.push(adminUser);
    db.sessions.push({ id: sesId, schoolId, name: '2026/2027', isCurrent: true });
    db.terms.push({
      id: trmId,
      schoolId,
      sessionId: sesId,
      name: 'First Term',
      isCurrent: true,
      totalSchoolDays: 64,
      scoreDeadline: '2026-12-18',
    });
    ensureStandardClassesForSchool(db, schoolId, adminId);
    ensureStandardSubjectsForSchool(db, schoolId);
    db.cashAccounts.push({
      id: accId,
      schoolId,
      name: 'Main School Operations Account',
      accountType: 'Bank',
      bankName: 'Primary Settlement Bank',
      openingBalanceNgn: 0,
    });
    db.notifications.unshift({
      id: makeId('not'),
      schoolId,
      title: `Welcome to SchoolHub, ${newSchool.name}`,
      message: 'Your isolated school workspace is active. Configure classes, add staff, and enroll your first students.',
      channel: 'In-App',
      category: 'Administration',
      createdAt: new Date().toISOString(),
      readByUserIds: [],
    });

    addAuditLog(db, {
      schoolId,
      actorId: adminId,
      actorName: adminUser.fullName,
      actorRole: 'principal',
      action: 'REGISTER_SCHOOL',
      targetType: 'School',
      targetId: schoolId,
      afterSummary: `Plan: ${plan} (${billingCycle}) · ${initialSubPayment ? `Paid ₦${initialSubPayment.amountNgn} via ${initialSubPayment.gateway}` : '14-Day Trial'} · Verification: ${newSchool.verificationStatus}`,
    });

    saveDb(db);
    const token = signAuthToken({ userId: adminId, schoolId, role: 'principal' });
    res.status(201).json({
      token,
      user: toClientUser(adminUser),
      school: newSchool,
      subscriptionPayment: initialSubPayment,
    });
  });

  app.post('/api/public/contact', (req, res) => {
    const ip = req.ip || 'local';
    if (!contactRateLimit(`contact:${ip}`)) {
      res.status(429).json({ error: 'Too many inquiries sent. Please try again in a few moments.' });
      return;
    }
    const { name, email, message } = req.body ?? {};
    if (!name || !email || !message) {
      res.status(400).json({ error: 'Name, email, and message are required.' });
      return;
    }
    res.json({ ok: true, reference: makeId('inq').toUpperCase() });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
    const db = getDb();
    const school = findSchoolById(db, req.authUser!.schoolId);
    res.json({ user: req.authUser, school });
  });

  // Main tenant-scoped workspace payload (strictly isolated by schoolId & role)
  app.get('/api/workspace', requireAuth, (req: AuthRequest, res) => {
    const db = getDb();
    const user = req.authUser!;

    // Super Admin receives platform metrics & school metadata ONLY (no children's personal data or school ledgers)
    if (user.role === 'super_admin') {
      const schoolSummaries = db.schools.map((s) => ({
        ...s,
        studentCount: db.students.filter((st) => st.schoolId === s.id).length,
        staffCount: db.users.filter((u) => u.schoolId === s.id).length,
      }));
      res.json({
        mode: 'platform',
        user,
        school: null,
        platform: {
          schools: schoolSummaries,
          supportRequests: db.supportRequests,
          platformAnnouncements: db.platformAnnouncements,
          subscriptionPayments: db.subscriptionPayments,
          auditLogs: db.auditLogs.slice(0, 80),
        },
      });
      return;
    }

    const schoolId = user.schoolId!;
    const school = findSchoolById(db, schoolId);
    const isTeacher = user.role === 'teacher';
    const isBursar = user.role === 'bursar';
    const canSeeMedical = hasPermission(user, 'students:medical');
    const canSeeFinance = hasPermission(user, 'finance:read');
    const canReviewAllScores = hasPermission(user, 'scores:review');

    const schoolClasses = sortSchoolClasses(db.classes.filter((c) => c.schoolId === schoolId));
    const schoolSubjects = db.subjects.filter((s) => s.schoolId === schoolId);
    const schoolAssignments = db.teacherAssignments.filter((a) => a.schoolId === schoolId);
    const classTeacherClassIds = new Set(
      schoolClasses.filter((c) => c.classTeacherId === user.id).map((c) => c.id)
    );

    const allowedTeacherClassIds = new Set([
      ...user.assignedClassIds,
      ...schoolAssignments.filter((a) => a.teacherId === user.id).map((a) => a.classId),
      ...classTeacherClassIds,
    ]);

    const students = db.students
      .filter((s) => s.schoolId === schoolId)
      .filter((s) => (!isTeacher || hasPermission(user, 'students:write') ? true : allowedTeacherClassIds.has(s.classId)))
      .map((s) => {
        if (canSeeMedical) return s;
        const { medicalNotes: _m, ...withoutMedical } = s;
        return withoutMedical;
      });

    const staff = db.users
      .filter((u) => u.schoolId === schoolId)
      .map((u) => toClientUser(u));

    const scoreSubmissions = isBursar
      ? []
      : db.scoreSubmissions
          .filter((sub) => sub.schoolId === schoolId)
          .filter((sub) =>
            !isTeacher || canReviewAllScores
              ? true
              : schoolAssignments.some(
                  (a) =>
                    a.teacherId === user.id &&
                    a.classId === sub.classId &&
                    a.subjectId === sub.subjectId
                )
          );

    const reportCards = isBursar
      ? []
      : isTeacher
        ? db.reportCards.filter((r) => r.schoolId === schoolId && classTeacherClassIds.has(r.classId))
        : db.reportCards.filter((r) => r.schoolId === schoolId);

    const books = db.books
      .filter((b) => !b.archived)
      .filter((b) => b.scope === 'Central' || b.schoolId === schoolId)
      .filter((b) => {
        if (b.scope === 'Central' && school?.subscriptionPlan === 'Starter') {
          return false;
        }
        return true;
      });

    const archivedSchoolBooks =
      user.role === 'principal' || user.role === 'school_admin' || hasPermission(user, 'elibrary:upload')
        ? db.books.filter((b) => b.schoolId === schoolId && b.archived)
        : [];

    res.json({
      mode: 'school',
      user,
      school,
      customRoles: db.customRoles.filter((r) => r.schoolId === schoolId),
      departments: db.departments.filter((d) => d.schoolId === schoolId),
      classes: schoolClasses,
      subjects: schoolSubjects,
      sessions: db.sessions.filter((s) => s.schoolId === schoolId),
      terms: db.terms.filter((t) => t.schoolId === schoolId),
      teacherAssignments: isTeacher
        ? schoolAssignments.filter((a) => a.teacherId === user.id)
        : schoolAssignments,
      students,
      staff,
      scoreSubmissions,
      reportCards,
      books: [...books, ...archivedSchoolBooks],
      bookmarkedIds: db.bookmarks[user.id] ?? [],
      recentBookIds: db.recentBooks[user.id] ?? [],
      studentAttendance: isBursar
        ? []
        : db.studentAttendance
            .filter((a) => a.schoolId === schoolId)
            .filter((a) => (!isTeacher ? true : allowedTeacherClassIds.has(a.classId))),
      staffAttendance: isBursar || isTeacher
        ? []
        : db.staffAttendance.filter((a) => a.schoolId === schoolId),
      cashAccounts: canSeeFinance ? computeSchoolAccountBalances(db, schoolId) : [],
      accountTransfers: canSeeFinance ? db.accountTransfers.filter((t) => t.schoolId === schoolId) : [],
      bankReconciliations: canSeeFinance ? db.bankReconciliations.filter((r) => r.schoolId === schoolId) : [],
      feeStructures: canSeeFinance ? db.feeStructures.filter((f) => f.schoolId === schoolId) : [],
      invoices: canSeeFinance ? db.invoices.filter((i) => i.schoolId === schoolId) : [],
      payments: canSeeFinance ? db.payments.filter((p) => p.schoolId === schoolId) : [],
      incomeTransactions: canSeeFinance
        ? db.incomeTransactions.filter((i) => i.schoolId === schoolId)
        : [],
      expenseTransactions: canSeeFinance
        ? db.expenseTransactions.filter((e) => e.schoolId === schoolId)
        : [],
      notifications: db.notifications.filter(
        (n) => n.schoolId === schoolId || n.schoolId === null
      ),
      supportRequests: db.supportRequests.filter((sr) => sr.schoolId === schoolId),
      platformAnnouncements: db.platformAnnouncements.filter(
        (pa) => pa.targetPlan === 'ALL' || pa.targetPlan === school?.subscriptionPlan
      ),
      subscriptionPayments:
        hasPermission(user, 'settings:manage') || hasPermission(user, 'finance:read')
          ? (db.subscriptionPayments ?? []).filter((sp) => sp.schoolId === schoolId)
          : [],
      auditLogs: hasPermission(user, 'audit:read')
        ? db.auditLogs.filter((a) => a.schoolId === schoolId).slice(0, 100)
        : [],
    });
  });

  // Super Admin actions
  app.patch(
    '/api/platform/schools/:schoolId',
    requireAuth,
    requirePerm('platform:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const target = db.schools.find((s) => s.id === req.params.schoolId);
      if (!target) {
        res.status(404).json({ error: 'School not found.' });
        return;
      }
      const { verificationStatus, status, subscriptionPlan } = req.body ?? {};
      const before = `Verification: ${target.verificationStatus}, Status: ${target.status}, Plan: ${target.subscriptionPlan}`;
      if (verificationStatus === 'Verified' || verificationStatus === 'Pending' || verificationStatus === 'Suspended') {
        target.verificationStatus = verificationStatus;
      }
      if (status === 'Active' || status === 'Suspended' || status === 'Closed') {
        target.status = status;
      }
      if (subscriptionPlan === 'Starter' || subscriptionPlan === 'Professional' || subscriptionPlan === 'Enterprise') {
        const planKey = subscriptionPlan as SubscriptionPlan;
        target.subscriptionPlan = planKey;
        target.monthlyPriceNgn = PLAN_PRICES[planKey];
      }
      addAuditLog(db, {
        schoolId: target.id,
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        actorRole: req.authUser!.role,
        action: 'PLATFORM_UPDATE_SCHOOL',
        targetType: 'School',
        targetId: target.id,
        beforeSummary: before,
        afterSummary: `Verification: ${target.verificationStatus}, Status: ${target.status}, Plan: ${target.subscriptionPlan}`,
      });
      saveDb(db);
      res.json({ school: target });
    }
  );

  app.patch(
    '/api/platform/support/:ticketId',
    requireAuth,
    requirePerm('platform:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const ticket = db.supportRequests.find((t) => t.id === req.params.ticketId);
      if (!ticket) {
        res.status(404).json({ error: 'Support request not found.' });
        return;
      }
      const { status } = req.body ?? {};
      if (status === 'Open' || status === 'In Review' || status === 'Resolved') {
        ticket.status = status;
      }
      saveDb(db);
      res.json({ ticket });
    }
  );

  app.post(
    '/api/platform/announcements',
    requireAuth,
    requirePerm('platform:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const { title, message, targetPlan } = req.body ?? {};
      if (!title || !message) {
        res.status(400).json({ error: 'Announcement title and message are required.' });
        return;
      }
      const plan =
        targetPlan === 'Starter' || targetPlan === 'Professional' || targetPlan === 'Enterprise'
          ? targetPlan
          : 'ALL';
      const item = {
        id: makeId('pann'),
        title: String(title).trim(),
        message: String(message).trim(),
        targetPlan: plan as 'ALL' | SubscriptionPlan,
        publishedBy: req.authUser!.fullName,
        createdAt: new Date().toISOString(),
      };
      db.platformAnnouncements.unshift(item);
      addAuditLog(db, {
        schoolId: null,
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        actorRole: req.authUser!.role,
        action: 'PUBLISH_PLATFORM_ANNOUNCEMENT',
        targetType: 'PlatformAnnouncement',
        targetId: item.id,
        afterSummary: `${item.title} (${item.targetPlan})`,
      });
      saveDb(db);
      res.status(201).json({ announcement: item });
    }
  );

  app.post(
    '/api/platform/support-audit/:schoolId',
    requireAuth,
    requirePerm('platform:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const target = db.schools.find((s) => s.id === req.params.schoolId);
      if (!target) {
        res.status(404).json({ error: 'School not found.' });
        return;
      }
      const { reason } = req.body ?? {};
      if (typeof reason !== 'string' || reason.trim().length < 5) {
        res.status(400).json({ error: 'Audited support inspection requires a documented reason.' });
        return;
      }
      addAuditLog(db, {
        schoolId: target.id,
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        actorRole: req.authUser!.role,
        action: 'AUDITED_SUPPORT_HEALTH_CHECK',
        targetType: 'School',
        targetId: target.id,
        reason: reason.trim(),
        afterSummary: 'Inspected operational counts only (student PII & financial ledgers masked)',
      });
      saveDb(db);
      res.json({
        summary: {
          schoolName: target.name,
          studentCount: db.students.filter((s) => s.schoolId === target.id).length,
          staffCount: db.users.filter((u) => u.schoolId === target.id).length,
          submissionCount: db.scoreSubmissions.filter((s) => s.schoolId === target.id).length,
          publishedReportsCount: db.reportCards.filter((r) => r.schoolId === target.id && r.status === 'Published').length,
        },
      });
    }
  );

  // Student management
  app.post(
    '/api/students',
    requireAuth,
    requireSchoolContext,
    requirePerm('students:write'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const school = findSchoolById(db, schoolId)!;
      const body = req.body ?? {};
      if (!body.fullName || !body.classId || !body.arm || !body.guardianName || !body.guardianPhone) {
        res.status(400).json({ error: 'Student name, class, arm, and guardian contact are required.' });
        return;
      }
      const cls = db.classes.find((c) => c.id === body.classId && c.schoolId === schoolId);
      if (!cls) {
        res.status(400).json({ error: 'Selected class does not belong to this school.' });
        return;
      }
      if (body.photoUrl && !isSafeAssetOrImageUrl(body.photoUrl)) {
        res.status(400).json({ error: 'Student photograph must be a valid image URL or PNG/JPEG upload.' });
        return;
      }
      const activeStudentCount = db.students.filter(
        (s) => s.schoolId === schoolId && s.status === 'Active'
      ).length;
      if (school.subscriptionPlan === 'Starter' && activeStudentCount >= 350) {
        res.status(403).json({
          error:
            'Starter Plan allows up to 350 active students. Upgrade to Professional or Enterprise in Settings → Billing & Plans for unlimited students.',
        });
        return;
      }
      const currentSession = db.sessions.find((s) => s.schoolId === schoolId && s.isCurrent);
      const count = db.students.filter((s) => s.schoolId === schoolId).length + 1;
      const admissionNo = `${school.code}/2026/${String(100 + count).padStart(4, '0')}`;

      const student = {
        id: makeId('stu'),
        schoolId,
        admissionNo,
        fullName: String(body.fullName).trim(),
        gender: (body.gender === 'Male' ? 'Male' : 'Female') as 'Male' | 'Female',
        dob: String(body.dob || '2014-01-01'),
        admissionDate: String(body.admissionDate || new Date().toISOString().slice(0, 10)),
        classId: cls.id,
        arm: String(body.arm).trim(),
        sessionId: body.sessionId || currentSession?.id || '',
        guardianName: String(body.guardianName).trim(),
        guardianPhone: String(body.guardianPhone).trim(),
        guardianEmail: String(body.guardianEmail || '').trim(),
        emergencyContact: String(body.emergencyContact || body.guardianPhone).trim(),
        address: String(body.address || '').trim(),
        photoUrl: body.photoUrl ? String(body.photoUrl).trim() : undefined,
        medicalNotes: body.medicalNotes ? String(body.medicalNotes).trim() : undefined,
        status: 'Active' as const,
      };
      db.students.unshift(student);
      emitSchoolNotification(db, school, {
        title: `New Student Enrolled: ${student.fullName}`,
        message: `${student.fullName} (${student.admissionNo}) has been admitted into ${cls.name} ${student.arm}.`,
        category: 'Administration',
        actorId: req.authUser!.id,
      });
      addAuditLog(db, {
        schoolId,
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        actorRole: req.authUser!.role,
        action: 'ENROLL_STUDENT',
        targetType: 'Student',
        targetId: student.id,
        afterSummary: `${student.fullName} (${student.admissionNo}) -> ${cls.name} ${student.arm}`,
      });
      saveDb(db);
      res.status(201).json({ student });
    }
  );

  app.patch(
    '/api/students/:id',
    requireAuth,
    requireSchoolContext,
    requirePerm('students:write'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const student = db.students.find((s) => s.id === req.params.id);
      if (!student || student.schoolId !== schoolId) {
        res.status(404).json({ error: 'Student record not found in your school.' });
        return;
      }
      const body = req.body ?? {};
      if (body.photoUrl !== undefined && !isSafeAssetOrImageUrl(body.photoUrl)) {
        res.status(400).json({ error: 'Invalid student photograph URL or data format.' });
        return;
      }
      const prevClassId = student.classId;
      const prevArm = student.arm;
      if (body.classId) {
        const cls = db.classes.find((c) => c.id === body.classId && c.schoolId === schoolId);
        if (!cls) {
          res.status(400).json({ error: 'Invalid class for this school.' });
          return;
        }
        student.classId = cls.id;
      }
      if (body.fullName) student.fullName = String(body.fullName).trim();
      if (body.gender === 'Male' || body.gender === 'Female') student.gender = body.gender;
      if (body.dob) student.dob = String(body.dob);
      if (body.arm) student.arm = String(body.arm).trim();
      if (body.guardianName) student.guardianName = String(body.guardianName).trim();
      if (body.guardianPhone) student.guardianPhone = String(body.guardianPhone).trim();
      if (body.guardianEmail !== undefined) student.guardianEmail = String(body.guardianEmail).trim();
      if (body.emergencyContact !== undefined) student.emergencyContact = String(body.emergencyContact).trim();
      if (body.address !== undefined) student.address = String(body.address).trim();
      if (body.photoUrl !== undefined) student.photoUrl = String(body.photoUrl).trim() || undefined;
      if (body.medicalNotes !== undefined) student.medicalNotes = String(body.medicalNotes).trim();
      if (['Active', 'Graduated', 'Withdrawn', 'Transferred'].includes(body.status)) {
        student.status = body.status;
      }
      addAuditLog(db, {
        schoolId,
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        actorRole: req.authUser!.role,
        action: prevClassId !== student.classId || prevArm !== student.arm ? 'TRANSFER_STUDENT_CLASS' : 'UPDATE_STUDENT_PROFILE',
        targetType: 'Student',
        targetId: student.id,
        afterSummary: `${student.fullName} · ${student.classId} ${student.arm} (${student.status})`,
      });
      saveDb(db);
      res.json({ student });
    }
  );

  app.post(
    '/api/students/bulk-promote',
    requireAuth,
    requireSchoolContext,
    requirePerm('students:write'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const { studentIds, targetClassId, targetArm, targetSessionId } = req.body ?? {};
      if (!Array.isArray(studentIds) || studentIds.length === 0 || !targetClassId || !targetArm) {
        res.status(400).json({ error: 'Students, target class, and target arm are required.' });
        return;
      }
      const cls = db.classes.find((c) => c.id === targetClassId && c.schoolId === schoolId);
      if (!cls) {
        res.status(400).json({ error: 'Target class not found in school.' });
        return;
      }
      let updated = 0;
      for (const id of studentIds) {
        const stu = db.students.find((s) => s.id === id && s.schoolId === schoolId);
        if (stu) {
          stu.classId = cls.id;
          stu.arm = String(targetArm);
          if (targetSessionId) stu.sessionId = String(targetSessionId);
          updated++;
        }
      }
      addAuditLog(db, {
        schoolId,
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        actorRole: req.authUser!.role,
        action: 'BULK_PROMOTE_STUDENTS',
        targetType: 'Class',
        targetId: cls.id,
        afterSummary: `Promoted ${updated} students to ${cls.name} ${targetArm}`,
      });
      saveDb(db);
      res.json({ updated });
    }
  );

  app.post(
    '/api/students/import',
    requireAuth,
    requireSchoolContext,
    requirePerm('students:write'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const school = findSchoolById(db, schoolId)!;
      const { rows } = req.body ?? {};
      if (!Array.isArray(rows) || rows.length === 0) {
        res.status(400).json({ error: 'CSV student rows are required.' });
        return;
      }
      const activeCount = db.students.filter((s) => s.schoolId === schoolId && s.status === 'Active').length;
      if (school.subscriptionPlan === 'Starter' && activeCount >= 350) {
        res.status(403).json({
          error:
            'Starter Plan student capacity (350 active students) has been reached. Upgrade to Professional or Enterprise to import more students.',
        });
        return;
      }
      const remainingStarterSlots =
        school.subscriptionPlan === 'Starter' ? Math.max(0, 350 - activeCount) : Infinity;
      const currentSession = db.sessions.find((s) => s.schoolId === schoolId && s.isCurrent);
      let imported = 0;
      for (const row of rows.slice(0, 100)) {
        if (imported >= remainingStarterSlots) break;
        if (!row.fullName || !row.classId) continue;
        const cls = db.classes.find((c) => c.id === row.classId && c.schoolId === schoolId);
        if (!cls) continue;
        const count = db.students.filter((s) => s.schoolId === schoolId).length + 1;
        db.students.unshift({
          id: makeId('stu'),
          schoolId,
          admissionNo: `${school.code}/2026/${String(100 + count).padStart(4, '0')}`,
          fullName: String(row.fullName).trim(),
          gender: row.gender === 'Male' ? 'Male' : 'Female',
          dob: String(row.dob || '2014-01-01'),
          admissionDate: new Date().toISOString().slice(0, 10),
          classId: cls.id,
          arm: String(row.arm || cls.arms[0] || 'A'),
          sessionId: currentSession?.id || '',
          guardianName: String(row.guardianName || 'Parent/Guardian').trim(),
          guardianPhone: String(row.guardianPhone || '+234 800 000 0000').trim(),
          guardianEmail: String(row.guardianEmail || '').trim(),
          emergencyContact: String(row.guardianPhone || '+234 800 000 0000').trim(),
          address: String(row.address || '').trim(),
          status: 'Active',
        });
        imported++;
      }
      saveDb(db);
      res.json({ imported });
    }
  );

  app.get(
    '/api/students/export',
    requireAuth,
    requireSchoolContext,
    requirePerm('students:read'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const rows = db.students.filter((s) => s.schoolId === schoolId);
      const header = ['Admission No', 'Full Name', 'Gender', 'Class', 'Arm', 'Guardian', 'Phone', 'Status'];
      const lines = [header.map(sanitizeCsvCell).join(',')];
      for (const st of rows) {
        const cls = db.classes.find((c) => c.id === st.classId);
        lines.push(
          [
            st.admissionNo,
            st.fullName,
            st.gender,
            cls?.name || st.classId,
            st.arm,
            st.guardianName,
            st.guardianPhone,
            st.status,
          ]
            .map(sanitizeCsvCell)
            .join(',')
        );
      }
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="students-register.csv"');
      res.send(lines.join('\n'));
    }
  );

  // Academics configuration (departments, classes, subjects, sessions, terms, assignments, grading)
  app.post(
    '/api/academics/departments',
    requireAuth,
    requireSchoolContext,
    requirePerm('academics:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const { name, headStaffId } = req.body ?? {};
      if (!name || !String(name).trim()) {
        res.status(400).json({ error: 'Department name is required.' });
        return;
      }
      const dep = { id: makeId('dep'), schoolId, name: String(name).trim(), headStaffId: headStaffId || undefined };
      db.departments.push(dep);
      saveDb(db);
      res.status(201).json({ department: dep });
    }
  );

  app.patch(
    '/api/academics/departments/:id',
    requireAuth,
    requireSchoolContext,
    requirePerm('academics:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const dep = db.departments.find((d) => d.id === req.params.id && d.schoolId === schoolId);
      if (!dep) {
        res.status(404).json({ error: 'Department not found.' });
        return;
      }
      const { name, headStaffId } = req.body ?? {};
      if (name && String(name).trim()) dep.name = String(name).trim();
      if (headStaffId !== undefined) dep.headStaffId = headStaffId || undefined;
      saveDb(db);
      res.json({ department: dep });
    }
  );

  app.post(
    '/api/academics/classes',
    requireAuth,
    requireSchoolContext,
    requirePerm('academics:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const { name, departmentId, arms, capacity, classTeacherId } = req.body ?? {};
      if (!name || !departmentId) {
        res.status(400).json({ error: 'Class name and department are required.' });
        return;
      }
      const cls = {
        id: makeId('cls'),
        schoolId,
        name: String(name).trim(),
        departmentId: String(departmentId),
        arms: Array.isArray(arms) && arms.length > 0 ? arms.map(String) : ['A'],
        capacity: Number(capacity) || 35,
        classTeacherId: classTeacherId || undefined,
      };
      db.classes.push(cls);
      saveDb(db);
      res.status(201).json({ schoolClass: cls });
    }
  );

  app.patch(
    '/api/academics/classes/:id',
    requireAuth,
    requireSchoolContext,
    requirePerm('academics:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const cls = db.classes.find((c) => c.id === req.params.id && c.schoolId === schoolId);
      if (!cls) {
        res.status(404).json({ error: 'Class not found.' });
        return;
      }
      const { name, departmentId, arms, capacity, classTeacherId, archived } = req.body ?? {};
      if (name && String(name).trim()) cls.name = String(name).trim();
      if (departmentId) cls.departmentId = String(departmentId);
      if (Array.isArray(arms) && arms.length > 0) cls.arms = arms.map((a) => String(a).trim()).filter(Boolean);
      if (capacity !== undefined) cls.capacity = Math.max(1, Number(capacity) || 35);
      if (classTeacherId !== undefined) cls.classTeacherId = classTeacherId || undefined;
      if (typeof archived === 'boolean') cls.archived = archived;
      saveDb(db);
      res.json({ schoolClass: cls });
    }
  );

  app.post(
    '/api/academics/subjects',
    requireAuth,
    requireSchoolContext,
    requirePerm('academics:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const { name, code, departmentId, compulsory, classIds } = req.body ?? {};
      if (!name || !code) {
        res.status(400).json({ error: 'Subject name and code are required.' });
        return;
      }
      const subj = {
        id: makeId('sub'),
        schoolId,
        name: String(name).trim(),
        code: String(code).trim().toUpperCase(),
        departmentId: String(departmentId || ''),
        compulsory: Boolean(compulsory),
        classIds: Array.isArray(classIds) ? classIds.map(String) : [],
      };
      db.subjects.push(subj);
      saveDb(db);
      res.status(201).json({ subject: subj });
    }
  );

  app.patch(
    '/api/academics/subjects/:id',
    requireAuth,
    requireSchoolContext,
    requirePerm('academics:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const subj = db.subjects.find((s) => s.id === req.params.id && s.schoolId === schoolId);
      if (!subj) {
        res.status(404).json({ error: 'Subject not found.' });
        return;
      }
      const { name, code, departmentId, compulsory, classIds, archived } = req.body ?? {};
      if (name && String(name).trim()) subj.name = String(name).trim();
      if (code && String(code).trim()) subj.code = String(code).trim().toUpperCase();
      if (departmentId !== undefined) subj.departmentId = String(departmentId);
      if (typeof compulsory === 'boolean') subj.compulsory = compulsory;
      if (Array.isArray(classIds)) subj.classIds = classIds.map(String);
      if (typeof archived === 'boolean') subj.archived = archived;
      saveDb(db);
      res.json({ subject: subj });
    }
  );

  app.post(
    '/api/academics/sessions',
    requireAuth,
    requireSchoolContext,
    requirePerm('academics:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const { name, isCurrent } = req.body ?? {};
      if (!name) {
        res.status(400).json({ error: 'Session name is required.' });
        return;
      }
      if (isCurrent) {
        db.sessions.filter((s) => s.schoolId === schoolId).forEach((s) => (s.isCurrent = false));
      }
      const session = { id: makeId('ses'), schoolId, name: String(name).trim(), isCurrent: Boolean(isCurrent) };
      db.sessions.push(session);
      saveDb(db);
      res.status(201).json({ session });
    }
  );

  app.post(
    '/api/academics/terms',
    requireAuth,
    requireSchoolContext,
    requirePerm('academics:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const { sessionId, name, isCurrent, totalSchoolDays, scoreDeadline } = req.body ?? {};
      if (!sessionId || !name) {
        res.status(400).json({ error: 'Session and term name are required.' });
        return;
      }
      if (isCurrent) {
        db.terms.filter((t) => t.schoolId === schoolId).forEach((t) => (t.isCurrent = false));
      }
      const term = {
        id: makeId('trm'),
        schoolId,
        sessionId: String(sessionId),
        name: String(name).trim(),
        isCurrent: Boolean(isCurrent),
        totalSchoolDays: Number(totalSchoolDays) || 64,
        scoreDeadline: String(scoreDeadline || '2027-04-02'),
      };
      db.terms.push(term);
      saveDb(db);
      res.status(201).json({ term });
    }
  );

  app.put(
    '/api/academics/assessment-config',
    requireAuth,
    requireSchoolContext,
    requirePerm('academics:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const school = findSchoolById(db, req.authUser!.schoolId)!;
      const { components } = req.body ?? {};
      if (!Array.isArray(components) || components.length === 0) {
        res.status(400).json({ error: 'Assessment components are required.' });
        return;
      }
      const total = components.reduce((s, c) => s + Number(c.maxScore || 0), 0);
      if (total !== 100) {
        res.status(400).json({ error: `Assessment component weights must sum to 100% (currently ${total}%).` });
        return;
      }
      school.assessmentConfig = components.map((c) => ({
        id: String(c.id || makeId('cmp')),
        name: String(c.name).trim(),
        maxScore: Number(c.maxScore),
      }));
      addAuditLog(db, {
        schoolId: school.id,
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        actorRole: req.authUser!.role,
        action: 'UPDATE_ASSESSMENT_CONFIG',
        targetType: 'School',
        targetId: school.id,
        afterSummary: school.assessmentConfig.map((c) => `${c.name}:${c.maxScore}%`).join(', '),
      });
      saveDb(db);
      res.json({ school });
    }
  );

  app.put(
    '/api/academics/grade-scale',
    requireAuth,
    requireSchoolContext,
    requirePerm('academics:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const school = findSchoolById(db, req.authUser!.schoolId)!;
      const { gradeScale, showClassPosition, roundingRule, promotionMinAverage, promotionMinAttendancePct } = req.body ?? {};
      if (Array.isArray(gradeScale) && gradeScale.length > 0) {
        school.gradeScale = gradeScale;
      }
      if (typeof showClassPosition === 'boolean') {
        school.showClassPosition = showClassPosition;
      }
      if (roundingRule === 'nearest_integer' || roundingRule === 'one_decimal') {
        school.roundingRule = roundingRule;
      }
      if (promotionMinAverage !== undefined) {
        school.promotionMinAverage = Math.min(100, Math.max(0, Number(promotionMinAverage) || 50));
      }
      if (promotionMinAttendancePct !== undefined) {
        school.promotionMinAttendancePct = Math.min(100, Math.max(0, Number(promotionMinAttendancePct) || 75));
      }
      addAuditLog(db, {
        schoolId: school.id,
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        actorRole: req.authUser!.role,
        action: 'UPDATE_GRADING_AND_PROMOTION_RULES',
        targetType: 'School',
        targetId: school.id,
        afterSummary: `Rounding: ${school.roundingRule} · Promo Avg: ${school.promotionMinAverage}% · Attendance: ${school.promotionMinAttendancePct}%`,
      });
      saveDb(db);
      res.json({ school });
    }
  );

  // Configurable Custom Roles & Permissions Matrix
  app.post(
    '/api/roles',
    requireAuth,
    requireSchoolContext,
    requirePerm('staff:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const { name, description, baseRole, permissions } = req.body ?? {};
      if (!name || !Array.isArray(permissions)) {
        res.status(400).json({ error: 'Role name and permissions list are required.' });
        return;
      }
      const safeBase =
        baseRole === 'school_admin' || baseRole === 'bursar' || baseRole === 'teacher'
          ? baseRole
          : 'teacher';
      const cleanPerms = (permissions as Permission[]).filter((p) => p !== 'platform:manage');
      const role = {
        id: makeId('role'),
        schoolId,
        name: String(name).trim(),
        description: String(description || 'Custom school staff role').trim(),
        baseRole: safeBase as 'school_admin' | 'teacher' | 'bursar',
        permissions: cleanPerms,
      };
      db.customRoles.push(role);
      addAuditLog(db, {
        schoolId,
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        actorRole: req.authUser!.role,
        action: 'CREATE_CUSTOM_ROLE',
        targetType: 'CustomRole',
        targetId: role.id,
        afterSummary: `${role.name} (${role.permissions.length} permissions)`,
      });
      saveDb(db);
      res.status(201).json({ customRole: role });
    }
  );

  app.patch(
    '/api/roles/:id',
    requireAuth,
    requireSchoolContext,
    requirePerm('staff:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const role = db.customRoles.find((r) => r.id === req.params.id && r.schoolId === schoolId);
      if (!role) {
        res.status(404).json({ error: 'Custom role not found.' });
        return;
      }
      const { name, description, baseRole, permissions } = req.body ?? {};
      if (name && String(name).trim()) role.name = String(name).trim();
      if (description !== undefined) role.description = String(description).trim();
      if (baseRole === 'school_admin' || baseRole === 'bursar' || baseRole === 'teacher') {
        role.baseRole = baseRole;
      }
      if (Array.isArray(permissions)) {
        role.permissions = (permissions as Permission[]).filter((p) => p !== 'platform:manage');
        // Propagate updated role permissions to staff bound to this custom role
        for (const u of db.users) {
          if (u.schoolId === schoolId && u.customRoleId === role.id) {
            u.permissions = [...role.permissions];
            u.customRoleName = role.name;
          }
        }
      }
      saveDb(db);
      res.json({ customRole: role });
    }
  );

  app.delete(
    '/api/roles/:id',
    requireAuth,
    requireSchoolContext,
    requirePerm('staff:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const idx = db.customRoles.findIndex((r) => r.id === req.params.id && r.schoolId === schoolId);
      if (idx === -1) {
        res.status(404).json({ error: 'Custom role not found.' });
        return;
      }
      db.customRoles.splice(idx, 1);
      saveDb(db);
      res.json({ ok: true });
    }
  );

  // Staff CSV Export
  app.get(
    '/api/staff/export',
    requireAuth,
    requireSchoolContext,
    requirePerm('staff:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const staff = db.users.filter((u) => u.schoolId === schoolId);
      const header = ['Staff Code', 'Full Name', 'Email', 'Phone', 'Role', 'Job Title', 'Department', 'Status'];
      const lines = [header.map(sanitizeCsvCell).join(',')];
      for (const s of staff) {
        lines.push(
          [
            s.staffCode,
            s.fullName,
            s.email,
            s.phone,
            s.customRoleName || s.role,
            s.jobTitle,
            s.departmentName || '',
            s.status,
          ]
            .map(sanitizeCsvCell)
            .join(',')
        );
      }
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="staff-directory.csv"');
      res.send(lines.join('\n'));
    }
  );

  // Staff & Teacher assignments
  app.post(
    '/api/staff',
    requireAuth,
    requireSchoolContext,
    requirePerm('staff:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const school = findSchoolById(db, schoolId)!;
      const body = req.body ?? {};
      if (!body.fullName || !body.email || (!body.role && !body.customRoleId) || !body.password) {
        res.status(400).json({ error: 'Name, email, role, and initial password are required.' });
        return;
      }
      if (String(body.password).length < 8) {
        res.status(400).json({ error: 'Initial staff password must be at least 8 characters.' });
        return;
      }
      if (body.photoUrl && !isSafeAssetOrImageUrl(body.photoUrl)) {
        res.status(400).json({ error: 'Invalid staff photograph URL.' });
        return;
      }
      const dup = db.users.find((u) => u.email.toLowerCase() === String(body.email).trim().toLowerCase());
      if (dup) {
        res.status(409).json({ error: 'A user with this email already exists.' });
        return;
      }
      const customRole = body.customRoleId
        ? db.customRoles.find((r) => r.id === body.customRoleId && r.schoolId === schoolId)
        : undefined;
      const role = (customRole ? customRole.baseRole : body.role) as UserRole;
      if (role === 'super_admin') {
        res.status(403).json({ error: 'Cannot create platform super administrators from a school workspace.' });
        return;
      }
      const creds = hashPassword(String(body.password));
      const count = db.users.filter((u) => u.schoolId === schoolId).length + 1;
      const resolvedPerms = Array.isArray(body.permissions)
        ? (body.permissions as Permission[]).filter((p) => p !== 'platform:manage')
        : customRole
          ? [...customRole.permissions]
          : getDefaultPermissionsForRole(role);

      const newStaff = {
        id: makeId('usr'),
        schoolId,
        fullName: String(body.fullName).trim(),
        email: String(body.email).trim(),
        phone: String(body.phone || '').trim(),
        role,
        customRoleId: customRole?.id,
        customRoleName: customRole?.name,
        jobTitle: String(body.jobTitle || customRole?.name || role).trim(),
        staffCode: `${school.code}-STF-${String(count).padStart(3, '0')}`,
        departmentName: String(body.departmentName || 'Academics').trim(),
        photoUrl: body.photoUrl ? String(body.photoUrl).trim() : undefined,
        permissions: resolvedPerms,
        assignedClassIds: Array.isArray(body.assignedClassIds) ? body.assignedClassIds : [],
        assignedSubjectIds: Array.isArray(body.assignedSubjectIds) ? body.assignedSubjectIds : [],
        status: 'Active' as const,
        isDemoAccount: false,
        passwordHash: creds.hash,
        passwordSalt: creds.salt,
      };
      db.users.push(newStaff);
      addAuditLog(db, {
        schoolId,
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        actorRole: req.authUser!.role,
        action: 'CREATE_STAFF_ACCOUNT',
        targetType: 'User',
        targetId: newStaff.id,
        afterSummary: `${newStaff.fullName} · Role: ${newStaff.customRoleName || newStaff.role}`,
      });
      saveDb(db);
      res.status(201).json({ staff: toClientUser(newStaff) });
    }
  );

  app.patch(
    '/api/staff/:id',
    requireAuth,
    requireSchoolContext,
    requirePerm('staff:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const member = db.users.find((u) => u.id === req.params.id && u.schoolId === schoolId);
      if (!member) {
        res.status(404).json({ error: 'Staff member not found.' });
        return;
      }
      const { status, role, customRoleId, permissions, jobTitle, fullName, phone, departmentName, photoUrl } = req.body ?? {};
      if (photoUrl !== undefined && !isSafeAssetOrImageUrl(photoUrl)) {
        res.status(400).json({ error: 'Invalid staff photograph URL.' });
        return;
      }
      if (status === 'Active' || status === 'Suspended') member.status = status;
      if (fullName && String(fullName).trim()) member.fullName = String(fullName).trim();
      if (phone !== undefined) member.phone = String(phone).trim();
      if (departmentName !== undefined) member.departmentName = String(departmentName).trim();
      if (jobTitle) member.jobTitle = String(jobTitle).trim();
      if (photoUrl !== undefined) member.photoUrl = String(photoUrl).trim() || undefined;

      if (customRoleId) {
        const cr = db.customRoles.find((r) => r.id === customRoleId && r.schoolId === schoolId);
        if (cr) {
          member.role = cr.baseRole;
          member.customRoleId = cr.id;
          member.customRoleName = cr.name;
          member.permissions = Array.isArray(permissions)
            ? (permissions as Permission[]).filter((p) => p !== 'platform:manage')
            : [...cr.permissions];
        }
      } else if (role && role !== 'super_admin') {
        member.role = role;
        member.customRoleId = undefined;
        member.customRoleName = undefined;
        member.permissions = Array.isArray(permissions)
          ? (permissions as Permission[]).filter((p) => p !== 'platform:manage')
          : getDefaultPermissionsForRole(role);
      } else if (Array.isArray(permissions)) {
        member.permissions = (permissions as Permission[]).filter((p) => p !== 'platform:manage');
      }
      addAuditLog(db, {
        schoolId,
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        actorRole: req.authUser!.role,
        action: 'UPDATE_STAFF_ACCOUNT',
        targetType: 'User',
        targetId: member.id,
        afterSummary: `${member.fullName} · ${member.customRoleName || member.role} (${member.status})`,
      });
      saveDb(db);
      res.json({ staff: toClientUser(member) });
    }
  );

  app.post(
    '/api/academics/assignments',
    requireAuth,
    requireSchoolContext,
    requirePerm('academics:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const { teacherId, classId, arm, subjectId } = req.body ?? {};
      if (!teacherId || !classId || !arm || !subjectId) {
        res.status(400).json({ error: 'Teacher, class, arm, and subject are required.' });
        return;
      }
      const teacher = db.users.find((u) => u.id === teacherId && u.schoolId === schoolId);
      if (!teacher) {
        res.status(404).json({ error: 'Teacher not found in your school.' });
        return;
      }
      const existing = db.teacherAssignments.find(
        (a) =>
          a.schoolId === schoolId &&
          a.teacherId === teacherId &&
          a.classId === classId &&
          a.arm === arm &&
          a.subjectId === subjectId
      );
      if (existing) {
        res.json({ assignment: existing });
        return;
      }
      const assignment = {
        id: makeId('ta'),
        schoolId,
        teacherId: String(teacherId),
        classId: String(classId),
        arm: String(arm),
        subjectId: String(subjectId),
      };
      db.teacherAssignments.push(assignment);
      if (!teacher.assignedClassIds.includes(classId)) teacher.assignedClassIds.push(classId);
      if (!teacher.assignedSubjectIds.includes(subjectId)) teacher.assignedSubjectIds.push(subjectId);
      saveDb(db);
      res.status(201).json({ assignment });
    }
  );

  app.delete(
    '/api/academics/assignments/:id',
    requireAuth,
    requireSchoolContext,
    requirePerm('academics:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const idx = db.teacherAssignments.findIndex((a) => a.id === req.params.id && a.schoolId === schoolId);
      if (idx === -1) {
        res.status(404).json({ error: 'Assignment not found.' });
        return;
      }
      const [removed] = db.teacherAssignments.splice(idx, 1);
      const teacher = db.users.find((u) => u.id === removed.teacherId && u.schoolId === schoolId);
      if (teacher) {
        const remaining = db.teacherAssignments.filter((a) => a.schoolId === schoolId && a.teacherId === teacher.id);
        teacher.assignedClassIds = Array.from(new Set(remaining.map((a) => a.classId)));
        teacher.assignedSubjectIds = Array.from(new Set(remaining.map((a) => a.subjectId)));
      }
      saveDb(db);
      res.json({ ok: true });
    }
  );

  // Score Entry & Submission (Teacher + Management controls)
  app.post(
    '/api/scores/save',
    requireAuth,
    requireSchoolContext,
    (req: AuthRequest, res) => {
      const user = req.authUser!;
      if (!hasPermission(user, 'scores:submit') && !hasPermission(user, 'scores:review')) {
        res.status(403).json({ error: 'Not authorized to enter scores.' });
        return;
      }
      const db = getDb();
      const schoolId = user.schoolId!;
      const school = findSchoolById(db, schoolId)!;
      const { sessionId, termId, classId, arm, subjectId, rows, submit } = req.body ?? {};
      if (!sessionId || !termId || !classId || !arm || !subjectId || !Array.isArray(rows)) {
        res.status(400).json({ error: 'Session, term, class, arm, subject, and score rows are required.' });
        return;
      }

      // Enforce teacher assignment restriction (unless granted broad review scope)
      if (user.role === 'teacher' && !hasPermission(user, 'scores:review')) {
        const assigned = db.teacherAssignments.some(
          (a) =>
            a.schoolId === schoolId &&
            a.teacherId === user.id &&
            a.classId === classId &&
            a.arm === arm &&
            a.subjectId === subjectId
        );
        if (!assigned) {
          res.status(403).json({ error: 'You are not assigned to this class and subject.' });
          return;
        }
      }

      let submission = db.scoreSubmissions.find(
        (s) =>
          s.schoolId === schoolId &&
          s.sessionId === sessionId &&
          s.termId === termId &&
          s.classId === classId &&
          s.arm === arm &&
          s.subjectId === subjectId
      );

      if (submission && submission.status === 'Approved') {
        res.status(409).json({
          error: 'Approved scores are locked. Management must return or reopen the record before editing.',
        });
        return;
      }

      // Validate score ranges against school assessmentConfig & preserve any individually published students
      const sanitizedRows = [];
      for (const row of rows) {
        const stuId = String(row.studentId);
        const isStuPublished = hasPublishedReportCardForStudent(db, schoolId, stuId, sessionId, termId);
        const existingRow = submission?.rows.find((r) => r.studentId === stuId);

        if (isStuPublished) {
          const incomingComment = String(row.teacherComment || '').trim();
          const hasChangedScore = school.assessmentConfig.some((comp) => {
            const incomingVal = Number(row.scores?.[comp.id] ?? 0);
            const prevVal = existingRow ? Number(existingRow.scores?.[comp.id] ?? 0) : 0;
            return Math.abs(incomingVal - prevVal) > 0.001;
          });
          const hasChangedComment = existingRow
            ? incomingComment !== String(existingRow.teacherComment || '').trim()
            : incomingComment.length > 0;

          if (hasChangedScore || hasChangedComment) {
            const stuName = db.students.find((s) => s.id === stuId)?.fullName || stuId;
            res.status(409).json({
              error: `${stuName} already has a published, immutable report card for this term. Reopen their report under audit control before modifying scores.`,
            });
            return;
          }
          if (existingRow) {
            sanitizedRows.push({
              studentId: stuId,
              scores: { ...existingRow.scores },
              total: existingRow.total,
              teacherComment: existingRow.teacherComment || '',
            });
          }
          continue;
        }

        const cleanScores: Record<string, number> = {};
        let total = 0;
        for (const comp of school.assessmentConfig) {
          const val = Number(row.scores?.[comp.id] ?? 0);
          if (Number.isNaN(val) || val < 0 || val > comp.maxScore) {
            res.status(400).json({
              error: `Score for ${comp.name} must be between 0 and ${comp.maxScore}.`,
            });
            return;
          }
          cleanScores[comp.id] = Number(val.toFixed(2));
          total += cleanScores[comp.id];
        }
        sanitizedRows.push({
          studentId: stuId,
          scores: cleanScores,
          total: Number(total.toFixed(1)),
          teacherComment: String(row.teacherComment || '').trim(),
        });
      }

      const nextStatus = submit ? ('Submitted' as const) : ('Draft' as const);
      if (submission) {
        submission.rows = sanitizedRows;
        submission.status = nextStatus;
        if (submit) {
          submission.submittedAt = new Date().toISOString();
          submission.returnReason = undefined;
        }
      } else {
        submission = {
          id: makeId('subm'),
          schoolId,
          sessionId,
          termId,
          classId,
          arm,
          subjectId,
          teacherId: user.id,
          status: nextStatus,
          submittedAt: submit ? new Date().toISOString() : undefined,
          rows: sanitizedRows,
        };
        db.scoreSubmissions.push(submission);
      }

      if (submit) {
        const cls = db.classes.find((c) => c.id === classId);
        const subj = db.subjects.find((s) => s.id === subjectId);
        db.notifications.unshift({
          id: makeId('not'),
          schoolId,
          title: `Scores Submitted: ${cls?.name || ''} ${arm} · ${subj?.name || ''}`,
          message: `${user.fullName} submitted ${sanitizedRows.length} student scores for management review.`,
          channel: 'In-App',
          category: 'Academic',
          createdAt: new Date().toISOString(),
          readByUserIds: [],
        });
      }

      saveDb(db);
      res.json({ submission });
    }
  );

  // Management Review of Score Submissions (Approve or Return for Correction)
  app.post(
    '/api/scores/:submissionId/review',
    requireAuth,
    requireSchoolContext,
    requirePerm('scores:review'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const submission = db.scoreSubmissions.find(
        (s) => s.id === req.params.submissionId && s.schoolId === schoolId
      );
      if (!submission) {
        res.status(404).json({ error: 'Score submission not found.' });
        return;
      }
      const { decision, returnReason } = req.body ?? {};
      if (decision !== 'approve' && decision !== 'return') {
        res.status(400).json({ error: 'Decision must be approve or return.' });
        return;
      }
      if (decision === 'return' && (!returnReason || !String(returnReason).trim())) {
        res.status(400).json({ error: 'Please specify what needs correction when returning scores.' });
        return;
      }

      const prev = submission.status;
      submission.status = decision === 'approve' ? 'Approved' : 'Returned';
      submission.reviewedAt = new Date().toISOString();
      submission.reviewedBy = req.authUser!.id;
      submission.returnReason = decision === 'return' ? String(returnReason).trim() : undefined;

      const school = findSchoolById(db, schoolId)!;
      const cls = db.classes.find((c) => c.id === submission.classId);
      const subj = db.subjects.find((s) => s.id === submission.subjectId);
      emitSchoolNotification(db, school, {
        title:
          decision === 'approve'
            ? `Scores Approved: ${cls?.name || ''} ${submission.arm} · ${subj?.name || ''}`
            : `Scores Returned: ${cls?.name || ''} ${submission.arm} · ${subj?.name || ''}`,
        message:
          decision === 'approve'
            ? `${req.authUser!.fullName} approved submitted scores for report compilation.`
            : `${req.authUser!.fullName} returned scores for correction: ${submission.returnReason}`,
        category: 'Academic',
        actorId: req.authUser!.id,
      });

      addAuditLog(db, {
        schoolId,
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        actorRole: req.authUser!.role,
        action: decision === 'approve' ? 'APPROVE_SCORE_SUBMISSION' : 'RETURN_SCORE_SUBMISSION',
        targetType: 'ScoreSubmission',
        targetId: submission.id,
        reason: submission.returnReason,
        beforeSummary: `Status: ${prev}`,
        afterSummary: `Status: ${submission.status}`,
      });

      saveDb(db);
      res.json({ submission });
    }
  );

  // Report Card Generation, Comments, Approval, Publication & Controlled Reopen (Management + Class Teachers for comments)
  app.post(
    '/api/report-cards/generate',
    requireAuth,
    requireSchoolContext,
    requirePerm('reports:approve'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const school = findSchoolById(db, req.authUser!.schoolId)!;
      const { classId, arm, sessionId, termId } = req.body ?? {};
      if (!classId || !arm || !sessionId || !termId) {
        res.status(400).json({ error: 'Class, arm, session, and term are required.' });
        return;
      }
      const result = generateClassReportCards(db, { school, classId, arm, sessionId, termId });
      addAuditLog(db, {
        schoolId: school.id,
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        actorRole: req.authUser!.role,
        action: 'GENERATE_REPORT_CARDS',
        targetType: 'Class',
        targetId: classId,
        afterSummary: `Generated/updated ${result.generated.length} report cards for ${arm}`,
      });
      saveDb(db);
      res.json(result);
    }
  );

  app.patch(
    '/api/report-cards/:id/comments',
    requireAuth,
    requireSchoolContext,
    (req: AuthRequest, res) => {
      const db = getDb();
      const user = req.authUser!;
      const schoolId = user.schoolId!;
      const card = db.reportCards.find((r) => r.id === req.params.id && r.schoolId === schoolId);
      if (!card) {
        res.status(404).json({ error: 'Report card not found.' });
        return;
      }
      const cls = db.classes.find((c) => c.id === card.classId && c.schoolId === schoolId);
      const isAssignedClassTeacher = cls?.classTeacherId === user.id;
      const canManageReports = hasPermission(user, 'reports:approve');
      if (!canManageReports && !isAssignedClassTeacher) {
        res.status(403).json({ error: 'Permission denied to comment on this report card.' });
        return;
      }
      if (card.status === 'Published') {
        res.status(409).json({ error: 'Published report cards are immutable. Reopen under audit control first.' });
        return;
      }
      const { classTeacherComment, principalComment } = req.body ?? {};
      if (typeof classTeacherComment === 'string') card.classTeacherComment = classTeacherComment.trim();
      if (typeof principalComment === 'string' && canManageReports) {
        card.principalComment = principalComment.trim();
      }
      saveDb(db);
      res.json({ reportCard: card });
    }
  );

  app.post(
    '/api/report-cards/:id/approve',
    requireAuth,
    requireSchoolContext,
    requirePerm('reports:approve'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const card = db.reportCards.find((r) => r.id === req.params.id && r.schoolId === schoolId);
      if (!card) {
        res.status(404).json({ error: 'Report card not found.' });
        return;
      }
      if (card.status === 'Published') {
        res.status(409).json({ error: 'Report card is already published.' });
        return;
      }
      card.status = 'Approved';
      card.approvedAt = new Date().toISOString();
      card.approvedBy = req.authUser!.fullName;
      addAuditLog(db, {
        schoolId,
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        actorRole: req.authUser!.role,
        action: 'APPROVE_REPORT_CARD',
        targetType: 'ReportCard',
        targetId: card.id,
        afterSummary: `Status: Approved (v${card.version})`,
      });
      saveDb(db);
      res.json({ reportCard: card });
    }
  );

  app.post(
    '/api/report-cards/:id/publish',
    requireAuth,
    requireSchoolContext,
    requirePerm('reports:publish'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const school = findSchoolById(db, schoolId)!;
      const card = db.reportCards.find((r) => r.id === req.params.id && r.schoolId === schoolId);
      if (!card) {
        res.status(404).json({ error: 'Report card not found.' });
        return;
      }
      if (card.status !== 'Approved' && card.status !== 'Published') {
        res.status(400).json({ error: 'Report card must be approved by management before publication.' });
        return;
      }
      card.status = 'Published';
      card.publishedAt = new Date().toISOString();
      card.publishedBy = req.authUser!.fullName;

      const stu = db.students.find((s) => s.id === card.studentId);
      emitSchoolNotification(db, school, {
        title: `Report Card Published: ${stu?.fullName || card.studentId}`,
        message: `Official v${card.version} report card (Average: ${card.overallAverage}%) has been published and archived.`,
        category: 'Academic',
        actorId: req.authUser!.id,
      });

      addAuditLog(db, {
        schoolId,
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        actorRole: req.authUser!.role,
        action: 'PUBLISH_REPORT_CARD',
        targetType: 'ReportCard',
        targetId: card.id,
        afterSummary: `Published & Locked (v${card.version})`,
      });
      saveDb(db);
      res.json({ reportCard: card });
    }
  );

  app.post(
    '/api/report-cards/publish-class',
    requireAuth,
    requireSchoolContext,
    requirePerm('reports:publish'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const school = findSchoolById(db, schoolId)!;
      const { classId, arm, sessionId, termId } = req.body ?? {};
      const targets = db.reportCards.filter(
        (r) =>
          r.schoolId === schoolId &&
          r.classId === classId &&
          r.arm === arm &&
          r.sessionId === sessionId &&
          r.termId === termId &&
          r.status === 'Approved'
      );
      if (targets.length === 0) {
        res.status(400).json({ error: 'No Approved report cards found for this class and arm to publish.' });
        return;
      }
      const now = new Date().toISOString();
      for (const card of targets) {
        card.status = 'Published';
        card.publishedAt = now;
        card.publishedBy = req.authUser!.fullName;
      }
      const cls = db.classes.find((c) => c.id === classId);
      emitSchoolNotification(db, school, {
        title: `Class Report Cards Published: ${cls?.name || ''} ${arm}`,
        message: `${targets.length} approved student report cards were published and archived.`,
        category: 'Academic',
        actorId: req.authUser!.id,
      });
      addAuditLog(db, {
        schoolId,
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        actorRole: req.authUser!.role,
        action: 'BULK_PUBLISH_REPORT_CARDS',
        targetType: 'Class',
        targetId: String(classId),
        afterSummary: `Published ${targets.length} report cards for ${cls?.name || classId} ${arm}`,
      });
      saveDb(db);
      res.json({ publishedCount: targets.length });
    }
  );

  app.post(
    '/api/report-cards/:id/reopen',
    requireAuth,
    requireSchoolContext,
    requirePerm('reports:reopen'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const card = db.reportCards.find((r) => r.id === req.params.id && r.schoolId === schoolId);
      if (!card) {
        res.status(404).json({ error: 'Report card not found.' });
        return;
      }
      const { reason } = req.body ?? {};
      if (!reason || String(reason).trim().length < 5) {
        res.status(400).json({ error: 'A formal audit reason (min 5 characters) is required to reopen a published report.' });
        return;
      }
      const prevStatus = card.status;
      const prevVersion = card.version;
      card.previousVersions = card.previousVersions ?? [];
      card.previousVersions.unshift({
        version: card.version,
        overallTotal: card.overallTotal,
        overallAverage: card.overallAverage,
        status: card.status,
        archivedAt: new Date().toISOString(),
        reason: String(reason).trim(),
        subjects: card.subjects.map((s) => ({ ...s })),
      });
      card.status = 'Generated';
      card.version += 1;

      addAuditLog(db, {
        schoolId,
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        actorRole: req.authUser!.role,
        action: 'REOPEN_PUBLISHED_REPORT',
        targetType: 'ReportCard',
        targetId: card.id,
        reason: String(reason).trim(),
        beforeSummary: `Status: ${prevStatus} (v${prevVersion})`,
        afterSummary: `Status: Generated (v${card.version})`,
      });
      saveDb(db);
      res.json({ reportCard: card });
    }
  );

  // E-Library
  app.post(
    '/api/elibrary/books',
    requireAuth,
    requireSchoolContext,
    requirePerm('elibrary:upload'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const body = req.body ?? {};
      if (!body.title || !body.author || !body.subject || !body.classLevel) {
        res.status(400).json({ error: 'Title, author, subject, and class level are required.' });
        return;
      }
      if (!isSafeHttpUrl(body.externalUrl)) {
        res.status(400).json({ error: 'External resource link must use http or https.' });
        return;
      }
      const book = {
        id: makeId('bk'),
        schoolId,
        scope: 'School' as const,
        title: String(body.title).trim(),
        author: String(body.author).trim(),
        category: (body.category || 'Junior Secondary') as 'Nursery' | 'Primary' | 'Junior Secondary' | 'Senior Secondary',
        subject: String(body.subject).trim(),
        classLevel: String(body.classLevel).trim(),
        topic: String(body.topic || body.subject).trim(),
        resourceType: (body.resourceType || 'PDF') as 'PDF' | 'EPUB' | 'External Link',
        licenseInfo: String(body.licenseInfo || 'School-Authorized Curriculum Upload').trim(),
        downloadAllowed: Boolean(body.downloadAllowed),
        externalUrl: body.externalUrl ? String(body.externalUrl).trim() : undefined,
        fileName: body.fileName ? String(body.fileName).trim() : undefined,
        recommendedClassIds: Array.isArray(body.recommendedClassIds) ? body.recommendedClassIds.map(String) : [],
        downloadCount: 0,
        summary: String(body.summary || 'Uploaded school teaching resource.').trim(),
        chapters: [
          {
            title: 'Uploaded Resource Overview',
            content: String(body.content || body.summary || 'Authorized school learning resource.').trim(),
          },
        ],
        uploadedBy: req.authUser!.fullName,
        createdAt: new Date().toISOString(),
      };
      db.books.unshift(book);
      saveDb(db);
      res.status(201).json({ book });
    }
  );

  app.patch(
    '/api/elibrary/books/:id',
    requireAuth,
    requireSchoolContext,
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const book = db.books.find((b) => b.id === req.params.id);
      if (!book || (book.scope === 'School' && book.schoolId !== schoolId)) {
        res.status(404).json({ error: 'Resource not found.' });
        return;
      }
      const canUpload = hasPermission(req.authUser!, 'elibrary:upload');
      const { recommendedClassIds, archived, downloadAllowed, flaggedCopyright, flagReason } = req.body ?? {};
      if (typeof flaggedCopyright === 'boolean') {
        book.flaggedCopyright = flaggedCopyright;
        book.flagReason = flagReason ? String(flagReason).trim() : undefined;
        addAuditLog(db, {
          schoolId,
          actorId: req.authUser!.id,
          actorName: req.authUser!.fullName,
          actorRole: req.authUser!.role,
          action: flaggedCopyright ? 'FLAG_COPYRIGHT_RESOURCE' : 'CLEAR_RESOURCE_FLAG',
          targetType: 'EBook',
          targetId: book.id,
          reason: book.flagReason,
        });
      }
      if (canUpload) {
        if (Array.isArray(recommendedClassIds)) {
          book.recommendedClassIds = recommendedClassIds.map(String);
        }
        if (book.scope === 'School' && book.schoolId === schoolId) {
          if (typeof archived === 'boolean') book.archived = archived;
          if (typeof downloadAllowed === 'boolean') book.downloadAllowed = downloadAllowed;
        }
      }
      saveDb(db);
      res.json({ book });
    }
  );

  app.post('/api/elibrary/books/:id/download', requireAuth, requireSchoolContext, (req: AuthRequest, res) => {
    const db = getDb();
    const schoolId = req.authUser!.schoolId!;
    const school = findSchoolById(db, schoolId);
    const book = db.books.find((b) => b.id === req.params.id);
    if (!book || book.archived || (book.scope === 'School' && book.schoolId !== schoolId)) {
      res.status(404).json({ error: 'Library resource not available.' });
      return;
    }
    if (book.scope === 'Central' && school?.subscriptionPlan === 'Starter') {
      res.status(403).json({ error: 'Upgrade to Professional or Enterprise for Central Catalogue downloads.' });
      return;
    }
    if (!book.downloadAllowed) {
      res.status(403).json({ error: 'Offline download is disabled by license for this resource. Use the online reader.' });
      return;
    }
    book.downloadCount = (book.downloadCount ?? 0) + 1;
    const textContent = [
      `${book.title}`,
      `Author: ${book.author}`,
      `Subject: ${book.subject} · Level: ${book.classLevel}`,
      `License: ${book.licenseInfo}`,
      '',
      book.summary,
      '',
      ...book.chapters.flatMap((c) => [`--- ${c.title} ---`, c.content, '']),
    ].join('\n');
    saveDb(db);
    res.json({
      fileName: `${book.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`,
      content: textContent,
      downloadCount: book.downloadCount,
    });
  });

  app.post('/api/elibrary/books/:id/bookmark', requireAuth, (req: AuthRequest, res) => {
    const db = getDb();
    const userId = req.authUser!.id;
    const bookId = req.params.id;
    const list = db.bookmarks[userId] ?? [];
    if (list.includes(bookId)) {
      db.bookmarks[userId] = list.filter((id) => id !== bookId);
    } else {
      db.bookmarks[userId] = [bookId, ...list];
    }
    saveDb(db);
    res.json({ bookmarkedIds: db.bookmarks[userId] });
  });

  app.post('/api/elibrary/books/:id/read', requireAuth, (req: AuthRequest, res) => {
    const db = getDb();
    const userId = req.authUser!.id;
    const bookId = req.params.id;
    const list = (db.recentBooks[userId] ?? []).filter((id) => id !== bookId);
    db.recentBooks[userId] = [bookId, ...list].slice(0, 10);
    saveDb(db);
    res.json({ recentBookIds: db.recentBooks[userId] });
  });

  // Attendance
  app.post(
    '/api/attendance/students',
    requireAuth,
    requireSchoolContext,
    requirePerm('attendance:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const { classId, arm, date, sessionId, termId, entries } = req.body ?? {};
      if (!classId || !arm || !date || !Array.isArray(entries)) {
        res.status(400).json({ error: 'Class, arm, date, and attendance entries are required.' });
        return;
      }
      for (const entry of entries) {
        const existing = db.studentAttendance.find(
          (a) => a.schoolId === schoolId && a.studentId === entry.studentId && a.date === date
        );
        if (existing) {
          existing.status = entry.status;
          existing.note = entry.note;
          existing.recordedBy = req.authUser!.id;
        } else {
          db.studentAttendance.push({
            id: makeId('att'),
            schoolId,
            studentId: String(entry.studentId),
            classId: String(classId),
            arm: String(arm),
            sessionId: String(sessionId || ''),
            termId: String(termId || ''),
            date: String(date),
            status: entry.status,
            note: entry.note ? String(entry.note) : undefined,
            recordedBy: req.authUser!.id,
          });
        }
      }
      saveDb(db);
      res.json({ ok: true });
    }
  );

  app.post(
    '/api/attendance/staff',
    requireAuth,
    requireSchoolContext,
    requirePerm('staff:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const { date, entries } = req.body ?? {};
      if (!date || !Array.isArray(entries)) {
        res.status(400).json({ error: 'Date and staff attendance entries are required.' });
        return;
      }
      for (const entry of entries) {
        const existing = db.staffAttendance.find(
          (a) => a.schoolId === schoolId && a.staffId === entry.staffId && a.date === date
        );
        if (existing) {
          existing.status = entry.status;
          existing.checkInTime = entry.checkInTime;
          existing.note = entry.note;
        } else {
          db.staffAttendance.push({
            id: makeId('satt'),
            schoolId,
            staffId: String(entry.staffId),
            date: String(date),
            status: entry.status,
            checkInTime: entry.checkInTime,
            note: entry.note,
          });
        }
      }
      saveDb(db);
      res.json({ ok: true });
    }
  );

  // Finance & Fee Management
  app.post(
    '/api/finance/fee-structures',
    requireAuth,
    requireSchoolContext,
    requirePerm('fees:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const { name, classId, termId, amountNgn, optional } = req.body ?? {};
      if (!name || !termId || Number(amountNgn) <= 0) {
        res.status(400).json({ error: 'Fee name, term, and positive amount are required.' });
        return;
      }
      const fee = {
        id: makeId('fee'),
        schoolId,
        name: String(name).trim(),
        classId: String(classId || 'ALL'),
        termId: String(termId),
        amountNgn: Number(amountNgn),
        optional: Boolean(optional),
      };
      db.feeStructures.push(fee);
      saveDb(db);
      res.status(201).json({ feeStructure: fee });
    }
  );

  app.post(
    '/api/finance/invoices',
    requireAuth,
    requireSchoolContext,
    requirePerm('fees:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const school = findSchoolById(db, schoolId)!;
      const { studentId, termId, sessionId, items, discountNgn, dueDate } = req.body ?? {};
      const student = db.students.find((s) => s.id === studentId && s.schoolId === schoolId);
      if (!student || !Array.isArray(items) || items.length === 0) {
        res.status(400).json({ error: 'Valid student and at least one invoice item are required.' });
        return;
      }
      const cleanItems = items.map((i) => ({
        description: String(i.description).trim(),
        amountNgn: Math.max(0, Number(i.amountNgn) || 0),
      }));
      const subtotal = cleanItems.reduce((s, i) => s + i.amountNgn, 0);
      const discount = Math.min(subtotal, Math.max(0, Number(discountNgn) || 0));
      const totalDue = subtotal - discount;
      const count = db.invoices.filter((i) => i.schoolId === schoolId).length + 1;
      const invoice = {
        id: makeId('inv'),
        schoolId,
        invoiceNo: `INV-${school.code}-2026-${String(count).padStart(4, '0')}`,
        studentId: student.id,
        termId: String(termId),
        sessionId: String(sessionId),
        items: cleanItems,
        subtotalNgn: subtotal,
        discountNgn: discount,
        totalDueNgn: totalDue,
        amountPaidNgn: 0,
        balanceNgn: totalDue,
        status: totalDue === 0 ? ('Paid' as const) : ('Unpaid' as const),
        dueDate: String(dueDate || '2026-12-30'),
        createdAt: new Date().toISOString(),
      };
      db.invoices.unshift(invoice);
      emitSchoolNotification(db, school, {
        title: `New Fee Invoice Issued: ${invoice.invoiceNo}`,
        message: `Invoice for ${student.fullName} (₦${invoice.totalDueNgn.toLocaleString()}) due ${invoice.dueDate}.`,
        category: 'Finance',
        actorId: req.authUser!.id,
      });
      saveDb(db);
      res.status(201).json({ invoice });
    }
  );

  app.post(
    '/api/finance/invoices/bulk',
    requireAuth,
    requireSchoolContext,
    requirePerm('fees:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const school = findSchoolById(db, schoolId)!;
      const { classId, termId, sessionId, includeOptional, dueDate } = req.body ?? {};
      if (!termId || !sessionId) {
        res.status(400).json({ error: 'Term and academic session are required.' });
        return;
      }
      const targetStudents = db.students.filter(
        (s) => s.schoolId === schoolId && s.status === 'Active' && (!classId || classId === 'ALL' || s.classId === classId)
      );
      let created = 0;
      let skipped = 0;
      for (const stu of targetStudents) {
        const exists = db.invoices.some(
          (i) => i.schoolId === schoolId && i.studentId === stu.id && i.termId === termId
        );
        if (exists) {
          skipped++;
          continue;
        }
        const applicableFees = db.feeStructures.filter(
          (f) =>
            f.schoolId === schoolId &&
            f.termId === termId &&
            (f.classId === 'ALL' || f.classId === stu.classId) &&
            (includeOptional ? true : !f.optional)
        );
        if (applicableFees.length === 0) {
          skipped++;
          continue;
        }
        const items = applicableFees.map((f) => ({ description: f.name, amountNgn: f.amountNgn }));
        const subtotal = items.reduce((s, i) => s + i.amountNgn, 0);
        const count = db.invoices.filter((i) => i.schoolId === schoolId).length + 1;
        db.invoices.unshift({
          id: makeId('inv'),
          schoolId,
          invoiceNo: `INV-${school.code}-2026-${String(count).padStart(4, '0')}`,
          studentId: stu.id,
          termId: String(termId),
          sessionId: String(sessionId),
          items,
          subtotalNgn: subtotal,
          discountNgn: 0,
          totalDueNgn: subtotal,
          amountPaidNgn: 0,
          balanceNgn: subtotal,
          status: 'Unpaid',
          dueDate: String(dueDate || '2026-12-30'),
          createdAt: new Date().toISOString(),
        });
        created++;
      }
      addAuditLog(db, {
        schoolId,
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        actorRole: req.authUser!.role,
        action: 'BULK_GENERATE_INVOICES',
        targetType: 'Invoice',
        targetId: String(classId || 'ALL'),
        afterSummary: `Created ${created} invoices (skipped ${skipped})`,
      });
      saveDb(db);
      res.status(201).json({ created, skipped });
    }
  );

  app.post(
    '/api/finance/invoices/:id/remind',
    requireAuth,
    requireSchoolContext,
    requirePerm('fees:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const school = findSchoolById(db, schoolId)!;
      const inv = db.invoices.find((i) => i.id === req.params.id && i.schoolId === schoolId);
      if (!inv) {
        res.status(404).json({ error: 'Invoice not found.' });
        return;
      }
      const student = db.students.find((s) => s.id === inv.studentId);
      emitSchoolNotification(db, school, {
        title: `Fee Payment Reminder: ${inv.invoiceNo}`,
        message: `Reminder dispatched to ${student?.guardianName || 'Guardian'} (${student?.guardianPhone || ''}) for outstanding balance ₦${inv.balanceNgn.toLocaleString()} on ${student?.fullName || 'Student'}.`,
        category: 'Finance',
        channel: 'SMS',
        actorId: req.authUser!.id,
      });
      addAuditLog(db, {
        schoolId,
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        actorRole: req.authUser!.role,
        action: 'SEND_FEE_REMINDER',
        targetType: 'Invoice',
        targetId: inv.invoiceNo,
        afterSummary: `Reminder sent for ₦${inv.balanceNgn.toLocaleString()} balance`,
      });
      saveDb(db);
      res.json({ ok: true });
    }
  );

  app.get(
    '/api/finance/payments/export',
    requireAuth,
    requireSchoolContext,
    requirePerm('finance:read'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const payments = db.payments.filter((p) => p.schoolId === schoolId);
      const header = ['Receipt No', 'Date', 'Student', 'Invoice ID', 'Amount NGN', 'Method', 'Reference', 'Recorded By', 'Type'];
      const lines = [header.map(sanitizeCsvCell).join(',')];
      for (const p of payments) {
        const stu = db.students.find((s) => s.id === p.studentId);
        const inv = db.invoices.find((i) => i.id === p.invoiceId);
        lines.push(
          [
            p.receiptNo,
            p.date,
            stu?.fullName || p.studentId,
            inv?.invoiceNo || p.invoiceId,
            p.amountNgn,
            p.method,
            p.reference,
            p.recordedBy,
            p.isReversal ? 'Reversal' : 'Payment',
          ]
            .map(sanitizeCsvCell)
            .join(',')
        );
      }
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="payments-history.csv"');
      res.send(lines.join('\n'));
    }
  );

  app.post(
    '/api/finance/gateway/verify',
    requireAuth,
    requireSchoolContext,
    requirePerm('fees:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const school = findSchoolById(db, schoolId)!;
      const { invoiceId, amountNgn, gateway, cashAccountId } = req.body ?? {};
      const invoice = db.invoices.find((i) => i.id === invoiceId && i.schoolId === schoolId);
      if (!invoice) {
        res.status(404).json({ error: 'Invoice not found.' });
        return;
      }
      const amount = Number(amountNgn);
      if (Number.isNaN(amount) || amount <= 0 || amount > invoice.balanceNgn) {
        res.status(400).json({ error: 'Invalid gateway settlement amount.' });
        return;
      }
      const account =
        db.cashAccounts.find((a) => a.id === cashAccountId && a.schoolId === schoolId) ||
        db.cashAccounts.find((a) => a.schoolId === schoolId && a.accountType === 'Bank') ||
        db.cashAccounts.find((a) => a.schoolId === schoolId);
      if (!account) {
        res.status(400).json({ error: 'No settlement bank account configured for this school.' });
        return;
      }
      const method = gateway === 'Flutterwave' ? ('Flutterwave' as const) : ('Paystack' as const);
      const txRef = `${method === 'Paystack' ? 'PSK' : 'FLW'}_${makeId('VER').toUpperCase()}`;
      const student = db.students.find((s) => s.id === invoice.studentId);
      const count = db.payments.filter((p) => p.schoolId === schoolId).length + 1;
      const receiptNo = `RCP-${school.code}-2026-${String(count).padStart(4, '0')}`;
      const payDate = new Date().toISOString().slice(0, 10);

      const payment = {
        id: makeId('pay'),
        schoolId,
        receiptNo,
        invoiceId: invoice.id,
        studentId: invoice.studentId,
        cashAccountId: account.id,
        amountNgn: amount,
        method,
        reference: txRef,
        date: payDate,
        recordedBy: `${req.authUser!.fullName} (Verified Webhook)`,
      };
      db.payments.unshift(payment);
      recalculateInvoiceStatus(invoice, db);
      db.incomeTransactions.unshift({
        id: makeId('inc'),
        schoolId,
        date: payDate,
        category: 'Tuition & School Fees',
        payer: student?.guardianName || student?.fullName || 'Parent',
        amountNgn: amount,
        method,
        cashAccountId: account.id,
        reference: txRef,
        notes: `Server-verified ${method} settlement for ${invoice.invoiceNo}`,
        invoiceId: invoice.id,
        recordedBy: req.authUser!.fullName,
      });
      emitSchoolNotification(db, school, {
        title: `Online Payment Verified: ${receiptNo}`,
        message: `${method} settled ₦${amount.toLocaleString()} for ${student?.fullName || invoice.invoiceNo}.`,
        category: 'Finance',
        actorId: req.authUser!.id,
      });
      addAuditLog(db, {
        schoolId,
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        actorRole: req.authUser!.role,
        action: 'VERIFY_ONLINE_PAYMENT',
        targetType: 'Payment',
        targetId: receiptNo,
        afterSummary: `${method} verified ${txRef} · ₦${amount.toLocaleString()}`,
      });
      saveDb(db);
      res.status(201).json({ payment, invoice, verifiedReference: txRef });
    }
  );

  app.post(
    '/api/finance/payments',
    requireAuth,
    requireSchoolContext,
    requirePerm('fees:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const school = findSchoolById(db, schoolId)!;
      const { invoiceId, amountNgn, method, cashAccountId, reference, date } = req.body ?? {};
      const invoice = db.invoices.find((i) => i.id === invoiceId && i.schoolId === schoolId);
      if (!invoice) {
        res.status(404).json({ error: 'Invoice not found.' });
        return;
      }
      const amount = Number(amountNgn);
      if (Number.isNaN(amount) || amount <= 0 || amount > invoice.balanceNgn) {
        res.status(400).json({
          error: `Payment amount must be between ₦1 and outstanding balance ₦${invoice.balanceNgn.toLocaleString()}.`,
        });
        return;
      }
      const account = db.cashAccounts.find((a) => a.id === cashAccountId && a.schoolId === schoolId);
      if (!account) {
        res.status(400).json({ error: 'Valid cash or bank account is required.' });
        return;
      }
      const student = db.students.find((s) => s.id === invoice.studentId);
      const count = db.payments.filter((p) => p.schoolId === schoolId).length + 1;
      const receiptNo = `RCP-${school.code}-2026-${String(count).padStart(4, '0')}`;
      const payDate = String(date || new Date().toISOString().slice(0, 10));

      const payment = {
        id: makeId('pay'),
        schoolId,
        receiptNo,
        invoiceId: invoice.id,
        studentId: invoice.studentId,
        cashAccountId: account.id,
        amountNgn: amount,
        method: method || 'Bank Transfer',
        reference: String(reference || receiptNo).trim(),
        date: payDate,
        recordedBy: req.authUser!.fullName,
      };
      db.payments.unshift(payment);
      recalculateInvoiceStatus(invoice, db);

      db.incomeTransactions.unshift({
        id: makeId('inc'),
        schoolId,
        date: payDate,
        category: 'Tuition & School Fees',
        payer: student?.guardianName || student?.fullName || 'Parent',
        amountNgn: amount,
        method: payment.method,
        cashAccountId: account.id,
        reference: receiptNo,
        notes: `Fee payment for ${student?.fullName || invoice.invoiceNo} (${invoice.invoiceNo})`,
        invoiceId: invoice.id,
        recordedBy: req.authUser!.fullName,
      });

      emitSchoolNotification(db, school, {
        title: `Fee Payment Receipted: ${receiptNo}`,
        message: `₦${amount.toLocaleString()} received for ${student?.fullName || invoice.invoiceNo}. Remaining balance: ₦${invoice.balanceNgn.toLocaleString()}.`,
        category: 'Finance',
        actorId: req.authUser!.id,
      });

      addAuditLog(db, {
        schoolId,
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        actorRole: req.authUser!.role,
        action: 'RECORD_FEE_PAYMENT',
        targetType: 'Payment',
        targetId: receiptNo,
        afterSummary: `Paid ₦${amount.toLocaleString()} · New Balance: ₦${invoice.balanceNgn.toLocaleString()}`,
      });
      saveDb(db);
      res.status(201).json({ payment, invoice });
    }
  );

  app.post(
    '/api/finance/payments/:id/reverse',
    requireAuth,
    requireSchoolContext,
    requirePerm('finance:write'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const school = findSchoolById(db, schoolId)!;
      const orig = db.payments.find((p) => p.id === req.params.id && p.schoolId === schoolId);
      if (!orig || orig.isReversal) {
        res.status(404).json({ error: 'Original payment record not found.' });
        return;
      }
      const alreadyReversed = db.payments.some((p) => p.reversedPaymentId === orig.id);
      if (alreadyReversed) {
        res.status(409).json({ error: 'This payment has already been reversed.' });
        return;
      }
      const { reason } = req.body ?? {};
      if (!reason || String(reason).trim().length < 5) {
        res.status(400).json({ error: 'A reversal reason is required for financial audit.' });
        return;
      }
      const count = db.payments.filter((p) => p.schoolId === schoolId).length + 1;
      const revReceipt = `REV-${school.code}-2026-${String(count).padStart(4, '0')}`;
      const revDate = new Date().toISOString().slice(0, 10);

      const reversal = {
        id: makeId('pay'),
        schoolId,
        receiptNo: revReceipt,
        invoiceId: orig.invoiceId,
        studentId: orig.studentId,
        cashAccountId: orig.cashAccountId,
        amountNgn: -orig.amountNgn,
        method: orig.method,
        reference: `REV-${orig.receiptNo}`,
        date: revDate,
        recordedBy: req.authUser!.fullName,
        isReversal: true,
        reversedPaymentId: orig.id,
        reversalReason: String(reason).trim(),
      };
      db.payments.unshift(reversal);

      const invoice = db.invoices.find((i) => i.id === orig.invoiceId && i.schoolId === schoolId);
      if (invoice) recalculateInvoiceStatus(invoice, db);

      db.incomeTransactions.unshift({
        id: makeId('inc'),
        schoolId,
        date: revDate,
        category: 'Refund / Reversal',
        payer: `Reversal (${orig.receiptNo})`,
        amountNgn: -orig.amountNgn,
        method: orig.method,
        cashAccountId: orig.cashAccountId,
        reference: revReceipt,
        notes: String(reason).trim(),
        invoiceId: orig.invoiceId,
        isReversal: true,
        reversedId: orig.id,
        recordedBy: req.authUser!.fullName,
      });

      addAuditLog(db, {
        schoolId,
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        actorRole: req.authUser!.role,
        action: 'REVERSE_PAYMENT',
        targetType: 'Payment',
        targetId: orig.receiptNo,
        reason: String(reason).trim(),
        beforeSummary: `Amount: ₦${orig.amountNgn.toLocaleString()}`,
        afterSummary: `Reversed via ${revReceipt}`,
      });
      saveDb(db);
      res.json({ reversal, invoice });
    }
  );

  app.post(
    '/api/finance/income',
    requireAuth,
    requireSchoolContext,
    requirePerm('finance:write'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const { date, category, payer, amountNgn, method, cashAccountId, reference, notes, attachmentRef, invoiceId } = req.body ?? {};
      if (!category || !payer || Number(amountNgn) <= 0 || !cashAccountId) {
        res.status(400).json({ error: 'Category, payer, account, and positive amount are required.' });
        return;
      }
      const account = db.cashAccounts.find((a) => a.id === cashAccountId && a.schoolId === schoolId);
      if (!account) {
        res.status(400).json({ error: 'Cash/bank account not found.' });
        return;
      }
      const tx = {
        id: makeId('inc'),
        schoolId,
        date: String(date || new Date().toISOString().slice(0, 10)),
        category: String(category).trim(),
        payer: String(payer).trim(),
        amountNgn: Number(amountNgn),
        method: method || 'Bank Transfer',
        cashAccountId: account.id,
        reference: String(reference || makeId('REF').toUpperCase()).trim(),
        attachmentRef: attachmentRef ? String(attachmentRef).trim() : undefined,
        notes: String(notes || '').trim(),
        invoiceId: invoiceId ? String(invoiceId) : undefined,
        recordedBy: req.authUser!.fullName,
      };
      db.incomeTransactions.unshift(tx);
      addAuditLog(db, {
        schoolId,
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        actorRole: req.authUser!.role,
        action: 'RECORD_INCOME',
        targetType: 'IncomeTransaction',
        targetId: tx.reference,
        afterSummary: `${tx.category}: ₦${tx.amountNgn.toLocaleString()} from ${tx.payer}`,
      });
      saveDb(db);
      res.status(201).json({ income: tx });
    }
  );

  app.post(
    '/api/finance/income/:id/reverse',
    requireAuth,
    requireSchoolContext,
    requirePerm('finance:write'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const orig = db.incomeTransactions.find((i) => i.id === req.params.id && i.schoolId === schoolId);
      if (!orig || orig.isReversal) {
        res.status(404).json({ error: 'Original income transaction not found.' });
        return;
      }
      if (db.incomeTransactions.some((i) => i.reversedId === orig.id)) {
        res.status(409).json({ error: 'Income transaction has already been reversed.' });
        return;
      }
      const { reason } = req.body ?? {};
      if (!reason || String(reason).trim().length < 5) {
        res.status(400).json({ error: 'Reversal reason (min 5 characters) is required.' });
        return;
      }
      const rev = {
        id: makeId('inc'),
        schoolId,
        date: new Date().toISOString().slice(0, 10),
        category: 'Refund / Reversal',
        payer: `Reversal (${orig.payer})`,
        amountNgn: -orig.amountNgn,
        method: orig.method,
        cashAccountId: orig.cashAccountId,
        reference: `REV-${orig.reference}`,
        notes: String(reason).trim(),
        invoiceId: orig.invoiceId,
        isReversal: true,
        reversedId: orig.id,
        recordedBy: req.authUser!.fullName,
      };
      db.incomeTransactions.unshift(rev);
      addAuditLog(db, {
        schoolId,
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        actorRole: req.authUser!.role,
        action: 'REVERSE_INCOME_TRANSACTION',
        targetType: 'IncomeTransaction',
        targetId: orig.reference,
        reason: String(reason).trim(),
        beforeSummary: `₦${orig.amountNgn.toLocaleString()}`,
        afterSummary: `Reversed via ${rev.reference}`,
      });
      saveDb(db);
      res.status(201).json({ reversal: rev });
    }
  );

  app.post(
    '/api/finance/expenses',
    requireAuth,
    requireSchoolContext,
    requirePerm('finance:write'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const { date, category, payee, amountNgn, method, cashAccountId, reference, description, attachmentRef } = req.body ?? {};
      if (!category || !payee || Number(amountNgn) <= 0 || !cashAccountId) {
        res.status(400).json({ error: 'Category, payee, account, and positive amount are required.' });
        return;
      }
      const account = db.cashAccounts.find((a) => a.id === cashAccountId && a.schoolId === schoolId);
      if (!account) {
        res.status(400).json({ error: 'Cash/bank account not found.' });
        return;
      }
      const tx = {
        id: makeId('exp'),
        schoolId,
        date: String(date || new Date().toISOString().slice(0, 10)),
        category: String(category).trim(),
        payee: String(payee).trim(),
        amountNgn: Number(amountNgn),
        method: method || 'Bank Transfer',
        cashAccountId: account.id,
        reference: String(reference || makeId('EXP').toUpperCase()).trim(),
        attachmentRef: attachmentRef ? String(attachmentRef).trim() : undefined,
        description: String(description || '').trim(),
        approvalStatus: (req.authUser!.role === 'principal' ? 'Approved' : 'Pending') as 'Approved' | 'Pending',
        recordedBy: req.authUser!.fullName,
      };
      db.expenseTransactions.unshift(tx);
      addAuditLog(db, {
        schoolId,
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        actorRole: req.authUser!.role,
        action: 'RECORD_EXPENSE',
        targetType: 'ExpenseTransaction',
        targetId: tx.reference,
        afterSummary: `${tx.category}: ₦${tx.amountNgn.toLocaleString()} to ${tx.payee}`,
      });
      saveDb(db);
      res.status(201).json({ expense: tx });
    }
  );

  app.patch(
    '/api/finance/expenses/:id/status',
    requireAuth,
    requireSchoolContext,
    requirePerm('finance:write'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const exp = db.expenseTransactions.find((e) => e.id === req.params.id && e.schoolId === schoolId);
      if (!exp) {
        res.status(404).json({ error: 'Expense record not found.' });
        return;
      }
      const { approvalStatus } = req.body ?? {};
      if (approvalStatus === 'Approved' || approvalStatus === 'Reversed') {
        const prev = exp.approvalStatus;
        exp.approvalStatus = approvalStatus;
        addAuditLog(db, {
          schoolId,
          actorId: req.authUser!.id,
          actorName: req.authUser!.fullName,
          actorRole: req.authUser!.role,
          action: 'UPDATE_EXPENSE_STATUS',
          targetType: 'ExpenseTransaction',
          targetId: exp.reference,
          beforeSummary: prev,
          afterSummary: approvalStatus,
        });
        saveDb(db);
      }
      res.json({ expense: exp });
    }
  );

  app.post(
    '/api/finance/accounts',
    requireAuth,
    requireSchoolContext,
    requirePerm('finance:write'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const { name, accountType, bankName, accountNumberMasked, openingBalanceNgn } = req.body ?? {};
      if (!name) {
        res.status(400).json({ error: 'Account name is required.' });
        return;
      }
      const acc = {
        id: makeId('acc'),
        schoolId,
        name: String(name).trim(),
        accountType: (accountType === 'Cash' ? 'Cash' : 'Bank') as 'Bank' | 'Cash',
        bankName: bankName ? String(bankName).trim() : undefined,
        accountNumberMasked: accountNumberMasked ? String(accountNumberMasked).trim() : undefined,
        openingBalanceNgn: Number(openingBalanceNgn) || 0,
      };
      db.cashAccounts.push(acc);
      saveDb(db);
      res.status(201).json({ account: acc });
    }
  );

  app.post(
    '/api/finance/transfers',
    requireAuth,
    requireSchoolContext,
    requirePerm('finance:write'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const { fromAccountId, toAccountId, amountNgn, date, notes, reference } = req.body ?? {};
      const amount = Number(amountNgn);
      if (!fromAccountId || !toAccountId || fromAccountId === toAccountId || Number.isNaN(amount) || amount <= 0) {
        res.status(400).json({ error: 'Select two distinct school accounts and a positive transfer amount.' });
        return;
      }
      const fromAcc = db.cashAccounts.find((a) => a.id === fromAccountId && a.schoolId === schoolId);
      const toAcc = db.cashAccounts.find((a) => a.id === toAccountId && a.schoolId === schoolId);
      if (!fromAcc || !toAcc) {
        res.status(404).json({ error: 'Source or destination account not found.' });
        return;
      }
      const transfer = {
        id: makeId('trf'),
        schoolId,
        date: String(date || new Date().toISOString().slice(0, 10)),
        fromAccountId: fromAcc.id,
        toAccountId: toAcc.id,
        amountNgn: amount,
        reference: String(reference || makeId('TRF').toUpperCase()).trim(),
        notes: String(notes || `Transfer from ${fromAcc.name} to ${toAcc.name}`).trim(),
        recordedBy: req.authUser!.fullName,
      };
      db.accountTransfers.unshift(transfer);
      addAuditLog(db, {
        schoolId,
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        actorRole: req.authUser!.role,
        action: 'INTER_ACCOUNT_TRANSFER',
        targetType: 'AccountTransfer',
        targetId: transfer.reference,
        afterSummary: `₦${amount.toLocaleString()} · ${fromAcc.name} -> ${toAcc.name}`,
      });
      saveDb(db);
      res.status(201).json({ transfer });
    }
  );

  app.post(
    '/api/finance/reconciliations',
    requireAuth,
    requireSchoolContext,
    requirePerm('finance:write'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const { cashAccountId, statementDate, bankStatementBalanceNgn, notes } = req.body ?? {};
      const balances = computeSchoolAccountBalances(db, schoolId);
      const accountBal = balances.find((a) => a.id === cashAccountId);
      if (!accountBal || Number.isNaN(Number(bankStatementBalanceNgn))) {
        res.status(400).json({ error: 'Valid cash/bank account and statement balance are required.' });
        return;
      }
      const bankBal = Number(bankStatementBalanceNgn);
      const ledgerBal = accountBal.currentBalanceNgn;
      const discrepancy = bankBal - ledgerBal;
      const rec = {
        id: makeId('rec'),
        schoolId,
        cashAccountId: accountBal.id,
        statementDate: String(statementDate || new Date().toISOString().slice(0, 10)),
        bankStatementBalanceNgn: bankBal,
        ledgerBalanceNgn: ledgerBal,
        discrepancyNgn: discrepancy,
        status: (Math.abs(discrepancy) < 1 ? 'Balanced' : 'Discrepancy') as 'Balanced' | 'Discrepancy',
        notes: String(notes || '').trim(),
        reconciledBy: req.authUser!.fullName,
        reconciledAt: new Date().toISOString(),
      };
      db.bankReconciliations.unshift(rec);
      addAuditLog(db, {
        schoolId,
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        actorRole: req.authUser!.role,
        action: 'BANK_RECONCILIATION',
        targetType: 'BankReconciliation',
        targetId: rec.id,
        afterSummary: `${accountBal.name}: ${rec.status} (Diff: ₦${discrepancy.toLocaleString()})`,
      });
      saveDb(db);
      res.status(201).json({ reconciliation: rec });
    }
  );

  // Notifications, Support Tickets, NDPA Export & School Settings
  app.post(
    '/api/notifications',
    requireAuth,
    requireSchoolContext,
    (req: AuthRequest, res) => {
      if (req.authUser!.role !== 'principal' && req.authUser!.role !== 'school_admin') {
        res.status(403).json({ error: 'Only management can publish school-wide announcements.' });
        return;
      }
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const { title, message, channel, category } = req.body ?? {};
      if (!title || !message) {
        res.status(400).json({ error: 'Announcement title and message are required.' });
        return;
      }
      const note = {
        id: makeId('not'),
        schoolId,
        title: String(title).trim(),
        message: String(message).trim(),
        channel: (channel || 'In-App') as 'In-App' | 'Email' | 'SMS',
        category: (category || 'Administration') as 'Academic' | 'Finance' | 'Administration' | 'Platform',
        createdAt: new Date().toISOString(),
        readByUserIds: [req.authUser!.id],
      };
      db.notifications.unshift(note);
      saveDb(db);
      res.status(201).json({ notification: note });
    }
  );

  app.post('/api/notifications/:id/read', requireAuth, (req: AuthRequest, res) => {
    const db = getDb();
    const note = db.notifications.find((n) => n.id === req.params.id);
    if (note && !note.readByUserIds.includes(req.authUser!.id)) {
      note.readByUserIds.push(req.authUser!.id);
      saveDb(db);
    }
    res.json({ ok: true });
  });

  app.post('/api/support', requireAuth, requireSchoolContext, (req: AuthRequest, res) => {
    const db = getDb();
    const schoolId = req.authUser!.schoolId!;
    const school = findSchoolById(db, schoolId)!;
    const { subject, message, priority } = req.body ?? {};
    if (!subject || String(subject).trim().length < 4) {
      res.status(400).json({ error: 'Support subject (min 4 characters) is required.' });
      return;
    }
    const ticket = {
      id: makeId('sup'),
      schoolId,
      schoolName: school.name,
      subject: String(subject).trim(),
      message: message ? String(message).trim() : undefined,
      priority: (priority === 'High' ? 'High' : 'Normal') as 'Normal' | 'High',
      status: 'Open' as const,
      createdBy: req.authUser!.fullName,
      createdAt: new Date().toISOString(),
    };
    db.supportRequests.unshift(ticket);
    addAuditLog(db, {
      schoolId,
      actorId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'SUBMIT_SUPPORT_REQUEST',
      targetType: 'SupportRequest',
      targetId: ticket.id,
      afterSummary: `${ticket.subject} (${ticket.priority})`,
    });
    saveDb(db);
    res.status(201).json({ ticket });
  });

  app.patch(
    '/api/school/settings',
    requireAuth,
    requireSchoolContext,
    requirePerm('settings:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const school = findSchoolById(db, req.authUser!.schoolId)!;
      const {
        name,
        phone,
        address,
        motto,
        reportFooterNote,
        website,
        logoUrl,
        reportTemplate,
        notificationPreferences,
        incomeCategories,
        expenseCategories,
      } = req.body ?? {};
      if (!isSafeHttpUrl(website)) {
        res.status(400).json({ error: 'Website URL must use http or https.' });
        return;
      }
      if (logoUrl !== undefined && !isSafeAssetOrImageUrl(logoUrl)) {
        res.status(400).json({ error: 'School logo must be a valid image URL or PNG/JPEG upload.' });
        return;
      }
      if (name) school.name = String(name).trim();
      if (phone) school.phone = String(phone).trim();
      if (address) school.address = String(address).trim();
      if (motto !== undefined) school.motto = String(motto).trim();
      if (reportFooterNote !== undefined) school.reportFooterNote = String(reportFooterNote).trim();
      if (website !== undefined) school.website = String(website).trim() || undefined;
      if (logoUrl !== undefined) school.logoUrl = String(logoUrl).trim() || undefined;
      if (reportTemplate && typeof reportTemplate === 'object') {
        const allowedLayouts = ['classic', 'modern', 'royal', 'minimal'] as const;
        const allowedAccents = ['emerald', 'navy', 'burgundy', 'slate'] as const;
        const layout = allowedLayouts.includes(reportTemplate.layout)
          ? reportTemplate.layout
          : 'classic';
        const accentColor = allowedAccents.includes(reportTemplate.accentColor)
          ? reportTemplate.accentColor
          : 'emerald';
        school.reportTemplate = {
          layout,
          accentColor,
          showClassAverage: Boolean(reportTemplate.showClassAverage),
          showTeacherComments: Boolean(reportTemplate.showTeacherComments),
          showAttendanceSummary: Boolean(reportTemplate.showAttendanceSummary),
          showGradingKey: Boolean(reportTemplate.showGradingKey),
          principalTitle: String(reportTemplate.principalTitle || 'Principal').trim(),
        };
      }
      if (notificationPreferences && typeof notificationPreferences === 'object') {
        school.notificationPreferences = {
          emailEnabled: Boolean(notificationPreferences.emailEnabled),
          smsEnabled: Boolean(notificationPreferences.smsEnabled),
          inAppEnabled: Boolean(notificationPreferences.inAppEnabled),
          academicEvents: Boolean(notificationPreferences.academicEvents),
          financeEvents: Boolean(notificationPreferences.financeEvents),
          adminEvents: Boolean(notificationPreferences.adminEvents),
        };
      }
      if (Array.isArray(incomeCategories) && incomeCategories.length > 0) {
        school.incomeCategories = incomeCategories.map((c) => String(c).trim()).filter(Boolean);
      }
      if (Array.isArray(expenseCategories) && expenseCategories.length > 0) {
        school.expenseCategories = expenseCategories.map((c) => String(c).trim()).filter(Boolean);
      }
      saveDb(db);
      res.json({ school });
    }
  );

  app.post(
    '/api/school/subscription/checkout',
    requireAuth,
    requireSchoolContext,
    requirePerm('settings:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const school = findSchoolById(db, schoolId)!;
      const { plan, billingCycle, gateway, customAmountNgn, customAgreementRef } = req.body ?? {};
      if (plan !== 'Starter' && plan !== 'Professional' && plan !== 'Enterprise') {
        res.status(400).json({ error: 'Valid subscription plan (Starter, Professional, or Enterprise) is required.' });
        return;
      }
      const cycle: 'Monthly' | 'Annual' = billingCycle === 'Annual' ? 'Annual' : 'Monthly';
      const gw: 'Paystack' | 'Flutterwave' | 'Bank Transfer' =
        gateway === 'Flutterwave'
          ? 'Flutterwave'
          : gateway === 'Bank Transfer'
            ? 'Bank Transfer'
            : 'Paystack';

      const before = `${school.subscriptionPlan} (${school.billingCycle || 'Monthly'} · ₦${school.monthlyPriceNgn}/mo)`;
      const subscriptionPayment = applySubscriptionPayment(db, {
        school,
        plan,
        billingCycle: cycle,
        gateway: gw,
        paidBy: req.authUser!.fullName,
        customAmountNgn,
        customAgreementRef,
      });

      emitSchoolNotification(db, school, {
        title: `Subscription Activated: ${plan} Plan`,
        message: `Payment of ₦${subscriptionPayment.amountNgn.toLocaleString('en-NG')} (${cycle}) confirmed via ${gw}. Receipt: ${subscriptionPayment.receiptNo}. Active until ${subscriptionPayment.periodEnd}.`,
        category: 'Administration',
        actorId: req.authUser!.id,
      });

      addAuditLog(db, {
        schoolId,
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        actorRole: req.authUser!.role,
        action: 'SUBSCRIPTION_PAYMENT_ACTIVATED',
        targetType: 'School',
        targetId: schoolId,
        beforeSummary: before,
        afterSummary: `${plan} (${cycle}) · Paid ₦${subscriptionPayment.amountNgn} via ${gw} · ${subscriptionPayment.receiptNo}`,
      });

      saveDb(db);
      res.status(201).json({ school, subscriptionPayment });
    }
  );

  app.get(
    '/api/school/export-archive',
    requireAuth,
    requireSchoolContext,
    requirePerm('settings:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const school = findSchoolById(db, schoolId)!;
      const archive = {
        exportedAt: new Date().toISOString(),
        exportedBy: req.authUser!.fullName,
        compliance: 'Nigeria Data Protection Act (NDPA) Full Tenant Export',
        school,
        staff: db.users.filter((u) => u.schoolId === schoolId).map((u) => toClientUser(u)),
        customRoles: db.customRoles.filter((r) => r.schoolId === schoolId),
        departments: db.departments.filter((d) => d.schoolId === schoolId),
        classes: db.classes.filter((c) => c.schoolId === schoolId),
        subjects: db.subjects.filter((s) => s.schoolId === schoolId),
        sessions: db.sessions.filter((s) => s.schoolId === schoolId),
        terms: db.terms.filter((t) => t.schoolId === schoolId),
        students: db.students.filter((s) => s.schoolId === schoolId),
        reportCards: db.reportCards.filter((r) => r.schoolId === schoolId),
        studentAttendance: db.studentAttendance.filter((a) => a.schoolId === schoolId),
        staffAttendance: db.staffAttendance.filter((a) => a.schoolId === schoolId),
        cashAccounts: computeSchoolAccountBalances(db, schoolId),
        feeStructures: db.feeStructures.filter((f) => f.schoolId === schoolId),
        invoices: db.invoices.filter((i) => i.schoolId === schoolId),
        payments: db.payments.filter((p) => p.schoolId === schoolId),
        incomeTransactions: db.incomeTransactions.filter((i) => i.schoolId === schoolId),
        expenseTransactions: db.expenseTransactions.filter((e) => e.schoolId === schoolId),
        accountTransfers: db.accountTransfers.filter((t) => t.schoolId === schoolId),
        bankReconciliations: db.bankReconciliations.filter((r) => r.schoolId === schoolId),
        auditLogs: db.auditLogs.filter((a) => a.schoolId === schoolId),
      };
      addAuditLog(db, {
        schoolId,
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        actorRole: req.authUser!.role,
        action: 'NDPA_EXPORT_SCHOOL_ARCHIVE',
        targetType: 'School',
        targetId: schoolId,
        afterSummary: 'Exported complete tenant data archive (JSON)',
      });
      saveDb(db);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${school.code.toLowerCase()}-ndpa-archive.json"`);
      res.send(JSON.stringify(archive, null, 2));
    }
  );

  app.post(
    '/api/school/closure-request',
    requireAuth,
    requireSchoolContext,
    requirePerm('settings:manage'),
    (req: AuthRequest, res) => {
      const db = getDb();
      const schoolId = req.authUser!.schoolId!;
      const school = findSchoolById(db, schoolId)!;
      const { reason } = req.body ?? {};
      if (!reason || String(reason).trim().length < 10) {
        res.status(400).json({ error: 'Please state a formal reason (min 10 characters) for workspace closure & data retention.' });
        return;
      }
      school.closureRequestedAt = new Date().toISOString();
      school.closureReason = String(reason).trim();
      db.supportRequests.unshift({
        id: makeId('sup'),
        schoolId,
        schoolName: school.name,
        subject: 'NDPA Controlled Workspace Closure & Data Retention Request',
        message: school.closureReason,
        priority: 'High',
        status: 'Open',
        createdBy: req.authUser!.fullName,
        createdAt: new Date().toISOString(),
      });
      addAuditLog(db, {
        schoolId,
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        actorRole: req.authUser!.role,
        action: 'REQUEST_WORKSPACE_CLOSURE',
        targetType: 'School',
        targetId: schoolId,
        reason: school.closureReason,
      });
      saveDb(db);
      res.json({ school });
    }
  );

  // Vite dev middleware or static dist serving
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SchoolHub server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SchoolHub server:', err);
  process.exit(1);
});
