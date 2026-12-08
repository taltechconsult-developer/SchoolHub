import React, { useState } from 'react';
import { Building2, CheckCircle2, Eye, Megaphone, ShieldAlert, TicketCheck, X } from 'lucide-react';
import type { SubscriptionPlan } from '../shared/types';
import { apiRequest, formatNgn, formatShortDate, type SchoolSummary, type WorkspaceData } from '../lib/api';

interface SuperAdminDashboardProps {
  token: string;
  data: WorkspaceData;
  onRefresh: () => Promise<void>;
}

export const SuperAdminDashboard: React.FC<SuperAdminDashboardProps> = ({
  token,
  data,
  onRefresh,
}) => {
  const schools = data.platform?.schools ?? [];
  const tickets = data.platform?.supportRequests ?? [];
  const announcements = data.platform?.platformAnnouncements ?? [];
  const subscriptionPayments = data.platform?.subscriptionPayments ?? [];
  const auditLogs = data.platform?.auditLogs ?? [];

  const [tab, setTab] = useState<'schools' | 'payments' | 'support' | 'announcements' | 'audit'>('schools');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmSuspendSchoolId, setConfirmSuspendSchoolId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [annForm, setAnnForm] = useState<{
    title: string;
    message: string;
    targetPlan: 'ALL' | SubscriptionPlan;
  }>({
    title: '',
    message: '',
    targetPlan: 'ALL',
  });
  const [publishingAnn, setPublishingAnn] = useState(false);
  const [auditModalSchool, setAuditModalSchool] = useState<SchoolSummary | null>(null);
  const [auditReason, setAuditReason] = useState('');
  const [auditResult, setAuditResult] = useState<{
    schoolName: string;
    studentCount: number;
    staffCount: number;
    submissionCount: number;
    publishedReportsCount: number;
  } | null>(null);

  const activeSchools = schools.filter((s) => s.status === 'Active' && s.verificationStatus === 'Verified');
  const pendingCount = schools.filter((s) => s.verificationStatus === 'Pending').length;
  const mrr = schools
    .filter((s) => s.status === 'Active')
    .reduce((sum, s) => sum + s.monthlyPriceNgn, 0);

  const handleSchoolUpdate = async (
    schoolId: string,
    patch: { verificationStatus?: string; status?: string; subscriptionPlan?: SubscriptionPlan }
  ) => {
    setBusyId(schoolId);
    setError(null);
    try {
      await apiRequest(`/api/platform/schools/${schoolId}`, {
        method: 'PATCH',
        token,
        body: patch,
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleTicketUpdate = async (ticketId: string, status: string) => {
    setBusyId(ticketId);
    try {
      await apiRequest(`/api/platform/support/${ticketId}`, {
        method: 'PATCH',
        token,
        body: { status },
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update ticket.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRunAuditedCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auditModalSchool) return;
    setError(null);
    setBusyId(auditModalSchool.id);
    try {
      const res = await apiRequest<{
        summary: {
          schoolName: string;
          studentCount: number;
          staffCount: number;
          submissionCount: number;
          publishedReportsCount: number;
        };
      }>(`/api/platform/support-audit/${auditModalSchool.id}`, {
        method: 'POST',
        token,
        body: { reason: auditReason },
      });
      setAuditResult(res.summary);
      setAuditReason('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Support inspection failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setPublishingAnn(true);
    setError(null);
    try {
      await apiRequest('/api/platform/announcements', {
        method: 'POST',
        token,
        body: annForm,
      });
      setAnnForm({ title: '', message: '', targetPlan: 'ALL' });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish announcement.');
    } finally {
      setPublishingAnn(false);
    }
  };

  const planBreakdown: SubscriptionPlan[] = ['Starter', 'Professional', 'Enterprise'];

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold text-[#0F4C46] mb-1">SchoolHub Platform Control</p>
        <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-slate-950">
          Platform Operations & Subscriptions
        </h1>
        <p className="text-sm text-slate-600 mt-1 max-w-3xl">
          Manage registered tenant schools, verification approvals, and recurring subscriptions. Student personal records and financial ledgers remain isolated inside each school workspace.
        </p>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
          {error}
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <p className="text-xs font-medium text-slate-500">Registered Schools</p>
          <p className="text-3xl font-bold text-slate-950 font-display tabular-nums mt-2">
            {schools.length}
          </p>
          <p className="text-xs text-slate-500 mt-2 pt-2 border-t border-slate-100">
            {activeSchools.length} verified active
          </p>
        </div>
        <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <p className="text-xs font-medium text-slate-500">Pending Verifications</p>
          <p className="text-3xl font-bold text-amber-700 font-display tabular-nums mt-2">
            {pendingCount}
          </p>
          <p className="text-xs text-slate-500 mt-2 pt-2 border-t border-slate-100">
            Awaiting compliance check
          </p>
        </div>
        <div className="p-5 bg-slate-950 text-white border border-slate-800 rounded-xl shadow-xs">
          <p className="text-xs font-medium text-teal-300">Monthly Recurring Revenue</p>
          <p className="text-2xl font-bold font-display tabular-nums mt-2">{formatNgn(mrr)}</p>
          <p className="text-xs text-slate-400 mt-2 pt-2 border-t border-slate-800">
            Active tenant subscriptions
          </p>
        </div>
        <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <p className="text-xs font-medium text-slate-500">Open Support Requests</p>
          <p className="text-3xl font-bold text-slate-950 font-display tabular-nums mt-2">
            {tickets.filter((t) => t.status !== 'Resolved').length}
          </p>
          <p className="text-xs text-slate-500 mt-2 pt-2 border-t border-slate-100">
            School onboarding & billing
          </p>
        </div>
      </div>

      {/* Subscription Plan Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {planBreakdown.map((plan) => {
          const planSchools = schools.filter((s) => s.subscriptionPlan === plan);
          const activePlanMrr = planSchools
            .filter((s) => s.status === 'Active')
            .reduce((sum, s) => sum + s.monthlyPriceNgn, 0);
          return (
            <div
              key={plan}
              className="px-4 py-3 bg-white border border-slate-200 rounded-xl flex items-center justify-between gap-3"
            >
              <div>
                <p className="text-xs font-semibold text-slate-900">{plan} Tier</p>
                <p className="text-[11px] text-slate-500">{planSchools.length} registered school(s)</p>
              </div>
              <p className="text-sm font-bold font-mono text-[#0F4C46]">{formatNgn(activePlanMrr)}/mo</p>
            </div>
          );
        })}
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-nowrap items-center gap-1 p-1 bg-slate-100 rounded-lg max-w-full w-fit overflow-x-auto">
        <button
          onClick={() => setTab('schools')}
          className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'schools' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
          }`}
        >
          Registered Schools ({schools.length})
        </button>
        <button
          onClick={() => setTab('payments')}
          className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'payments' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
          }`}
        >
          Subscriptions ({subscriptionPayments.length})
        </button>
        <button
          onClick={() => setTab('support')}
          className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'support' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
          }`}
        >
          Support Queue ({tickets.length})
        </button>
        <button
          onClick={() => setTab('announcements')}
          className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'announcements' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
          }`}
        >
          Announcements ({announcements.length})
        </button>
        <button
          onClick={() => setTab('audit')}
          className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'audit' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
          }`}
        >
          Platform Audit Trail
        </button>
      </div>

      {tab === 'schools' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-4">School & Location</th>
                  <th className="py-3 px-4">Plan & MRR</th>
                  <th className="py-3 px-4 text-right">Students</th>
                  <th className="py-3 px-4 text-right">Staff</th>
                  <th className="py-3 px-4">Verification</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {schools.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/75 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
                        <div>
                          <p className="font-semibold text-slate-950">{s.name}</p>
                          <p className="text-xs text-slate-500">
                            {s.state} · {s.lga} · {s.ownerName}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        value={s.subscriptionPlan}
                        disabled={busyId === s.id}
                        onChange={(e) =>
                          handleSchoolUpdate(s.id, {
                            subscriptionPlan: e.target.value as SubscriptionPlan,
                          })
                        }
                        className="text-xs font-medium border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
                      >
                        <option value="Starter">Starter (₦15,000)</option>
                        <option value="Professional">Professional (₦35,000)</option>
                        <option value="Enterprise">Enterprise (₦85,000)</option>
                      </select>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {s.studentCount}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {s.staffCount}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold">
                      {s.verificationStatus === 'Verified' ? (
                        <span className="text-emerald-700">Verified</span>
                      ) : s.verificationStatus === 'Pending' ? (
                        <span className="text-amber-700">Pending Review</span>
                      ) : (
                        <span className="text-red-700">Suspended</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold">
                      <span className={s.status === 'Active' ? 'text-emerald-700' : 'text-red-700'}>
                        {s.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        {s.verificationStatus === 'Pending' && (
                          <button
                            disabled={busyId === s.id}
                            onClick={() =>
                              handleSchoolUpdate(s.id, {
                                verificationStatus: 'Verified',
                                status: 'Active',
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-md cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Approve
                          </button>
                        )}
                        {s.status === 'Active' ? (
                          confirmSuspendSchoolId === s.id ? (
                            <span className="inline-flex items-center gap-1">
                              <button
                                disabled={busyId === s.id}
                                onClick={async () => {
                                  await handleSchoolUpdate(s.id, { status: 'Suspended' });
                                  setConfirmSuspendSchoolId(null);
                                }}
                                className="px-2.5 py-1 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer transition-colors duration-100"
                              >
                                Confirm Suspend
                              </button>
                              <button
                                onClick={() => setConfirmSuspendSchoolId(null)}
                                className="px-2 py-1 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </span>
                          ) : (
                            <button
                              disabled={busyId === s.id}
                              onClick={() => setConfirmSuspendSchoolId(s.id)}
                              className="px-2.5 py-1 text-xs font-medium text-red-700 border border-red-200 rounded-md hover:bg-red-50 cursor-pointer transition-colors duration-100"
                            >
                              Suspend
                            </button>
                          )
                        ) : (
                          <button
                            disabled={busyId === s.id}
                            onClick={() => handleSchoolUpdate(s.id, { status: 'Active' })}
                            className="px-2.5 py-1 text-xs font-semibold text-slate-700 border border-slate-300 rounded-md hover:bg-slate-100 cursor-pointer transition-colors duration-100"
                          >
                            Reactivate
                          </button>
                        )}
                        <button
                          onClick={() => {
                            setAuditModalSchool(s);
                            setAuditResult(null);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 border border-slate-300 rounded-md hover:bg-slate-100 cursor-pointer"
                          title="Audited operational health check"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Inspect
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'payments' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-4">Receipt &amp; Date</th>
                  <th className="py-3 px-4">School</th>
                  <th className="py-3 px-4">Plan &amp; Cycle</th>
                  <th className="py-3 px-4">Gateway Ref</th>
                  <th className="py-3 px-4">Valid Period</th>
                  <th className="py-3 px-4 text-right">Paid Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subscriptionPayments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-sm text-slate-500">
                      No tenant subscription payments recorded yet.
                    </td>
                  </tr>
                ) : (
                  subscriptionPayments.map((sp) => {
                    const sch = schools.find((s) => s.id === sp.schoolId);
                    return (
                      <tr key={sp.id} className="hover:bg-slate-50/75">
                        <td className="py-3 px-4 text-xs">
                          <p className="font-mono font-semibold text-slate-950">{sp.receiptNo}</p>
                          <p className="text-slate-500">{formatShortDate(sp.paidAt)}</p>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <p className="font-semibold text-slate-950">{sch?.name || sp.schoolId}</p>
                          <p className="text-slate-500">By {sp.paidBy}</p>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <p className="font-semibold text-slate-900">{sp.plan} ({sp.billingCycle})</p>
                          {sp.customAgreementRef && (
                            <p className="text-slate-500 font-mono">Agreement: {sp.customAgreementRef}</p>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <p className="text-slate-800">{sp.gateway}</p>
                          <p className="font-mono text-[11px] text-slate-500">{sp.reference}</p>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          {formatShortDate(sp.periodStart)} – {formatShortDate(sp.periodEnd)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-[#0F4C46]">
                          {formatNgn(sp.amountNgn)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'support' && (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          {tickets.map((t) => (
            <div key={t.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                  <span className="font-semibold text-slate-950">{t.schoolName}</span>
                  <span>·</span>
                  <span>{t.createdBy}</span>
                  <span>·</span>
                  <span>{formatShortDate(t.createdAt)}</span>
                  <span>·</span>
                  <span className={t.priority === 'High' ? 'text-red-700 font-semibold' : 'text-slate-600'}>
                    {t.priority} Priority
                  </span>
                </div>
                <p className="text-sm font-medium text-slate-950">{t.subject}</p>
                {t.message && (
                  <p className="text-xs text-slate-600 mt-1 max-w-2xl leading-relaxed">{t.message}</p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <select
                  value={t.status}
                  onChange={(e) => handleTicketUpdate(t.id, e.target.value)}
                  className="text-xs font-semibold border border-slate-300 rounded-lg px-3 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
                >
                  <option value="Open">Open</option>
                  <option value="In Review">In Review</option>
                  <option value="Resolved">Resolved</option>
                </select>
                <TicketCheck className="w-4 h-4 text-slate-400" />
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'announcements' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handlePublishAnnouncement}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
          >
            <div className="flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#0F4C46]" />
              <h2 className="text-sm font-bold text-slate-950">Broadcast Platform Notice</h2>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Target Plan</label>
              <select
                value={annForm.targetPlan}
                onChange={(e) =>
                  setAnnForm({ ...annForm, targetPlan: e.target.value as 'ALL' | SubscriptionPlan })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
              >
                <option value="ALL">All Tenant Schools</option>
                <option value="Starter">Starter Plan Schools</option>
                <option value="Professional">Professional Plan Schools</option>
                <option value="Enterprise">Enterprise Plan Schools</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Title</label>
              <input
                required
                minLength={3}
                value={annForm.title}
                onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
                placeholder="e.g. Scheduled Sunday Maintenance Window"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Notice Message</label>
              <textarea
                required
                minLength={8}
                rows={3}
                value={annForm.message}
                onChange={(e) => setAnnForm({ ...annForm, message: e.target.value })}
                placeholder="Write release notes, compliance updates, or billing reminders..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
              />
            </div>
            <button
              type="submit"
              disabled={publishingAnn}
              className="w-full py-2.5 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer"
            >
              {publishingAnn ? 'Publishing Notice...' : 'Publish Platform Announcement'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/60">
              <h3 className="text-sm font-bold text-slate-950">Published Platform Notices</h3>
            </div>
            {announcements.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No platform notices have been broadcast yet.
              </div>
            ) : (
              announcements.map((ann) => (
                <div key={ann.id} className="p-5 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-950">{ann.title}</p>
                    <span className="px-2 py-0.5 text-[11px] font-semibold bg-teal-50 text-[#0F4C46] rounded">
                      {ann.targetPlan === 'ALL' ? 'All Plans' : `${ann.targetPlan} Plan`}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{ann.message}</p>
                  <p className="text-[11px] text-slate-400">
                    Published {formatShortDate(ann.createdAt)} by {ann.publishedBy}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Summary / Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/75 transition-colors">
                    <td className="py-3 px-4 text-xs font-mono text-slate-500 whitespace-nowrap">
                      {formatShortDate(log.timestamp)}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <p className="font-semibold text-slate-950">{log.actorName}</p>
                      <p className="text-slate-500">{log.actorRole}</p>
                    </td>
                    <td className="py-3 px-4 text-xs font-mono text-slate-800">{log.action}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {log.reason ? `${log.reason} · ` : ''}
                      {log.afterSummary || log.targetId}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Audited Support Inspection Modal */}
      {auditModalSchool && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 modal-backdrop-fast">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 sm:p-6 max-h-[92vh] overflow-y-auto space-y-4 shadow-xl modal-panel-fast">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2 text-amber-700 text-sm font-semibold">
                <ShieldAlert className="w-4 h-4" />
                <span>Audited Support Inspection</span>
              </div>
              <button
                onClick={() => setAuditModalSchool(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <h3 className="text-lg font-bold text-slate-950">{auditModalSchool.name}</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Per SchoolHub privacy controls, Super Administrators only inspect aggregate operational counts (no student names, grades, or school financial transactions). Every inspection is permanently recorded in the school's audit log.
            </p>

            {auditResult ? (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Student Count</span>
                  <span className="font-mono font-semibold text-slate-950">{auditResult.studentCount}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Staff Count</span>
                  <span className="font-mono font-semibold text-slate-950">{auditResult.staffCount}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Score Submissions</span>
                  <span className="font-mono font-semibold text-slate-950">{auditResult.submissionCount}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Published Report Cards</span>
                  <span className="font-mono font-semibold text-slate-950">
                    {auditResult.publishedReportsCount}
                  </span>
                </div>
              </div>
            ) : (
              <form onSubmit={handleRunAuditedCheck} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Support Ticket or Justification
                  </label>
                  <input
                    required
                    minLength={5}
                    value={auditReason}
                    onChange={(e) => setAuditReason(e.target.value)}
                    placeholder="e.g. Ticket #SUP-2: Verify initial setup counts"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setAuditModalSchool(null)}
                    className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    disabled={busyId === auditModalSchool.id}
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer"
                  >
                    Log & View Counts
                  </button>
                </div>
              </form>
            )}

            {auditResult && (
              <div className="flex justify-end">
                <button
                  onClick={() => setAuditModalSchool(null)}
                  className="px-4 py-2 text-xs font-semibold text-white bg-slate-950 rounded-lg cursor-pointer"
                >
                  Close
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
