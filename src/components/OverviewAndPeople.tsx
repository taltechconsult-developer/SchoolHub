import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Download,
  FileUp,
  Megaphone,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { sortSchoolClasses, type AuthUser, type CustomRole, type Permission, type Student, type UserRole } from '../shared/types';
import {
  apiRequest,
  canUser,
  formatNgn,
  formatShortDate,
  PERMISSION_CATALOG,
  ROLE_LABELS,
  type WorkspaceData,
} from '../lib/api';

export type WorkspaceSection =
  | 'dashboard'
  | 'students'
  | 'academics'
  | 'staff'
  | 'reports'
  | 'elibrary'
  | 'finance'
  | 'fees'
  | 'attendance'
  | 'analytics'
  | 'notifications'
  | 'settings';

function readImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.size > 250 * 1024) {
      reject(new Error('Image must be 250KB or smaller.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.readAsDataURL(file);
  });
}

interface DashboardOverviewProps {
  data: WorkspaceData;
  onNavigate: (section: WorkspaceSection) => void;
}

export const DashboardOverview: React.FC<DashboardOverviewProps> = ({ data, onNavigate }) => {
  const user = data.user;
  const school = data.school!;
  const students = data.students ?? [];
  const staff = data.staff ?? [];
  const classes = data.classes ?? [];
  const submissions = data.scoreSubmissions ?? [];
  const reportCards = data.reportCards ?? [];
  const invoices = data.invoices ?? [];
  const incomes = data.incomeTransactions ?? [];
  const expenses = data.expenseTransactions ?? [];
  const accounts = data.cashAccounts ?? [];
  const notifications = data.notifications ?? [];
  const platformAnnouncements = data.platformAnnouncements ?? [];
  const currentSession = (data.sessions ?? []).find((s) => s.isCurrent);
  const currentTerm = (data.terms ?? []).find((t) => t.isCurrent);

  const [dismissedAnnIds, setDismissedAnnIds] = useState<string[]>([]);

  const totalIncome = incomes.reduce((s, i) => s + i.amountNgn, 0);
  const totalExpenses = expenses
    .filter((e) => e.approvalStatus !== 'Reversed')
    .reduce((s, e) => s + e.amountNgn, 0);
  const outstandingFees = invoices.reduce((s, i) => s + i.balanceNgn, 0);
  const totalBilled = invoices.reduce((s, i) => s + i.totalDueNgn, 0);
  const totalCollected = invoices.reduce((s, i) => s + i.amountPaidNgn, 0);
  const collectionRate = totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 100) : 0;
  const actualCashBank = accounts.reduce((s, a) => s + a.currentBalanceNgn, 0);

  const pendingReviews = submissions.filter((s) => s.status === 'Submitted').length;
  const returnedForTeacher = submissions.filter((s) => s.status === 'Returned').length;
  const pendingDrafts = submissions.filter((s) => s.status === 'Draft').length;
  const publishedReports = reportCards.filter((r) => r.status === 'Published').length;
  const approvedSubmissions = submissions.filter((s) => s.status === 'Approved').length;
  const todayIso = new Date().toISOString().slice(0, 10);
  const todayAttendance = (data.studentAttendance ?? []).filter((a) => a.date === todayIso);
  const todayPresentCount = todayAttendance.filter(
    (a) => a.status === 'Present' || a.status === 'Late'
  ).length;

  const activeBanner = platformAnnouncements.find((a) => !dismissedAnnIds.includes(a.id));

  return (
    <div className="space-y-8">
      {activeBanner && (
        <div className="p-4 bg-[#0F4C46]/6 border border-[#0F4C46]/20 rounded-xl flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <Megaphone className="w-4 h-4 text-[#0F4C46] shrink-0 mt-0.5" />
            <div className="space-y-0.5 text-xs sm:text-sm">
              <p className="font-semibold text-slate-950">
                Platform Notice · {activeBanner.title}
              </p>
              <p className="text-slate-700 leading-relaxed">{activeBanner.message}</p>
              <p className="text-[11px] text-slate-500 font-mono">
                {activeBanner.publishedBy} · {formatShortDate(activeBanner.createdAt)}
              </p>
            </div>
          </div>
          <button
            onClick={() => setDismissedAnnIds([...dismissedAnnIds, activeBanner.id])}
            className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
            aria-label="Dismiss announcement"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#0F4C46] mb-1">
            {school.name} · {currentSession?.name || '2026/2027'} · {currentTerm?.name || 'First Term'}
          </p>
          <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-slate-950">
            Welcome, {user.fullName}
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {user.customRoleName || ROLE_LABELS[user.role] || user.role} · {user.jobTitle}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {user.role === 'teacher' && (
            <>
              <button
                onClick={() => onNavigate('elibrary')}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer transition-colors duration-100"
              >
                E-Library Resources
              </button>
              <button
                onClick={() => onNavigate('reports')}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg shadow-xs cursor-pointer transition-colors duration-100"
              >
                Enter / Submit Scores
              </button>
            </>
          )}
          {user.role === 'bursar' && (
            <button
              onClick={() => onNavigate('fees')}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg shadow-xs cursor-pointer transition-colors"
            >
              Record Fee Payment
            </button>
          )}
          {(user.role === 'principal' || user.role === 'school_admin') && (
            <>
              <button
                onClick={() => onNavigate('students')}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer transition-colors"
              >
                Student Register
              </button>
              <button
                onClick={() => onNavigate('reports')}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg shadow-xs cursor-pointer transition-colors"
              >
                Review Submissions & Reports
              </button>
            </>
          )}
        </div>
      </div>

      {/* Role-Specific Executive KPI Strip */}
      {user.role === 'teacher' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <p className="text-xs font-medium text-slate-500">Assigned Subjects</p>
            <p className="text-3xl font-bold text-slate-950 font-display tabular-nums mt-2">
              {(data.teacherAssignments ?? []).length}
            </p>
            <p className="text-xs text-slate-500 mt-2 pt-2 border-t border-slate-100">
              Scoped to your classes
            </p>
          </div>
          <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <p className="text-xs font-medium text-slate-500">Assigned Students</p>
            <p className="text-3xl font-bold text-slate-950 font-display tabular-nums mt-2">
              {students.length}
            </p>
            <p className="text-xs text-slate-500 mt-2 pt-2 border-t border-slate-100">
              Active enrollment
            </p>
          </div>
          <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <p className="text-xs font-medium text-slate-500">Returned for Correction</p>
            <p className="text-3xl font-bold text-red-700 font-display tabular-nums mt-2">
              {returnedForTeacher}
            </p>
            <p className="text-xs text-slate-500 mt-2 pt-2 border-t border-slate-100">
              {pendingDrafts} draft sheet(s) pending
            </p>
          </div>
          <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <p className="text-xs font-medium text-slate-500">Submission Cutoff</p>
            <p className="text-xl font-bold text-slate-950 font-display tabular-nums mt-3">
              {currentTerm?.scoreDeadline ? formatShortDate(currentTerm.scoreDeadline) : '14 Dec 2026'}
            </p>
            <p className="text-xs text-slate-500 mt-2.5 pt-2 border-t border-slate-100">
              Management review deadline
            </p>
          </div>
        </div>
      )}

      {user.role === 'bursar' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <p className="text-xs font-medium text-slate-500">Term Income Collected</p>
            <p className="text-2xl font-bold text-emerald-700 font-display tabular-nums mt-2">
              {formatNgn(totalIncome)}
            </p>
            <p className="text-xs text-slate-500 mt-2 pt-2 border-t border-slate-100">
              Cash & bank inflows
            </p>
          </div>
          <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <p className="text-xs font-medium text-slate-500">Recorded Expenses</p>
            <p className="text-2xl font-bold text-slate-950 font-display tabular-nums mt-2">
              {formatNgn(totalExpenses)}
            </p>
            <p className="text-xs text-slate-500 mt-2 pt-2 border-t border-slate-100">
              Approved & pending items
            </p>
          </div>
          <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <p className="text-xs font-medium text-slate-500">Outstanding Receivables</p>
            <p className="text-2xl font-bold text-amber-700 font-display tabular-nums mt-2">
              {formatNgn(outstandingFees)}
            </p>
            <p className="text-xs text-slate-500 mt-2 pt-2 border-t border-slate-100">
              {invoices.filter((i) => i.balanceNgn > 0).length} unpaid/partial invoices
            </p>
          </div>
          <div className="p-5 bg-slate-950 text-white border border-slate-800 rounded-xl shadow-xs">
            <p className="text-xs font-medium text-teal-300">Actual Cash & Bank Balance</p>
            <p className="text-2xl font-bold font-display tabular-nums mt-2">
              {formatNgn(actualCashBank)}
            </p>
            <p className="text-xs text-slate-400 mt-2 pt-2 border-t border-slate-800">
              Includes opening balances
            </p>
          </div>
        </div>
      )}

      {(user.role === 'principal' || user.role === 'school_admin') && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <p className="text-xs font-medium text-slate-500">Active Enrollment</p>
            <p className="text-3xl font-bold text-slate-950 font-display tabular-nums mt-2">
              {students.filter((s) => s.status === 'Active').length}
            </p>
            <p className="text-xs text-slate-500 mt-2 pt-2 border-t border-slate-100">
              {todayAttendance.length > 0
                ? `${todayPresentCount}/${todayAttendance.length} marked present today`
                : school?.subscriptionPlan === 'Starter'
                ? `${students.filter((s) => s.status === 'Active').length} / 350 Starter capacity`
                : `${classes.filter((c) => !c.archived).length} classes · ${staff.length} staff`}
            </p>
          </div>
          <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <p className="text-xs font-medium text-slate-500">Scores Awaiting Review</p>
            <p className="text-3xl font-bold text-amber-700 font-display tabular-nums mt-2">
              {pendingReviews}
            </p>
            <p className="text-xs text-slate-500 mt-2 pt-2 border-t border-slate-100">
              {approvedSubmissions} approved · {publishedReports} published
            </p>
          </div>
          {canUser(user, 'finance:read') ? (
            <>
              <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-slate-500">Fee Collection Rate</p>
                  <span className="text-xs font-mono font-semibold text-[#0F4C46]">
                    {collectionRate}%
                  </span>
                </div>
                <p className="text-2xl font-bold text-slate-950 font-display tabular-nums mt-2">
                  {formatNgn(totalCollected)}
                </p>
                <div className="w-full h-1.5 bg-slate-100 rounded-full mt-2.5 overflow-hidden">
                  <div
                    style={{ width: `${collectionRate}%` }}
                    className="h-full bg-[#0F4C46] rounded-full"
                  />
                </div>
              </div>
              <div className="p-5 bg-slate-950 text-white border border-slate-800 rounded-xl shadow-xs">
                <p className="text-xs font-medium text-teal-300">Actual Cash & Bank</p>
                <p className="text-2xl font-bold font-display tabular-nums mt-2">
                  {formatNgn(actualCashBank)}
                </p>
                <p className="text-xs text-slate-400 mt-2 pt-2 border-t border-slate-800">
                  Period net: {formatNgn(totalIncome - totalExpenses)}
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <p className="text-xs font-medium text-slate-500">Returned Submissions</p>
                <p className="text-3xl font-bold text-slate-950 font-display tabular-nums mt-2">
                  {returnedForTeacher}
                </p>
                <p className="text-xs text-slate-500 mt-2 pt-2 border-t border-slate-100">
                  Awaiting teacher revision
                </p>
              </div>
              <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <p className="text-xs font-medium text-slate-500">E-Library Catalogue</p>
                <p className="text-3xl font-bold text-slate-950 font-display tabular-nums mt-2">
                  {(data.books ?? []).filter((b) => !b.archived).length}
                </p>
                <p className="text-xs text-slate-500 mt-2 pt-2 border-t border-slate-100">
                  Central & school resources
                </p>
              </div>
            </>
          )}
        </div>
      )}

      {/* Two-Column Operational Feeds */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-4 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-950">
              {user.role === 'bursar'
                ? 'Invoices Requiring Follow-Up'
                : 'Score Submission & Report Pipeline'}
            </h2>
            <button
              onClick={() => onNavigate(user.role === 'bursar' ? 'fees' : 'reports')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F4C46] hover:text-[#0B3B36] cursor-pointer"
            >
              Open Module <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {user.role === 'bursar' ? (
            <div className="divide-y divide-slate-100">
              {invoices
                .filter((i) => i.balanceNgn > 0)
                .slice(0, 5)
                .map((inv) => {
                  const stu = students.find((s) => s.id === inv.studentId);
                  return (
                    <div key={inv.id} className="py-3.5 flex items-center justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-950 truncate">{stu?.fullName || inv.studentId}</p>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          <span className="font-mono">{inv.invoiceNo}</span> · Due{' '}
                          {formatShortDate(inv.dueDate)}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono font-bold text-slate-950 tabular-nums">
                          {formatNgn(inv.balanceNgn)}
                        </p>
                        <p
                          className={`text-xs font-semibold ${
                            inv.status === 'Overdue' ? 'text-red-700' : 'text-amber-700'
                          }`}
                        >
                          {inv.status}
                        </p>
                      </div>
                    </div>
                  );
                })}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {submissions.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">
                  No score submissions recorded for the current term yet.
                </p>
              ) : (
                submissions.slice(0, 5).map((sub) => {
                  const cls = classes.find((c) => c.id === sub.classId);
                  const subj = (data.subjects ?? []).find((s) => s.id === sub.subjectId);
                  const teacher = staff.find((st) => st.id === sub.teacherId);
                  return (
                    <div key={sub.id} className="py-3.5 flex items-center justify-between gap-4 text-sm">
                      <div>
                        <p className="font-semibold text-slate-950">
                          {cls?.name || ''} {sub.arm} · {subj?.name || ''}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {teacher?.fullName || 'Teacher'} · {sub.rows.length} students
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${
                          sub.status === 'Approved'
                            ? 'text-emerald-700'
                            : sub.status === 'Submitted'
                            ? 'text-[#0F4C46]'
                            : sub.status === 'Returned'
                            ? 'text-red-700'
                            : 'text-slate-500'
                        }`}
                      >
                        {sub.status === 'Approved' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : sub.status === 'Returned' ? (
                          <AlertCircle className="w-3.5 h-3.5" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" />
                        )}
                        {sub.status}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-4 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-950">School Announcements</h2>
            <button
              onClick={() => onNavigate('notifications')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F4C46] hover:text-[#0B3B36] cursor-pointer"
            >
              View All <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {notifications.slice(0, 4).map((note) => (
              <div key={note.id} className="py-3.5">
                <p className="text-xs text-slate-500 mb-0.5">
                  {note.category} · {formatShortDate(note.createdAt)}
                </p>
                <p className="text-sm font-semibold text-slate-950">{note.title}</p>
                <p className="text-xs text-slate-600 mt-1 line-clamp-2 leading-relaxed">{note.message}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

interface StudentsViewProps {
  token: string;
  data: WorkspaceData;
  onRefresh: () => Promise<void>;
}

export const StudentsView: React.FC<StudentsViewProps> = ({ token, data, onRefresh }) => {
  const students = data.students ?? [];
  const allClasses = useMemo(() => sortSchoolClasses(data.classes ?? []), [data.classes]);
  const classes = useMemo(() => allClasses.filter((c) => !c.archived), [allClasses]);
  const sessions = data.sessions ?? [];
  const terms = data.terms ?? [];
  const invoices = data.invoices ?? [];
  const reportCards = data.reportCards ?? [];
  const studentAttendance = data.studentAttendance ?? [];
  const canWrite = canUser(data.user, 'students:write');
  const canMedical = canUser(data.user, 'students:medical');

  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [detailStudent, setDetailStudent] = useState<Student | null>(null);
  const [detailTab, setDetailTab] = useState<'profile' | 'academics' | 'attendance' | 'fees'>('profile');
  const [editingStudent, setEditingStudent] = useState(false);
  const [editForm, setEditForm] = useState({
    fullName: '',
    gender: 'Female' as 'Female' | 'Male',
    dob: '',
    classId: '',
    arm: '',
    guardianName: '',
    guardianPhone: '',
    guardianEmail: '',
    emergencyContact: '',
    address: '',
    medicalNotes: '',
    photoUrl: '',
    status: 'Active' as Student['status'],
  });
  const [showAdd, setShowAdd] = useState(false);
  const [showPromote, setShowPromote] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [newForm, setNewForm] = useState({
    fullName: '',
    gender: 'Female' as 'Female' | 'Male',
    dob: '2014-05-15',
    classId: classes[0]?.id || '',
    arm: classes[0]?.arms[0] || 'A',
    guardianName: '',
    guardianPhone: '',
    guardianEmail: '',
    emergencyContact: '',
    address: '',
    medicalNotes: '',
    photoUrl: '',
  });

  const [promoteForm, setPromoteForm] = useState({
    targetClassId: classes[0]?.id || '',
    targetArm: classes[0]?.arms[0] || 'A',
    targetSessionId: sessions.find((s) => s.isCurrent)?.id || sessions[0]?.id || '',
  });

  const [csvText, setCsvText] = useState(
    'Full Name,Gender,Guardian Name,Guardian Phone,Address\nToluwani Bakare,Female,Mrs. Bimpe Bakare,+234 803 555 1290,15 Admiralty Road Lekki'
  );

  const filtered = useMemo(() => {
    return students.filter((s) => {
      const q = search.trim().toLowerCase();
      const matchQuery =
        !q ||
        s.fullName.toLowerCase().includes(q) ||
        s.admissionNo.toLowerCase().includes(q) ||
        s.guardianName.toLowerCase().includes(q);
      const matchClass = classFilter === 'ALL' || s.classId === classFilter;
      const matchStatus = statusFilter === 'ALL' || s.status === statusFilter;
      return matchQuery && matchClass && matchStatus;
    });
  }, [students, search, classFilter, statusFilter]);

  const openDetailModal = (stu: Student) => {
    setDetailStudent(stu);
    setDetailTab('profile');
    setEditingStudent(false);
    setEditForm({
      fullName: stu.fullName,
      gender: stu.gender,
      dob: stu.dob,
      classId: stu.classId,
      arm: stu.arm,
      guardianName: stu.guardianName,
      guardianPhone: stu.guardianPhone,
      guardianEmail: stu.guardianEmail || '',
      emergencyContact: stu.emergencyContact || stu.guardianPhone,
      address: stu.address || '',
      medicalNotes: stu.medicalNotes || '',
      photoUrl: stu.photoUrl || '',
      status: stu.status,
    });
  };

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const activeCls = classes.find((c) => c.id === newForm.classId) || classes[0];
    const resolvedClassId = activeCls?.id || newForm.classId;
    const resolvedArm =
      activeCls && activeCls.arms.includes(newForm.arm)
        ? newForm.arm
        : activeCls?.arms[0] || newForm.arm || 'A';
    try {
      await apiRequest('/api/students', {
        method: 'POST',
        token,
        body: {
          ...newForm,
          classId: resolvedClassId,
          arm: resolvedArm,
        },
      });
      setShowAdd(false);
      setNewForm({
        ...newForm,
        fullName: '',
        guardianName: '',
        guardianPhone: '',
        guardianEmail: '',
        emergencyContact: '',
        address: '',
        medicalNotes: '',
        photoUrl: '',
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register student.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveStudentEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailStudent) return;
    setBusy(true);
    setError(null);
    try {
      const res = await apiRequest<{ student: Student }>(`/api/students/${detailStudent.id}`, {
        method: 'PATCH',
        token,
        body: editForm,
      });
      setDetailStudent(res.student);
      setEditingStudent(false);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save student changes.');
    } finally {
      setBusy(false);
    }
  };

  const handleStatusChange = async (studentId: string, status: Student['status']) => {
    setBusy(true);
    try {
      const res = await apiRequest<{ student: Student }>(`/api/students/${studentId}`, {
        method: 'PATCH',
        token,
        body: { status },
      });
      await onRefresh();
      setDetailStudent(res.student);
      setEditForm((prev) => ({ ...prev, status }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleBulkPromote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedIds.length === 0) return;
    setBusy(true);
    try {
      await apiRequest('/api/students/bulk-promote', {
        method: 'POST',
        token,
        body: { studentIds: selectedIds, ...promoteForm },
      });
      setSelectedIds([]);
      setShowPromote(false);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bulk promotion failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleImportCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      setError('Include a header row and at least one student row.');
      return;
    }
    const targetCls = classes.find((c) => c.id === newForm.classId) || classes[0];
    const rows = lines.slice(1).map((line) => {
      const cols = line.split(',').map((c) => c.trim());
      return {
        fullName: cols[0],
        gender: cols[1] === 'Male' ? 'Male' : 'Female',
        guardianName: cols[2] || 'Parent/Guardian',
        guardianPhone: cols[3] || '+234 800 000 0000',
        address: cols[4] || '',
        classId: targetCls?.id,
        arm: targetCls?.arms[0] || 'A',
      };
    });
    setBusy(true);
    setError(null);
    try {
      await apiRequest('/api/students/import', {
        method: 'POST',
        token,
        body: { rows },
      });
      setShowImport(false);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSV import failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportCsv = async () => {
    setError(null);
    try {
      const res = await fetch('/api/students/export', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Unable to export student directory CSV.');
      const text = await res.text();
      const blob = new Blob([text], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${data.school?.code || 'school'}-students.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to export student directory CSV.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-950">Student Directory</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {students.length} student records in {data.school?.name}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          {canWrite && (
            <>
              <button
                onClick={() => setShowImport(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
              >
                <FileUp className="w-3.5 h-3.5" />
                Import CSV
              </button>
              {selectedIds.length > 0 && (
                <button
                  onClick={() => {
                    const validCls = classes.find((c) => c.id === promoteForm.targetClassId) || classes[0];
                    const validSess =
                      sessions.find((s) => s.id === promoteForm.targetSessionId) ||
                      sessions.find((s) => s.isCurrent) ||
                      sessions[0];
                    setPromoteForm((prev) => ({
                      targetClassId: validCls?.id || prev.targetClassId,
                      targetArm:
                        validCls && validCls.arms.includes(prev.targetArm)
                          ? prev.targetArm
                          : validCls?.arms[0] || 'A',
                      targetSessionId: validSess?.id || prev.targetSessionId,
                    }));
                    setShowPromote(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-amber-900 bg-amber-100 border border-amber-300 rounded-lg hover:bg-amber-200 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Promote ({selectedIds.length})
                </button>
              )}
              <button
                onClick={() => {
                  const currentValid = classes.find((c) => c.id === newForm.classId);
                  if (!currentValid && classes[0]) {
                    setNewForm((prev) => ({
                      ...prev,
                      classId: classes[0].id,
                      arm: classes[0].arms[0] || 'A',
                    }));
                  }
                  setShowAdd(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg shadow-xs cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                Add Student
              </button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 bg-white p-4 border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="relative w-full sm:flex-1 sm:min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, admission no, or parent..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
          />
        </div>
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-3 w-full sm:w-auto">
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="w-full sm:w-auto px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="ALL">All Classes</option>
            {allClasses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full sm:w-auto px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="ALL">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Graduated">Graduated</option>
            <option value="Transferred">Transferred</option>
            <option value="Withdrawn">Withdrawn</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-800">No students match your current filter</p>
            <p className="text-xs text-slate-500 mt-1">Adjust search criteria or enroll a new student.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  {canWrite && <th className="py-3 px-4 w-8"></th>}
                  <th className="py-3 px-4">Admission No</th>
                  <th className="py-3 px-4">Student Name</th>
                  <th className="py-3 px-4">Class & Arm</th>
                  <th className="py-3 px-4">Parent / Guardian</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((stu) => {
                  const cls = allClasses.find((c) => c.id === stu.classId);
                  const checked = selectedIds.includes(stu.id);
                  const initials = stu.fullName
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((w) => w[0]?.toUpperCase() || '')
                    .join('');
                  return (
                    <tr key={stu.id} className="hover:bg-slate-50/80 transition-colors">
                      {canWrite && (
                        <td className="py-3 px-4">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              if (e.target.checked) setSelectedIds([...selectedIds, stu.id]);
                              else setSelectedIds(selectedIds.filter((id) => id !== stu.id));
                            }}
                          />
                        </td>
                      )}
                      <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {stu.admissionNo}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          {stu.photoUrl ? (
                            <img
                              src={stu.photoUrl}
                              alt={stu.fullName}
                              className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 text-xs font-bold flex items-center justify-center shrink-0">
                              {initials}
                            </div>
                          )}
                          <div>
                            <p className="font-semibold text-slate-950">{stu.fullName}</p>
                            <p className="text-xs text-slate-500">{stu.gender}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                        {cls?.name || stu.classId} · {stu.arm}
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-slate-800">{stu.guardianName}</p>
                        <p className="text-xs text-slate-500 font-mono">{stu.guardianPhone}</p>
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold">
                        <span
                          className={
                            stu.status === 'Active'
                              ? 'text-emerald-700'
                              : stu.status === 'Graduated'
                              ? 'text-[#0F4C46]'
                              : 'text-slate-500'
                          }
                        >
                          {stu.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => openDetailModal(stu)}
                          className="text-xs font-semibold text-[#0F4C46] hover:text-[#0B3B36] cursor-pointer"
                        >
                          View Record
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Student Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 modal-backdrop-fast">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full p-5 sm:p-6 max-h-[92vh] overflow-y-auto shadow-xl modal-panel-fast">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-950">Register New Student</h2>
              <button
                onClick={() => setShowAdd(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddStudent} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                  <input
                    required
                    value={newForm.fullName}
                    onChange={(e) => setNewForm({ ...newForm, fullName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Gender</label>
                  <select
                    value={newForm.gender}
                    onChange={(e) =>
                      setNewForm({ ...newForm, gender: e.target.value as 'Female' | 'Male' })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Class</label>
                  <select
                    value={newForm.classId}
                    onChange={(e) => {
                      const cls = classes.find((c) => c.id === e.target.value);
                      setNewForm({
                        ...newForm,
                        classId: e.target.value,
                        arm: cls?.arms[0] || 'A',
                      });
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Arm / Stream</label>
                  <select
                    value={newForm.arm}
                    onChange={(e) => setNewForm({ ...newForm, arm: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {(classes.find((c) => c.id === newForm.classId)?.arms || ['A']).map((arm) => (
                      <option key={arm} value={arm}>
                        {arm}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Date of Birth</label>
                  <input
                    type="date"
                    value={newForm.dob}
                    onChange={(e) => setNewForm({ ...newForm, dob: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Parent / Guardian Name</label>
                  <input
                    required
                    value={newForm.guardianName}
                    onChange={(e) => setNewForm({ ...newForm, guardianName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Guardian Phone</label>
                  <input
                    required
                    value={newForm.guardianPhone}
                    onChange={(e) => setNewForm({ ...newForm, guardianPhone: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Guardian Email</label>
                  <input
                    type="email"
                    value={newForm.guardianEmail}
                    onChange={(e) => setNewForm({ ...newForm, guardianEmail: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Emergency Contact</label>
                  <input
                    value={newForm.emergencyContact}
                    onChange={(e) => setNewForm({ ...newForm, emergencyContact: e.target.value })}
                    placeholder="Defaults to guardian phone"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Student Photo (PNG/JPEG ≤ 250KB)
                  </label>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        const dataUrl = await readImageAsDataUrl(file);
                        setNewForm((prev) => ({ ...prev, photoUrl: dataUrl }));
                      } catch (err) {
                        setError(err instanceof Error ? err.message : 'Invalid photo.');
                      }
                    }}
                    className="w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-md file:border file:border-slate-300 file:text-xs file:font-semibold file:bg-slate-50"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Residential Address</label>
                <input
                  value={newForm.address}
                  onChange={(e) => setNewForm({ ...newForm, address: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Restricted Medical / Support Notes (optional)
                </label>
                <input
                  value={newForm.medicalNotes}
                  onChange={(e) => setNewForm({ ...newForm, medicalNotes: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  placeholder="Allergies, clinic guidance..."
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="px-4 py-2 text-sm text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  disabled={busy}
                  type="submit"
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer"
                >
                  {busy ? 'Saving...' : 'Save Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Promote Modal */}
      {showPromote && (() => {
        const minAvg = data.school?.promotionMinAverage ?? 50;
        const minAtt = data.school?.promotionMinAttendancePct ?? 75;
        const flaggedForReview = selectedIds.filter((sid) => {
          const stuCards = reportCards.filter((r) => r.studentId === sid);
          const latestCard = stuCards[stuCards.length - 1];
          const stuAtt = studentAttendance.filter((a) => a.studentId === sid);
          const attRate =
            stuAtt.length > 0
              ? Math.round((stuAtt.filter((a) => a.status !== 'Absent').length / stuAtt.length) * 100)
              : 100;
          return (latestCard && latestCard.overallAverage < minAvg) || (stuAtt.length > 0 && attRate < minAtt);
        });
        return (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 modal-backdrop-fast">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 sm:p-6 max-h-[92vh] overflow-y-auto shadow-xl modal-panel-fast">
            <h2 className="text-lg font-bold text-slate-950 mb-2">
              Promote {selectedIds.length} Selected Students
            </h2>
            <p className="text-xs text-slate-600 mb-3">
              Historical academic report cards and prior term results remain preserved.
            </p>
            <div className={`p-3 rounded-lg border text-xs mb-4 ${flaggedForReview.length > 0 ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-emerald-50 border-emerald-200 text-emerald-900'}`}>
              <p className="font-semibold">
                Promotion Policy: Avg ≥ {minAvg}% · Attendance ≥ {minAtt}%
              </p>
              <p className="mt-0.5">
                {flaggedForReview.length > 0
                  ? `${flaggedForReview.length} of ${selectedIds.length} selected student(s) currently sit below policy thresholds.`
                  : 'All selected students satisfy promotion criteria.'}
              </p>
            </div>
            <form onSubmit={handleBulkPromote} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Target Class</label>
                <select
                  value={promoteForm.targetClassId}
                  onChange={(e) => {
                    const cls = classes.find((c) => c.id === e.target.value);
                    setPromoteForm({
                      ...promoteForm,
                      targetClassId: e.target.value,
                      targetArm: cls?.arms[0] || 'A',
                    });
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Target Arm</label>
                <select
                  value={promoteForm.targetArm}
                  onChange={(e) => setPromoteForm({ ...promoteForm, targetArm: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {(classes.find((c) => c.id === promoteForm.targetClassId)?.arms || ['A']).map((arm) => (
                    <option key={arm} value={arm}>
                      {arm}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPromote(false)}
                  className="px-4 py-2 text-sm text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  disabled={busy}
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer"
                >
                  Confirm Promotion
                </button>
              </div>
            </form>
          </div>
        </div>
        );
      })()}

      {/* CSV Import Modal */}
      {showImport && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 modal-backdrop-fast">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-5 sm:p-6 max-h-[92vh] overflow-y-auto shadow-xl modal-panel-fast">
            <h2 className="text-lg font-bold text-slate-950 mb-2">Bulk CSV Student Import</h2>
            <p className="text-xs text-slate-600 mb-3">
              Paste CSV rows (Full Name, Gender, Guardian Name, Guardian Phone, Address) to enroll into{' '}
              {classes.find((c) => c.id === newForm.classId)?.name || 'selected class'}.
            </p>
            <form onSubmit={handleImportCsv} className="space-y-4">
              <select
                value={newForm.classId}
                onChange={(e) => setNewForm({ ...newForm, classId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    Import into {c.name}
                  </option>
                ))}
              </select>
              <textarea
                rows={6}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                className="w-full p-3 font-mono text-xs border border-slate-300 rounded-lg"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowImport(false)}
                  className="px-4 py-2 text-sm text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  disabled={busy}
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer"
                >
                  Import Students
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Student Detail & History Modal */}
      {detailStudent && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 modal-backdrop-fast">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full p-5 sm:p-6 space-y-5 max-h-[92vh] overflow-y-auto shadow-xl modal-panel-fast">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                {detailStudent.photoUrl ? (
                  <img
                    src={detailStudent.photoUrl}
                    alt={detailStudent.fullName}
                    className="w-12 h-12 rounded-full object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-[#0F4C46]/10 text-[#0F4C46] font-bold flex items-center justify-center shrink-0">
                    {detailStudent.fullName.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div>
                  <p className="text-xs font-mono text-slate-500">{detailStudent.admissionNo}</p>
                  <h2 className="text-xl font-bold text-slate-950">{detailStudent.fullName}</h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {allClasses.find((c) => c.id === detailStudent.classId)?.name} · Arm {detailStudent.arm} · Admitted{' '}
                    {formatShortDate(detailStudent.admissionDate)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {canWrite && (
                  <select
                    value={detailStudent.status}
                    onChange={(e) =>
                      handleStatusChange(detailStudent.id, e.target.value as Student['status'])
                    }
                    className="text-xs font-semibold border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white w-fit"
                  >
                    <option value="Active">Active</option>
                    <option value="Graduated">Graduated</option>
                    <option value="Transferred">Transferred</option>
                    <option value="Withdrawn">Withdrawn</option>
                  </select>
                )}
                <button
                  onClick={() => setDetailStudent(null)}
                  className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-nowrap items-center gap-1 p-1 bg-slate-100 rounded-lg max-w-full w-fit overflow-x-auto">
              {[
                { id: 'profile', label: 'Profile & Transfer' },
                { id: 'academics', label: 'Academic History' },
                { id: 'attendance', label: 'Attendance' },
                ...(canUser(data.user, 'finance:read') ? [{ id: 'fees', label: 'Fee Invoices' }] : []),
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setDetailTab(t.id as typeof detailTab)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                    detailTab === t.id ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {detailTab === 'profile' && !editingStudent && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-xs text-slate-500">Guardian</p>
                    <p className="font-semibold text-slate-950">{detailStudent.guardianName}</p>
                    <p className="text-xs text-slate-600 font-mono">{detailStudent.guardianPhone}</p>
                    {detailStudent.guardianEmail && (
                      <p className="text-xs text-slate-500">{detailStudent.guardianEmail}</p>
                    )}
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Emergency Contact & DOB</p>
                    <p className="font-mono text-slate-950">{detailStudent.emergencyContact}</p>
                    <p className="text-xs text-slate-500 mt-0.5">DOB: {formatShortDate(detailStudent.dob)}</p>
                  </div>
                  <div className="sm:col-span-2">
                    <p className="text-xs text-slate-500">Residential Address</p>
                    <p className="text-slate-800">{detailStudent.address || 'Not recorded'}</p>
                  </div>
                </div>

                {canMedical && (
                  <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-950">
                    <p className="font-semibold flex items-center gap-1.5 mb-1">
                      <AlertCircle className="w-3.5 h-3.5 text-amber-700" />
                      Restricted Medical / Support Record
                    </p>
                    <p>{detailStudent.medicalNotes || 'No medical alerts recorded.'}</p>
                  </div>
                )}

                {canWrite && (
                  <div className="flex justify-end">
                    <button
                      onClick={() => setEditingStudent(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F4C46] border border-[#0F4C46]/30 rounded-lg hover:bg-teal-50 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit Profile / Transfer Class
                    </button>
                  </div>
                )}
              </div>
            )}

            {detailTab === 'profile' && editingStudent && (
              <form onSubmit={handleSaveStudentEdit} className="space-y-3.5 text-sm">
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                    <input
                      required
                      value={editForm.fullName}
                      onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Date of Birth</label>
                    <input
                      type="date"
                      value={editForm.dob}
                      onChange={(e) => setEditForm({ ...editForm, dob: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Class Transfer</label>
                    <select
                      value={editForm.classId}
                      onChange={(e) => {
                        const cls = allClasses.find((c) => c.id === e.target.value);
                        setEditForm({ ...editForm, classId: e.target.value, arm: cls?.arms[0] || 'A' });
                      }}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      {allClasses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Arm Transfer</label>
                    <select
                      value={editForm.arm}
                      onChange={(e) => setEditForm({ ...editForm, arm: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      {(allClasses.find((c) => c.id === editForm.classId)?.arms || ['A']).map((arm) => (
                        <option key={arm} value={arm}>
                          {arm}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Guardian Name</label>
                    <input
                      required
                      value={editForm.guardianName}
                      onChange={(e) => setEditForm({ ...editForm, guardianName: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Guardian Phone</label>
                    <input
                      required
                      value={editForm.guardianPhone}
                      onChange={(e) => setEditForm({ ...editForm, guardianPhone: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Emergency Contact</label>
                    <input
                      value={editForm.emergencyContact}
                      onChange={(e) => setEditForm({ ...editForm, emergencyContact: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Update Photo (≤250KB)</label>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const dataUrl = await readImageAsDataUrl(file);
                          setEditForm((prev) => ({ ...prev, photoUrl: dataUrl }));
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Invalid photo.');
                        }
                      }}
                      className="w-full text-xs text-slate-600"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Residential Address</label>
                  <input
                    value={editForm.address}
                    onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                {canMedical && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Medical Notes</label>
                    <input
                      value={editForm.medicalNotes}
                      onChange={(e) => setEditForm({ ...editForm, medicalNotes: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                )}
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingStudent(false)}
                    className="px-4 py-2 text-xs font-medium text-slate-600 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    disabled={busy}
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer"
                  >
                    Save Student Changes
                  </button>
                </div>
              </form>
            )}

            {detailTab === 'academics' && (
              <div className="space-y-3">
                {reportCards.filter((r) => r.studentId === detailStudent.id).length === 0 ? (
                  <p className="text-xs text-slate-500 py-4">No compiled report cards recorded for this student yet.</p>
                ) : (
                  reportCards
                    .filter((r) => r.studentId === detailStudent.id)
                    .map((rc) => {
                      const ses = sessions.find((s) => s.id === rc.sessionId);
                      const trm = terms.find((t) => t.id === rc.termId);
                      const cls = allClasses.find((c) => c.id === rc.classId);
                      return (
                        <div key={rc.id} className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-slate-950">
                              {ses?.name} · {trm?.name} · {cls?.name} {rc.arm}
                            </span>
                            <span className="font-mono font-semibold text-[#0F4C46]">
                              Avg {rc.overallAverage}% · {rc.status} (v{rc.version})
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-slate-600">
                            {rc.subjects.map((sub) => (
                              <span key={sub.subjectId}>
                                {sub.subjectName}: <strong className="font-mono text-slate-900">{sub.total} ({sub.grade})</strong>
                              </span>
                            ))}
                          </div>
                        </div>
                      );
                    })
                )}
              </div>
            )}

            {detailTab === 'attendance' && (
              <div className="space-y-3">
                {(() => {
                  const recs = studentAttendance.filter((a) => a.studentId === detailStudent.id);
                  const present = recs.filter((a) => a.status === 'Present' || a.status === 'Late').length;
                  const absent = recs.filter((a) => a.status === 'Absent').length;
                  const excused = recs.filter((a) => a.status === 'Excused').length;
                  return recs.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4">No attendance entries recorded yet.</p>
                  ) : (
                    <>
                      <div className="grid grid-cols-3 gap-3 text-xs">
                        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg">
                          <p className="text-emerald-700">Present / Late</p>
                          <p className="text-lg font-mono font-bold text-emerald-900 mt-0.5">{present}</p>
                        </div>
                        <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                          <p className="text-red-700">Absent</p>
                          <p className="text-lg font-mono font-bold text-red-900 mt-0.5">{absent}</p>
                        </div>
                        <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                          <p className="text-slate-600">Excused</p>
                          <p className="text-lg font-mono font-bold text-slate-900 mt-0.5">{excused}</p>
                        </div>
                      </div>
                      <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                        {recs.slice(0, 10).map((r) => (
                          <div key={r.id} className="px-3 py-2 flex items-center justify-between text-xs">
                            <span className="font-mono text-slate-600">{formatShortDate(r.date)}</span>
                            <span className="font-semibold text-slate-900">
                              {r.status}
                              {r.note ? ` · ${r.note}` : ''}
                            </span>
                          </div>
                        ))}
                      </div>
                    </>
                  );
                })()}
              </div>
            )}

            {detailTab === 'fees' && canUser(data.user, 'finance:read') && (
              <div>
                {invoices.filter((i) => i.studentId === detailStudent.id).length === 0 ? (
                  <p className="text-xs text-slate-500 py-4">No invoices generated yet.</p>
                ) : (
                  <div className="space-y-2">
                    {invoices
                      .filter((i) => i.studentId === detailStudent.id)
                      .map((inv) => (
                        <div
                          key={inv.id}
                          className="flex flex-wrap items-center justify-between gap-2 text-xs p-2.5 bg-slate-50 rounded-lg border border-slate-200"
                        >
                          <span className="font-mono">{inv.invoiceNo}</span>
                          <span>{inv.status}</span>
                          <span className="font-mono font-semibold tabular-nums">
                            Balance: {formatNgn(inv.balanceNgn)}
                          </span>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                onClick={() => setDetailStudent(null)}
                className="px-4 py-2 text-sm font-semibold text-white bg-slate-950 rounded-lg cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface StaffViewProps {
  token: string;
  data: WorkspaceData;
  onRefresh: () => Promise<void>;
}

export const StaffView: React.FC<StaffViewProps> = ({ token, data, onRefresh }) => {
  const staff = data.staff ?? [];
  const customRoles = data.customRoles ?? [];
  const classes = (data.classes ?? []).filter((c) => !c.archived);
  const subjects = (data.subjects ?? []).filter((s) => !s.archived);
  const assignments = data.teacherAssignments ?? [];
  const canManage = canUser(data.user, 'staff:manage');

  const [tab, setTab] = useState<'directory' | 'roles' | 'assignments'>('directory');
  const [showAddStaff, setShowAddStaff] = useState(false);
  const [editStaffTarget, setEditStaffTarget] = useState<AuthUser | null>(null);
  const [showAssign, setShowAssign] = useState(false);
  const [showNewRole, setShowNewRole] = useState(false);
  const [editRoleTarget, setEditRoleTarget] = useState<CustomRole | null>(null);
  const [confirmSuspendStaffId, setConfirmSuspendStaffId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [staffForm, setStaffForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    role: 'teacher' as UserRole,
    customRoleId: '',
    jobTitle: 'Subject Teacher',
    departmentName: 'Academics',
    photoUrl: '',
    password: '',
  });

  const [editStaffForm, setEditStaffForm] = useState({
    fullName: '',
    phone: '',
    departmentName: '',
    jobTitle: '',
    role: 'teacher' as UserRole,
    customRoleId: '',
    status: 'Active' as 'Active' | 'Suspended',
    permissions: [] as Permission[],
    photoUrl: '',
  });

  const [assignForm, setAssignForm] = useState({
    teacherId: staff.find((s) => s.role === 'teacher')?.id || staff[0]?.id || '',
    classId: classes[0]?.id || '',
    arm: classes[0]?.arms[0] || 'A',
    subjectId: subjects[0]?.id || '',
  });

  const [roleForm, setRoleForm] = useState({
    name: '',
    description: '',
    baseRole: 'teacher' as 'school_admin' | 'teacher' | 'bursar',
    permissions: ['students:read', 'scores:submit', 'elibrary:read', 'attendance:manage'] as Permission[],
  });

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await apiRequest('/api/staff', {
        method: 'POST',
        token,
        body: {
          ...staffForm,
          customRoleId: staffForm.customRoleId || undefined,
        },
      });
      setShowAddStaff(false);
      setNotice('Staff account created.');
      setStaffForm({
        fullName: '',
        email: '',
        phone: '',
        role: 'teacher',
        customRoleId: '',
        jobTitle: 'Subject Teacher',
        departmentName: 'Academics',
        photoUrl: '',
        password: '',
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create staff member.');
    }
  };

  const openEditStaff = (member: AuthUser) => {
    setEditStaffTarget(member);
    setEditStaffForm({
      fullName: member.fullName,
      phone: member.phone || '',
      departmentName: member.departmentName || '',
      jobTitle: member.jobTitle,
      role: member.role,
      customRoleId: member.customRoleId || '',
      status: member.status,
      permissions: [...member.permissions],
      photoUrl: member.photoUrl || '',
    });
  };

  const handleSaveStaffEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editStaffTarget) return;
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/staff/${editStaffTarget.id}`, {
        method: 'PATCH',
        token,
        body: {
          ...editStaffForm,
          customRoleId: editStaffForm.customRoleId || undefined,
        },
      });
      setEditStaffTarget(null);
      setNotice('Staff account updated.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update staff account.');
    }
  };

  const handleAssignTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/academics/assignments', {
        method: 'POST',
        token,
        body: assignForm,
      });
      setShowAssign(false);
      setNotice('Class-subject allocation saved.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to assign teacher.');
    }
  };

  const handleRemoveAssignment = async (assignmentId: string) => {
    setError(null);
    try {
      await apiRequest(`/api/academics/assignments/${assignmentId}`, {
        method: 'DELETE',
        token,
      });
      setNotice('Teacher allocation removed.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove assignment.');
    }
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (editRoleTarget) {
        await apiRequest(`/api/roles/${editRoleTarget.id}`, {
          method: 'PATCH',
          token,
          body: roleForm,
        });
        setNotice(`Custom role "${roleForm.name}" updated.`);
      } else {
        await apiRequest('/api/roles', {
          method: 'POST',
          token,
          body: roleForm,
        });
        setNotice(`Custom role "${roleForm.name}" created.`);
      }
      setShowNewRole(false);
      setEditRoleTarget(null);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save custom role.');
    }
  };

  const handleDeleteRole = async (roleId: string) => {
    setError(null);
    try {
      await apiRequest(`/api/roles/${roleId}`, { method: 'DELETE', token });
      setNotice('Custom role removed.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete role.');
    }
  };

  const handleExportStaffCsv = async () => {
    setError(null);
    try {
      const res = await fetch('/api/staff/export', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Unable to export staff directory CSV.');
      const text = await res.text();
      const blob = new Blob([text], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${data.school?.code || 'school'}-staff.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to export staff directory CSV.');
    }
  };

  const toggleStaffStatus = async (staffId: string, current: 'Active' | 'Suspended') => {
    try {
      await apiRequest(`/api/staff/${staffId}`, {
        method: 'PATCH',
        token,
        body: { status: current === 'Active' ? 'Suspended' : 'Active' },
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-950">Staff, Roles & Assignments</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Manage school accounts, custom role permissions matrix, and class-subject allocations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExportStaffCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export Staff CSV
          </button>
          {canManage && (
            <>
              <button
                onClick={() => {
                  const validCls = classes.find((c) => c.id === assignForm.classId) || classes[0];
                  const validTeacher =
                    staff.find((s) => s.id === assignForm.teacherId) ||
                    staff.find((s) => s.role === 'teacher') ||
                    staff[0];
                  const validSubj = subjects.find((s) => s.id === assignForm.subjectId) || subjects[0];
                  setAssignForm((prev) => ({
                    teacherId: validTeacher?.id || prev.teacherId,
                    classId: validCls?.id || prev.classId,
                    arm:
                      validCls && validCls.arms.includes(prev.arm)
                        ? prev.arm
                        : validCls?.arms[0] || 'A',
                    subjectId: validSubj?.id || prev.subjectId,
                  }));
                  setShowAssign(true);
                }}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
              >
                Assign Teacher
              </button>
              <button
                onClick={() => setShowAddStaff(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg shadow-xs cursor-pointer whitespace-nowrap shrink-0"
              >
                <UserPlus className="w-4 h-4" />
                Add Staff
              </button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">{error}</div>
      )}
      {notice && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-900">
          {notice}
        </div>
      )}

      <div className="flex flex-nowrap items-center gap-1 p-1 bg-slate-100 rounded-lg max-w-full w-fit overflow-x-auto">
        <button
          onClick={() => setTab('directory')}
          className={`px-3.5 py-1.5 text-sm font-medium rounded-md cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
            tab === 'directory' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
          }`}
        >
          Staff Directory ({staff.length})
        </button>
        <button
          onClick={() => setTab('roles')}
          className={`px-3.5 py-1.5 text-sm font-medium rounded-md cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
            tab === 'roles' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
          }`}
        >
          Roles & Permissions ({customRoles.length})
        </button>
        <button
          onClick={() => setTab('assignments')}
          className={`px-3.5 py-1.5 text-sm font-medium rounded-md cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
            tab === 'assignments' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
          }`}
        >
          Teaching Allocations ({assignments.length})
        </button>
      </div>

      {tab === 'directory' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-4">Staff ID</th>
                  <th className="py-3 px-4">Name & Contact</th>
                  <th className="py-3 px-4">Role & Department</th>
                  <th className="py-3 px-4">Assigned Classes / Subjects</th>
                  <th className="py-3 px-4">Status</th>
                  {canManage && <th className="py-3 px-4 text-right">Controls</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {staff.map((member) => {
                  const memberAssignments = assignments.filter((a) => a.teacherId === member.id);
                  return (
                    <tr key={member.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {member.staffCode}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-950">{member.fullName}</p>
                        <p className="text-xs text-slate-500">
                          {member.email} {member.phone ? `· ${member.phone}` : ''}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#0F4C46] text-xs">
                          {member.customRoleName || ROLE_LABELS[member.role] || member.role}
                        </p>
                        <p className="text-xs text-slate-600">
                          {member.jobTitle}
                          {member.departmentName ? ` · ${member.departmentName}` : ''}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {memberAssignments.length === 0 ? (
                          <span>—</span>
                        ) : (
                          <div className="space-y-1">
                            {memberAssignments.map((a) => {
                              const cls = classes.find((c) => c.id === a.classId);
                              const sub = subjects.find((s) => s.id === a.subjectId);
                              return (
                                <p key={a.id}>
                                  {cls?.name} {a.arm} · {sub?.name}
                                </p>
                              );
                            })}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold">
                        <span className={member.status === 'Active' ? 'text-emerald-700' : 'text-red-700'}>
                          {member.status}
                        </span>
                      </td>
                      {canManage && (
                        <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                          <button
                            onClick={() => openEditStaff(member)}
                            className="px-2.5 py-1 text-xs font-medium border border-slate-300 rounded-md hover:bg-slate-100 cursor-pointer"
                          >
                            Edit / Perms
                          </button>
                          {member.id !== data.user.id && (
                            member.status === 'Active' ? (
                              confirmSuspendStaffId === member.id ? (
                                <span className="inline-flex items-center gap-1.5">
                                  <button
                                    onClick={async () => {
                                      await toggleStaffStatus(member.id, member.status);
                                      setConfirmSuspendStaffId(null);
                                    }}
                                    className="px-2.5 py-1 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer transition-colors duration-100"
                                  >
                                    Confirm Suspend
                                  </button>
                                  <button
                                    onClick={() => setConfirmSuspendStaffId(null)}
                                    className="px-2 py-1 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </span>
                              ) : (
                                <button
                                  onClick={() => setConfirmSuspendStaffId(member.id)}
                                  className="px-2.5 py-1 text-xs font-medium text-red-700 border border-red-200 rounded-md hover:bg-red-50 cursor-pointer transition-colors duration-100"
                                >
                                  Suspend
                                </button>
                              )
                            ) : (
                              <button
                                onClick={() => toggleStaffStatus(member.id, member.status)}
                                className="px-2.5 py-1 text-xs font-medium border border-slate-300 rounded-md hover:bg-slate-100 cursor-pointer transition-colors duration-100"
                              >
                                Activate
                              </button>
                            )
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'roles' && (
        <div className="space-y-4">
          {canManage && (
            <div className="flex justify-end">
              <button
                onClick={() => {
                  setEditRoleTarget(null);
                  setRoleForm({
                    name: '',
                    description: '',
                    baseRole: 'teacher',
                    permissions: ['students:read', 'scores:submit', 'elibrary:read', 'attendance:manage'],
                  });
                  setShowNewRole(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Create Custom Role
              </button>
            </div>
          )}

          <div className="grid md:grid-cols-2 gap-4">
            {customRoles.map((cr) => (
              <div
                key={cr.id}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-slate-950">{cr.name}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Base: {ROLE_LABELS[cr.baseRole]} · {cr.permissions.length} permissions
                    </p>
                  </div>
                  {canManage && (
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => {
                          setEditRoleTarget(cr);
                          setRoleForm({
                            name: cr.name,
                            description: cr.description,
                            baseRole: cr.baseRole,
                            permissions: [...cr.permissions],
                          });
                          setShowNewRole(true);
                        }}
                        className="px-2.5 py-1 text-xs font-medium border border-slate-300 rounded-md hover:bg-slate-100 cursor-pointer"
                      >
                        Edit Matrix
                      </button>
                      {!cr.isSystem && (
                        <button
                          onClick={() => handleDeleteRole(cr.id)}
                          className="p-1.5 text-red-700 border border-red-200 rounded-md hover:bg-red-50 cursor-pointer"
                          title="Delete custom role"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
                <p className="text-xs text-slate-600">{cr.description}</p>
                <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-600 leading-relaxed">
                  {cr.permissions
                    .map((p) => PERMISSION_CATALOG.find((c) => c.key === p)?.label || p)
                    .join(' · ')}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'assignments' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-4">Teacher</th>
                  <th className="py-3 px-4">Class & Arm</th>
                  <th className="py-3 px-4">Subject</th>
                  {canManage && <th className="py-3 px-4 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {assignments.map((a) => {
                  const t = staff.find((s) => s.id === a.teacherId);
                  const cls = classes.find((c) => c.id === a.classId);
                  const sub = subjects.find((s) => s.id === a.subjectId);
                  return (
                    <tr key={a.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-semibold text-slate-950">{t?.fullName || a.teacherId}</td>
                      <td className="py-3 px-4 text-slate-700">
                        {cls?.name || a.classId} · Arm {a.arm}
                      </td>
                      <td className="py-3 px-4 text-slate-700">{sub?.name || a.subjectId}</td>
                      {canManage && (
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => handleRemoveAssignment(a.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 border border-red-200 rounded-md hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            Remove
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Staff Modal */}
      {showAddStaff && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 modal-backdrop-fast">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 sm:p-6 max-h-[92vh] overflow-y-auto shadow-xl modal-panel-fast">
            <h2 className="text-lg font-bold text-slate-950 mb-4">Add Staff Member</h2>
            <form onSubmit={handleCreateStaff} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                <input
                  required
                  value={staffForm.fullName}
                  onChange={(e) => setStaffForm({ ...staffForm, fullName: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                  <input
                    required
                    type="email"
                    value={staffForm.email}
                    onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
                  <input
                    value={staffForm.phone}
                    onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
                    placeholder="+234..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Role / Template</label>
                  <select
                    value={staffForm.customRoleId ? `custom:${staffForm.customRoleId}` : staffForm.role}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val.startsWith('custom:')) {
                        const crId = val.slice(7);
                        const cr = customRoles.find((r) => r.id === crId);
                        setStaffForm({
                          ...staffForm,
                          customRoleId: crId,
                          role: cr?.baseRole || 'teacher',
                          jobTitle: cr?.name || staffForm.jobTitle,
                        });
                      } else {
                        setStaffForm({ ...staffForm, customRoleId: '', role: val as UserRole });
                      }
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="teacher">Teacher (Standard)</option>
                    <option value="bursar">Bursar / Accountant</option>
                    <option value="school_admin">School Administrator</option>
                    {customRoles.map((cr) => (
                      <option key={cr.id} value={`custom:${cr.id}`}>
                        Custom: {cr.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Job Title</label>
                  <input
                    value={staffForm.jobTitle}
                    onChange={(e) => setStaffForm({ ...staffForm, jobTitle: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
                  <input
                    value={staffForm.departmentName}
                    onChange={(e) => setStaffForm({ ...staffForm, departmentName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Initial Password (min 8)</label>
                  <input
                    required
                    minLength={8}
                    type="password"
                    value={staffForm.password}
                    onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddStaff(false)}
                  className="px-4 py-2 text-sm text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer"
                >
                  Create Staff Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Staff & Granular Permissions Modal */}
      {editStaffTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 modal-backdrop-fast">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full p-5 sm:p-6 max-h-[92vh] overflow-y-auto shadow-xl modal-panel-fast">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-950">Edit Staff: {editStaffTarget.fullName}</h2>
              <button
                onClick={() => setEditStaffTarget(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveStaffEdit} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                  <input
                    required
                    value={editStaffForm.fullName}
                    onChange={(e) => setEditStaffForm({ ...editStaffForm, fullName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
                  <input
                    value={editStaffForm.phone}
                    onChange={(e) => setEditStaffForm({ ...editStaffForm, phone: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Job Title</label>
                  <input
                    value={editStaffForm.jobTitle}
                    onChange={(e) => setEditStaffForm({ ...editStaffForm, jobTitle: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Custom Role Binding</label>
                  <select
                    value={editStaffForm.customRoleId}
                    onChange={(e) => {
                      const cr = customRoles.find((r) => r.id === e.target.value);
                      setEditStaffForm({
                        ...editStaffForm,
                        customRoleId: e.target.value,
                        permissions: cr ? [...cr.permissions] : editStaffForm.permissions,
                      });
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="">Use Direct Role ({ROLE_LABELS[editStaffForm.role]})</option>
                    {customRoles.map((cr) => (
                      <option key={cr.id} value={cr.id}>
                        {cr.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-3">
                <p className="text-xs font-bold text-slate-800 mb-2">Granular Permissions Override</p>
                <div className="grid sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto p-2.5 border border-slate-200 rounded-xl bg-slate-50/50">
                  {PERMISSION_CATALOG.map((item) => {
                    const checked = editStaffForm.permissions.includes(item.key);
                    return (
                      <label key={item.key} className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...editStaffForm.permissions, item.key]
                              : editStaffForm.permissions.filter((p) => p !== item.key);
                            setEditStaffForm({ ...editStaffForm, permissions: next });
                          }}
                          className="mt-0.5"
                        />
                        <span>{item.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditStaffTarget(null)}
                  className="px-4 py-2 text-sm text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer"
                >
                  Save Staff Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create / Edit Custom Role Modal */}
      {showNewRole && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 modal-backdrop-fast">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full p-5 sm:p-6 max-h-[92vh] overflow-y-auto shadow-xl modal-panel-fast">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-950">
                {editRoleTarget ? `Edit Role: ${editRoleTarget.name}` : 'Create Custom School Role'}
              </h2>
              <button
                onClick={() => setShowNewRole(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveRole} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Role Name</label>
                  <input
                    required
                    value={roleForm.name}
                    onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })}
                    placeholder="e.g. Exam Coordinator"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Base Scope</label>
                  <select
                    value={roleForm.baseRole}
                    onChange={(e) =>
                      setRoleForm({
                        ...roleForm,
                        baseRole: e.target.value as 'school_admin' | 'teacher' | 'bursar',
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="teacher">Teacher Scope</option>
                    <option value="school_admin">School Admin Scope</option>
                    <option value="bursar">Bursar Scope</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <input
                  value={roleForm.description}
                  onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })}
                  placeholder="Describe responsibilities..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-800 mb-2">Role Permissions Matrix</p>
                <div className="grid sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto p-3 border border-slate-200 rounded-xl bg-slate-50/50">
                  {PERMISSION_CATALOG.map((item) => {
                    const checked = roleForm.permissions.includes(item.key);
                    return (
                      <label key={item.key} className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...roleForm.permissions, item.key]
                              : roleForm.permissions.filter((p) => p !== item.key);
                            setRoleForm({ ...roleForm, permissions: next });
                          }}
                          className="mt-0.5"
                        />
                        <span>{item.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewRole(false)}
                  className="px-4 py-2 text-sm text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer"
                >
                  Save Role Matrix
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Assign Teacher Modal */}
      {showAssign && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 modal-backdrop-fast">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 sm:p-6 max-h-[92vh] overflow-y-auto shadow-xl modal-panel-fast">
            <h2 className="text-lg font-bold text-slate-950 mb-4">Assign Teacher to Class & Subject</h2>
            <form onSubmit={handleAssignTeacher} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Teacher</label>
                <select
                  value={assignForm.teacherId}
                  onChange={(e) => setAssignForm({ ...assignForm, teacherId: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {staff.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.fullName} ({st.customRoleName || ROLE_LABELS[st.role]})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Class</label>
                  <select
                    value={assignForm.classId}
                    onChange={(e) => {
                      const cls = classes.find((c) => c.id === e.target.value);
                      setAssignForm({
                        ...assignForm,
                        classId: e.target.value,
                        arm: cls?.arms[0] || 'A',
                      });
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Arm</label>
                  <select
                    value={assignForm.arm}
                    onChange={(e) => setAssignForm({ ...assignForm, arm: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {(classes.find((c) => c.id === assignForm.classId)?.arms || ['A']).map((arm) => (
                      <option key={arm} value={arm}>
                        {arm}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
                <select
                  value={assignForm.subjectId}
                  onChange={(e) => setAssignForm({ ...assignForm, subjectId: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name} ({sub.code})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAssign(false)}
                  className="px-4 py-2 text-sm text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer"
                >
                  Save Assignment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
