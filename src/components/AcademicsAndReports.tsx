import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  FileCheck2,
  History,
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
import type {
  AssessmentComponent,
  Department,
  GradeBoundary,
  ReportCard,
  School,
  SchoolClass,
  Student,
  StudentScoreRow,
  Subject,
} from '../shared/types';
import { apiRequest, canUser, formatShortDate, type WorkspaceData } from '../lib/api';

interface AcademicsViewProps {
  token: string;
  data: WorkspaceData;
  onRefresh: () => Promise<void>;
}

const inputClass =
  'w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]';

export const AcademicsView: React.FC<AcademicsViewProps> = ({ token, data, onRefresh }) => {
  const school = data.school!;
  const departments = data.departments ?? [];
  const classes = data.classes ?? [];
  const subjects = data.subjects ?? [];
  const sessions = data.sessions ?? [];
  const terms = data.terms ?? [];
  const staff = data.staff ?? [];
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
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-xl">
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
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-xl">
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
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-xl">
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

interface PrintableCardSheetProps {
  card: ReportCard;
  school: School;
  student?: Student;
  schoolClass?: SchoolClass;
  sessionName?: string;
  termName?: string;
}

const PrintableCardSheet: React.FC<PrintableCardSheetProps> = ({
  card,
  school,
  student,
  schoolClass,
  sessionName,
  termName,
}) => {
  const tpl = school.reportTemplate ?? {
    layout: 'classic',
    showClassAverage: true,
    showTeacherComments: true,
    showAttendanceSummary: true,
    showGradingKey: true,
    principalTitle: 'Principal',
  };
  const activeScale = card.gradingScaleSnapshot ?? school.gradeScale;
  const activeComponents = card.assessmentConfigSnapshot ?? school.assessmentConfig;
  const isModern = tpl.layout === 'modern';

  return (
    <div className="space-y-5 break-after-page">
      <div
        className={`pb-5 ${
          isModern
            ? 'bg-slate-950 text-white p-5 rounded-xl'
            : 'border-b-2 border-slate-900'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {school.logoUrl ? (
              <img
                src={school.logoUrl}
                alt={school.name}
                className="w-12 h-12 rounded-lg object-contain bg-white p-1 border border-slate-200 shrink-0"
              />
            ) : (
              <svg viewBox="0 0 40 40" className="w-12 h-12 shrink-0" aria-hidden="true">
                <rect width="40" height="40" rx="8" fill="#0F4C46" />
                <path
                  d="M20 8L30 12.5V21C30 26.8 25.7 31.3 20 33C14.3 31.3 10 26.8 10 21V12.5L20 8Z"
                  stroke="#FFFFFF"
                  strokeWidth="1.75"
                  fill="none"
                />
                <text
                  x="20"
                  y="24"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  className="text-[11px] font-bold font-mono"
                >
                  {school.code.slice(0, 2)}
                </text>
              </svg>
            )}
            <div>
              <h2 className={`text-xl font-bold uppercase tracking-tight ${isModern ? 'text-white' : 'text-slate-950'}`}>
                {school.name}
              </h2>
              <p className={`text-xs mt-0.5 ${isModern ? 'text-slate-300' : 'text-slate-600'}`}>
                {school.address}, {school.lga}, {school.state} · {school.phone}
              </p>
              <p className={`text-xs italic mt-0.5 ${isModern ? 'text-teal-200' : 'text-slate-500'}`}>
                "{school.motto}"
              </p>
            </div>
          </div>
          <div className="sm:text-right">
            <p className={`text-[11px] font-mono uppercase tracking-wider ${isModern ? 'text-slate-400' : 'text-slate-500'}`}>
              Transcript ID: {card.id}
            </p>
            <p className={`text-xs font-bold uppercase mt-1 ${isModern ? 'text-teal-300' : 'text-[#0F4C46]'}`}>
              Terminal Academic Report Card
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-slate-200 border border-slate-200 rounded-lg overflow-hidden text-xs">
        <div className="bg-slate-50 p-3">
          <p className="text-slate-500">Student Name</p>
          <p className="font-bold text-slate-950 mt-0.5">{student?.fullName || card.studentId}</p>
        </div>
        <div className="bg-slate-50 p-3">
          <p className="text-slate-500">Admission No</p>
          <p className="font-mono font-semibold text-slate-950 mt-0.5">{student?.admissionNo || '—'}</p>
        </div>
        <div className="bg-slate-50 p-3">
          <p className="text-slate-500">Class & Arm</p>
          <p className="font-semibold text-slate-950 mt-0.5">
            {schoolClass?.name || card.classId} · Arm {card.arm}
          </p>
        </div>
        <div className="bg-slate-50 p-3">
          <p className="text-slate-500">Session & Term</p>
          <p className="font-semibold text-slate-950 mt-0.5">
            {sessionName} · {termName}
          </p>
        </div>
        {tpl.showAttendanceSummary && (
          <div className="bg-slate-50 p-3">
            <p className="text-slate-500">Attendance</p>
            <p className="font-mono font-semibold text-slate-950 mt-0.5">
              {card.attendanceDaysPresent} / {card.attendanceTotalDays} days
            </p>
          </div>
        )}
        <div className="bg-slate-50 p-3">
          <p className="text-slate-500">Overall Average</p>
          <p className="font-mono font-bold text-[#0F4C46] mt-0.5">
            {card.overallAverage}%
            {school.showClassPosition && card.positionInClass
              ? ` · Pos ${card.positionInClass}/${card.totalStudentsInClass}`
              : ''}
          </p>
        </div>
      </div>

      <div className="border border-slate-300 rounded-lg overflow-x-auto">
        <table className="w-full min-w-[580px] text-xs">
          <thead className="bg-slate-100 border-b border-slate-300 text-slate-700">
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
              <tr key={subj.subjectId} className="even:bg-slate-50/60">
                <td className="py-2 px-3 font-semibold text-slate-950">{subj.subjectName}</td>
                {activeComponents.map((c) => (
                  <td key={c.id} className="py-2 px-2 text-right font-mono tabular-nums">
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
                <td className="py-2 px-2 text-center font-mono font-bold text-[#0F4C46]">
                  {subj.grade}
                </td>
                <td className="py-2 px-3 text-slate-700">{subj.remark}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {tpl.showGradingKey && (
        <div className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px] text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
          <span className="font-semibold text-slate-800">Grading Key:</span>
          {activeScale.map((g) => (
            <span key={g.id} className="font-mono">
              <strong className="text-slate-900">{g.grade}</strong> ({g.minScore}–{g.maxScore})
            </span>
          ))}
        </div>
      )}

      {tpl.showTeacherComments && (
        <div className="grid sm:grid-cols-2 gap-4 text-xs">
          <div className="p-3.5 border border-slate-200 rounded-lg">
            <p className="font-semibold text-slate-500 mb-1">Class Teacher Remark</p>
            <p className="text-slate-950 leading-relaxed">{card.classTeacherComment}</p>
          </div>
          <div className="p-3.5 border border-slate-200 rounded-lg">
            <p className="font-semibold text-slate-500 mb-1">{tpl.principalTitle} Remark</p>
            <p className="text-slate-950 leading-relaxed">{card.principalComment}</p>
          </div>
        </div>
      )}

      <div className="border-t border-slate-200 pt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-xs text-slate-600">
        <div>
          <p>{school.reportFooterNote}</p>
          {card.publishedAt && (
            <p className="mt-1 font-semibold text-emerald-800">
              Officially Approved by {card.approvedBy} · Published by {card.publishedBy} on{' '}
              {formatShortDate(card.publishedAt)}
            </p>
          )}
        </div>
        <div className="sm:text-right shrink-0">
          <div className="w-40 border-b border-slate-400 pb-1 sm:ml-auto" />
          <p className="mt-1 font-semibold text-slate-700">{tpl.principalTitle} Signature & Stamp</p>
        </div>
      </div>
    </div>
  );
};

interface ReportCardsViewProps {
  token: string;
  data: WorkspaceData;
  onRefresh: () => Promise<void>;
}

export const ReportCardsView: React.FC<ReportCardsViewProps> = ({ token, data, onRefresh }) => {
  const user = data.user;
  const school = data.school!;
  const isTeacher = user.role === 'teacher';
  const canReview = canUser(user, 'scores:review');
  const canApprove = canUser(user, 'reports:approve');
  const canPublish = canUser(user, 'reports:publish');
  const canReopen = canUser(user, 'reports:reopen');

  const classes = (data.classes ?? []).filter((c) => !c.archived);
  const subjects = (data.subjects ?? []).filter((s) => !s.archived);
  const sessions = data.sessions ?? [];
  const terms = data.terms ?? [];
  const students = data.students ?? [];
  const assignments = data.teacherAssignments ?? [];
  const submissions = data.scoreSubmissions ?? [];
  const reportCards = data.reportCards ?? [];
  const isClassTeacher = classes.some((c) => c.classTeacherId === user.id);

  const defaultSession = sessions.find((s) => s.isCurrent) || sessions[0];
  const defaultTerm = terms.find((t) => t.isCurrent) || terms[0];

  const [selectedSessionId, setSelectedSessionId] = useState(defaultSession?.id || '');
  const [selectedTermId, setSelectedTermId] = useState(defaultTerm?.id || '');
  const [tab, setTab] = useState<'entry' | 'review' | 'reports'>(
    isTeacher ? 'entry' : 'review'
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const activeSession = sessions.find((s) => s.id === selectedSessionId) || defaultSession;
  const sessionTerms = terms.filter((t) => t.sessionId === activeSession?.id);
  const activeTerm = sessionTerms.find((t) => t.id === selectedTermId) || sessionTerms[0] || defaultTerm;

  const selectablePairs = useMemo(() => {
    if (isTeacher) {
      return assignments.map((a) => ({
        key: `${a.classId}::${a.arm}::${a.subjectId}`,
        classId: a.classId,
        arm: a.arm,
        subjectId: a.subjectId,
        label: `${classes.find((c) => c.id === a.classId)?.name || ''} ${a.arm} — ${
          subjects.find((s) => s.id === a.subjectId)?.name || ''
        }`,
      }));
    }
    const pairs: { key: string; classId: string; arm: string; subjectId: string; label: string }[] = [];
    for (const c of classes) {
      for (const arm of c.arms) {
        for (const sub of subjects.filter((s) => s.classIds.includes(c.id))) {
          pairs.push({
            key: `${c.id}::${arm}::${sub.id}`,
            classId: c.id,
            arm,
            subjectId: sub.id,
            label: `${c.name} ${arm} — ${sub.name}`,
          });
        }
      }
    }
    return pairs;
  }, [isTeacher, assignments, classes, subjects]);

  const [selectedPairKey, setSelectedPairKey] = useState(selectablePairs[0]?.key || '');
  const activePair = selectablePairs.find((p) => p.key === selectedPairKey) || selectablePairs[0];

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

  useEffect(() => {
    if (!activePair) {
      setDraftRows([]);
      return;
    }
    const classStudents = students.filter(
      (s) => s.classId === activePair.classId && s.arm === activePair.arm && s.status === 'Active'
    );
    const nextRows = classStudents.map((stu) => {
      const existing = activeSubmission?.rows.find((r) => r.studentId === stu.id);
      if (existing) return { ...existing, scores: { ...existing.scores } };
      const blankScores: Record<string, number> = {};
      for (const comp of school.assessmentConfig) blankScores[comp.id] = 0;
      return { studentId: stu.id, scores: blankScores, total: 0, teacherComment: '' };
    });
    setDraftRows(nextRows);
  }, [activePair, activeSubmission, students, school.assessmentConfig]);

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

  const isSubmissionLocked = activeSubmission?.status === 'Approved';

  const lookupGrade = (score: number) =>
    school.gradeScale.find((g) => score >= g.minScore && score <= g.maxScore)?.grade || '—';

  const missingSubjectChecklist = useMemo(() => {
    const classSubjects = subjects.filter((s) => s.classIds.includes(genClassId));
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
    const num = Math.max(0, Math.min(max, Number(rawVal) || 0));
    setDraftRows((prev) =>
      prev.map((row) => {
        if (row.studentId !== studentId) return row;
        const nextScores = { ...row.scores, [compId]: num };
        const total = school.assessmentConfig.reduce((s, c) => s + (nextScores[c.id] || 0), 0);
        return { ...row, scores: nextScores, total };
      })
    );
  };

  const handleSaveScores = async (submit: boolean) => {
    if (!activePair || !activeSession || !activeTerm) return;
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
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="flex-1">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Class & Subject ({activeSession?.name} · {activeTerm?.name})
              </label>
              <select
                value={activePair?.key || ''}
                onChange={(e) => setSelectedPairKey(e.target.value)}
                className="w-full max-w-md px-3 py-2 text-sm font-medium border border-slate-300 rounded-lg bg-white"
              >
                {selectablePairs.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="text-sm">
              <p className="text-xs text-slate-500">Submission Status</p>
              <p
                className={`font-semibold ${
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
              </p>
            </div>
          </div>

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
                  return (
                    <tr key={row.studentId} className="hover:bg-slate-50/75 transition-colors">
                      <td className="py-2.5 px-3">
                        <p className="font-semibold text-slate-950">{stu?.fullName || row.studentId}</p>
                        <p className="text-xs font-mono text-slate-500">{stu?.admissionNo}</p>
                      </td>
                      {school.assessmentConfig.map((c) => (
                        <td key={c.id} className="py-2.5 px-3 text-right">
                          <input
                            type="number"
                            min={0}
                            max={c.maxScore}
                            disabled={isSubmissionLocked}
                            value={row.scores[c.id] ?? 0}
                            onChange={(e) =>
                              handleScoreChange(row.studentId, c.id, e.target.value, c.maxScore)
                            }
                            className="w-16 px-2 py-1 text-right font-mono text-sm border border-slate-300 rounded-md disabled:bg-slate-100"
                          />
                        </td>
                      ))}
                      <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums text-slate-950">
                        {row.total}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-xs font-bold text-[#0F4C46]">
                        {lookupGrade(row.total)}
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          disabled={isSubmissionLocked}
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
                          placeholder="Optional subject comment"
                          className="w-full min-w-[180px] px-2.5 py-1 text-xs border border-slate-300 rounded-md disabled:bg-slate-100"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {!isSubmissionLocked && draftRows.length > 0 && (
            <div className="flex flex-wrap justify-end gap-3 pt-2">
              <button
                disabled={busy}
                onClick={() => handleSaveScores(false)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Save Draft
              </button>
              <button
                disabled={busy}
                onClick={() => handleSaveScores(true)}
                className="inline-flex items-center gap-1.5 px-5 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg shadow-xs cursor-pointer"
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
                    onClick={() => setBulkPrintOpen(true)}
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
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 no-print">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-xl">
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
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 no-print">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-xl">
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
        <div className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-start justify-center p-2.5 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-3xl w-full p-4 sm:p-8 space-y-5 sm:space-y-6 shadow-2xl print-sheet my-2 sm:my-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4 no-print">
              <span className="text-xs font-mono text-slate-500">
                Official Transcript Sheet · Version {previewCard.version} · {previewCard.status}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print / Save PDF
                </button>
                <button
                  onClick={() => setPreviewCard(null)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Close
                </button>
              </div>
            </div>

            <PrintableCardSheet
              card={previewCard}
              school={school}
              student={students.find((s) => s.id === previewCard.studentId)}
              schoolClass={classes.find((c) => c.id === previewCard.classId)}
              sessionName={sessions.find((s) => s.id === previewCard.sessionId)?.name}
              termName={terms.find((t) => t.id === previewCard.termId)?.name}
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
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-start justify-center p-2.5 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-3xl w-full p-4 sm:p-8 space-y-8 shadow-2xl print-sheet my-2 sm:my-6">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-4 no-print">
              <span className="text-xs font-mono text-slate-600">
                Class Batch PDF · {classes.find((c) => c.id === genClassId)?.name} {genArm} ({bulkPrintableCards.length} students)
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print All ({bulkPrintableCards.length})
                </button>
                <button
                  onClick={() => setBulkPrintOpen(false)}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>

            {bulkPrintableCards.map((card) => (
              <div key={card.id} className="pb-8 border-b-2 border-dashed border-slate-200 last:border-b-0">
                <PrintableCardSheet
                  card={card}
                  school={school}
                  student={students.find((s) => s.id === card.studentId)}
                  schoolClass={classes.find((c) => c.id === card.classId)}
                  sessionName={sessions.find((s) => s.id === card.sessionId)?.name}
                  termName={terms.find((t) => t.id === card.termId)?.name}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
