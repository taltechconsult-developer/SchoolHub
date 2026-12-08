import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  Download,
  FileCheck2,
  History,
  LayoutTemplate,
  Lock,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Send,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  sortSchoolClasses,
  type AssessmentComponent,
  type Department,
  type GradeBoundary,
  type ReportCard,
  type ReportTemplateAccent,
  type ReportTemplateLayout,
  type School,
  type SchoolClass,
  type SchoolReportTemplate,
  type Student,
  type StudentScoreRow,
  type Subject,
} from '../shared/types';
import { apiRequest, canUser, formatShortDate, type WorkspaceData } from '../lib/api';
import {
  downloadReportCardsPdf,
  sanitizePdfFilename,
  type PrintableReportEntry,
} from '../lib/pdfReportCard';
import {
  REPORT_ACCENT_PALETTES,
  REPORT_TEMPLATE_PRESETS,
  resolveReportTemplate,
} from '../lib/reportTemplates';

interface AcademicsViewProps {
  token: string;
  data: WorkspaceData;
  onRefresh: () => Promise<void>;
}

const inputClass =
  'w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]';

export const AcademicsView: React.FC<AcademicsViewProps> = ({ token, data, onRefresh }) => {
  const school = data.school!;
  const departments = useMemo(() => data.departments ?? [], [data.departments]);
  const classes = useMemo(() => sortSchoolClasses(data.classes ?? []), [data.classes]);
  const subjects = useMemo(() => data.subjects ?? [], [data.subjects]);
  const sessions = useMemo(() => data.sessions ?? [], [data.sessions]);
  const terms = useMemo(() => data.terms ?? [], [data.terms]);
  const staff = useMemo(() => data.staff ?? [], [data.staff]);
  const canManage = canUser(data.user, 'academics:manage');

  const [tab, setTab] = useState<'classes' | 'subjects' | 'sessions' | 'grading'>('classes');
  const [showArchived, setShowArchived] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [depName, setDepName] = useState('');
  const [depHeadId, setDepHeadId] = useState('');
  const [editDep, setEditDep] = useState<Department | null>(null);
  const [editClass, setEditClass] = useState<{
    id: string;
    name: string;
    departmentId: string;
    armsText: string;
    capacity: number;
    classTeacherId: string;
  } | null>(null);
  const [editSubject, setEditSubject] = useState<Subject | null>(null);

  const [clsForm, setClsForm] = useState({
    name: '',
    departmentId: departments[0]?.id || '',
    armsText: 'A, B',
    capacity: 35,
    classTeacherId: '',
  });
  const [subForm, setSubForm] = useState({
    name: '',
    code: '',
    departmentId: departments[0]?.id || '',
    compulsory: true,
    classIds: classes.filter((c) => !c.archived).map((c) => c.id),
  });
  const [sesName, setSesName] = useState('');
  const [termForm, setTermForm] = useState({
    sessionId: sessions.find((s) => s.isCurrent)?.id || sessions[0]?.id || '',
    name: 'Third Term',
    totalSchoolDays: 60,
    scoreDeadline: '2027-07-15',
    isCurrent: false,
  });

  const [components, setComponents] = useState<AssessmentComponent[]>(school.assessmentConfig);
  const [gradeScale, setGradeScale] = useState<GradeBoundary[]>(school.gradeScale);
  const [showPosition, setShowPosition] = useState<boolean>(school.showClassPosition);
  const [roundingRule, setRoundingRule] = useState<'nearest_integer' | 'one_decimal'>(
    school.roundingRule || 'one_decimal'
  );
  const [promoAvg, setPromoAvg] = useState<number>(school.promotionMinAverage ?? 50);
  const [promoAttendance, setPromoAttendance] = useState<number>(school.promotionMinAttendancePct ?? 75);

  useEffect(() => {
    setComponents(school.assessmentConfig);
    setGradeScale(school.gradeScale);
    setShowPosition(school.showClassPosition);
    setRoundingRule(school.roundingRule || 'one_decimal');
    setPromoAvg(school.promotionMinAverage ?? 50);
    setPromoAttendance(school.promotionMinAttendancePct ?? 75);
  }, [school]);

  useEffect(() => {
    if (departments.length > 0) {
      setClsForm((prev) =>
        prev.departmentId && departments.some((d) => d.id === prev.departmentId)
          ? prev
          : { ...prev, departmentId: departments[0].id }
      );
      setSubForm((prev) =>
        prev.departmentId && departments.some((d) => d.id === prev.departmentId)
          ? prev
          : { ...prev, departmentId: departments[0].id }
      );
    }
  }, [departments]);

  useEffect(() => {
    if (sessions.length > 0) {
      setTermForm((prev) =>
        prev.sessionId && sessions.some((s) => s.id === prev.sessionId)
          ? prev
          : { ...prev, sessionId: sessions.find((s) => s.isCurrent)?.id || sessions[0].id }
      );
    }
  }, [sessions]);

  const weightTotal = components.reduce((s, c) => s + Number(c.maxScore || 0), 0);
  const visibleClasses = classes.filter((c) => (showArchived ? true : !c.archived));
  const visibleSubjects = subjects.filter((s) => (showArchived ? true : !s.archived));

  const runAction = async (fn: () => Promise<void>, successMsg: string) => {
    setError(null);
    setNotice(null);
    try {
      await fn();
      setNotice(successMsg);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Operation failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-950">Academic Structure & Grading Rules</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Configure departments, classes, class teachers, subjects, sessions, CA weights, rounding, and promotion rules.
          </p>
        </div>
        <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
          />
          Show archived items
        </label>
      </div>

      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">{error}</div>
      )}
      {notice && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-900">{notice}</div>
      )}

      <div className="flex flex-nowrap items-center gap-1 p-1 bg-slate-100 rounded-lg max-w-full w-fit overflow-x-auto">
        {[
          { id: 'classes', label: 'Classes & Departments' },
          { id: 'subjects', label: 'Subjects' },
          { id: 'sessions', label: 'Sessions & Terms' },
          { id: 'grading', label: 'Assessment & Grading' },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id as typeof tab)}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === item.id ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'classes' && (
        <div className="space-y-6">
          {/* Departments list */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <h2 className="text-sm font-bold text-slate-950 mb-3">School Departments & Heads ({departments.length})</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {departments.map((dep) => {
                const head = staff.find((s) => s.id === dep.headStaffId);
                return (
                  <div
                    key={dep.id}
                    className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex items-start justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-950">{dep.name}</p>
                      <p className="text-slate-600 mt-0.5">Head: {head?.fullName || 'Unassigned'}</p>
                    </div>
                    {canManage && (
                      <button
                        onClick={() => setEditDep({ ...dep })}
                        className="p-1 text-slate-500 hover:text-slate-950 cursor-pointer"
                        title="Edit department"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-950">Configured Classes ({visibleClasses.length})</h2>
                <span className="text-xs text-slate-500">{departments.length} departments</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[580px] text-sm text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="py-2.5 px-4">Class Level</th>
                      <th className="py-2.5 px-4">Class Teacher</th>
                      <th className="py-2.5 px-4">Arms</th>
                      <th className="py-2.5 px-4 text-right">Cap.</th>
                      {canManage && <th className="py-2.5 px-4 text-right">Controls</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleClasses.map((cls) => {
                      const dep = departments.find((d) => d.id === cls.departmentId);
                      const ct = staff.find((s) => s.id === cls.classTeacherId);
                      return (
                        <tr key={cls.id} className={`hover:bg-slate-50/75 transition-colors ${cls.archived ? 'opacity-60' : ''}`}>
                          <td className="py-3 px-4">
                            <p className="font-semibold text-slate-950">
                              {cls.name}
                              {cls.archived ? ' (Archived)' : ''}
                            </p>
                            <p className="text-xs text-slate-500">{dep?.name || '—'}</p>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-700">{ct?.fullName || 'Unassigned'}</td>
                          <td className="py-3 px-4 text-slate-700 font-mono text-xs">{cls.arms.join(' · ')}</td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                            {cls.capacity}
                          </td>
                          {canManage && (
                            <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                              <button
                                onClick={() =>
                                  setEditClass({
                                    id: cls.id,
                                    name: cls.name,
                                    departmentId: cls.departmentId,
                                    armsText: cls.arms.join(', '),
                                    capacity: cls.capacity,
                                    classTeacherId: cls.classTeacherId || '',
                                  })
                                }
                                className="px-2 py-1 text-xs font-medium border border-slate-300 rounded hover:bg-slate-100 cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                onClick={() =>
                                  runAction(async () => {
                                    await apiRequest(`/api/academics/classes/${cls.id}`, {
                                      method: 'PATCH',
                                      token,
                                      body: { archived: !cls.archived },
                                    });
                                  }, cls.archived ? 'Class restored.' : 'Class archived.')
                                }
                                className="px-2 py-1 text-xs font-medium text-slate-600 border border-slate-300 rounded hover:bg-slate-100 cursor-pointer"
                              >
                                {cls.archived ? 'Restore' : 'Archive'}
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

            {canManage && (
              <div className="lg:col-span-5 space-y-6">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    runAction(async () => {
                      await apiRequest('/api/academics/departments', {
                        method: 'POST',
                        token,
                        body: { name: depName, headStaffId: depHeadId || undefined },
                      });
                      setDepName('');
                      setDepHeadId('');
                    }, 'Department created.');
                  }}
                  className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                >
                  <h3 className="text-sm font-bold text-slate-950">Add Department / Section</h3>
                  <input
                    required
                    value={depName}
                    onChange={(e) => setDepName(e.target.value)}
                    placeholder="e.g. Creche & Early Years"
                    className={inputClass}
                  />
                  <div className="flex flex-col sm:flex-row gap-2">
                    <select
                      value={depHeadId}
                      onChange={(e) => setDepHeadId(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Assign Department Head (optional)</option>
                      {staff.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.fullName}
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer shrink-0 w-full sm:w-auto"
                    >
                      Add
                    </button>
                  </div>
                </form>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    runAction(async () => {
                      await apiRequest('/api/academics/classes', {
                        method: 'POST',
                        token,
                        body: {
                          name: clsForm.name,
                          departmentId: clsForm.departmentId,
                          arms: clsForm.armsText.split(',').map((a) => a.trim()).filter(Boolean),
                          capacity: clsForm.capacity,
                          classTeacherId: clsForm.classTeacherId || undefined,
                        },
                      });
                      setClsForm({ ...clsForm, name: '' });
                    }, 'Class added.');
                  }}
                  className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                >
                  <h3 className="text-sm font-bold text-slate-950">Create Class Level & Arms</h3>
                  <input
                    required
                    value={clsForm.name}
                    onChange={(e) => setClsForm({ ...clsForm, name: e.target.value })}
                    placeholder="e.g. JSS 2"
                    className={inputClass}
                  />
                  <div className="grid sm:grid-cols-2 gap-3">
                    <select
                      value={clsForm.departmentId}
                      onChange={(e) => setClsForm({ ...clsForm, departmentId: e.target.value })}
                      className={inputClass}
                    >
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={clsForm.classTeacherId}
                      onChange={(e) => setClsForm({ ...clsForm, classTeacherId: e.target.value })}
                      className={inputClass}
                    >
                      <option value="">Class Teacher (optional)</option>
                      {staff.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.fullName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      value={clsForm.armsText}
                      onChange={(e) => setClsForm({ ...clsForm, armsText: e.target.value })}
                      placeholder="Arms (A, B)"
                      className={inputClass}
                    />
                    <input
                      type="number"
                      min={5}
                      value={clsForm.capacity}
                      onChange={(e) => setClsForm({ ...clsForm, capacity: Number(e.target.value) })}
                      className={inputClass}
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer"
                  >
                    Create Class
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'subjects' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[580px] text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="py-2.5 px-4">Code</th>
                    <th className="py-2.5 px-4">Subject</th>
                    <th className="py-2.5 px-4">Requirement</th>
                    <th className="py-2.5 px-4">Assigned Classes</th>
                    {canManage && <th className="py-2.5 px-4 text-right">Controls</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleSubjects.map((sub) => (
                    <tr key={sub.id} className={`hover:bg-slate-50/75 transition-colors ${sub.archived ? 'opacity-60' : ''}`}>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600">{sub.code}</td>
                      <td className="py-3 px-4 font-semibold text-slate-950">
                        {sub.name}
                        {sub.archived ? ' (Archived)' : ''}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {sub.compulsory ? 'Compulsory' : 'Elective'}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {sub.classIds
                          .map((id) => classes.find((c) => c.id === id)?.name)
                          .filter(Boolean)
                          .join(', ') || '—'}
                      </td>
                      {canManage && (
                        <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                          <button
                            onClick={() => setEditSubject({ ...sub, classIds: [...sub.classIds] })}
                            className="px-2 py-1 text-xs font-medium border border-slate-300 rounded hover:bg-slate-100 cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() =>
                              runAction(async () => {
                                await apiRequest(`/api/academics/subjects/${sub.id}`, {
                                  method: 'PATCH',
                                  token,
                                  body: { archived: !sub.archived },
                                });
                              }, sub.archived ? 'Subject restored.' : 'Subject archived.')
                            }
                            className="px-2 py-1 text-xs font-medium text-slate-600 border border-slate-300 rounded hover:bg-slate-100 cursor-pointer"
                          >
                            {sub.archived ? 'Restore' : 'Archive'}
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {canManage && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(async () => {
                  await apiRequest('/api/academics/subjects', {
                    method: 'POST',
                    token,
                    body: subForm,
                  });
                  setSubForm({ ...subForm, name: '', code: '' });
                }, 'Subject created.');
              }}
              className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3.5 h-fit shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
            >
              <h3 className="text-sm font-bold text-slate-950">Add Academic Subject</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  required
                  value={subForm.name}
                  onChange={(e) => setSubForm({ ...subForm, name: e.target.value })}
                  placeholder="Subject Name"
                  className={`${inputClass} sm:col-span-2`}
                />
                <input
                  required
                  value={subForm.code}
                  onChange={(e) => setSubForm({ ...subForm, code: e.target.value })}
                  placeholder="Code (BIO)"
                  className={inputClass}
                />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-700 mb-1.5">Classes Offering Subject</p>
                <div className="flex flex-wrap gap-2">
                  {classes
                    .filter((c) => !c.archived)
                    .map((c) => {
                      const checked = subForm.classIds.includes(c.id);
                      return (
                        <label
                          key={c.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-md cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const next = e.target.checked
                                ? [...subForm.classIds, c.id]
                                : subForm.classIds.filter((id) => id !== c.id);
                              setSubForm({ ...subForm, classIds: next });
                            }}
                          />
                          <span>{c.name}</span>
                        </label>
                      );
                    })}
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={subForm.compulsory}
                  onChange={(e) => setSubForm({ ...subForm, compulsory: e.target.checked })}
                />
                Compulsory core subject
              </label>
              <button
                type="submit"
                className="w-full py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer"
              >
                Add Subject
              </button>
            </form>
          )}
        </div>
      )}

      {tab === 'sessions' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <h2 className="text-sm font-bold text-slate-950">Academic Sessions & Terms</h2>
            <div className="space-y-3">
              {sessions.map((ses) => (
                <div key={ses.id} className="p-3.5 border border-slate-200 rounded-lg bg-slate-50/50">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-semibold text-slate-950">{ses.name}</span>
                    {ses.isCurrent && (
                      <span className="text-xs font-semibold text-[#0F4C46]">Current Session</span>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    {terms
                      .filter((t) => t.sessionId === ses.id)
                      .map((t) => (
                        <div key={t.id} className="text-xs text-slate-600 flex justify-between">
                          <span>
                            {t.name} {t.isCurrent ? '(Active)' : ''}
                          </span>
                          <span className="font-mono">
                            {t.totalSchoolDays} days · Cutoff {formatShortDate(t.scoreDeadline)}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {canManage && (
            <div className="space-y-5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(async () => {
                    await apiRequest('/api/academics/sessions', {
                      method: 'POST',
                      token,
                      body: { name: sesName, isCurrent: true },
                    });
                    setSesName('');
                  }, 'New current session created.');
                }}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
              >
                <h3 className="text-sm font-bold text-slate-950">Create Academic Session</h3>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    required
                    value={sesName}
                    onChange={(e) => setSesName(e.target.value)}
                    placeholder="e.g. 2027/2028"
                    className={inputClass}
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer shrink-0 w-full sm:w-auto"
                  >
                    Create
                  </button>
                </div>
              </form>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(async () => {
                    await apiRequest('/api/academics/terms', {
                      method: 'POST',
                      token,
                      body: termForm,
                    });
                  }, 'Academic term added.');
                }}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
              >
                <h3 className="text-sm font-bold text-slate-950">Add Term to Session</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={termForm.sessionId}
                    onChange={(e) => setTermForm({ ...termForm, sessionId: e.target.value })}
                    className={inputClass}
                  >
                    {sessions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <input
                    required
                    value={termForm.name}
                    onChange={(e) => setTermForm({ ...termForm, name: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="number"
                    value={termForm.totalSchoolDays}
                    onChange={(e) =>
                      setTermForm({ ...termForm, totalSchoolDays: Number(e.target.value) })
                    }
                    className={inputClass}
                  />
                  <input
                    type="date"
                    value={termForm.scoreDeadline}
                    onChange={(e) => setTermForm({ ...termForm, scoreDeadline: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={termForm.isCurrent}
                    onChange={(e) => setTermForm({ ...termForm, isCurrent: e.target.checked })}
                  />
                  Set as current active term
                </label>
                <button
                  type="submit"
                  className="w-full py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer"
                >
                  Add Term
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {tab === 'grading' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-950">Assessment Component Weights</h2>
              <span
                className={`text-xs font-mono font-semibold ${
                  weightTotal === 100 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                Total: {weightTotal}%
              </span>
            </div>
            <div className="space-y-2.5">
              {components.map((comp, idx) => (
                <div key={comp.id} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    disabled={!canManage}
                    value={comp.name}
                    onChange={(e) => {
                      const next = [...components];
                      next[idx] = { ...comp, name: e.target.value };
                      setComponents(next);
                    }}
                    className={`${inputClass} col-span-7`}
                  />
                  <input
                    disabled={!canManage}
                    type="number"
                    min={1}
                    max={100}
                    value={comp.maxScore}
                    onChange={(e) => {
                      const next = [...components];
                      next[idx] = { ...comp, maxScore: Number(e.target.value) };
                      setComponents(next);
                    }}
                    className={`${inputClass} col-span-3 font-mono text-right`}
                  />
                  {canManage && components.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setComponents(components.filter((_, i) => i !== idx))}
                      className="col-span-2 p-2 text-red-700 hover:bg-red-50 rounded-lg flex items-center justify-center cursor-pointer"
                      title="Remove component"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
            {canManage && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    setComponents([
                      ...components,
                      { id: `cmp_${Date.now()}`, name: 'Project / Lab', maxScore: 10 },
                    ])
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#0F4C46] border border-[#0F4C46]/30 rounded-lg hover:bg-teal-50 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Component
                </button>
                <button
                  disabled={weightTotal !== 100}
                  onClick={() =>
                    runAction(async () => {
                      await apiRequest('/api/academics/assessment-config', {
                        method: 'PUT',
                        token,
                        body: { components },
                      });
                    }, 'Assessment weighting updated.')
                  }
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer disabled:opacity-50"
                >
                  Save Assessment Weights
                </button>
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-950">Grade Scale & Promotion Policy</h2>
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  disabled={!canManage}
                  type="checkbox"
                  checked={showPosition}
                  onChange={(e) => setShowPosition(e.target.checked)}
                />
                Show Class Position
              </label>
            </div>

            <div className="grid sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Rounding Rule</label>
                <select
                  disabled={!canManage}
                  value={roundingRule}
                  onChange={(e) => setRoundingRule(e.target.value as 'nearest_integer' | 'one_decimal')}
                  className={inputClass}
                >
                  <option value="one_decimal">1 Decimal (78.5%)</option>
                  <option value="nearest_integer">Nearest Whole (79%)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Min Promo Avg (%)</label>
                <input
                  disabled={!canManage}
                  type="number"
                  min={0}
                  max={100}
                  value={promoAvg}
                  onChange={(e) => setPromoAvg(Number(e.target.value))}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Min Attendance (%)</label>
                <input
                  disabled={!canManage}
                  type="number"
                  min={0}
                  max={100}
                  value={promoAttendance}
                  onChange={(e) => setPromoAttendance(Number(e.target.value))}
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>

            <div className="max-h-64 overflow-auto border border-slate-200 rounded-lg">
              <div className="min-w-[420px] divide-y divide-slate-100">
                {gradeScale.map((g, idx) => (
                  <div key={g.id} className="grid grid-cols-12 gap-2 items-center p-2.5 text-xs">
                    <span className="col-span-2 font-mono font-bold text-slate-950">{g.grade}</span>
                    <input
                      disabled={!canManage}
                      type="number"
                      value={g.minScore}
                      onChange={(e) => {
                        const next = [...gradeScale];
                        next[idx] = { ...g, minScore: Number(e.target.value) };
                        setGradeScale(next);
                      }}
                      className="col-span-2 px-2 py-1 font-mono border border-slate-300 rounded"
                    />
                    <span className="col-span-1 text-center text-slate-400">–</span>
                    <input
                      disabled={!canManage}
                      type="number"
                      value={g.maxScore}
                      onChange={(e) => {
                        const next = [...gradeScale];
                        next[idx] = { ...g, maxScore: Number(e.target.value) };
                        setGradeScale(next);
                      }}
                      className="col-span-2 px-2 py-1 font-mono border border-slate-300 rounded"
                    />
                    <input
                      disabled={!canManage}
                      value={g.remark}
                      onChange={(e) => {
                        const next = [...gradeScale];
                        next[idx] = { ...g, remark: e.target.value };
                        setGradeScale(next);
                      }}
                      className="col-span-5 px-2 py-1 border border-slate-300 rounded"
                    />
                  </div>
                ))}
              </div>
            </div>
            {canManage && (
              <button
                onClick={() =>
                  runAction(async () => {
                    await apiRequest('/api/academics/grade-scale', {
                      method: 'PUT',
                      token,
                      body: {
                        gradeScale,
                        showClassPosition: showPosition,
                        roundingRule,
                        promotionMinAverage: promoAvg,
                        promotionMinAttendancePct: promoAttendance,
                      },
                    });
                  }, 'Grading and promotion policy saved.')
                }
                className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer"
              >
                Save Grading Policy
              </button>
            )}
          </div>
        </div>
      )}

      {/* Edit Department Modal */}
      {editDep && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 modal-backdrop-fast">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-xl modal-panel-fast">
            <h3 className="text-lg font-bold text-slate-950">Edit Department</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(async () => {
                  await apiRequest(`/api/academics/departments/${editDep.id}`, {
                    method: 'PATCH',
                    token,
                    body: { name: editDep.name, headStaffId: editDep.headStaffId || null },
                  });
                  setEditDep(null);
                }, 'Department updated.');
              }}
              className="space-y-3"
            >
              <input
                required
                value={editDep.name}
                onChange={(e) => setEditDep({ ...editDep, name: e.target.value })}
                className={inputClass}
              />
              <select
                value={editDep.headStaffId || ''}
                onChange={(e) => setEditDep({ ...editDep, headStaffId: e.target.value })}
                className={inputClass}
              >
                <option value="">No Assigned Head</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName}
                  </option>
                ))}
              </select>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditDep(null)} className="px-3 py-1.5 text-sm text-slate-600 cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-1.5 text-sm font-semibold text-white bg-[#0F4C46] rounded-lg cursor-pointer">
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Class Modal */}
      {editClass && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 modal-backdrop-fast">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-xl modal-panel-fast">
            <h3 className="text-lg font-bold text-slate-950">Edit Class</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(async () => {
                  await apiRequest(`/api/academics/classes/${editClass.id}`, {
                    method: 'PATCH',
                    token,
                    body: {
                      name: editClass.name,
                      departmentId: editClass.departmentId,
                      arms: editClass.armsText.split(',').map((a) => a.trim()).filter(Boolean),
                      capacity: editClass.capacity,
                      classTeacherId: editClass.classTeacherId || null,
                    },
                  });
                  setEditClass(null);
                }, 'Class updated.');
              }}
              className="space-y-3"
            >
              <input
                required
                value={editClass.name}
                onChange={(e) => setEditClass({ ...editClass, name: e.target.value })}
                className={inputClass}
              />
              <select
                value={editClass.departmentId}
                onChange={(e) => setEditClass({ ...editClass, departmentId: e.target.value })}
                className={inputClass}
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <select
                value={editClass.classTeacherId}
                onChange={(e) => setEditClass({ ...editClass, classTeacherId: e.target.value })}
                className={inputClass}
              >
                <option value="">No Assigned Class Teacher</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input
                  value={editClass.armsText}
                  onChange={(e) => setEditClass({ ...editClass, armsText: e.target.value })}
                  className={inputClass}
                />
                <input
                  type="number"
                  min={5}
                  value={editClass.capacity}
                  onChange={(e) => setEditClass({ ...editClass, capacity: Number(e.target.value) })}
                  className={inputClass}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditClass(null)} className="px-3 py-1.5 text-sm text-slate-600 cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-1.5 text-sm font-semibold text-white bg-[#0F4C46] rounded-lg cursor-pointer">
                  Save Class
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Subject Modal */}
      {editSubject && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 modal-backdrop-fast">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-xl modal-panel-fast">
            <h3 className="text-lg font-bold text-slate-950">Edit Subject</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(async () => {
                  await apiRequest(`/api/academics/subjects/${editSubject.id}`, {
                    method: 'PATCH',
                    token,
                    body: editSubject,
                  });
                  setEditSubject(null);
                }, 'Subject updated.');
              }}
              className="space-y-3"
            >
              <div className="grid grid-cols-3 gap-2">
                <input
                  required
                  value={editSubject.name}
                  onChange={(e) => setEditSubject({ ...editSubject, name: e.target.value })}
                  className={`${inputClass} col-span-2`}
                />
                <input
                  required
                  value={editSubject.code}
                  onChange={(e) => setEditSubject({ ...editSubject, code: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-700 mb-1.5">Assigned Classes</p>
                <div className="flex flex-wrap gap-2">
                  {classes
                    .filter((c) => !c.archived)
                    .map((c) => {
                      const checked = editSubject.classIds.includes(c.id);
                      return (
                        <label
                          key={c.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-md cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const next = e.target.checked
                                ? [...editSubject.classIds, c.id]
                                : editSubject.classIds.filter((id) => id !== c.id);
                              setEditSubject({ ...editSubject, classIds: next });
                            }}
                          />
                          <span>{c.name}</span>
                        </label>
                      );
                    })}
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={editSubject.compulsory}
                  onChange={(e) => setEditSubject({ ...editSubject, compulsory: e.target.checked })}
                />
                Compulsory core subject
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditSubject(null)} className="px-3 py-1.5 text-sm text-slate-600 cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-1.5 text-sm font-semibold text-white bg-[#0F4C46] rounded-lg cursor-pointer">
                  Save Subject
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export const REPORT_PALETTE_CLASSES: Record<
  ReportTemplateAccent,
  {
    bgSolid: string;
    bgDark: string;
    bgTint: string;
    textAccent: string;
    borderAccent: string;
    borderSoft: string;
    pillBg: string;
    swatchBg: string;
  }
> = {
  emerald: {
    bgSolid: 'bg-[#0F4C46]',
    bgDark: 'bg-[#0B3B36]',
    bgTint: 'bg-[#ECFDF5]',
    textAccent: 'text-[#0F4C46]',
    borderAccent: 'border-[#0F4C46]',
    borderSoft: 'border-[#0F4C46]/25',
    pillBg: 'bg-[#0F4C46]/10 text-[#0F4C46]',
    swatchBg: 'bg-[#0F4C46]',
  },
  navy: {
    bgSolid: 'bg-[#1E3A5F]',
    bgDark: 'bg-[#132742]',
    bgTint: 'bg-[#EFF6FF]',
    textAccent: 'text-[#1E3A5F]',
    borderAccent: 'border-[#1E3A5F]',
    borderSoft: 'border-[#1E3A5F]/25',
    pillBg: 'bg-[#1E3A5F]/10 text-[#1E3A5F]',
    swatchBg: 'bg-[#1E3A5F]',
  },
  burgundy: {
    bgSolid: 'bg-[#6D1D3A]',
    bgDark: 'bg-[#4E1228]',
    bgTint: 'bg-[#FDF2F8]',
    textAccent: 'text-[#6D1D3A]',
    borderAccent: 'border-[#6D1D3A]',
    borderSoft: 'border-[#6D1D3A]/25',
    pillBg: 'bg-[#6D1D3A]/10 text-[#6D1D3A]',
    swatchBg: 'bg-[#6D1D3A]',
  },
  slate: {
    bgSolid: 'bg-[#1E293B]',
    bgDark: 'bg-[#0F172A]',
    bgTint: 'bg-[#F8FAFC]',
    textAccent: 'text-[#1E293B]',
    borderAccent: 'border-[#1E293B]',
    borderSoft: 'border-[#1E293B]/25',
    pillBg: 'bg-[#1E293B]/10 text-[#1E293B]',
    swatchBg: 'bg-[#1E293B]',
  },
};

export interface PrintableCardSheetProps {
  card: ReportCard;
  school: School;
  student?: Student;
  schoolClass?: SchoolClass;
  sessionName?: string;
  termName?: string;
  templateOverride?: Partial<SchoolReportTemplate>;
}

export const PrintableCardSheet: React.FC<PrintableCardSheetProps> = ({
  card,
  school,
  student,
  schoolClass,
  sessionName,
  termName,
  templateOverride,
}) => {
  const tpl = resolveReportTemplate(templateOverride ?? school.reportTemplate);
  const pal = REPORT_PALETTE_CLASSES[tpl.accentColor];
  const paletteHex = REPORT_ACCENT_PALETTES[tpl.accentColor].hex;
  const activeScale = card.gradingScaleSnapshot ?? school.gradeScale;
  const activeComponents = card.assessmentConfigSnapshot ?? school.assessmentConfig;

  const isModern = tpl.layout === 'modern';
  const isRoyal = tpl.layout === 'royal';
  const isMinimal = tpl.layout === 'minimal';

  const totalObtained = card.subjects.reduce((sum, s) => sum + Number(s.total || 0), 0);
  const maxPossible = card.subjects.length * 100;
  const passedCount = card.subjects.filter((s) => Number(s.total || 0) >= 50).length;
  const attendancePct =
    card.attendanceTotalDays > 0
      ? Math.round((card.attendanceDaysPresent / card.attendanceTotalDays) * 100)
      : 100;

  const crestBadge = school.logoUrl ? (
    <img
      src={school.logoUrl}
      alt={school.name}
      className="w-14 h-14 rounded-lg object-contain bg-white p-1 border border-slate-200 shrink-0"
    />
  ) : (
    <svg viewBox="0 0 44 44" className="w-14 h-14 shrink-0" aria-hidden="true">
      <rect width="44" height="44" rx="10" fill={paletteHex} />
      <path
        d="M22 9L33 14V23C33 29.4 28.3 34.4 22 36.2C15.7 34.4 11 29.4 11 23V14L22 9Z"
        stroke="#FFFFFF"
        strokeWidth="1.75"
        fill="none"
      />
      <text
        x="22"
        y="26.5"
        textAnchor="middle"
        fill="#FFFFFF"
        className="text-[12px] font-bold font-mono"
      >
        {school.code.slice(0, 2)}
      </text>
    </svg>
  );

  const innerContent = (
    <div className="space-y-4">
      {/* Header per Layout */}
      {isModern && (
        <div className={`${pal.bgDark} text-white p-5 sm:p-6 rounded-xl`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {crestBadge}
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/70">
                  Official Academic Performance Transcript
                </p>
                <h2 className="text-xl font-bold uppercase tracking-tight text-white mt-0.5">
                  {school.name}
                </h2>
                <p className="text-xs text-white/80 mt-0.5">
                  {school.address}, {school.lga}, {school.state} · {school.phone}
                </p>
                <p className="text-xs italic text-white/75 mt-0.5">"{school.motto}"</p>
              </div>
            </div>
            <div className="sm:text-right shrink-0">
              <span className={`inline-block px-3 py-1 rounded-md text-[11px] font-bold uppercase tracking-wider ${pal.bgSolid} text-white border border-white/20`}>
                {termName || 'Terminal'} · {sessionName || ''}
              </span>
              <p className="text-[11px] font-mono text-white/70 mt-2">
                Ref: {card.id} · v{card.version}
              </p>
            </div>
          </div>
        </div>
      )}

      {isRoyal && (
        <div className={`pb-4 border-b-2 ${pal.borderAccent} text-center space-y-2.5`}>
          <div className="flex flex-col items-center gap-2">
            {crestBadge}
            <div>
              <h2 className={`text-xl sm:text-2xl font-serif font-bold uppercase tracking-wide ${pal.textAccent}`}>
                {school.name}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {school.address}, {school.lga}, {school.state} · {school.phone}
              </p>
            </div>
          </div>
          <div className={`inline-flex items-center gap-2 px-4 py-1 rounded-full text-[11px] font-semibold uppercase tracking-widest ${pal.pillBg} border ${pal.borderSoft}`}>
            <span>"{school.motto}"</span>
            <span>·</span>
            <span>Terminal Academic Certificate</span>
          </div>
        </div>
      )}

      {isMinimal && (
        <div className={`border-t-4 ${pal.borderAccent} border-b border-slate-300 pt-4 pb-4`}>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className={`text-[10px] font-mono uppercase tracking-[0.22em] font-bold ${pal.textAccent}`}>
                Terminal Academic Transcript
              </p>
              <h2 className="text-xl font-bold tracking-tight text-slate-950 mt-0.5">
                {school.name}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {school.address}, {school.lga}, {school.state} · {school.phone}
              </p>
            </div>
            <div className="sm:text-right text-xs text-slate-600 font-mono">
              <p className="font-bold text-slate-950">{sessionName} · {termName}</p>
              <p className="text-[11px] text-slate-500 mt-0.5">ID {card.id} · Rev v{card.version}</p>
            </div>
          </div>
        </div>
      )}

      {!isModern && !isRoyal && !isMinimal && (
        <div className={`pb-4 border-b-4 border-double ${pal.borderAccent}`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              {crestBadge}
              <div>
                <h2 className="text-xl font-bold uppercase tracking-tight text-slate-950">
                  {school.name}
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  {school.address}, {school.lga}, {school.state} · {school.phone}
                </p>
                <p className="text-xs italic text-slate-500 mt-0.5">"{school.motto}"</p>
              </div>
            </div>
            <div className="sm:text-right">
              <span className={`inline-block px-2.5 py-1 rounded text-[11px] font-bold uppercase tracking-wider ${pal.pillBg}`}>
                Terminal Academic Report Card
              </span>
              <p className="text-[11px] font-mono uppercase tracking-wider text-slate-500 mt-1.5">
                Transcript ID: {card.id} · v{card.version}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Executive Performance KPI Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 print:grid-cols-5 gap-2">
        <div className={`p-3 rounded-lg ${isModern ? `${pal.bgSolid} text-white` : `${pal.bgTint} border ${pal.borderSoft}`}`}>
          <p className={`text-[10px] font-semibold uppercase tracking-wider ${isModern ? 'text-white/80' : 'text-slate-600'}`}>
            Overall Average
          </p>
          <p className={`text-lg font-mono font-bold mt-0.5 ${isModern ? 'text-white' : pal.textAccent}`}>
            {card.overallAverage}%
          </p>
        </div>
        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Total Score</p>
          <p className="text-base font-mono font-bold text-slate-950 mt-0.5">
            {totalObtained.toFixed(0)} <span className="text-xs font-normal text-slate-500">/ {maxPossible}</span>
          </p>
        </div>
        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Class Position</p>
          <p className="text-base font-mono font-bold text-slate-950 mt-0.5">
            {school.showClassPosition && card.positionInClass
              ? `${card.positionInClass} / ${card.totalStudentsInClass}`
              : '—'}
          </p>
        </div>
        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Subjects Passed</p>
          <p className="text-base font-mono font-bold text-slate-950 mt-0.5">
            {passedCount} <span className="text-xs font-normal text-slate-500">/ {card.subjects.length}</span>
          </p>
        </div>
        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 col-span-2 sm:col-span-1 print:col-span-1">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Attendance</p>
          <p className="text-base font-mono font-bold text-slate-950 mt-0.5">
            {tpl.showAttendanceSummary ? `${attendancePct}%` : 'Hidden'}
          </p>
        </div>
      </div>

      {/* Student Academic Dossier */}
      <div
        className={`grid grid-cols-1 sm:grid-cols-3 print:grid-cols-3 gap-px ${
          isMinimal ? 'bg-slate-200 border-y border-slate-300' : 'bg-slate-200 border border-slate-200 rounded-lg overflow-hidden'
        } text-xs`}
      >
        <div className="bg-white p-2.5 sm:p-3">
          <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Student Name</p>
          <p className="font-bold text-slate-950 mt-0.5">{student?.fullName || card.studentId}</p>
        </div>
        <div className="bg-white p-2.5 sm:p-3">
          <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Admission No</p>
          <p className="font-mono font-semibold text-slate-950 mt-0.5">{student?.admissionNo || '—'}</p>
        </div>
        <div className="bg-white p-2.5 sm:p-3">
          <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Class &amp; Arm</p>
          <p className="font-semibold text-slate-950 mt-0.5">
            {schoolClass?.name || card.classId} · {card.arm}
          </p>
        </div>
        <div className="bg-white p-2.5 sm:p-3">
          <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Session &amp; Term</p>
          <p className="font-semibold text-slate-950 mt-0.5">
            {sessionName} · {termName}
          </p>
        </div>
        <div className="bg-white p-2.5 sm:p-3">
          <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Days Present</p>
          <p className="font-mono font-semibold text-slate-950 mt-0.5">
            {tpl.showAttendanceSummary ? `${card.attendanceDaysPresent} / ${card.attendanceTotalDays} days` : '—'}
          </p>
        </div>
        <div className="bg-white p-2.5 sm:p-3">
          <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Result Status</p>
          <p className={`font-semibold mt-0.5 ${card.status === 'Published' ? 'text-emerald-700' : pal.textAccent}`}>
            {card.status} (v{card.version})
          </p>
        </div>
      </div>

      {/* Academic Performance Table */}
      <div className={`${isMinimal ? 'border-y border-slate-300' : 'border border-slate-300 rounded-lg'} overflow-x-auto print:overflow-visible`}>
        <table className="w-full min-w-[580px] print:min-w-0 text-xs">
          <thead
            className={
              isModern
                ? `${pal.bgSolid} text-white`
                : isMinimal
                ? 'bg-white border-b-2 border-slate-900 text-slate-800'
                : `${pal.bgTint} border-b border-slate-300 ${pal.textAccent}`
            }
          >
            <tr>
              <th className="py-2.5 px-3 text-left font-bold">Subject</th>
              {activeComponents.map((c) => (
                <th key={c.id} className="py-2.5 px-2 text-right font-semibold">
                  {c.name} ({c.maxScore})
                </th>
              ))}
              <th className="py-2.5 px-2 text-right font-bold">Total</th>
              {tpl.showClassAverage && <th className="py-2.5 px-2 text-right font-semibold">Class Avg</th>}
              <th className="py-2.5 px-2 text-center font-bold">Grade</th>
              <th className="py-2.5 px-3 text-left font-semibold">Remark</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {card.subjects.map((subj) => (
              <tr key={subj.subjectId} className={isMinimal ? 'bg-white' : 'even:bg-slate-50/75'}>
                <td className="py-2 px-3 font-semibold text-slate-950">{subj.subjectName}</td>
                {activeComponents.map((c) => (
                  <td key={c.id} className="py-2 px-2 text-right font-mono tabular-nums text-slate-700">
                    {subj.scores[c.id] ?? 0}
                  </td>
                ))}
                <td className="py-2 px-2 text-right font-mono font-bold tabular-nums text-slate-950">
                  {subj.total}
                </td>
                {tpl.showClassAverage && (
                  <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-500">
                    {subj.classAverage}
                  </td>
                )}
                <td className="py-2 px-2 text-center">
                  <span className={`inline-block min-w-[28px] px-1.5 py-0.5 rounded font-mono font-bold text-[11px] ${pal.pillBg}`}>
                    {subj.grade}
                  </span>
                </td>
                <td className="py-2 px-3 text-slate-700">{subj.remark}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {tpl.showGradingKey && (
        <div className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px] text-slate-600 flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className={`font-bold uppercase tracking-wider text-[10px] ${pal.textAccent}`}>Grading Scale:</span>
          {activeScale.map((g) => (
            <span key={g.id} className="font-mono">
              <strong className="text-slate-900">{g.grade}</strong> ({g.minScore}–{g.maxScore})
            </span>
          ))}
        </div>
      )}

      {tpl.showTeacherComments && (
        <div className="grid sm:grid-cols-2 print:grid-cols-2 gap-3.5 text-xs">
          <div className={`p-3.5 rounded-lg border border-slate-200 bg-white ${isModern ? `border-l-4 ${pal.borderAccent}` : ''}`}>
            <p className={`text-[10px] uppercase tracking-wider font-bold mb-1 ${pal.textAccent}`}>
              Class Teacher Remark
            </p>
            <p className="text-slate-900 leading-relaxed">{card.classTeacherComment}</p>
          </div>
          <div className={`p-3.5 rounded-lg border border-slate-200 bg-white ${isModern ? `border-l-4 ${pal.borderAccent}` : ''}`}>
            <p className={`text-[10px] uppercase tracking-wider font-bold mb-1 ${pal.textAccent}`}>
              {tpl.principalTitle} Remark
            </p>
            <p className="text-slate-900 leading-relaxed">{card.principalComment}</p>
          </div>
        </div>
      )}

      {/* Official Attestation & Dual Signatories */}
      <div className="border-t border-slate-200 pt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-5 text-xs text-slate-600">
        <div className="max-w-md">
          <p className="text-slate-700">{school.reportFooterNote}</p>
          {card.publishedAt ? (
            <p className="mt-1 font-semibold text-emerald-800">
              Verified &amp; Approved by {card.approvedBy} · Published by {card.publishedBy} on{' '}
              {formatShortDate(card.publishedAt)}
            </p>
          ) : (
            <p className="mt-1 text-[11px] font-mono text-slate-400">
              Generated Draft · Pending final management publication seal
            </p>
          )}
        </div>
        <div className="flex flex-wrap sm:flex-nowrap items-end gap-6 shrink-0">
          <div>
            <div className="w-36 border-b border-slate-400 pb-1" />
            <p className="mt-1 text-[11px] font-semibold text-slate-700">Class Teacher Sign</p>
          </div>
          <div>
            <div className={`w-40 border-b ${pal.borderAccent} pb-1`} />
            <p className={`mt-1 text-[11px] font-semibold ${pal.textAccent}`}>
              {tpl.principalTitle} Sign &amp; Stamp
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  if (isRoyal) {
    return (
      <div className={`border-2 ${pal.borderAccent} p-1.5 rounded-xl bg-white`}>
        <div className={`border ${pal.borderSoft} p-4 sm:p-5 rounded-lg bg-white`}>
          {innerContent}
        </div>
      </div>
    );
  }

  return innerContent;
};

interface ReportCardsViewProps {
  token: string;
  data: WorkspaceData;
  onRefresh: () => Promise<void>;
}

const STREAM_NAMED_ARMS = new Set(['Science', 'Arts', 'Commercial']);

function matchesSubjectArm(sub: Subject, arm: string): boolean {
  if (!sub.arms || sub.arms.length === 0) return true;
  if (!STREAM_NAMED_ARMS.has(arm)) return true;
  return sub.arms.includes(arm);
}

type ScoreLevelFilter = 'all' | 'early' | 'primary' | 'jss' | 'sss';

function getClassLevelBucket(className: string): Exclude<ScoreLevelFilter, 'all'> {
  const n = className.toLowerCase();
  if (n.includes('creche') || n.includes('nursery') || n.startsWith('kg')) return 'early';
  if (n.includes('primary')) return 'primary';
  if (n.includes('jss')) return 'jss';
  return 'sss';
}

export const ReportCardsView: React.FC<ReportCardsViewProps> = ({ token, data, onRefresh }) => {
  const user = data.user;
  const school = data.school!;
  const isTeacher = user.role === 'teacher';
  const canReview = canUser(user, 'scores:review');
  const canApprove = canUser(user, 'reports:approve');
  const canPublish = canUser(user, 'reports:publish');
  const canReopen = canUser(user, 'reports:reopen');
  const canManageSettings = canUser(user, 'settings:manage');

  const classes = useMemo(
    () => sortSchoolClasses((data.classes ?? []).filter((c) => !c.archived)),
    [data.classes]
  );
  const subjects = useMemo(
    () => (data.subjects ?? []).filter((s) => !s.archived),
    [data.subjects]
  );
  const sessions = useMemo(() => data.sessions ?? [], [data.sessions]);
  const terms = useMemo(() => data.terms ?? [], [data.terms]);
  const students = useMemo(() => data.students ?? [], [data.students]);
  const assignments = useMemo(() => data.teacherAssignments ?? [], [data.teacherAssignments]);
  const submissions = useMemo(() => data.scoreSubmissions ?? [], [data.scoreSubmissions]);
  const reportCards = useMemo(() => data.reportCards ?? [], [data.reportCards]);
  const isClassTeacher = useMemo(
    () => classes.some((c) => c.classTeacherId === user.id),
    [classes, user.id]
  );
  const isScopedTeacher = isTeacher && !canReview;

  const defaultSession = sessions.find((s) => s.isCurrent) || sessions[0];
  const defaultTerm = terms.find((t) => t.isCurrent) || terms[0];

  const [selectedSessionId, setSelectedSessionId] = useState(defaultSession?.id || '');
  const [selectedTermId, setSelectedTermId] = useState(defaultTerm?.id || '');
  const [tab, setTab] = useState<'entry' | 'review' | 'reports'>(
    isTeacher ? 'entry' : canReview ? 'review' : canApprove || isClassTeacher ? 'reports' : 'entry'
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const activeSession = sessions.find((s) => s.id === selectedSessionId) || defaultSession;
  const sessionTerms = useMemo(
    () => terms.filter((t) => t.sessionId === activeSession?.id),
    [terms, activeSession]
  );
  const activeTerm = sessionTerms.find((t) => t.id === selectedTermId) || sessionTerms[0] || defaultTerm;

  const [showCrossStreamSubjects, setShowCrossStreamSubjects] = useState(false);
  const [levelFilter, setLevelFilter] = useState<ScoreLevelFilter>('all');
  const [subjectPopupOpen, setSubjectPopupOpen] = useState(true);

  const selectablePairs = useMemo(() => {
    if (isScopedTeacher) {
      return assignments.map((a) => {
        const clsName = classes.find((c) => c.id === a.classId)?.name || '';
        const sub = subjects.find((s) => s.id === a.subjectId);
        return {
          key: `${a.classId}::${a.arm}::${a.subjectId}`,
          classId: a.classId,
          arm: a.arm,
          subjectId: a.subjectId,
          subjectCode: sub?.code || '',
          subjectName: sub?.name || '',
          arms: sub?.arms,
          label: `${clsName} ${a.arm} — ${sub?.name || ''}`,
        };
      });
    }
    const pairs: {
      key: string;
      classId: string;
      arm: string;
      subjectId: string;
      subjectCode: string;
      subjectName: string;
      arms?: string[];
      label: string;
    }[] = [];
    for (const c of classes) {
      for (const arm of c.arms) {
        for (const sub of subjects.filter(
          (s) => s.classIds.includes(c.id) && (showCrossStreamSubjects || matchesSubjectArm(s, arm))
        )) {
          pairs.push({
            key: `${c.id}::${arm}::${sub.id}`,
            classId: c.id,
            arm,
            subjectId: sub.id,
            subjectCode: sub.code,
            subjectName: sub.name,
            arms: sub.arms,
            label: `${c.name} ${arm} — ${sub.name}`,
          });
        }
      }
    }
    return pairs;
  }, [isScopedTeacher, assignments, classes, subjects, showCrossStreamSubjects]);

  const [selectedPairKey, setSelectedPairKey] = useState(selectablePairs[0]?.key || '');
  const activePair = selectablePairs.find((p) => p.key === selectedPairKey) || selectablePairs[0];
  const activePairKey = activePair?.key || '';
  const activeClassId = activePair?.classId || '';
  const activeArm = activePair?.arm || '';

  const entryClasses = useMemo(() => {
    const allowedClassIds = new Set(selectablePairs.map((p) => p.classId));
    return classes.filter(
      (c) =>
        allowedClassIds.has(c.id) &&
        (levelFilter === 'all' || getClassLevelBucket(c.name) === levelFilter)
    );
  }, [classes, selectablePairs, levelFilter]);

  const activeEntryClass = classes.find((c) => c.id === activeClassId);
  const availableArmsForActiveClass = useMemo(() => {
    if (!activeEntryClass) return [];
    if (isScopedTeacher) {
      return activeEntryClass.arms.filter((arm) =>
        selectablePairs.some((p) => p.classId === activeEntryClass.id && p.arm === arm)
      );
    }
    return activeEntryClass.arms;
  }, [activeEntryClass, isScopedTeacher, selectablePairs]);

  const activeClassArmSubjects = useMemo(
    () =>
      selectablePairs.filter(
        (p) => p.classId === activeClassId && p.arm === activeArm
      ),
    [selectablePairs, activeClassId, activeArm]
  );

  const selectLevelInEditor = (nextLevel: ScoreLevelFilter) => {
    setLevelFilter(nextLevel);
    setSubjectPopupOpen(true);
    setError(null);
    setNotice(null);
    if (nextLevel === 'all') return;
    const firstClass = classes.find(
      (c) =>
        getClassLevelBucket(c.name) === nextLevel &&
        selectablePairs.some((p) => p.classId === c.id)
    );
    if (firstClass) {
      const firstPair = selectablePairs.find((p) => p.classId === firstClass.id);
      if (firstPair) setSelectedPairKey(firstPair.key);
    }
  };

  const selectClassInEditor = (classId: string) => {
    const firstPair = selectablePairs.find((p) => p.classId === classId);
    if (firstPair) {
      setSelectedPairKey(firstPair.key);
    }
    setSubjectPopupOpen(true);
    setError(null);
    setNotice(null);
  };

  const selectArmInEditor = (arm: string) => {
    const firstPair = selectablePairs.find(
      (p) => p.classId === activeClassId && p.arm === arm
    );
    if (firstPair) {
      setSelectedPairKey(firstPair.key);
    }
    setSubjectPopupOpen(true);
    setError(null);
    setNotice(null);
  };

  const termSubmissions = useMemo(
    () =>
      submissions.filter(
        (s) => s.sessionId === activeSession?.id && s.termId === activeTerm?.id
      ),
    [submissions, activeSession, activeTerm]
  );

  const termReportCards = useMemo(
    () =>
      reportCards.filter(
        (r) => r.sessionId === activeSession?.id && r.termId === activeTerm?.id
      ),
    [reportCards, activeSession, activeTerm]
  );

  const publishedStudentIds = useMemo(
    () =>
      new Set(
        termReportCards.filter((r) => r.status === 'Published').map((r) => r.studentId)
      ),
    [termReportCards]
  );

  const activeSubmission = useMemo(() => {
    if (!activePair || !activeSession || !activeTerm) return undefined;
    return termSubmissions.find(
      (s) =>
        s.classId === activePair.classId &&
        s.arm === activePair.arm &&
        s.subjectId === activePair.subjectId
    );
  }, [activePair, termSubmissions, activeSession, activeTerm]);

  const [draftRows, setDraftRows] = useState<StudentScoreRow[]>([]);
  const [scoreInputs, setScoreInputs] = useState<Record<string, string>>({});
  const [scoreErrors, setScoreErrors] = useState<Record<string, string>>({});

  const activeSubmissionSyncKey = activeSubmission
    ? `${activeSubmission.id}:${activeSubmission.status}:${activeSubmission.rows.length}:${activeSubmission.submittedAt || ''}:${activeSubmission.reviewedAt || ''}`
    : 'none';
  const activeStudentIdsKey = useMemo(
    () =>
      students
        .filter((s) => s.classId === activeClassId && s.arm === activeArm && s.status === 'Active')
        .map((s) => s.id)
        .join(','),
    [students, activeClassId, activeArm]
  );
  const assessmentKey = useMemo(
    () => school.assessmentConfig.map((c) => `${c.id}:${c.maxScore}`).join('|'),
    [school.assessmentConfig]
  );

  useEffect(() => {
    if (!activePairKey) {
      setDraftRows((prev) => (prev.length === 0 ? prev : []));
      setScoreInputs((prev) => (Object.keys(prev).length === 0 ? prev : {}));
      setScoreErrors((prev) => (Object.keys(prev).length === 0 ? prev : {}));
      return;
    }
    const classStudents = students.filter(
      (s) => s.classId === activeClassId && s.arm === activeArm && s.status === 'Active'
    );
    const initialInputStrings: Record<string, string> = {};
    const nextRows = classStudents.map((stu) => {
      const existing = activeSubmission?.rows.find((r) => r.studentId === stu.id);
      const scoresMap: Record<string, number> = {};
      let rowTotal = 0;
      for (const comp of school.assessmentConfig) {
        const val = existing ? Number(existing.scores?.[comp.id] ?? 0) : 0;
        scoresMap[comp.id] = val;
        rowTotal += val;
        initialInputStrings[`${stu.id}::${comp.id}`] = String(val);
      }
      return {
        studentId: stu.id,
        scores: scoresMap,
        total: Number(rowTotal.toFixed(1)),
        teacherComment: existing?.teacherComment || '',
      };
    });
    setDraftRows(nextRows);
    setScoreInputs(initialInputStrings);
    setScoreErrors((prev) => (Object.keys(prev).length === 0 ? prev : {}));
  }, [
    activePairKey,
    activeClassId,
    activeArm,
    activeSession?.id,
    activeTerm?.id,
    activeSubmissionSyncKey,
    activeStudentIdsKey,
    assessmentKey,
  ]);

  const [genClassId, setGenClassId] = useState(classes[0]?.id || '');
  const [genArm, setGenArm] = useState(classes[0]?.arms[0] || 'A');
  const [genWarnings, setGenWarnings] = useState<string[]>([]);
  const [returnTargetId, setReturnTargetId] = useState<string | null>(null);
  const [returnReason, setReturnReason] = useState('');
  const [previewCard, setPreviewCard] = useState<ReportCard | null>(null);
  const [bulkPrintOpen, setBulkPrintOpen] = useState(false);
  const [reopenTarget, setReopenTarget] = useState<ReportCard | null>(null);
  const [reopenReason, setReopenReason] = useState('');
  const [commentEdit, setCommentEdit] = useState({ classTeacherComment: '', principalComment: '' });
  const [printFeedback, setPrintFeedback] = useState<string | null>(null);
  const resolvedSchoolTemplate = useMemo(
    () => resolveReportTemplate(school.reportTemplate),
    [school.reportTemplate]
  );
  const [previewTemplate, setPreviewTemplate] = useState<Required<SchoolReportTemplate>>(
    resolvedSchoolTemplate
  );
  const [savingTemplate, setSavingTemplate] = useState(false);

  useEffect(() => {
    if (classes.length === 0) return;
    const valid = classes.find((c) => c.id === genClassId);
    if (!valid) {
      setGenClassId(classes[0].id);
      setGenArm(classes[0].arms[0] || 'A');
    } else if (!valid.arms.includes(genArm)) {
      const nextArm = valid.arms[0] || 'A';
      if (genArm !== nextArm) {
        setGenArm(nextArm);
      }
    }
  }, [classes, genClassId, genArm]);

  const isSubmissionLocked = activeSubmission?.status === 'Approved';

  const lookupGrade = (score: number) => {
    const normalized =
      (school.roundingRule || 'one_decimal') === 'one_decimal'
        ? Number(score.toFixed(1))
        : Math.round(score);
    const sorted = [...school.gradeScale].sort((a, b) => b.minScore - a.minScore);
    return (
      sorted.find((g) => normalized >= g.minScore && normalized <= g.maxScore + 0.99)?.grade || '—'
    );
  };

  const missingSubjectChecklist = useMemo(() => {
    const classSubjects = subjects.filter(
      (s) => s.classIds.includes(genClassId) && matchesSubjectArm(s, genArm)
    );
    return classSubjects.map((sub) => {
      const match = termSubmissions.find(
        (sb) => sb.classId === genClassId && sb.arm === genArm && sb.subjectId === sub.id
      );
      return {
        subjectId: sub.id,
        subjectName: sub.name,
        status: match?.status || 'Missing',
      };
    });
  }, [subjects, genClassId, genArm, termSubmissions]);

  const handleScoreChange = (studentId: string, compId: string, rawVal: string, max: number) => {
    if (rawVal !== '' && !/^\d*\.?\d{0,2}$/.test(rawVal)) {
      return;
    }
    const key = `${studentId}::${compId}`;
    setScoreInputs((prev) => ({ ...prev, [key]: rawVal }));

    const parsed = rawVal === '' || rawVal === '.' ? 0 : Number(rawVal);
    if (Number.isNaN(parsed) || parsed < 0 || parsed > max) {
      setScoreErrors((prev) => ({ ...prev, [key]: `Max ${max}` }));
      return;
    }

    setScoreErrors((prev) => {
      if (!(key in prev)) return prev;
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });

    setDraftRows((prev) =>
      prev.map((row) => {
        if (row.studentId !== studentId) return row;
        const nextScores = { ...row.scores, [compId]: parsed };
        const total = Number(
          school.assessmentConfig.reduce((s, c) => s + (nextScores[c.id] || 0), 0).toFixed(1)
        );
        return { ...row, scores: nextScores, total };
      })
    );
  };

  const handleScoreBlur = (studentId: string, compId: string) => {
    const key = `${studentId}::${compId}`;
    if (scoreErrors[key]) return;
    const raw = scoreInputs[key];
    if (raw === '' || raw === '.' || raw === undefined) {
      setScoreInputs((prev) => ({ ...prev, [key]: '0' }));
    } else if (raw.endsWith('.')) {
      setScoreInputs((prev) => ({ ...prev, [key]: raw.slice(0, -1) || '0' }));
    }
  };

  const handleSaveScores = async (submit: boolean) => {
    if (!activePair || !activeSession || !activeTerm) return;
    if (Object.keys(scoreErrors).length > 0) {
      setError('Please correct highlighted scores that exceed component maximums before saving.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiRequest('/api/scores/save', {
        method: 'POST',
        token,
        body: {
          sessionId: activeSession.id,
          termId: activeTerm.id,
          classId: activePair.classId,
          arm: activePair.arm,
          subjectId: activePair.subjectId,
          rows: draftRows,
          submit,
        },
      });
      setNotice(submit ? 'Scores submitted to management for review.' : 'Score draft saved.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save scores.');
    } finally {
      setBusy(false);
    }
  };

  const handleReviewDecision = async (submissionId: string, decision: 'approve' | 'return') => {
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/scores/${submissionId}/review`, {
        method: 'POST',
        token,
        body: { decision, returnReason: decision === 'return' ? returnReason : undefined },
      });
      setReturnTargetId(null);
      setReturnReason('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Review action failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateReports = async () => {
    if (!activeSession || !activeTerm) return;
    setBusy(true);
    setError(null);
    setGenWarnings([]);
    try {
      const res = await apiRequest<{ generated: ReportCard[]; warnings: string[] }>(
        '/api/report-cards/generate',
        {
          method: 'POST',
          token,
          body: {
            classId: genClassId,
            arm: genArm,
            sessionId: activeSession.id,
            termId: activeTerm.id,
          },
        }
      );
      setGenWarnings(res.warnings);
      setNotice(`Generated ${res.generated.length} student report card(s).`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Report generation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handlePublishClass = async () => {
    if (!activeSession || !activeTerm) return;
    setBusy(true);
    setError(null);
    try {
      const res = await apiRequest<{ publishedCount: number }>('/api/report-cards/publish-class', {
        method: 'POST',
        token,
        body: {
          classId: genClassId,
          arm: genArm,
          sessionId: activeSession.id,
          termId: activeTerm.id,
        },
      });
      setNotice(`Published ${res.publishedCount} approved report cards for this class arm.`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bulk publication failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleCardAction = async (cardId: string, action: 'approve' | 'publish') => {
    setBusy(true);
    setError(null);
    try {
      const res = await apiRequest<{ reportCard: ReportCard }>(
        `/api/report-cards/${cardId}/${action}`,
        { method: 'POST', token }
      );
      if (previewCard?.id === cardId) setPreviewCard(res.reportCard);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveComments = async (cardId: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await apiRequest<{ reportCard: ReportCard }>(
        `/api/report-cards/${cardId}/comments`,
        { method: 'PATCH', token, body: commentEdit }
      );
      setPreviewCard(res.reportCard);
      setNotice('Report card remarks updated.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save comments.');
    } finally {
      setBusy(false);
    }
  };

  const handleReopenSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reopenTarget) return;
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/report-cards/${reopenTarget.id}/reopen`, {
        method: 'POST',
        token,
        body: { reason: reopenReason },
      });
      setReopenTarget(null);
      setReopenReason('');
      setPreviewCard(null);
      setNotice('Report card reopened under audit control (prior version archived).');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reopen failed.');
    } finally {
      setBusy(false);
    }
  };

  const bulkPrintableCards = termReportCards.filter(
    (c) => c.classId === genClassId && c.arm === genArm
  );

  const buildPrintableEntry = (card: ReportCard): PrintableReportEntry => ({
    card,
    school,
    student: students.find((s) => s.id === card.studentId),
    schoolClass: classes.find((c) => c.id === card.classId),
    sessionName: sessions.find((s) => s.id === card.sessionId)?.name,
    termName: terms.find((t) => t.id === card.termId)?.name,
  });

  const handleDownloadPdf = (
    cardsToExport: ReportCard[],
    filenameBase: string,
    templateToUse?: Partial<SchoolReportTemplate>
  ) => {
    setPrintFeedback(null);
    try {
      const entries = cardsToExport.map(buildPrintableEntry);
      downloadReportCardsPdf(
        entries,
        sanitizePdfFilename(filenameBase),
        templateToUse ?? previewTemplate
      );
      setPrintFeedback(
        `PDF downloaded (${entries.length} report card${entries.length === 1 ? '' : 's'}) using ${
          REPORT_TEMPLATE_PRESETS.find((p) => p.id === (templateToUse?.layout ?? previewTemplate.layout))?.name ||
          'Selected Template'
        }.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate PDF file.');
    }
  };

  const handleSavePreviewTemplateDefault = async () => {
    if (!canManageSettings) return;
    setSavingTemplate(true);
    setPrintFeedback(null);
    try {
      await apiRequest('/api/school/settings', {
        method: 'PATCH',
        token,
        body: { reportTemplate: previewTemplate },
      });
      await onRefresh();
      setPrintFeedback('Saved selected layout and accent colour as the school-wide report card default.');
    } catch (err) {
      setPrintFeedback(err instanceof Error ? err.message : 'Could not save report template.');
    } finally {
      setSavingTemplate(false);
    }
  };

  const handlePrintSheet = () => {
    const inEmbeddedFrame = (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

    try {
      window.print();
    } catch {
      // Browser blocked print inside sandboxed frame
    }

    if (inEmbeddedFrame) {
      setPrintFeedback(
        'Embedded preview frames often block the browser Print dialog — use Download PDF to save the official A4 PDF directly, or open the app in its own browser tab to print.'
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-bold text-slate-950">
            {isTeacher ? 'Score Entry & Class Reports' : 'Report Cards & Result Governance'}
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {isTeacher
              ? 'Enter continuous assessment and exam scores for assigned subjects, and add class teacher remarks.'
              : 'Review teacher score submissions, approve marks, generate report cards, and publish immutable PDF results.'}
          </p>
        </div>

        {/* Historical / Current Session & Term Selector */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeSession?.id || ''}
            onChange={(e) => {
              setSelectedSessionId(e.target.value);
              const firstTerm = terms.find((t) => t.sessionId === e.target.value);
              if (firstTerm) setSelectedTermId(firstTerm.id);
            }}
            className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
          >
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} {s.isCurrent ? '(Current)' : ''}
              </option>
            ))}
          </select>
          <select
            value={activeTerm?.id || ''}
            onChange={(e) => setSelectedTermId(e.target.value)}
            className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
          >
            {sessionTerms.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} {t.isCurrent ? '(Active)' : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800 no-print">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-900 no-print">
          {notice}
        </div>
      )}

      {/* Segmented Tabs */}
      <div className="flex flex-nowrap items-center gap-1 p-1 bg-slate-100 rounded-lg max-w-full w-fit overflow-x-auto no-print">
        {canReview && (
          <button
            onClick={() => setTab('review')}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'review' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            Score Review Queue ({termSubmissions.filter((s) => s.status === 'Submitted').length})
          </button>
        )}
        {(canApprove || isClassTeacher) && (
          <button
            onClick={() => setTab('reports')}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'reports' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            {canApprove ? `Report Cards & Publishing (${termReportCards.length})` : `My Class Reports (${termReportCards.length})`}
          </button>
        )}
        <button
          onClick={() => setTab('entry')}
          className={`px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'entry' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
          }`}
        >
          Score Sheet Editor
        </button>
      </div>

      {/* Score Entry View */}
      {tab === 'entry' && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] no-print">
          {selectablePairs.length === 0 ? (
            <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5">
              No class-subject allocations are assigned to your profile yet. Ask School Management to allocate your subjects in Staff &amp; Roles.
            </p>
          ) : (
            <div className="space-y-4 border-b border-slate-100 pb-4">
              {/* School Level Filter Tabs + Submission Status */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'All Classes' },
                      { id: 'early', label: 'Creche & Nursery' },
                      { id: 'primary', label: 'Primary 1–6' },
                      { id: 'jss', label: 'JSS 1–3' },
                      { id: 'sss', label: 'SSS 1–3' },
                    ] as { id: ScoreLevelFilter; label: string }[]
                  ).map((lvl) => (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => selectLevelInEditor(lvl.id)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                        levelFilter === lvl.id
                          ? 'bg-[#0F4C46] text-white border-[#0F4C46]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {lvl.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => setSubjectPopupOpen((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 font-semibold text-[#0F4C46] bg-[#0F4C46]/8 border border-[#0F4C46]/25 rounded-lg hover:bg-[#0F4C46]/15 cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    {subjectPopupOpen ? 'Hide Subject Picker' : `Browse Subjects (${activeClassArmSubjects.length})`}
                  </button>
                  <div className="text-right">
                    <span className="text-slate-500 mr-1.5">Status:</span>
                    <span
                      className={`font-bold ${
                        activeSubmission?.status === 'Approved'
                          ? 'text-emerald-700'
                          : activeSubmission?.status === 'Returned'
                          ? 'text-red-700'
                          : activeSubmission?.status === 'Submitted'
                          ? 'text-[#0F4C46]'
                          : 'text-slate-700'
                      }`}
                    >
                      {activeSubmission?.status || 'Not Started'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Class Pills (Creche -> SSS 3) */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    1. Select Class ({entryClasses.length} available)
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {activeSession?.name} · {activeTerm?.name}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {entryClasses.map((cls) => {
                    const isSelected = cls.id === activeClassId;
                    return (
                      <button
                        key={cls.id}
                        type="button"
                        onClick={() => selectClassInEditor(cls.id)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-slate-950 text-white border-slate-950 shadow-xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400 hover:bg-slate-50'
                        }`}
                      >
                        {cls.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Arm / Stream Selector (includes Science, Arts, Commercial for SSS 1-3) */}
              {activeEntryClass && availableArmsForActiveClass.length > 0 && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mr-1">
                      2. Arm / Stream:
                    </span>
                    {availableArmsForActiveClass.map((arm) => {
                      const active = arm === activeArm;
                      return (
                        <button
                          key={arm}
                          type="button"
                          onClick={() => selectArmInEditor(arm)}
                          className={`px-3 py-1 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#0F4C46] text-white border-[#0F4C46]'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {STREAM_NAMED_ARMS.has(arm) ? arm : `Arm ${arm}`}
                        </button>
                      );
                    })}
                  </div>

                  {!isScopedTeacher &&
                    getClassLevelBucket(activeEntryClass.name) === 'sss' && (
                      <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={showCrossStreamSubjects}
                          onChange={(e) => setShowCrossStreamSubjects(e.target.checked)}
                        />
                        Include cross-stream SSS electives
                      </label>
                    )}
                </div>
              )}

              {/* Pop-up Subject Selector Grid for Selected Class & Arm */}
              {subjectPopupOpen && (
                <div className="p-3.5 sm:p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                    <div>
                      <p className="text-xs font-bold text-slate-950">
                        3. Related Subjects for {activeEntryClass?.name || 'Class'}{' '}
                        {activeArm ? (STREAM_NAMED_ARMS.has(activeArm) ? `(${activeArm})` : `· Arm ${activeArm}`) : ''}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Click any subject card below to load its student score sheet.
                      </p>
                    </div>
                    <span className="text-[11px] font-mono font-semibold text-[#0F4C46]">
                      {activeClassArmSubjects.length} subject{activeClassArmSubjects.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {activeClassArmSubjects.map((pair) => {
                      const subMatch = termSubmissions.find(
                        (s) =>
                          s.classId === pair.classId &&
                          s.arm === pair.arm &&
                          s.subjectId === pair.subjectId
                      );
                      const status = subMatch?.status || 'Not Started';
                      const isCurrent = pair.key === activePair?.key;
                      return (
                        <button
                          key={pair.key}
                          type="button"
                          onClick={() => {
                            setSelectedPairKey(pair.key);
                            setError(null);
                            setNotice(null);
                          }}
                          className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                            isCurrent
                              ? 'bg-[#0F4C46] text-white border-[#0F4C46] shadow-xs'
                              : 'bg-white text-slate-900 border-slate-200 hover:border-[#0F4C46]/50 hover:bg-[#0F4C46]/4'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold truncate">{pair.subjectName}</p>
                            <p className={`text-[10px] font-mono mt-0.5 ${isCurrent ? 'text-white/80' : 'text-slate-500'}`}>
                              {pair.subjectCode}
                              {pair.arms && pair.arms.length > 0 ? ` · ${pair.arms.join('/')}` : ' · Core'}
                            </p>
                          </div>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded shrink-0 ${
                              isCurrent
                                ? 'bg-white/20 text-white'
                                : status === 'Approved'
                                ? 'bg-emerald-50 text-emerald-700'
                                : status === 'Submitted'
                                ? 'bg-teal-50 text-[#0F4C46]'
                                : status === 'Returned'
                                ? 'bg-red-50 text-red-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {status}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Compact Quick-Jump Dropdown */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                <div className="text-xs text-slate-600">
                  Editing Sheet:{' '}
                  <strong className="text-slate-950">{activePair?.label || '—'}</strong>
                </div>
                <select
                  aria-label="Quick select class and subject"
                  value={activePair?.key || ''}
                  onChange={(e) => {
                    setSelectedPairKey(e.target.value);
                    setError(null);
                    setNotice(null);
                  }}
                  className="w-full sm:w-80 px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white"
                >
                  {selectablePairs.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {activeSubmission?.status === 'Returned' && activeSubmission.returnReason && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-900 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Returned by Management for Correction</p>
                <p className="text-xs mt-0.5">{activeSubmission.returnReason}</p>
              </div>
            </div>
          )}

          {isSubmissionLocked && (
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 flex items-center gap-2">
              <Lock className="w-4 h-4 text-slate-500" />
              <span>
                These scores have been approved by management and are locked against direct edits.
              </span>
            </div>
          )}

          {!isSubmissionLocked && draftRows.some((r) => publishedStudentIds.has(r.studentId)) && (
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-center gap-2">
              <Lock className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                Students with a published term report card are individually locked against edits. Remaining students in this class can still be scored and saved.
              </span>
            </div>
          )}

          {Object.keys(scoreErrors).length > 0 && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
              One or more highlighted scores exceed the component maximum score. Adjust highlighted fields before saving.
            </div>
          )}

          {draftRows.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
              No active students are enrolled in this class arm yet. Enroll students in Student Register to enter scores.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="py-2.5 px-3">Student</th>
                    {school.assessmentConfig.map((c) => (
                      <th key={c.id} className="py-2.5 px-3 text-right whitespace-nowrap">
                        {c.name} ({c.maxScore})
                      </th>
                    ))}
                    <th className="py-2.5 px-3 text-right">Total (100)</th>
                    <th className="py-2.5 px-3 text-center">Grade</th>
                    <th className="py-2.5 px-3">Subject Remark / Comment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {draftRows.map((row) => {
                    const stu = students.find((s) => s.id === row.studentId);
                    const isRowPublished = publishedStudentIds.has(row.studentId);
                    const rowDisabled = isSubmissionLocked || isRowPublished;
                    return (
                      <tr key={row.studentId} className="hover:bg-slate-50/75 transition-colors">
                        <td className="py-2.5 px-3">
                          <p className="font-semibold text-slate-950">{stu?.fullName || row.studentId}</p>
                          <p className="text-xs font-mono text-slate-500">
                            {stu?.admissionNo}
                            {isRowPublished && (
                              <span className="ml-2 text-amber-700 font-sans font-semibold">
                                · Published (Locked)
                              </span>
                            )}
                          </p>
                        </td>
                        {school.assessmentConfig.map((c) => {
                          const cellKey = `${row.studentId}::${c.id}`;
                          const cellError = scoreErrors[cellKey];
                          const valStr =
                            scoreInputs[cellKey] ?? String(row.scores[c.id] ?? 0);
                          return (
                            <td key={c.id} className="py-2.5 px-3 text-right align-top">
                              <input
                                type="text"
                                inputMode="decimal"
                                disabled={rowDisabled}
                                value={valStr}
                                onFocus={(e) => {
                                  if (e.target.value === '0') {
                                    e.target.select();
                                  }
                                }}
                                onChange={(e) =>
                                  handleScoreChange(row.studentId, c.id, e.target.value, c.maxScore)
                                }
                                onBlur={() => handleScoreBlur(row.studentId, c.id)}
                                aria-label={`${stu?.fullName || row.studentId} ${c.name}`}
                                className={`w-16 px-2 py-1 text-right font-mono text-sm border rounded-md disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 ${
                                  cellError
                                    ? 'border-red-500 bg-red-50 text-red-800 focus:ring-red-200'
                                    : 'border-slate-300 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]'
                                }`}
                              />
                              {cellError && (
                                <p className="text-[10px] font-semibold text-red-700 mt-0.5 whitespace-nowrap">
                                  {cellError}
                                </p>
                              )}
                            </td>
                          );
                        })}
                        <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums text-slate-950">
                          {row.total}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono text-xs font-bold text-[#0F4C46]">
                          {lookupGrade(row.total)}
                        </td>
                        <td className="py-2.5 px-3">
                          <input
                            disabled={rowDisabled}
                            value={row.teacherComment}
                            onChange={(e) =>
                              setDraftRows((prev) =>
                                prev.map((r) =>
                                  r.studentId === row.studentId
                                    ? { ...r, teacherComment: e.target.value }
                                    : r
                                )
                              )
                            }
                            placeholder={isRowPublished ? 'Locked after publication' : 'Optional subject comment'}
                            className="w-full min-w-[180px] px-2.5 py-1 text-xs border border-slate-300 rounded-md disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {!isSubmissionLocked &&
            draftRows.length > 0 &&
            draftRows.some((r) => !publishedStudentIds.has(r.studentId)) && (
            <div className="flex flex-wrap justify-end gap-3 pt-2">
              <button
                disabled={busy || Object.keys(scoreErrors).length > 0}
                onClick={() => handleSaveScores(false)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer transition-colors duration-100"
              >
                Save Draft
              </button>
              <button
                disabled={busy || Object.keys(scoreErrors).length > 0}
                onClick={() => handleSaveScores(true)}
                className="inline-flex items-center gap-1.5 px-5 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg shadow-xs disabled:opacity-50 cursor-pointer transition-colors duration-100"
              >
                <Send className="w-4 h-4" />
                Submit to Management
              </button>
            </div>
          )}
        </div>
      )}

      {/* Management Review Queue */}
      {tab === 'review' && canReview && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)] no-print">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-4">Class & Subject</th>
                  <th className="py-3 px-4">Submitted By</th>
                  <th className="py-3 px-4 text-right">Students</th>
                  <th className="py-3 px-4 text-right">Class Avg</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Management Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {termSubmissions.map((sub) => {
                  const cls = classes.find((c) => c.id === sub.classId);
                  const subj = subjects.find((s) => s.id === sub.subjectId);
                  const teacher = (data.staff ?? []).find((st) => st.id === sub.teacherId);
                  const avg =
                    sub.rows.length > 0
                      ? (sub.rows.reduce((s, r) => s + r.total, 0) / sub.rows.length).toFixed(1)
                      : '0.0';
                  return (
                    <tr key={sub.id} className="hover:bg-slate-50/75 transition-colors">
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-950">
                          {cls?.name} {sub.arm} · {subj?.name}
                        </p>
                        {sub.returnReason && (
                          <p className="text-xs text-red-700 mt-0.5">Returned: {sub.returnReason}</p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        <p className="font-medium text-slate-800">{teacher?.fullName || 'Teacher'}</p>
                        <p>{sub.submittedAt ? formatShortDate(sub.submittedAt) : 'Draft'}</p>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums">{sub.rows.length}</td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums">{avg}%</td>
                      <td className="py-3.5 px-4 text-xs font-semibold">
                        <span
                          className={
                            sub.status === 'Approved'
                              ? 'text-emerald-700'
                              : sub.status === 'Submitted'
                              ? 'text-[#0F4C46]'
                              : sub.status === 'Returned'
                              ? 'text-red-700'
                              : 'text-slate-500'
                          }
                        >
                          {sub.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-2">
                        {sub.status !== 'Approved' && (
                          <>
                            <button
                              disabled={busy}
                              onClick={() => handleReviewDecision(sub.id, 'approve')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Approve
                            </button>
                            <button
                              disabled={busy}
                              onClick={() => setReturnTargetId(sub.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 border border-red-200 rounded hover:bg-red-50 cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              Return
                            </button>
                          </>
                        )}
                        {sub.status === 'Approved' && (
                          <span className="text-xs text-slate-400">Approved & Locked</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Report Card Generation, Checklist, Bulk Print & Publication */}
      {tab === 'reports' && (canApprove || isClassTeacher) && (
        <div className="space-y-6 no-print">
          {canApprove && (
            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="grid grid-cols-1 sm:flex sm:flex-wrap sm:items-end gap-3 sm:gap-4">
                <div className="w-full sm:w-auto">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Class</label>
                  <select
                    value={genClassId}
                    onChange={(e) => {
                      const cls = classes.find((c) => c.id === e.target.value);
                      setGenClassId(e.target.value);
                      setGenArm(cls?.arms[0] || 'A');
                    }}
                    className="w-full sm:w-auto px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="w-full sm:w-auto">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Arm</label>
                  <select
                    value={genArm}
                    onChange={(e) => setGenArm(e.target.value)}
                    className="w-full sm:w-auto px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {(classes.find((c) => c.id === genClassId)?.arms || ['A']).map((arm) => (
                      <option key={arm} value={arm}>
                        {arm}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  disabled={busy}
                  onClick={handleGenerateReports}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg shadow-xs cursor-pointer"
                >
                  <FileCheck2 className="w-4 h-4" />
                  Generate Report Cards
                </button>
                {canPublish && bulkPrintableCards.some((c) => c.status === 'Approved') && (
                  <button
                    disabled={busy}
                    onClick={handlePublishClass}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg shadow-xs cursor-pointer"
                  >
                    Publish Approved Class
                  </button>
                )}
                {bulkPrintableCards.length > 0 && (
                  <button
                    onClick={() => {
                      setPreviewTemplate(resolvedSchoolTemplate);
                      setPrintFeedback(null);
                      setBulkPrintOpen(true);
                    }}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    Bulk Print Class ({bulkPrintableCards.length})
                  </button>
                )}
              </div>

              {/* Pre-Generation Missing Subject Checklist */}
              <div className="pt-3 border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-700 mb-2">
                  Pre-Generation Subject Readiness ({classes.find((c) => c.id === genClassId)?.name} {genArm})
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  {missingSubjectChecklist.map((item) => (
                    <div
                      key={item.subjectId}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-between gap-2"
                    >
                      <span className="font-medium text-slate-800 truncate">{item.subjectName}</span>
                      <span
                        className={`font-semibold shrink-0 ${
                          item.status === 'Approved'
                            ? 'text-emerald-700'
                            : item.status === 'Missing' || item.status === 'Returned'
                            ? 'text-red-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {genWarnings.length > 0 && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-1">
              <p className="font-semibold">Missing / Locked Score Notices:</p>
              {genWarnings.map((w, i) => (
                <p key={i}>• {w}</p>
              ))}
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Class</th>
                    <th className="py-3 px-4 text-right">Subjects</th>
                    <th className="py-3 px-4 text-right">Average</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {termReportCards.map((card) => {
                    const stu = students.find((s) => s.id === card.studentId);
                    const cls = classes.find((c) => c.id === card.classId);
                    return (
                      <tr key={card.id} className="hover:bg-slate-50/75 transition-colors">
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-slate-950">{stu?.fullName || card.studentId}</p>
                          <p className="text-xs font-mono text-slate-500">
                            {stu?.admissionNo} · v{card.version}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-slate-700">
                          {cls?.name} {card.arm}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                          {card.subjects.length}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums text-slate-950">
                          {card.overallAverage}%
                        </td>
                        <td className="py-3.5 px-4 text-xs font-semibold">
                          <span
                            className={
                              card.status === 'Published'
                                ? 'text-emerald-700'
                                : card.status === 'Approved'
                                ? 'text-[#0F4C46]'
                                : 'text-amber-700'
                            }
                          >
                            {card.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-2">
                          <button
                            onClick={() => {
                              setPreviewTemplate(resolvedSchoolTemplate);
                              setPrintFeedback(null);
                              setPreviewCard(card);
                              setCommentEdit({
                                classTeacherComment: card.classTeacherComment,
                                principalComment: card.principalComment,
                              });
                            }}
                            className="px-2.5 py-1 text-xs font-semibold text-slate-700 border border-slate-300 rounded hover:bg-slate-100 cursor-pointer"
                          >
                            View / PDF
                          </button>
                          {canApprove && card.status === 'Generated' && (
                            <button
                              disabled={busy}
                              onClick={() => handleCardAction(card.id, 'approve')}
                              className="px-2.5 py-1 text-xs font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded cursor-pointer"
                            >
                              Approve
                            </button>
                          )}
                          {card.status === 'Approved' && canPublish && (
                            <button
                              disabled={busy}
                              onClick={() => handleCardAction(card.id, 'publish')}
                              className="px-2.5 py-1 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded cursor-pointer"
                            >
                              Publish
                            </button>
                          )}
                          {card.status === 'Published' && canReopen && (
                            <button
                              onClick={() => setReopenTarget(card)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-amber-800 border border-amber-300 rounded hover:bg-amber-50 cursor-pointer"
                            >
                              <Unlock className="w-3 h-3" />
                              Reopen
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Return Scores Modal */}
      {returnTargetId && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 no-print modal-backdrop-fast">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-xl modal-panel-fast">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-950">Return Scores for Correction</h3>
              <button
                onClick={() => setReturnTargetId(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              rows={3}
              value={returnReason}
              onChange={(e) => setReturnReason(e.target.value)}
              placeholder="Explain which student scores or lab entries require review..."
              className={inputClass}
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setReturnTargetId(null)}
                className="px-4 py-2 text-sm text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => handleReviewDecision(returnTargetId, 'return')}
                className="px-4 py-2 text-sm font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg cursor-pointer"
              >
                Return to Teacher
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reopen Published Report Modal */}
      {reopenTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 no-print modal-backdrop-fast">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-xl modal-panel-fast">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-950">Controlled Report Reopen</h3>
              <button
                onClick={() => setReopenTarget(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Published report cards are immutable. Reopening archives the current version snapshot, increments the report version, and records a permanent audit trail entry.
            </p>
            <form onSubmit={handleReopenSubmit} className="space-y-4">
              <textarea
                required
                minLength={5}
                rows={3}
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                placeholder="Authorized reason for reopening published result..."
                className={inputClass}
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReopenTarget(null)}
                  className="px-4 py-2 text-sm text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-lg cursor-pointer"
                >
                  Archive & Reopen
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Official Single Printable Report Card Preview Modal */}
      {previewCard && (
        <div className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-start justify-center p-2.5 sm:p-4 overflow-y-auto modal-backdrop-fast print-modal-overlay">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-4xl w-full p-4 sm:p-8 space-y-5 sm:space-y-6 shadow-2xl print-sheet my-2 sm:my-6 modal-panel-fast">
            <div className="space-y-3 border-b border-slate-200 pb-4 no-print">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className="text-xs font-mono text-slate-500">
                  Official Transcript Sheet · Version {previewCard.version} · {previewCard.status}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const stuName =
                        students.find((s) => s.id === previewCard.studentId)?.fullName ||
                        previewCard.studentId;
                      handleDownloadPdf(
                        [previewCard],
                        `${stuName}_Report_Card_v${previewCard.version}`,
                        previewTemplate
                      );
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download PDF
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintSheet}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewCard(null);
                      setPrintFeedback(null);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    Close
                  </button>
                </div>
              </div>

              {/* Template & Accent Switcher Strip */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 mr-1">
                    <LayoutTemplate className="w-3.5 h-3.5 text-[#0F4C46]" />
                    Template:
                  </span>
                  {REPORT_TEMPLATE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        setPreviewTemplate((prev) => ({ ...prev, layout: preset.id as ReportTemplateLayout }))
                      }
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors cursor-pointer ${
                        previewTemplate.layout === preset.id
                          ? 'bg-slate-950 text-white border-slate-950'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {preset.name.split(' ')[0]}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold text-slate-500">Accent:</span>
                  {(Object.keys(REPORT_ACCENT_PALETTES) as ReportTemplateAccent[]).map((accId) => (
                    <button
                      key={accId}
                      type="button"
                      title={REPORT_ACCENT_PALETTES[accId].label}
                      onClick={() => setPreviewTemplate((prev) => ({ ...prev, accentColor: accId }))}
                      className={`w-5 h-5 rounded-full ${REPORT_PALETTE_CLASSES[accId].swatchBg} flex items-center justify-center cursor-pointer ring-offset-1 ${
                        previewTemplate.accentColor === accId ? 'ring-2 ring-slate-900' : 'opacity-80 hover:opacity-100'
                      }`}
                    >
                      {previewTemplate.accentColor === accId && <Check className="w-3 h-3 text-white" />}
                    </button>
                  ))}
                  {canManageSettings &&
                    (previewTemplate.layout !== resolvedSchoolTemplate.layout ||
                      previewTemplate.accentColor !== resolvedSchoolTemplate.accentColor) && (
                      <button
                        type="button"
                        disabled={savingTemplate}
                        onClick={handleSavePreviewTemplateDefault}
                        className="px-2.5 py-1 text-[11px] font-semibold text-[#0F4C46] bg-[#0F4C46]/10 border border-[#0F4C46]/30 rounded-md hover:bg-[#0F4C46]/15 cursor-pointer"
                      >
                        {savingTemplate ? 'Saving...' : 'Set as School Default'}
                      </button>
                    )}
                </div>
              </div>

              {printFeedback && (
                <p className="text-xs text-[#0F4C46] bg-[#0F4C46]/8 border border-[#0F4C46]/20 rounded-lg px-3 py-2">
                  {printFeedback}
                </p>
              )}
            </div>

            <PrintableCardSheet
              card={previewCard}
              school={school}
              student={students.find((s) => s.id === previewCard.studentId)}
              schoolClass={classes.find((c) => c.id === previewCard.classId)}
              sessionName={sessions.find((s) => s.id === previewCard.sessionId)?.name}
              termName={terms.find((t) => t.id === previewCard.termId)?.name}
              templateOverride={previewTemplate}
            />

            {previewCard.status !== 'Published' &&
              (canApprove ||
                classes.find((c) => c.id === previewCard.classId)?.classTeacherId === user.id) && (
                <div className="space-y-3 border border-slate-200 p-4 rounded-xl bg-slate-50 no-print">
                  <p className="text-xs font-bold text-slate-800">Edit Remarks</p>
                  <input
                    value={commentEdit.classTeacherComment}
                    onChange={(e) =>
                      setCommentEdit({ ...commentEdit, classTeacherComment: e.target.value })
                    }
                    placeholder="Class Teacher Comment"
                    className={inputClass}
                  />
                  {canApprove && (
                    <input
                      value={commentEdit.principalComment}
                      onChange={(e) =>
                        setCommentEdit({ ...commentEdit, principalComment: e.target.value })
                      }
                      placeholder="Principal Comment"
                      className={inputClass}
                    />
                  )}
                  <button
                    onClick={() => handleSaveComments(previewCard.id)}
                    className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer"
                  >
                    Save Comments
                  </button>
                </div>
              )}

            {previewCard.previousVersions && previewCard.previousVersions.length > 0 && (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2 no-print">
                <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-[#0F4C46]" />
                  Archived Version History ({previewCard.previousVersions.length})
                </p>
                {previewCard.previousVersions.map((pv) => (
                  <div key={pv.version} className="text-xs text-slate-600 flex flex-wrap justify-between gap-2 border-t border-slate-200 pt-2">
                    <span>
                      Version {pv.version} · Avg {pv.overallAverage}% · {pv.reason || 'Reopened'}
                    </span>
                    <span className="font-mono">{formatShortDate(pv.archivedAt)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Bulk Print Entire Class Arm Modal */}
      {bulkPrintOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-start justify-center p-2.5 sm:p-4 overflow-y-auto modal-backdrop-fast print-modal-overlay">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-4xl w-full p-4 sm:p-8 space-y-8 shadow-2xl print-sheet my-2 sm:my-6 modal-panel-fast">
            <div className="space-y-3 border-b border-slate-200 pb-4 no-print">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className="text-xs font-mono text-slate-600">
                  Class Batch PDF · {classes.find((c) => c.id === genClassId)?.name} {genArm} ({bulkPrintableCards.length} students)
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const clsName = classes.find((c) => c.id === genClassId)?.name || 'Class';
                      handleDownloadPdf(
                        bulkPrintableCards,
                        `${clsName}_${genArm}_Report_Cards_Batch`,
                        previewTemplate
                      );
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download PDF ({bulkPrintableCards.length})
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintSheet}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print All ({bulkPrintableCards.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBulkPrintOpen(false);
                      setPrintFeedback(null);
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>

              {/* Template & Accent Switcher Strip for Batch Export */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 mr-1">
                    <LayoutTemplate className="w-3.5 h-3.5 text-[#0F4C46]" />
                    Batch Template:
                  </span>
                  {REPORT_TEMPLATE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        setPreviewTemplate((prev) => ({ ...prev, layout: preset.id as ReportTemplateLayout }))
                      }
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors cursor-pointer ${
                        previewTemplate.layout === preset.id
                          ? 'bg-slate-950 text-white border-slate-950'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {preset.name.split(' ')[0]}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold text-slate-500">Accent:</span>
                  {(Object.keys(REPORT_ACCENT_PALETTES) as ReportTemplateAccent[]).map((accId) => (
                    <button
                      key={accId}
                      type="button"
                      title={REPORT_ACCENT_PALETTES[accId].label}
                      onClick={() => setPreviewTemplate((prev) => ({ ...prev, accentColor: accId }))}
                      className={`w-5 h-5 rounded-full ${REPORT_PALETTE_CLASSES[accId].swatchBg} flex items-center justify-center cursor-pointer ring-offset-1 ${
                        previewTemplate.accentColor === accId ? 'ring-2 ring-slate-900' : 'opacity-80 hover:opacity-100'
                      }`}
                    >
                      {previewTemplate.accentColor === accId && <Check className="w-3 h-3 text-white" />}
                    </button>
                  ))}
                  {canManageSettings &&
                    (previewTemplate.layout !== resolvedSchoolTemplate.layout ||
                      previewTemplate.accentColor !== resolvedSchoolTemplate.accentColor) && (
                      <button
                        type="button"
                        disabled={savingTemplate}
                        onClick={handleSavePreviewTemplateDefault}
                        className="px-2.5 py-1 text-[11px] font-semibold text-[#0F4C46] bg-[#0F4C46]/10 border border-[#0F4C46]/30 rounded-md hover:bg-[#0F4C46]/15 cursor-pointer"
                      >
                        {savingTemplate ? 'Saving...' : 'Set as School Default'}
                      </button>
                    )}
                </div>
              </div>

              {printFeedback && (
                <p className="text-xs text-[#0F4C46] bg-[#0F4C46]/8 border border-[#0F4C46]/20 rounded-lg px-3 py-2">
                  {printFeedback}
                </p>
              )}
            </div>

            {bulkPrintableCards.map((card) => (
              <div key={card.id} className="pb-8 border-b-2 border-dashed border-slate-200 last:border-b-0 print-break-after">
                <PrintableCardSheet
                  card={card}
                  school={school}
                  student={students.find((s) => s.id === card.studentId)}
                  schoolClass={classes.find((c) => c.id === card.classId)}
                  sessionName={sessions.find((s) => s.id === card.sessionId)?.name}
                  termName={terms.find((t) => t.id === card.termId)?.name}
                  templateOverride={previewTemplate}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
