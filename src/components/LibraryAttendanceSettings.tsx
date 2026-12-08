import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Bell,
  Bookmark,
  BookOpen,
  CalendarCheck2,
  Check,
  CreditCard,
  Download,
  ExternalLink,
  Flag,
  KeyRound,
  LifeBuoy,
  Plus,
  Printer,
  Search,
  Settings2,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import {
  sortSchoolClasses,
  type AttendanceStatus,
  type EBook,
  type ReportCard,
  type ReportTemplateAccent,
  type ReportTemplateLayout,
  type SchoolReportTemplate,
  type Student,
  type SubscriptionPayment,
  type SubscriptionPlan,
} from '../shared/types';
import {
  apiRequest,
  canUser,
  formatNgn,
  formatShortDate,
  SUBSCRIPTION_CATALOG,
  type WorkspaceData,
} from '../lib/api';
import {
  REPORT_ACCENT_PALETTES,
  REPORT_TEMPLATE_PRESETS,
  resolveReportTemplate,
} from '../lib/reportTemplates';
import { PrintableCardSheet, REPORT_PALETTE_CLASSES } from './AcademicsAndReports';

interface ELibraryViewProps {
  token: string;
  data: WorkspaceData;
  onRefresh: () => Promise<void>;
}

const inputClass =
  'w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]';

export const ELibraryView: React.FC<ELibraryViewProps> = ({ token, data, onRefresh }) => {
  const books = data.books ?? [];
  const classes = (data.classes ?? []).filter((c) => !c.archived);
  const bookmarkedIds = data.bookmarkedIds ?? [];
  const recentIds = data.recentBookIds ?? [];
  const canUpload = canUser(data.user, 'elibrary:upload');
  const myAssignedClassIds = useMemo(() => {
    const ids = new Set<string>();
    for (const a of data.teacherAssignments ?? []) {
      if (a.teacherId === data.user.id) ids.add(a.classId);
    }
    for (const c of classes) {
      if (c.classTeacherId === data.user.id) ids.add(c.id);
    }
    return ids;
  }, [data.teacherAssignments, classes, data.user.id]);
  const myAssignedClassNames = useMemo(
    () => classes.filter((c) => myAssignedClassIds.has(c.id)).map((c) => c.name.toLowerCase()),
    [classes, myAssignedClassIds]
  );

  const [scope, setScope] = useState<'ALL' | 'Assigned' | 'Central' | 'School' | 'Bookmarked' | 'Archived'>('ALL');
  const [category, setCategory] = useState('ALL');
  const [search, setSearch] = useState('');
  const [activeBook, setActiveBook] = useState<EBook | null>(null);
  const [chapterIdx, setChapterIdx] = useState(0);
  const [showUpload, setShowUpload] = useState(false);
  const [manageBook, setManageBook] = useState<EBook | null>(null);
  const [manageClasses, setManageClasses] = useState<string[]>([]);
  const [manageDownloadAllowed, setManageDownloadAllowed] = useState(true);
  const [flagBook, setFlagBook] = useState<EBook | null>(null);
  const [flagReason, setFlagReason] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [uploadForm, setUploadForm] = useState({
    title: '',
    author: '',
    category: 'Junior Secondary' as EBook['category'],
    subject: 'Mathematics',
    classLevel: 'JSS 1',
    topic: '',
    resourceType: 'PDF' as EBook['resourceType'],
    licenseInfo: 'School-Owned Curriculum Material',
    downloadAllowed: true,
    externalUrl: '',
    fileName: '',
    recommendedClassIds: [] as string[],
    summary: '',
    content: '',
  });

  const filteredBooks = useMemo(() => {
    return books.filter((b) => {
      if (scope === 'Archived') {
        if (!b.archived) return false;
      } else if (b.archived) {
        return false;
      }
      if (scope === 'Central' && b.scope !== 'Central') return false;
      if (scope === 'School' && b.scope !== 'School') return false;
      if (scope === 'Assigned') {
        const directMatch = (b.recommendedClassIds ?? []).some((id) => myAssignedClassIds.has(id));
        const levelMatch =
          myAssignedClassNames.length > 0 &&
          myAssignedClassNames.some((n) => b.classLevel.toLowerCase().includes(n));
        if (!directMatch && !levelMatch) return false;
      }
      if (scope === 'Bookmarked' && !bookmarkedIds.includes(b.id)) return false;
      if (category !== 'ALL' && b.category !== category) return false;
      const q = search.trim().toLowerCase();
      if (
        q &&
        !b.title.toLowerCase().includes(q) &&
        !b.subject.toLowerCase().includes(q) &&
        !b.author.toLowerCase().includes(q) &&
        !b.classLevel.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [books, scope, category, search, bookmarkedIds, myAssignedClassIds, myAssignedClassNames]);

  const handleOpenReader = async (book: EBook) => {
    setActiveBook(book);
    setChapterIdx(0);
    await apiRequest(`/api/elibrary/books/${book.id}/read`, { method: 'POST', token }).catch(() => {});
    onRefresh().catch(() => {});
  };

  const handleToggleBookmark = async (bookId: string) => {
    setError(null);
    try {
      await apiRequest(`/api/elibrary/books/${bookId}/bookmark`, { method: 'POST', token });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update bookmark.');
    }
  };

  const handleDownloadBook = async (book: EBook) => {
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{ fileName: string; content: string; downloadCount: number }>(
        `/api/elibrary/books/${book.id}/download`,
        { method: 'POST', token }
      );
      const blob = new Blob([res.content], { type: 'text/plain;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = res.fileName;
      a.click();
      URL.revokeObjectURL(url);
      setNotice(`Downloaded "${book.title}" (Total downloads: ${res.downloadCount}).`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to download resource.');
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/elibrary/books', {
        method: 'POST',
        token,
        body: uploadForm,
      });
      setShowUpload(false);
      setUploadForm({
        ...uploadForm,
        title: '',
        author: '',
        topic: '',
        summary: '',
        content: '',
        externalUrl: '',
        fileName: '',
        recommendedClassIds: [],
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload resource.');
    }
  };

  const handleSaveManage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manageBook) return;
    setError(null);
    try {
      await apiRequest(`/api/elibrary/books/${manageBook.id}`, {
        method: 'PATCH',
        token,
        body: { recommendedClassIds: manageClasses, downloadAllowed: manageDownloadAllowed },
      });
      setManageBook(null);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update resource settings.');
    }
  };

  const handleToggleArchive = async (book: EBook) => {
    setError(null);
    try {
      await apiRequest(`/api/elibrary/books/${book.id}`, {
        method: 'PATCH',
        token,
        body: { archived: !book.archived },
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to archive/restore resource.');
    }
  };

  const handleFlagSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!flagBook) return;
    setError(null);
    try {
      await apiRequest(`/api/elibrary/books/${flagBook.id}`, {
        method: 'PATCH',
        token,
        body: { flaggedCopyright: true, flagReason },
      });
      setFlagBook(null);
      setFlagReason('');
      setNotice('Resource flagged for copyright/license review and recorded in the audit trail.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit flag.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-950">E-Book & Learning Resource Library</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {data.school?.subscriptionPlan === 'Starter'
              ? 'School-uploaded resources. Upgrade to Professional to unlock the Central NERDC Curriculum Library.'
              : 'Access licensed Central Curriculum e-books and your school’s private teaching uploads.'}
          </p>
        </div>
        {canUpload && (
          <button
            onClick={() => setShowUpload(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg shadow-xs cursor-pointer whitespace-nowrap shrink-0"
          >
            <Upload className="w-4 h-4" />
            Upload School Resource
          </button>
        )}
      </div>

      {notice && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-900">{notice}</div>
      )}
      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">{error}</div>
      )}
      {data.school?.subscriptionPlan === 'Starter' && (scope === 'ALL' || scope === 'Central') && (
        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span>
            <strong className="font-semibold">Starter Plan active:</strong> Central NERDC e-book curriculum packs unlock automatically when you upgrade to Professional (₦35,000/mo) or Enterprise in Settings → Billing &amp; Plans.
          </span>
          <span className="font-mono text-amber-800 shrink-0">School Uploads Active</span>
        </div>
      )}

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 lg:gap-4 bg-white p-4 border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-nowrap items-center gap-1 p-1 bg-slate-100 rounded-lg max-w-full w-fit overflow-x-auto">
          {([
            'ALL',
            ...(myAssignedClassIds.size > 0 ? (['Assigned'] as const) : []),
            'Central',
            'School',
            'Bookmarked',
            ...(canUpload ? (['Archived'] as const) : []),
          ] as const).map((sc) => (
            <button
              key={sc}
              onClick={() => setScope(sc)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors duration-100 whitespace-nowrap shrink-0 ${
                scope === sc ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              {sc === 'ALL'
                ? 'All Resources'
                : sc === 'Assigned'
                ? 'For My Classes'
                : sc === 'Central'
                ? 'Central Library'
                : sc === 'School'
                ? 'School Library'
                : sc === 'Bookmarked'
                ? 'Bookmarked'
                : 'Archived'}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full lg:w-auto lg:flex-1 lg:justify-end">
          <div className="relative w-full sm:flex-1 sm:max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, subject, class..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full sm:w-auto px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
          >
            <option value="ALL">All Levels</option>
            <option value="Nursery">Nursery</option>
            <option value="Primary">Primary</option>
            <option value="Junior Secondary">Junior Secondary</option>
            <option value="Senior Secondary">Senior Secondary</option>
          </select>
        </div>
      </div>

      {recentIds.length > 0 && (
        <div className="text-xs text-slate-600 flex flex-wrap items-center gap-3 px-1">
          <span className="font-semibold text-slate-800">Recently Read:</span>
          {recentIds
            .map((id) => books.find((b) => b.id === id))
            .filter((b): b is EBook => Boolean(b))
            .slice(0, 3)
            .map((b) => (
              <button
                key={b.id}
                onClick={() => handleOpenReader(b)}
                className="font-medium text-[#0F4C46] underline underline-offset-2 hover:text-[#0B3B36] cursor-pointer"
              >
                {b.title}
              </button>
            ))}
        </div>
      )}

      {filteredBooks.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <BookOpen className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-800">No learning resources match this view</p>
          <p className="text-xs text-slate-500 mt-1">
            Clear filters or upload a new resource for your school.
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredBooks.map((book) => {
            const isSaved = bookmarkedIds.includes(book.id);
            const assignedClassNames = (book.recommendedClassIds ?? [])
              .map((cid) => classes.find((c) => c.id === cid)?.name)
              .filter(Boolean);
            return (
              <div
                key={book.id}
                className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-slate-300 transition-colors"
              >
                <div>
                  <div className="h-44 bg-slate-100 border-b border-slate-200 overflow-hidden relative">
                    {book.coverUrl ? (
                      <img
                        src={book.coverUrl}
                        alt={book.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-100"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-slate-900 to-[#0F4C46] p-5 flex flex-col justify-end text-white">
                        <p className="text-xs text-teal-200 font-medium">{book.subject}</p>
                        <p className="text-base font-bold leading-snug line-clamp-2 mt-0.5">
                          {book.title}
                        </p>
                      </div>
                    )}
                    {book.flaggedCopyright && (
                      <span className="absolute top-2.5 right-2.5 px-2 py-0.5 text-[10px] font-bold bg-red-700 text-white rounded">
                        Flagged Review
                      </span>
                    )}
                  </div>
                  <div className="p-5 space-y-2">
                    <p className="text-xs font-medium text-[#0F4C46]">
                      {book.scope} · {book.subject} · {book.classLevel} · {book.resourceType}
                    </p>
                    <h3 className="text-base font-bold text-slate-950 leading-snug">{book.title}</h3>
                    <p className="text-xs text-slate-500">{book.author}</p>
                    <p className="text-xs text-slate-600 line-clamp-2 pt-1 leading-relaxed">
                      {book.summary}
                    </p>
                    {assignedClassNames.length > 0 && (
                      <p className="text-[11px] font-medium text-slate-700 bg-slate-100 px-2 py-1 rounded">
                        Recommended for: {assignedClassNames.join(', ')}
                      </p>
                    )}
                  </div>
                </div>

                <div className="px-4 py-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/50">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => handleOpenReader(book)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F4C46] hover:text-[#0B3B36] cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      Read
                    </button>
                    {book.downloadAllowed && (
                      <button
                        onClick={() => handleDownloadBook(book)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-950 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download
                      </button>
                    )}
                    {book.externalUrl && (
                      <a
                        href={book.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-950"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Link
                      </a>
                    )}
                  </div>
                  <div className="flex items-center gap-2.5">
                    {canUpload && (
                      <button
                        onClick={() => {
                          setManageBook(book);
                          setManageClasses(book.recommendedClassIds ?? []);
                          setManageDownloadAllowed(book.downloadAllowed);
                        }}
                        className="text-xs text-slate-600 hover:text-slate-950 cursor-pointer"
                      >
                        Assign
                      </button>
                    )}
                    {canUpload && book.scope === 'School' && (
                      <button
                        onClick={() => handleToggleArchive(book)}
                        className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
                        title={book.archived ? 'Restore' : 'Archive'}
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setFlagBook(book);
                        setFlagReason(book.flagReason || '');
                      }}
                      className="text-xs text-slate-400 hover:text-red-700 cursor-pointer"
                      title="Flag copyright/license concern"
                    >
                      <Flag className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleToggleBookmark(book.id)}
                      className={`inline-flex items-center gap-1 text-xs cursor-pointer ${
                        isSaved ? 'text-amber-700 font-semibold' : 'text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      {isSaved ? 'Saved' : 'Save'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Online E-Book Reader Modal */}
      {activeBook && (
        <div className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 modal-backdrop-fast">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full max-h-[92vh] sm:max-h-[88vh] flex flex-col overflow-hidden shadow-2xl modal-panel-fast">
            <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-start justify-between gap-3 bg-slate-50/60">
              <div>
                <p className="text-xs font-medium text-[#0F4C46]">
                  {activeBook.subject} · {activeBook.classLevel} · {activeBook.licenseInfo}
                </p>
                <h2 className="text-lg font-bold text-slate-950 mt-0.5">{activeBook.title}</h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {activeBook.downloadAllowed && (
                  <button
                    onClick={() => handleDownloadBook(activeBook)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#0F4C46] rounded-lg hover:bg-[#0B3B36] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </button>
                )}
                <button
                  onClick={() => setActiveBook(null)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-300 bg-white rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Close Reader
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-5">
              <div className="flex flex-wrap gap-2 border-b border-slate-100 pb-4">
                {activeBook.chapters.map((ch, idx) => (
                  <button
                    key={idx}
                    onClick={() => setChapterIdx(idx)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
                      chapterIdx === idx
                        ? 'bg-[#0F4C46] text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {ch.title}
                  </button>
                ))}
              </div>
              <div className="max-w-prose text-slate-800 leading-relaxed space-y-3">
                <h3 className="text-lg font-bold text-slate-950">
                  {activeBook.chapters[chapterIdx]?.title}
                </h3>
                <p className="text-sm leading-7 text-slate-700">
                  {activeBook.chapters[chapterIdx]?.content}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Upload Resource Modal */}
      {showUpload && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 modal-backdrop-fast">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-5 sm:p-6 max-h-[92vh] overflow-y-auto shadow-xl modal-panel-fast">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-950">Upload School Resource</h2>
              <button
                onClick={() => setShowUpload(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleUploadSubmit} className="space-y-3.5">
              <input
                required
                value={uploadForm.title}
                onChange={(e) => setUploadForm({ ...uploadForm, title: e.target.value })}
                placeholder="Book / Resource Title"
                className={inputClass}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  value={uploadForm.author}
                  onChange={(e) => setUploadForm({ ...uploadForm, author: e.target.value })}
                  placeholder="Author / Department"
                  className={inputClass}
                />
                <select
                  value={uploadForm.category}
                  onChange={(e) =>
                    setUploadForm({ ...uploadForm, category: e.target.value as EBook['category'] })
                  }
                  className={inputClass}
                >
                  <option>Nursery</option>
                  <option>Primary</option>
                  <option>Junior Secondary</option>
                  <option>Senior Secondary</option>
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  required
                  value={uploadForm.subject}
                  onChange={(e) => setUploadForm({ ...uploadForm, subject: e.target.value })}
                  placeholder="Subject"
                  className={inputClass}
                />
                <input
                  required
                  value={uploadForm.classLevel}
                  onChange={(e) => setUploadForm({ ...uploadForm, classLevel: e.target.value })}
                  placeholder="Class Level (e.g. SSS 1)"
                  className={inputClass}
                />
                <select
                  value={uploadForm.resourceType}
                  onChange={(e) =>
                    setUploadForm({ ...uploadForm, resourceType: e.target.value as EBook['resourceType'] })
                  }
                  className={inputClass}
                >
                  <option value="PDF">PDF</option>
                  <option value="EPUB">EPUB</option>
                  <option value="External Link">External Link</option>
                </select>
              </div>
              <input
                value={uploadForm.externalUrl}
                onChange={(e) => setUploadForm({ ...uploadForm, externalUrl: e.target.value })}
                placeholder="External URL (optional https://...)"
                className={inputClass}
              />
              <input
                required
                value={uploadForm.licenseInfo}
                onChange={(e) => setUploadForm({ ...uploadForm, licenseInfo: e.target.value })}
                placeholder="Ownership / License Statement"
                className={inputClass}
              />
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                <p className="text-xs font-semibold text-slate-700">Recommend to Specific Classes</p>
                <div className="flex flex-wrap gap-2">
                  {classes.map((c) => {
                    const checked = uploadForm.recommendedClassIds.includes(c.id);
                    return (
                      <label key={c.id} className="inline-flex items-center gap-1.5 text-xs text-slate-700">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...uploadForm.recommendedClassIds, c.id]
                              : uploadForm.recommendedClassIds.filter((id) => id !== c.id);
                            setUploadForm({ ...uploadForm, recommendedClassIds: next });
                          }}
                        />
                        {c.name}
                      </label>
                    );
                  })}
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={uploadForm.downloadAllowed}
                  onChange={(e) => setUploadForm({ ...uploadForm, downloadAllowed: e.target.checked })}
                />
                Allow staff & teachers to download offline copy
              </label>
              <textarea
                required
                rows={3}
                value={uploadForm.content}
                onChange={(e) => setUploadForm({ ...uploadForm, content: e.target.value })}
                placeholder="Study notes or chapter excerpt for online reading..."
                className={inputClass}
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowUpload(false)}
                  className="px-4 py-2 text-sm text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer"
                >
                  Publish to School Library
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {manageBook && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 modal-backdrop-fast">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-xl modal-panel-fast">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-950">Assign Classes · {manageBook.title}</h2>
              <button onClick={() => setManageBook(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveManage} className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                {classes.map((c) => (
                  <label key={c.id} className="flex items-center gap-2 text-xs text-slate-700 p-2 border border-slate-200 rounded-lg">
                    <input
                      type="checkbox"
                      checked={manageClasses.includes(c.id)}
                      onChange={(e) =>
                        setManageClasses(
                          e.target.checked
                            ? [...manageClasses, c.id]
                            : manageClasses.filter((id) => id !== c.id)
                        )
                      }
                    />
                    {c.name}
                  </label>
                ))}
              </div>
              {manageBook.scope === 'School' && (
                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={manageDownloadAllowed}
                    onChange={(e) => setManageDownloadAllowed(e.target.checked)}
                  />
                  Allow offline download
                </label>
              )}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setManageBook(null)} className="px-4 py-2 text-sm text-slate-600 cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer">
                  Save Assignments
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {flagBook && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 modal-backdrop-fast">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-xl modal-panel-fast">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-950">Report Copyright or License Issue</h2>
              <button onClick={() => setFlagBook(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleFlagSubmit} className="space-y-3">
              <textarea
                required
                minLength={5}
                rows={3}
                value={flagReason}
                onChange={(e) => setFlagReason(e.target.value)}
                placeholder="Describe licensing or copyright concern..."
                className={inputClass}
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setFlagBook(null)} className="px-4 py-2 text-sm text-slate-600 cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg cursor-pointer">
                  Submit Audit Flag
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

interface AttendanceViewProps {
  token: string;
  data: WorkspaceData;
  onRefresh: () => Promise<void>;
}

export const AttendanceView: React.FC<AttendanceViewProps> = ({ token, data, onRefresh }) => {
  const classes = useMemo(
    () => sortSchoolClasses((data.classes ?? []).filter((c) => !c.archived)),
    [data.classes]
  );
  const students = data.students ?? [];
  const staff = data.staff ?? [];
  const studentAttendance = data.studentAttendance ?? [];
  const staffAttendance = data.staffAttendance ?? [];
  const currentSession = (data.sessions ?? []).find((s) => s.isCurrent);
  const currentTerm = (data.terms ?? []).find((t) => t.isCurrent);
  const canManageStaff = canUser(data.user, 'staff:manage');
  const minAttendancePct = data.school?.promotionMinAttendancePct ?? 75;

  const [tab, setTab] = useState<'students' | 'summary' | 'staff'>('students');
  const [selectedClassId, setSelectedClassId] = useState(classes[0]?.id || '');
  const [selectedArm, setSelectedArm] = useState(classes[0]?.arms[0] || 'A');
  const [date, setDate] = useState('2026-12-07');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [localStatuses, setLocalStatuses] = useState<Record<string, AttendanceStatus>>({});
  const [localNotes, setLocalNotes] = useState<Record<string, string>>({});

  useEffect(() => {
    if (classes.length === 0) return;
    const valid = classes.find((c) => c.id === selectedClassId);
    if (!valid) {
      setSelectedClassId(classes[0].id);
      setSelectedArm(classes[0].arms[0] || 'A');
    } else if (!valid.arms.includes(selectedArm)) {
      const nextArm = valid.arms[0] || 'A';
      if (selectedArm !== nextArm) {
        setSelectedArm(nextArm);
      }
    }
  }, [classes, selectedClassId, selectedArm]);

  const classStudents = useMemo(
    () =>
      students.filter(
        (s) => s.classId === selectedClassId && s.arm === selectedArm && s.status === 'Active'
      ),
    [students, selectedClassId, selectedArm]
  );

  const getStudentStatus = (studentId: string): AttendanceStatus => {
    if (localStatuses[studentId]) return localStatuses[studentId];
    const rec = studentAttendance.find((a) => a.studentId === studentId && a.date === date);
    return rec?.status || 'Present';
  };

  const getStudentNote = (studentId: string): string => {
    if (localNotes[studentId] !== undefined) return localNotes[studentId];
    return studentAttendance.find((a) => a.studentId === studentId && a.date === date)?.note || '';
  };

  const statusCounts = useMemo(() => {
    const counts: Record<AttendanceStatus, number> = {
      Present: 0,
      Absent: 0,
      Late: 0,
      Excused: 0,
    };
    for (const s of classStudents) {
      counts[getStudentStatus(s.id)] += 1;
    }
    return counts;
  }, [classStudents, localStatuses, studentAttendance, date]);

  const termlySummary = useMemo(() => {
    return classStudents.map((stu) => {
      const recs = studentAttendance.filter(
        (a) => a.studentId === stu.id && (!currentTerm || !a.termId || a.termId === currentTerm.id)
      );
      const present = recs.filter((r) => r.status === 'Present').length;
      const late = recs.filter((r) => r.status === 'Late').length;
      const excused = recs.filter((r) => r.status === 'Excused').length;
      const absent = recs.filter((r) => r.status === 'Absent').length;
      const total = recs.length;
      const pct = total > 0 ? Math.round(((present + late) / total) * 100) : 100;
      return { stu, present, late, excused, absent, total, pct };
    });
  }, [classStudents, studentAttendance, currentTerm]);

  const handleMarkAllPresent = () => {
    const next: Record<string, AttendanceStatus> = { ...localStatuses };
    for (const stu of classStudents) next[stu.id] = 'Present';
    setLocalStatuses(next);
  };

  const handleSaveStudentAttendance = async () => {
    setError(null);
    setNotice(null);
    if (!selectedClassId || classStudents.length === 0) {
      setError('No active students found in this class arm to record attendance.');
      return;
    }
    try {
      await apiRequest('/api/attendance/students', {
        method: 'POST',
        token,
        body: {
          classId: selectedClassId,
          arm: selectedArm,
          date,
          sessionId: currentSession?.id || '',
          termId: currentTerm?.id || '',
          entries: classStudents.map((s) => ({
            studentId: s.id,
            status: getStudentStatus(s.id),
            note: getStudentNote(s.id) || undefined,
          })),
        },
      });
      setNotice(`Saved attendance register for ${classStudents.length} students on ${formatShortDate(date)}.`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save student attendance.');
    }
  };

  const handleSaveStaffAttendance = async () => {
    setError(null);
    setNotice(null);
    try {
      await apiRequest('/api/attendance/staff', {
        method: 'POST',
        token,
        body: {
          date,
          entries: staff.map((st) => ({
            staffId: st.id,
            status:
              localStatuses[`stf_${st.id}`] ||
              staffAttendance.find((a) => a.staffId === st.id && a.date === date)?.status ||
              'Present',
            checkInTime: '07:45',
          })),
        },
      });
      setNotice(`Staff attendance recorded for ${formatShortDate(date)}.`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save staff attendance.');
    }
  };

  const exportAttendanceCsv = () => {
    const clsName = classes.find((c) => c.id === selectedClassId)?.name || 'Class';
    const lines = ['Admission No,Student Name,Present,Late,Excused,Absent,Recorded Days,Attendance %'];
    for (const row of termlySummary) {
      lines.push(`${row.stu.admissionNo},"${row.stu.fullName}",${row.present},${row.late},${row.excused},${row.absent},${row.total},${row.pct}%`);
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${clsName}-${selectedArm}-attendance-summary.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-950">Attendance Registers</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Daily student roll calls feed terminal report cards and promotion thresholds ({minAttendancePct}% min).
          </p>
        </div>
        <input
          type="date"
          value={date}
          onChange={(e) => {
            setDate(e.target.value);
            setLocalStatuses({});
            setLocalNotes({});
          }}
          className="w-full sm:w-auto px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
        />
      </div>

      {notice && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-900">
          {notice}
        </div>
      )}

      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
          {error}
        </div>
      )}

      <div className="flex flex-nowrap items-center gap-1 p-1 bg-slate-100 rounded-lg max-w-full w-fit overflow-x-auto">
        <button
          onClick={() => setTab('students')}
          className={`px-3.5 py-1.5 text-sm font-medium rounded-md cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
            tab === 'students' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
          }`}
        >
          Daily Student Register
        </button>
        <button
          onClick={() => setTab('summary')}
          className={`px-3.5 py-1.5 text-sm font-medium rounded-md cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
            tab === 'summary' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
          }`}
        >
          Termly Summary & Alerts
        </button>
        {canManageStaff && (
          <button
            onClick={() => setTab('staff')}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-md cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              tab === 'staff' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            Staff Attendance
          </button>
        )}
      </div>

      {tab === 'students' && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
              <select
                value={selectedClassId}
                onChange={(e) => {
                  const cls = classes.find((c) => c.id === e.target.value);
                  setSelectedClassId(e.target.value);
                  setSelectedArm(cls?.arms[0] || 'A');
                }}
                className="w-full sm:w-auto px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <select
                value={selectedArm}
                onChange={(e) => setSelectedArm(e.target.value)}
                className="w-full sm:w-auto px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {(classes.find((c) => c.id === selectedClassId)?.arms || ['A']).map((arm) => (
                  <option key={arm} value={arm}>Arm {arm}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3 w-full sm:w-auto">
              <div className="text-xs font-mono text-slate-600 flex items-center gap-3">
                <span className="text-emerald-700 font-semibold">Present: {statusCounts.Present}</span>
                <span className="text-red-700 font-semibold">Absent: {statusCounts.Absent}</span>
                <span className="text-amber-700 font-semibold">Late: {statusCounts.Late}</span>
              </div>
              <button
                type="button"
                onClick={handleMarkAllPresent}
                className="px-3 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Mark All Present
              </button>
              <button
                disabled={classStudents.length === 0}
                onClick={handleSaveStudentAttendance}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg shadow-xs cursor-pointer disabled:opacity-50"
              >
                <CalendarCheck2 className="w-4 h-4" />
                Save Roll Call
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {classStudents.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">No active students enrolled in this class arm.</p>
            ) : (
              classStudents.map((stu) => {
                const status = getStudentStatus(stu.id);
                return (
                  <div key={stu.id} className="py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="min-w-[200px]">
                      <p className="text-sm font-semibold text-slate-950">{stu.fullName}</p>
                      <p className="text-xs font-mono text-slate-500">{stu.admissionNo}</p>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 lg:justify-end">
                      <input
                        value={getStudentNote(stu.id)}
                        onChange={(e) => setLocalNotes({ ...localNotes, [stu.id]: e.target.value })}
                        placeholder="Optional note (e.g. Clinic / Excused)"
                        className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 sm:w-52"
                      />
                      <div className="grid grid-cols-4 sm:inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-full sm:w-fit">
                        {(['Present', 'Absent', 'Late', 'Excused'] as AttendanceStatus[]).map((st) => (
                          <button
                            key={st}
                            onClick={() => setLocalStatuses({ ...localStatuses, [stu.id]: st })}
                            className={`px-2 sm:px-3 py-1.5 sm:py-1 text-xs font-semibold rounded-md cursor-pointer transition-colors text-center ${
                              status === st
                                ? st === 'Absent'
                                  ? 'bg-red-700 text-white'
                                  : st === 'Late'
                                  ? 'bg-amber-600 text-white'
                                  : 'bg-[#0F4C46] text-white'
                                : 'text-slate-600 hover:text-slate-950'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {tab === 'summary' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <select
                value={selectedClassId}
                onChange={(e) => {
                  const cls = classes.find((c) => c.id === e.target.value);
                  setSelectedClassId(e.target.value);
                  setSelectedArm(cls?.arms[0] || 'A');
                }}
                className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              >
                {classes.map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
              </select>
              <select
                value={selectedArm}
                onChange={(e) => setSelectedArm(e.target.value)}
                className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              >
                {(classes.find((c) => c.id === selectedClassId)?.arms || ['A']).map((arm) => (
                  <option key={arm} value={arm}>Arm {arm}</option>
                ))}
              </select>
            </div>
            <button
              onClick={exportAttendanceCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0F4C46] rounded-lg hover:bg-[#0B3B36] cursor-pointer w-fit"
            >
              <Download className="w-3.5 h-3.5" />
              Export Term Summary CSV
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[660px] text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4 text-right">Present</th>
                  <th className="py-3 px-4 text-right">Late</th>
                  <th className="py-3 px-4 text-right">Excused</th>
                  <th className="py-3 px-4 text-right">Absent</th>
                  <th className="py-3 px-4 text-right">Attendance %</th>
                  <th className="py-3 px-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {termlySummary.map((r) => (
                  <tr key={r.stu.id} className="hover:bg-slate-50/75">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-950">{r.stu.fullName}</p>
                      <p className="text-xs font-mono text-slate-500">{r.stu.admissionNo}</p>
                    </td>
                    <td className="py-3 px-4 text-right font-mono">{r.present}</td>
                    <td className="py-3 px-4 text-right font-mono">{r.late}</td>
                    <td className="py-3 px-4 text-right font-mono">{r.excused}</td>
                    <td className="py-3 px-4 text-right font-mono text-red-700">{r.absent}</td>
                    <td className="py-3 px-4 text-right font-mono font-bold">{r.pct}%</td>
                    <td className="py-3 px-4 text-right text-xs font-semibold">
                      {r.pct < minAttendancePct ? (
                        <span className="text-red-700">Below {minAttendancePct}%</span>
                      ) : (
                        <span className="text-emerald-700">On Track</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'staff' && canManageStaff && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-950">Daily Staff Sign-In Register</h2>
            <button
              onClick={handleSaveStaffAttendance}
              className="w-full sm:w-auto px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg shadow-xs cursor-pointer"
            >
              Save Staff Attendance
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {staff.map((member) => {
              const status =
                localStatuses[`stf_${member.id}`] ||
                staffAttendance.find((a) => a.staffId === member.id && a.date === date)?.status ||
                'Present';
              return (
                <div key={member.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-950">{member.fullName}</p>
                    <p className="text-xs text-slate-500">
                      <span className="font-mono">{member.staffCode}</span> · {member.jobTitle}
                    </p>
                  </div>
                  <div className="grid grid-cols-4 sm:inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-full sm:w-fit">
                    {(['Present', 'Absent', 'Late', 'Excused'] as AttendanceStatus[]).map((st) => (
                      <button
                        key={st}
                        onClick={() =>
                          setLocalStatuses({ ...localStatuses, [`stf_${member.id}`]: st })
                        }
                        className={`px-2 sm:px-3 py-1.5 sm:py-1 text-xs font-semibold rounded-md cursor-pointer transition-colors text-center ${
                          status === st
                            ? st === 'Absent'
                              ? 'bg-red-700 text-white'
                              : st === 'Late'
                              ? 'bg-amber-600 text-white'
                              : 'bg-[#0F4C46] text-white'
                            : 'text-slate-600 hover:text-slate-950'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export const AnalyticsAndAuditView: React.FC<{ data: WorkspaceData }> = ({ data }) => {
  const students = data.students ?? [];
  const classes = (data.classes ?? []).filter((c) => !c.archived);
  const subjects = (data.subjects ?? []).filter((s) => !s.archived);
  const assignments = data.teacherAssignments ?? [];
  const staff = data.staff ?? [];
  const terms = data.terms ?? [];
  const currentTerm = terms.find((t) => t.isCurrent) || terms[0];
  const submissions = data.scoreSubmissions ?? [];
  const reportCards = data.reportCards ?? [];
  const invoices = data.invoices ?? [];
  const logs = data.auditLogs ?? [];

  const minAvg = data.school?.promotionMinAverage ?? 50;
  const minAtt = data.school?.promotionMinAttendancePct ?? 75;

  const [classFilter, setClassFilter] = useState('ALL');
  const [termFilter, setTermFilter] = useState(currentTerm?.id || 'ALL');
  const [auditQuery, setAuditQuery] = useState('');
  const [auditAction, setAuditAction] = useState('ALL');

  const scopedReports = useMemo(
    () =>
      reportCards.filter(
        (r) =>
          (classFilter === 'ALL' || r.classId === classFilter) &&
          (termFilter === 'ALL' || r.termId === termFilter)
      ),
    [reportCards, classFilter, termFilter]
  );

  const scopedSubmissions = useMemo(
    () =>
      submissions.filter(
        (s) =>
          (classFilter === 'ALL' || s.classId === classFilter) &&
          (termFilter === 'ALL' || s.termId === termFilter)
      ),
    [submissions, classFilter, termFilter]
  );

  const subjectAverages = useMemo(() => {
    const map = new Map<string, { name: string; total: number; count: number }>();
    for (const card of scopedReports) {
      for (const subj of card.subjects) {
        const entry = map.get(subj.subjectId) || { name: subj.subjectName, total: 0, count: 0 };
        entry.total += subj.total;
        entry.count += 1;
        map.set(subj.subjectId, entry);
      }
    }
    if (map.size === 0) {
      for (const sub of scopedSubmissions) {
        const name = subjects.find((x) => x.id === sub.subjectId)?.name || sub.subjectId;
        const entry = map.get(sub.subjectId) || { name, total: 0, count: 0 };
        for (const r of sub.rows) {
          entry.total += r.total;
          entry.count += 1;
        }
        map.set(sub.subjectId, entry);
      }
    }
    return Array.from(map.values())
      .map((x) => ({
        name: x.name,
        average: x.count > 0 ? Math.round((x.total / x.count) * 10) / 10 : 0,
        entries: x.count,
      }))
      .sort((a, b) => b.average - a.average);
  }, [scopedReports, scopedSubmissions, subjects]);

  const missingAssignments = useMemo(() => {
    const activeTermId = termFilter === 'ALL' ? currentTerm?.id : termFilter;
    return assignments.filter((a) => {
      if (classFilter !== 'ALL' && a.classId !== classFilter) return false;
      const sub = submissions.find(
        (s) => s.termId === activeTermId && s.classId === a.classId && s.arm === a.arm && s.subjectId === a.subjectId
      );
      return !sub || sub.status === 'Draft' || sub.status === 'Returned';
    });
  }, [assignments, submissions, classFilter, termFilter, currentTerm]);

  const promotionStats = useMemo(() => {
    let eligible = 0;
    let flagged = 0;
    for (const rc of scopedReports) {
      const attPct = rc.attendanceTotalDays > 0 ? Math.round((rc.attendanceDaysPresent / rc.attendanceTotalDays) * 100) : 100;
      if (rc.overallAverage >= minAvg && attPct >= minAtt) eligible += 1;
      else flagged += 1;
    }
    return { eligible, flagged, total: scopedReports.length };
  }, [scopedReports, minAvg, minAtt]);

  const filteredLogs = useMemo(() => {
    const q = auditQuery.trim().toLowerCase();
    return logs.filter((l) => {
      if (auditAction !== 'ALL' && l.action !== auditAction) return false;
      if (
        q &&
        !l.actorName.toLowerCase().includes(q) &&
        !l.action.toLowerCase().includes(q) &&
        !(l.afterSummary || '').toLowerCase().includes(q) &&
        !(l.reason || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [logs, auditQuery, auditAction]);

  const distinctActions = useMemo(() => Array.from(new Set(logs.map((l) => l.action))).sort(), [logs]);
  const totalDue = invoices.reduce((s, i) => s + i.totalDueNgn, 0);
  const totalPaid = invoices.reduce((s, i) => s + i.amountPaidNgn, 0);
  const collectionPct = totalDue > 0 ? Math.round((totalPaid / totalDue) * 100) : 0;

  const exportAnalyticsCsv = () => {
    const lines = ['Section,Item,Metric,Value'];
    for (const sa of subjectAverages) {
      lines.push(`Subject Performance,"${sa.name}",Mean Score,${sa.average}%`);
    }
    lines.push(`Promotion Readiness,Eligible (>=${minAvg}% & >=${minAtt}% att),Count,${promotionStats.eligible}`);
    lines.push(`Promotion Readiness,Needs Review,Count,${promotionStats.flagged}`);
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${data.school?.code || 'school'}-academic-analytics.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-950">Academic, Administrative & Audit Reports</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Real-time subject averages, teacher submission tracking, promotion readiness, and audit trails across {data.school?.name}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select value={termFilter} onChange={(e) => setTermFilter(e.target.value)} className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white">
            <option value="ALL">All Terms</option>
            {terms.map((t) => (<option key={t.id} value={t.id}>{t.name}</option>))}
          </select>
          <select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white">
            <option value="ALL">All Classes</option>
            {classes.map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
          </select>
          <button
            onClick={exportAnalyticsCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F4C46] rounded-lg hover:bg-[#0B3B36] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Analytics CSV
          </button>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <p className="text-xs font-semibold text-slate-500">Class Population Breakdown</p>
          <div className="mt-4 space-y-3 text-sm">
            {classes.map((c) => {
              const count = students.filter((s) => s.classId === c.id && s.status === 'Active').length;
              const pct = c.capacity > 0 ? Math.min(100, Math.round((count / c.capacity) * 100)) : 0;
              return (
                <div key={c.id} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-700">{c.name}</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-950">{count} / {c.capacity}</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div style={{ width: `${pct}%` }} className="h-full bg-[#0F4C46] rounded-full" />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <p className="text-xs font-semibold text-slate-500">Academic & Promotion Readiness</p>
          <div className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-700">Approved Score Sheets</span>
              <span className="font-mono font-semibold text-slate-950">
                {scopedSubmissions.filter((s) => s.status === 'Approved').length} / {scopedSubmissions.length}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-700">Returned for Correction</span>
              <span className="font-mono font-semibold text-red-700">
                {scopedSubmissions.filter((s) => s.status === 'Returned').length}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-700">Published Report Cards</span>
              <span className="font-mono font-semibold text-emerald-700">
                {scopedReports.filter((r) => r.status === 'Published').length}
              </span>
            </div>
            <div className="pt-2 border-t border-slate-100 flex justify-between">
              <span className="text-slate-700">Promotion Eligible ({minAvg}% / {minAtt}%)</span>
              <span className="font-mono font-bold text-[#0F4C46]">{promotionStats.eligible} / {promotionStats.total}</span>
            </div>
          </div>
        </div>

        {canUser(data.user, 'finance:read') && (
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <p className="text-xs font-semibold text-slate-500">Fee Collection Efficiency</p>
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-700">Total Billed</span>
                <span className="font-mono font-semibold text-slate-950">{formatNgn(totalDue)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-700">Collected</span>
                <span className="font-mono font-semibold text-emerald-700">{formatNgn(totalPaid)}</span>
              </div>
              <div className="space-y-1.5 pt-1">
                <div className="flex justify-between">
                  <span className="text-slate-700">Collection Rate</span>
                  <span className="font-mono font-bold text-[#0F4C46]">{collectionPct}%</span>
                </div>
                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div style={{ width: `${collectionPct}%` }} className="h-full bg-[#0F4C46] rounded-full" />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <h2 className="text-sm font-bold text-slate-950 mb-4">Subject Performance Averages</h2>
          {subjectAverages.length === 0 ? (
            <p className="text-xs text-slate-500">No scored subjects available for the selected filter.</p>
          ) : (
            <div className="space-y-3">
              {subjectAverages.map((sa) => (
                <div key={sa.name} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-800">{sa.name}</span>
                    <span className="font-mono font-semibold text-slate-950">{sa.average}% ({sa.entries} entries)</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div style={{ width: `${Math.min(100, sa.average)}%` }} className="h-full bg-[#0F4C46] rounded-full" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <h2 className="text-sm font-bold text-slate-950 mb-4">Pending / Returned Score Sheets ({missingAssignments.length})</h2>
          {missingAssignments.length === 0 ? (
            <p className="text-xs text-emerald-700 font-medium">All allocated class subjects have submitted or approved scores.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs max-h-64 overflow-y-auto">
              {missingAssignments.map((a) => {
                const cls = classes.find((c) => c.id === a.classId)?.name || a.classId;
                const subj = subjects.find((s) => s.id === a.subjectId)?.name || a.subjectId;
                const teacher = staff.find((st) => st.id === a.teacherId)?.fullName || a.teacherId;
                return (
                  <div key={a.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-950">{cls} {a.arm} · {subj}</p>
                      <p className="text-slate-500">Assigned: {teacher}</p>
                    </div>
                    <span className="font-semibold text-amber-700">Pending</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {canUser(data.user, 'audit:read') && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-950">Sensitive Action Audit Trail</h2>
              <p className="text-xs text-slate-500">{filteredLogs.length} matching events</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={auditQuery}
                  onChange={(e) => setAuditQuery(e.target.value)}
                  placeholder="Search actor, action, reason..."
                  className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                />
              </div>
              <select
                value={auditAction}
                onChange={(e) => setAuditAction(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="ALL">All Actions</option>
                {distinctActions.map((act) => (<option key={act} value={act}>{act}</option>))}
              </select>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-2.5 px-4">Timestamp</th>
                  <th className="py-2.5 px-4">Actor</th>
                  <th className="py-2.5 px-4">Action</th>
                  <th className="py-2.5 px-4">Details & Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/75 transition-colors">
                    <td className="py-2.5 px-4 text-xs font-mono text-slate-500 whitespace-nowrap">{formatShortDate(log.timestamp)}</td>
                    <td className="py-2.5 px-4 text-xs">
                      <span className="font-semibold text-slate-950">{log.actorName}</span> · <span className="text-slate-500">{log.actorRole}</span>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-800">{log.action}</td>
                    <td className="py-2.5 px-4 text-xs text-slate-600">{log.reason ? `${log.reason} · ` : ''}{log.afterSummary || log.targetId}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export const NotificationsView: React.FC<{
  token: string;
  data: WorkspaceData;
  onRefresh: () => Promise<void>;
}> = ({ token, data, onRefresh }) => {
  const notifications = data.notifications ?? [];
  const canAnnounce = data.user.role === 'principal' || data.user.role === 'school_admin';
  const [showNew, setShowNew] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: '',
    message: '',
    category: 'Administration',
    channel: 'In-App',
  });

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/notifications', { method: 'POST', token, body: form });
      setShowNew(false);
      setForm({ title: '', message: '', category: 'Administration', channel: 'In-App' });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to post announcement.');
    }
  };

  const markRead = async (id: string) => {
    setError(null);
    try {
      await apiRequest(`/api/notifications/${id}/read`, { method: 'POST', token });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to mark notification as read.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-950">Notifications & Announcements</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Operational alerts and official notices for staff and management.
          </p>
        </div>
        {canAnnounce && (
          <button
            onClick={() => setShowNew(true)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg shadow-xs cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            Post Announcement
          </button>
        )}
      </div>

      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
          {error}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        {notifications.map((n) => {
          const isRead = n.readByUserIds.includes(data.user.id);
          return (
            <div key={n.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4">
              <div className="space-y-1">
                <p className="text-xs text-slate-500">
                  {n.category} · {n.channel} · {formatShortDate(n.createdAt)}
                </p>
                <p className="text-sm font-bold text-slate-950 flex items-center gap-2">
                  <Bell className="w-3.5 h-3.5 text-[#0F4C46] shrink-0" />
                  <span>
                    {n.title}
                    {!isRead && <span className="text-xs font-semibold text-[#0F4C46]"> · Unread</span>}
                  </span>
                </p>
                <p className="text-sm text-slate-600 leading-relaxed">{n.message}</p>
              </div>
              {!isRead && (
                <button
                  onClick={() => markRead(n.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer shrink-0 w-fit"
                >
                  <Check className="w-3 h-3" /> Mark Read
                </button>
              )}
            </div>
          );
        })}
      </div>

      {showNew && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 modal-backdrop-fast">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 sm:p-6 max-h-[92vh] overflow-y-auto shadow-xl modal-panel-fast">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-950">Post School Announcement</h2>
              <button
                onClick={() => setShowNew(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handlePublish} className="space-y-3.5">
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Announcement Title"
                className={inputClass}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className={inputClass}
                >
                  <option>Administration</option>
                  <option>Academic</option>
                  <option>Finance</option>
                </select>
                <select
                  value={form.channel}
                  onChange={(e) => setForm({ ...form, channel: e.target.value })}
                  className={inputClass}
                >
                  <option>In-App</option>
                  <option>Email</option>
                  <option>SMS</option>
                </select>
              </div>
              <textarea
                required
                rows={4}
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                placeholder="Write announcement message..."
                className={inputClass}
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNew(false)}
                  className="px-4 py-2 text-sm text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer"
                >
                  Publish
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export const SettingsView: React.FC<{
  token: string;
  data: WorkspaceData;
  onRefresh: () => Promise<void>;
}> = ({ token, data, onRefresh }) => {
  const school = data.school!;
  const canManageSettings = canUser(data.user, 'settings:manage');
  const supportRequests = data.supportRequests ?? [];
  const subscriptionPayments = data.subscriptionPayments ?? [];

  const [tab, setTab] = useState<'profile' | 'template' | 'billing' | 'support' | 'security'>(
    canManageSettings ? 'profile' : 'security'
  );

  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan>(school.subscriptionPlan);
  const [billingCycle, setBillingCycle] = useState<'Monthly' | 'Annual'>(school.billingCycle || 'Monthly');
  const [payGateway, setPayGateway] = useState<'Paystack' | 'Flutterwave' | 'Bank Transfer'>('Paystack');
  const [customAmountNgn, setCustomAmountNgn] = useState<string>(
    String(school.monthlyPriceNgn >= 50000 ? school.monthlyPriceNgn : 85000)
  );
  const [customAgreementRef, setCustomAgreementRef] = useState<string>(school.customAgreementRef || '');
  const [payingPlan, setPayingPlan] = useState(false);
  const [activeSubReceipt, setActiveSubReceipt] = useState<SubscriptionPayment | null>(null);

  const [form, setForm] = useState({
    name: school.name,
    phone: school.phone,
    address: school.address,
    motto: school.motto,
    website: school.website || '',
    logoUrl: school.logoUrl || '',
    reportFooterNote: school.reportFooterNote,
  });

  const [incomeCats, setIncomeCats] = useState<string[]>(
    school.incomeCategories ?? ['Tuition & School Fees', 'Admission Fees', 'Uniform Sales', 'Other School Income']
  );
  const [newIncCat, setNewIncCat] = useState('');
  const [expenseCats, setExpenseCats] = useState<string[]>(
    school.expenseCategories ?? ['Staff Salaries', 'Electricity & Utilities', 'Maintenance', 'Learning Materials']
  );
  const [newExpCat, setNewExpCat] = useState('');

  const [template, setTemplate] = useState<Required<SchoolReportTemplate>>(() =>
    resolveReportTemplate(school.reportTemplate)
  );

  const [notifPrefs, setNotifPrefs] = useState(
    school.notificationPreferences ?? {
      emailEnabled: true,
      smsEnabled: true,
      inAppEnabled: true,
      academicEvents: true,
      financeEvents: true,
      adminEvents: true,
    }
  );

  const [supportForm, setSupportForm] = useState({ subject: '', priority: 'Normal' as 'Normal' | 'High', message: '' });
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [closureReason, setClosureReason] = useState('');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedPlanCatalog = SUBSCRIPTION_CATALOG[selectedPlan];
  const payableAmount =
    selectedPlan === 'Enterprise'
      ? Math.max(
          50000,
          Number(customAmountNgn) ||
            (billingCycle === 'Annual' ? selectedPlanCatalog.annualPriceNgn : selectedPlanCatalog.monthlyPriceNgn)
        )
      : billingCycle === 'Annual'
        ? selectedPlanCatalog.annualPriceNgn
        : selectedPlanCatalog.monthlyPriceNgn;

  const handleCheckoutSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    setPayingPlan(true);
    setSavedMsg(null);
    setErrorMsg(null);
    try {
      const res = await apiRequest<{ school: typeof school; subscriptionPayment: SubscriptionPayment }>(
        '/api/school/subscription/checkout',
        {
          method: 'POST',
          token,
          body: {
            plan: selectedPlan,
            billingCycle,
            gateway: payGateway,
            customAmountNgn: selectedPlan === 'Enterprise' ? payableAmount : undefined,
            customAgreementRef: selectedPlan === 'Enterprise' ? customAgreementRef : undefined,
          },
        }
      );
      setActiveSubReceipt(res.subscriptionPayment);
      setSavedMsg(
        `${selectedPlan} Plan (${billingCycle}) activated via ${payGateway}. Receipt ${res.subscriptionPayment.receiptNo} issued.`
      );
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Subscription checkout failed.');
    } finally {
      setPayingPlan(false);
    }
  };

  const handleLogoUpload = (file: File | null) => {
    if (!file) return;
    if (file.size > 250 * 1024) {
      setErrorMsg('School logo upload must be under 250KB (PNG/JPEG).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setForm({ ...form, logoUrl: reader.result });
    };
    reader.readAsDataURL(file);
  };

  const handleSaveSchoolSettings = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSavedMsg(null);
    setErrorMsg(null);
    try {
      await apiRequest('/api/school/settings', {
        method: 'PATCH',
        token,
        body: {
          ...form,
          reportTemplate: template,
          notificationPreferences: notifPrefs,
          incomeCategories: incomeCats,
          expenseCategories: expenseCats,
        },
      });
      setSavedMsg('Workspace settings and preferences saved.');
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save school settings.');
    }
  };

  const handleSubmitSupport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg(null);
    setErrorMsg(null);
    try {
      await apiRequest('/api/support', { method: 'POST', token, body: supportForm });
      setSupportForm({ subject: '', priority: 'Normal', message: '' });
      setSavedMsg('Support request submitted to the SchoolHub platform desk.');
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit support ticket.');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg(null);
    setErrorMsg(null);
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setErrorMsg('New password and confirmation do not match.');
      return;
    }
    try {
      await apiRequest('/api/auth/change-password', {
        method: 'POST',
        token,
        body: { currentPassword: pwForm.currentPassword, newPassword: pwForm.newPassword },
      });
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setSavedMsg('Your account password has been updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Password change failed.');
    }
  };

  const handleToggleMfa = async () => {
    setSavedMsg(null);
    setErrorMsg(null);
    try {
      await apiRequest('/api/auth/mfa', { method: 'PATCH', token, body: { enabled: !data.user.mfaEnabled } });
      setSavedMsg(`Two-Step MFA is now ${!data.user.mfaEnabled ? 'enabled' : 'disabled'} on your account.`);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update MFA setting.');
    }
  };

  const handleDownloadArchive = async () => {
    setErrorMsg(null);
    setSavedMsg(null);
    try {
      const res = await fetch('/api/school/export-archive', { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error('Unable to export NDPA data archive.');
      const text = await res.text();
      const blob = new Blob([text], { type: 'application/json;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${school.code.toLowerCase()}-ndpa-archive.json`;
      a.click();
      URL.revokeObjectURL(url);
      setSavedMsg('Complete NDPA JSON tenant data archive downloaded and logged.');
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Archive download failed.');
    }
  };

  const [confirmClosure, setConfirmClosure] = useState(false);

  const handleClosureRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmClosure) {
      setConfirmClosure(true);
      return;
    }
    setErrorMsg(null);
    setSavedMsg(null);
    try {
      await apiRequest('/api/school/closure-request', { method: 'POST', token, body: { reason: closureReason } });
      setClosureReason('');
      setConfirmClosure(false);
      setSavedMsg('Controlled workspace closure & NDPA retention request submitted.');
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit closure request.');
    }
  };

  return (
    <div className="max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-950">Settings, Branding & Compliance</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Configure school identity, report templates, notifications, account MFA, support tickets, and NDPA compliance.
        </p>
      </div>

      {canManageSettings && (
        <div className="p-5 sm:p-6 bg-slate-950 text-white border border-slate-800 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
          <div>
            <p className="text-xs text-teal-300 font-semibold">Current Subscription</p>
            <p className="text-lg font-bold mt-1">
              {school.subscriptionPlan} Plan · {formatNgn(school.monthlyPriceNgn)} / month ({school.billingCycle || 'Monthly'})
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Renewal date: {formatShortDate(school.renewalDate)} · Status: {school.verificationStatus} · Tenant: {school.code}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setTab('billing')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C46] hover:bg-teal-700 rounded-lg cursor-pointer shrink-0 w-fit"
          >
            <CreditCard className="w-3.5 h-3.5" />
            Upgrade or Pay Plan
          </button>
        </div>
      )}

      {savedMsg && <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-900">{savedMsg}</div>}
      {errorMsg && <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">{errorMsg}</div>}

      <div className="flex flex-nowrap items-center gap-1 p-1 bg-slate-100 rounded-lg max-w-full w-fit overflow-x-auto">
        {canManageSettings && (
          <>
            <button
              onClick={() => setTab('profile')}
              className={`px-3.5 py-1.5 text-sm font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'profile' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              School Profile & Categories
            </button>
            <button
              onClick={() => setTab('template')}
              className={`px-3.5 py-1.5 text-sm font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'template' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              Report Card Designer
            </button>
            <button
              onClick={() => setTab('billing')}
              className={`px-3.5 py-1.5 text-sm font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'billing' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              Billing & Plans
            </button>
          </>
        )}
        <button
          onClick={() => setTab('support')}
          className={`px-3.5 py-1.5 text-sm font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
            tab === 'support' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
          }`}
        >
          Notifications & Support
        </button>
        <button
          onClick={() => setTab('security')}
          className={`px-3.5 py-1.5 text-sm font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
            tab === 'security' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
          }`}
        >
          Security & NDPA
        </button>
      </div>

      {tab === 'profile' && canManageSettings && (
        <form onSubmit={handleSaveSchoolSettings} className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-4 border-b border-slate-100">
            <div className="w-16 h-16 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
              {form.logoUrl ? (
                <img src={form.logoUrl} alt="School Logo" className="w-full h-full object-contain" />
              ) : (
                <span className="font-display font-bold text-slate-400 text-sm">{school.code}</span>
              )}
            </div>
            <div className="space-y-1.5 flex-1">
              <p className="text-xs font-semibold text-slate-700">Official School Logo (PNG/JPEG, max 250KB)</p>
              <div className="flex flex-wrap items-center gap-2">
                <input type="file" accept="image/png,image/jpeg" onChange={(e) => handleLogoUpload(e.target.files?.[0] || null)} className="text-xs text-slate-600" />
                {form.logoUrl && (
                  <button type="button" onClick={() => setForm({ ...form, logoUrl: '' })} className="text-xs text-red-700 hover:underline cursor-pointer">
                    Remove Logo
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">School Name</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
              <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
              <input required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">School Motto</label>
              <input value={form.motto} onChange={(e) => setForm({ ...form, motto: e.target.value })} className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Website URL</label>
              <input value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} placeholder="https://yourschool.edu.ng" className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Official Report Card Footer Note</label>
              <input value={form.reportFooterNote} onChange={(e) => setForm({ ...form, reportFooterNote: e.target.value })} className={inputClass} />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-6 pt-4 border-t border-slate-100">
            <div className="space-y-2.5">
              <p className="text-xs font-bold text-slate-900">Custom Income Categories</p>
              <div className="flex flex-wrap gap-1.5">
                {incomeCats.map((cat) => (
                  <span key={cat} className="inline-flex items-center gap-1 px-2.5 py-1 text-xs bg-slate-100 text-slate-800 rounded">
                    {cat}
                    {incomeCats.length > 1 && (
                      <button type="button" onClick={() => setIncomeCats(incomeCats.filter((c) => c !== cat))} className="text-slate-400 hover:text-red-700 cursor-pointer">
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input value={newIncCat} onChange={(e) => setNewIncCat(e.target.value)} placeholder="Add category (e.g. PTA Levy)" className={inputClass} />
                <button
                  type="button"
                  onClick={() => {
                    if (newIncCat.trim() && !incomeCats.includes(newIncCat.trim())) {
                      setIncomeCats([...incomeCats, newIncCat.trim()]);
                      setNewIncCat('');
                    }
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
                >
                  Add
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-bold text-slate-900">Custom Expense Categories</p>
              <div className="flex flex-wrap gap-1.5">
                {expenseCats.map((cat) => (
                  <span key={cat} className="inline-flex items-center gap-1 px-2.5 py-1 text-xs bg-slate-100 text-slate-800 rounded">
                    {cat}
                    {expenseCats.length > 1 && (
                      <button type="button" onClick={() => setExpenseCats(expenseCats.filter((c) => c !== cat))} className="text-slate-400 hover:text-red-700 cursor-pointer">
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input value={newExpCat} onChange={(e) => setNewExpCat(e.target.value)} placeholder="Add category (e.g. Diesel)" className={inputClass} />
                <button
                  type="button"
                  onClick={() => {
                    if (newExpCat.trim() && !expenseCats.includes(newExpCat.trim())) {
                      setExpenseCats([...expenseCats, newExpCat.trim()]);
                      setNewExpCat('');
                    }
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
                >
                  Add
                </button>
              </div>
            </div>
          </div>

          <button type="submit" className="w-full sm:w-auto px-5 py-2.5 sm:py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg shadow-xs cursor-pointer">
            Save School Profile & Categories
          </button>
        </form>
      )}

      {tab === 'template' && canManageSettings && (() => {
        const activePal = REPORT_PALETTE_CLASSES[template.accentColor];
        const sampleExistingCard = (data.reportCards ?? [])[0];
        const sampleClass = sampleExistingCard
          ? (data.classes ?? []).find((c) => c.id === sampleExistingCard.classId)
          : (data.classes ?? []).find((c) => !c.archived && c.name.includes('SSS')) ||
            (data.classes ?? []).find((c) => !c.archived);
        const sampleStudent: Student | undefined = sampleExistingCard
          ? (data.students ?? []).find((s) => s.id === sampleExistingCard.studentId)
          : {
              id: 'sample_stu',
              schoolId: school.id,
              admissionNo: `${school.code}/2026/001`,
              fullName: 'Adebayo Chisom Oluwatobi',
              gender: 'Female',
              dob: '2011-04-18',
              admissionDate: '2026-09-01',
              classId: sampleClass?.id || '',
              arm: sampleClass?.arms[0] || 'Commercial',
              sessionId: (data.sessions ?? [])[0]?.id || 'sample_ses',
              guardianName: 'Mr. & Mrs. Adebayo',
              guardianPhone: '+234 803 000 0000',
              guardianEmail: 'parent@example.ng',
              emergencyContact: '+234 803 000 0000',
              address: school.address,
              status: 'Active',
            };
        const previewCardData: ReportCard = sampleExistingCard ?? {
          id: `RC-${school.code}-SAMPLE`,
          schoolId: school.id,
          studentId: sampleStudent?.id || 'sample_stu',
          classId: sampleClass?.id || '',
          arm: sampleClass?.arms[0] || 'Commercial',
          sessionId: 'sample_ses',
          termId: 'sample_trm',
          status: 'Published',
          version: 1,
          subjects: [
            {
              subjectId: 'sub_1',
              subjectName: 'Mathematics',
              scores: Object.fromEntries(
                school.assessmentConfig.map((c, idx) => [
                  c.id,
                  Math.max(1, Math.round(c.maxScore * (0.86 - idx * 0.02))),
                ])
              ),
              total: 85,
              classAverage: 71.4,
              grade: 'A1',
              remark: 'Excellent analytical speed and precision.',
            },
            {
              subjectId: 'sub_2',
              subjectName: 'English Language',
              scores: Object.fromEntries(
                school.assessmentConfig.map((c) => [c.id, Math.max(1, Math.round(c.maxScore * 0.8))])
              ),
              total: 80,
              classAverage: 69.8,
              grade: 'A1',
              remark: 'Strong comprehension and formal composition.',
            },
            {
              subjectId: 'sub_3',
              subjectName: 'Financial Accounting',
              scores: Object.fromEntries(
                school.assessmentConfig.map((c) => [c.id, Math.max(1, Math.round(c.maxScore * 0.78))])
              ),
              total: 78,
              classAverage: 66.2,
              grade: 'B2',
              remark: 'Very good mastery of ledger balancing.',
            },
            {
              subjectId: 'sub_4',
              subjectName: 'Economics',
              scores: Object.fromEntries(
                school.assessmentConfig.map((c) => [c.id, Math.max(1, Math.round(c.maxScore * 0.74))])
              ),
              total: 74,
              classAverage: 64.5,
              grade: 'B2',
              remark: 'Consistent effort across macroeconomics topics.',
            },
          ],
          overallAverage: 79.3,
          positionInClass: 2,
          totalStudentsInClass: 28,
          attendanceDaysPresent: 57,
          attendanceTotalDays: 60,
          classTeacherComment:
            'Disciplined, attentive, and consistently prepares ahead for class assessments.',
          principalComment: 'An admirable terminal record. Maintain this focus next term.',
          approvedBy: school.name,
          publishedBy: 'Academic Registry',
          publishedAt: new Date().toISOString(),
          generatedAt: new Date().toISOString(),
        };
        const sampleSessionName = sampleExistingCard
          ? (data.sessions ?? []).find((s) => s.id === sampleExistingCard.sessionId)?.name
          : (data.sessions ?? []).find((s) => s.isCurrent)?.name || '2026/2027 Session';
        const sampleTermName = sampleExistingCard
          ? (data.terms ?? []).find((t) => t.id === sampleExistingCard.termId)?.name
          : (data.terms ?? []).find((t) => t.isCurrent)?.name || 'First Term';

        return (
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Settings2 className="w-4 h-4 text-[#0F4C46]" />
                    <h2 className="text-base font-bold text-slate-950">Report Card Template Designer</h2>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Select an institutional transcript layout and colour palette. Both browser printouts and downloaded A4 PDFs use this exact template.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleSaveSchoolSettings()}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg shadow-xs cursor-pointer shrink-0"
                >
                  Save Report Card Template
                </button>
              </div>

              {/* 4 Visual Layout Cards */}
              <div className="space-y-2.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                  1. Choose Transcript Layout
                </label>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  {REPORT_TEMPLATE_PRESETS.map((preset) => {
                    const selected = template.layout === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          setTemplate({ ...template, layout: preset.id as ReportTemplateLayout })
                        }
                        className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer flex flex-col gap-3 ${
                          selected
                            ? `${activePal.borderAccent} bg-slate-50/70 ring-2 ring-[#0F4C46]/20 shadow-xs`
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                        }`}
                      >
                        {/* Miniature Layout Schematic Thumbnail */}
                        <div className="w-full h-24 rounded-lg border border-slate-200 bg-white p-2 flex flex-col justify-between overflow-hidden">
                          {preset.id === 'classic' && (
                            <>
                              <div className={`flex items-center justify-between pb-1.5 border-b-2 ${activePal.borderAccent}`}>
                                <div className="flex items-center gap-1.5">
                                  <div className={`w-4 h-4 rounded ${activePal.bgSolid}`} />
                                  <div className="space-y-0.5">
                                    <div className="w-16 h-1.5 bg-slate-800 rounded-xs" />
                                    <div className="w-10 h-1 bg-slate-300 rounded-xs" />
                                  </div>
                                </div>
                                <div className={`w-8 h-2 rounded-xs ${activePal.pillBg}`} />
                              </div>
                              <div className="grid grid-cols-4 gap-1">
                                <div className={`h-3 rounded-xs ${activePal.bgTint}`} />
                                <div className="h-3 rounded-xs bg-slate-100" />
                                <div className="h-3 rounded-xs bg-slate-100" />
                                <div className="h-3 rounded-xs bg-slate-100" />
                              </div>
                              <div className="space-y-1">
                                <div className={`h-2 w-full rounded-xs ${activePal.bgTint}`} />
                                <div className="h-1.5 w-full bg-slate-100 rounded-xs" />
                              </div>
                            </>
                          )}
                          {preset.id === 'modern' && (
                            <>
                              <div className={`${activePal.bgDark} rounded p-1.5 flex items-center justify-between`}>
                                <div className="flex items-center gap-1.5">
                                  <div className="w-3.5 h-3.5 rounded bg-white/25" />
                                  <div className="w-14 h-1.5 bg-white rounded-xs" />
                                </div>
                                <div className={`w-7 h-2 rounded-xs ${activePal.bgSolid}`} />
                              </div>
                              <div className="grid grid-cols-4 gap-1">
                                <div className={`h-3 rounded-xs ${activePal.bgSolid}`} />
                                <div className="h-3 rounded-xs bg-slate-100" />
                                <div className="h-3 rounded-xs bg-slate-100" />
                                <div className="h-3 rounded-xs bg-slate-100" />
                              </div>
                              <div className="space-y-1">
                                <div className={`h-2 w-full rounded-xs ${activePal.bgSolid}`} />
                                <div className="h-1.5 w-full bg-slate-100 rounded-xs" />
                              </div>
                            </>
                          )}
                          {preset.id === 'royal' && (
                            <div className={`h-full border-2 ${activePal.borderAccent} rounded p-1 flex flex-col justify-between`}>
                              <div className="flex flex-col items-center gap-0.5 pt-0.5">
                                <div className={`w-3.5 h-3.5 rounded-full ${activePal.bgSolid}`} />
                                <div className={`w-16 h-1.5 rounded-xs ${activePal.bgSolid}`} />
                                <div className={`w-12 h-1 rounded-full ${activePal.bgTint}`} />
                              </div>
                              <div className="space-y-1">
                                <div className={`h-2 w-full rounded-xs ${activePal.bgTint}`} />
                                <div className="h-1.5 w-full bg-slate-100 rounded-xs" />
                              </div>
                            </div>
                          )}
                          {preset.id === 'minimal' && (
                            <div className={`h-full border-t-2 ${activePal.borderAccent} pt-1.5 flex flex-col justify-between`}>
                              <div className="flex justify-between items-end pb-1 border-b border-slate-200">
                                <div className="space-y-0.5">
                                  <div className="w-14 h-1.5 bg-slate-900 rounded-xs" />
                                  <div className="w-9 h-1 bg-slate-300 rounded-xs" />
                                </div>
                                <div className="w-8 h-1 bg-slate-400 rounded-xs" />
                              </div>
                              <div className="space-y-1">
                                <div className="h-1.5 w-full border-b border-slate-900" />
                                <div className="h-1.5 w-full border-b border-slate-200" />
                                <div className="h-1.5 w-full border-b border-slate-200" />
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="space-y-1 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-xs font-bold text-slate-950">{preset.name}</span>
                            {selected && <Check className={`w-4 h-4 shrink-0 ${activePal.textAccent}`} />}
                          </div>
                          <span className={`inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded ${activePal.pillBg}`}>
                            {preset.badge}
                          </span>
                          <p className="text-[11px] text-slate-500 leading-snug pt-0.5">{preset.description}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4 Accent Swatches + Signatory Title */}
              <div className="grid sm:grid-cols-2 gap-4 pt-1">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                    2. School Brand Colour Accent
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(Object.keys(REPORT_ACCENT_PALETTES) as ReportTemplateAccent[]).map((accId) => {
                      const info = REPORT_ACCENT_PALETTES[accId];
                      const pal = REPORT_PALETTE_CLASSES[accId];
                      const active = template.accentColor === accId;
                      return (
                        <button
                          key={accId}
                          type="button"
                          onClick={() => setTemplate({ ...template, accentColor: accId })}
                          className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                            active
                              ? `${pal.borderAccent} bg-slate-50 text-slate-950`
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span className={`w-4 h-4 rounded-full ${pal.swatchBg} flex items-center justify-center shrink-0`}>
                            {active && <Check className="w-2.5 h-2.5 text-white" />}
                          </span>
                          <span>{info.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                    3. Head of School Signatory Title
                  </label>
                  <input
                    value={template.principalTitle}
                    onChange={(e) => setTemplate({ ...template, principalTitle: e.target.value })}
                    placeholder="Principal / Head Teacher / Proprietress"
                    className={inputClass}
                  />
                  <p className="text-[11px] text-slate-500 mt-1.5">
                    Displayed on the remark block and official signature line of all generated sheets.
                  </p>
                </div>
              </div>

              {/* Section Toggles */}
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
                {[
                  { key: 'showClassAverage', label: 'Class Subject Averages' },
                  { key: 'showTeacherComments', label: 'Teacher & Principal Remarks' },
                  { key: 'showAttendanceSummary', label: 'Attendance Summary Strip' },
                  { key: 'showGradingKey', label: 'Official Grading Scale Key' },
                ].map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center gap-2.5 p-3 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 cursor-pointer hover:bg-slate-50"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(template[item.key as keyof SchoolReportTemplate])}
                      onChange={(e) => setTemplate({ ...template, [item.key]: e.target.checked })}
                    />
                    {item.label}
                  </label>
                ))}
              </div>
            </div>

            {/* Live Report Card Preview Sheet */}
            <div className="bg-slate-100 border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Live Report Card Preview
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Updates immediately as you switch template styles, colour accents, or section visibility.
                  </p>
                </div>
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-md ${activePal.pillBg}`}>
                  {REPORT_TEMPLATE_PRESETS.find((p) => p.id === template.layout)?.name} ·{' '}
                  {REPORT_ACCENT_PALETTES[template.accentColor].label}
                </span>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-7 shadow-md">
                <PrintableCardSheet
                  card={previewCardData}
                  school={school}
                  student={sampleStudent}
                  schoolClass={sampleClass}
                  sessionName={sampleSessionName}
                  termName={sampleTermName}
                  templateOverride={template}
                />
              </div>
            </div>
          </div>
        );
      })()}

      {tab === 'support' && (
        <div className="space-y-6">
          {canManageSettings && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <h2 className="text-base font-bold text-slate-950">School Notification Preferences</h2>
              <div className="grid sm:grid-cols-3 gap-3">
                {[
                  { key: 'inAppEnabled', label: 'In-App Workspace Alerts' },
                  { key: 'emailEnabled', label: 'Email Digests & Receipts' },
                  { key: 'smsEnabled', label: 'Guardian SMS Dispatches' },
                  { key: 'academicEvents', label: 'Score & Report Publishing Events' },
                  { key: 'financeEvents', label: 'Fee Invoices & Receipts Events' },
                  { key: 'adminEvents', label: 'Enrollment & Security Events' },
                ].map((opt) => (
                  <label key={opt.key} className="flex items-center gap-2 p-3 border border-slate-200 rounded-lg text-xs text-slate-800">
                    <input
                      type="checkbox"
                      checked={Boolean(notifPrefs[opt.key as keyof typeof notifPrefs])}
                      onChange={(e) => setNotifPrefs({ ...notifPrefs, [opt.key]: e.target.checked })}
                    />
                    {opt.label}
                  </label>
                ))}
              </div>
              <button type="button" onClick={() => handleSaveSchoolSettings()} className="px-4 py-2 text-xs font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer">
                Save Notification Preferences
              </button>
            </div>
          )}

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="flex items-center gap-2">
                <LifeBuoy className="w-4 h-4 text-[#0F4C46]" />
                <h2 className="text-base font-bold text-slate-950">Submit Platform Support Ticket</h2>
              </div>
              <form onSubmit={handleSubmitSupport} className="space-y-3">
                <input required minLength={4} value={supportForm.subject} onChange={(e) => setSupportForm({ ...supportForm, subject: e.target.value })} placeholder="Subject (e.g. Term Date Adjustment)" className={inputClass} />
                <select value={supportForm.priority} onChange={(e) => setSupportForm({ ...supportForm, priority: e.target.value as 'Normal' | 'High' })} className={inputClass}>
                  <option value="Normal">Normal Priority</option>
                  <option value="High">High Priority (Urgent)</option>
                </select>
                <textarea rows={3} value={supportForm.message} onChange={(e) => setSupportForm({ ...supportForm, message: e.target.value })} placeholder="Describe your request or onboarding question..." className={inputClass} />
                <button type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer">
                  Send to SchoolHub Support
                </button>
              </form>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <h2 className="text-base font-bold text-slate-950">Support Request History ({supportRequests.length})</h2>
              <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                {supportRequests.length === 0 ? (
                  <p className="text-xs text-slate-500">No support requests submitted yet.</p>
                ) : (
                  supportRequests.map((sr) => (
                    <div key={sr.id} className="py-3 space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-950">{sr.subject}</span>
                        <span className={`font-semibold ${sr.status === 'Resolved' ? 'text-emerald-700' : sr.status === 'In Review' ? 'text-amber-700' : 'text-slate-600'}`}>
                          {sr.status}
                        </span>
                      </div>
                      {sr.message && <p className="text-xs text-slate-600">{sr.message}</p>}
                      <p className="text-[11px] text-slate-400">{sr.priority} Priority · {formatShortDate(sr.createdAt)} · By {sr.createdBy}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'security' && (
        <div className="space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#0F4C46]" />
                <h2 className="text-base font-bold text-slate-950">Change Account Password</h2>
              </div>
              <form onSubmit={handleChangePassword} className="space-y-3">
                <input required type="password" value={pwForm.currentPassword} onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })} placeholder="Current password" className={inputClass} />
                <input required minLength={8} type="password" value={pwForm.newPassword} onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })} placeholder="New password (min 8 characters)" className={inputClass} />
                <input required minLength={8} type="password" value={pwForm.confirmPassword} onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })} placeholder="Confirm new password" className={inputClass} />
                <button type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-slate-950 hover:bg-slate-800 rounded-lg cursor-pointer">
                  Update Password
                </button>
              </form>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#0F4C46]" />
                <h2 className="text-base font-bold text-slate-950">Two-Step Verification (MFA)</h2>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Protect administrative, bursary, and teaching sign-ins with a secondary email OTP verification challenge when authenticating with password.
              </p>
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-950">MFA Status: {data.user.mfaEnabled ? 'Enabled' : 'Disabled'}</p>
                  <p className="text-xs text-slate-500">{data.user.email}</p>
                </div>
                <button
                  type="button"
                  onClick={handleToggleMfa}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                    data.user.mfaEnabled ? 'border border-red-200 text-red-700 hover:bg-red-50' : 'bg-[#0F4C46] text-white hover:bg-[#0B3B36]'
                  }`}
                >
                  {data.user.mfaEnabled ? 'Disable MFA' : 'Enable 2-Step MFA'}
                </button>
              </div>
            </div>
          </div>

          {canManageSettings && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base font-bold text-slate-950">NDPA Data Portability & Full Tenant Archive</h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Export all student profiles, report cards, attendance registers, financial ledgers, and audit trails in structured JSON.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadArchive}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Complete NDPA Archive (JSON)
                </button>
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-2 text-amber-800">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <h3 className="text-sm font-bold">Controlled Workspace Closure & Retention Request</h3>
                </div>
                {school.closureRequestedAt ? (
                  <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                    Closure request logged on {formatShortDate(school.closureRequestedAt)}: {school.closureReason}
                  </div>
                ) : (
                  <form onSubmit={handleClosureRequest} className="space-y-3">
                    <textarea
                      required
                      minLength={10}
                      rows={2}
                      value={closureReason}
                      onChange={(e) => {
                        setClosureReason(e.target.value);
                        if (confirmClosure) setConfirmClosure(false);
                      }}
                      placeholder="State formal reason for workspace offboarding & statutory retention..."
                      className={inputClass}
                    />
                    {confirmClosure ? (
                      <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs text-red-900">
                        <span className="font-medium">
                          Confirm lodging this statutory offboarding &amp; closure request?
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="submit"
                            className="px-3.5 py-1.5 font-semibold text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer transition-colors duration-100"
                          >
                            Confirm Closure Submission
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmClosure(false)}
                            className="px-3 py-1.5 font-medium text-slate-700 hover:text-slate-950 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button type="submit" className="px-4 py-2 text-xs font-semibold text-red-700 border border-red-200 hover:bg-red-50 rounded-lg cursor-pointer transition-colors duration-100">
                        Submit Controlled Closure Request
                      </button>
                    )}
                  </form>
                )}
              </div>
            </div>
          )}
        </div>
      )}
      {tab === 'billing' && canManageSettings && (
        <div className="space-y-6">
          <form
            onSubmit={handleCheckoutSubscription}
            className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-950">Choose Subscription Plan &amp; Pay</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Payment activates your selected tier, updates capacity &amp; library access immediately, and issues an official receipt.
                </p>
              </div>
              <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg w-fit">
                {(['Monthly', 'Annual'] as const).map((cycle) => (
                  <button
                    key={cycle}
                    type="button"
                    onClick={() => {
                      setBillingCycle(cycle);
                      const std =
                        cycle === 'Annual'
                          ? SUBSCRIPTION_CATALOG[selectedPlan].annualPriceNgn
                          : SUBSCRIPTION_CATALOG[selectedPlan].monthlyPriceNgn;
                      setCustomAmountNgn(String(std));
                    }}
                    className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                      billingCycle === cycle ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {cycle === 'Annual' ? 'Annual (Save 2 Months)' : 'Monthly'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid md:grid-cols-3 gap-4">
              {(['Starter', 'Professional', 'Enterprise'] as SubscriptionPlan[]).map((planKey) => {
                const info = SUBSCRIPTION_CATALOG[planKey];
                const isSelected = selectedPlan === planKey;
                const isCurrent = school.subscriptionPlan === planKey;
                const displayAmt =
                  planKey === 'Enterprise'
                    ? 'Custom'
                    : formatNgn(billingCycle === 'Annual' ? info.annualPriceNgn : info.monthlyPriceNgn);
                return (
                  <button
                    key={planKey}
                    type="button"
                    onClick={() => {
                      setSelectedPlan(planKey);
                      setCustomAmountNgn(
                        String(billingCycle === 'Annual' ? info.annualPriceNgn : info.monthlyPriceNgn)
                      );
                    }}
                    className={`text-left p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                      isSelected
                        ? 'border-[#0F4C46] bg-teal-50/40 ring-2 ring-[#0F4C46]/20'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-sm font-bold text-slate-950">{info.name}</span>
                        {isCurrent && (
                          <span className="px-2 py-0.5 text-[10px] font-semibold bg-slate-900 text-white rounded">
                            Current
                          </span>
                        )}
                      </div>
                      <p className="text-xl font-bold font-display text-[#0F4C46]">
                        {displayAmt}
                        {planKey !== 'Enterprise' && (
                          <span className="text-xs font-normal text-slate-500">
                            {billingCycle === 'Annual' ? ' / year' : ' / month'}
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">{info.summary}</p>
                    </div>
                    <ul className="space-y-1.5 text-xs text-slate-700 border-t border-slate-100 pt-3">
                      {info.highlights.map((h) => (
                        <li key={h} className="flex items-start gap-1.5">
                          <Check className="w-3.5 h-3.5 text-[#0F4C46] shrink-0 mt-0.5" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </button>
                );
              })}
            </div>

            {selectedPlan === 'Enterprise' && (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Agreed Custom Amount (NGN · min ₦50,000)
                  </label>
                  <input
                    type="number"
                    min={50000}
                    step={1000}
                    value={customAmountNgn}
                    onChange={(e) => setCustomAmountNgn(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Enterprise Quote / Agreement Reference
                  </label>
                  <input
                    value={customAgreementRef}
                    onChange={(e) => setCustomAgreementRef(e.target.value)}
                    placeholder="e.g. ENT-QUOTE-2026-01"
                    className={inputClass}
                  />
                </div>
              </div>
            )}

            <div className="p-4 sm:p-5 bg-slate-50 border border-slate-200 rounded-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-700">Payment Channel</p>
                <div className="flex flex-wrap gap-2">
                  {(['Paystack', 'Flutterwave', 'Bank Transfer'] as const).map((gw) => (
                    <button
                      key={gw}
                      type="button"
                      onClick={() => setPayGateway(gw)}
                      className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                        payGateway === gw
                          ? 'bg-slate-950 text-white border-slate-950'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {gw}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="text-left sm:text-right">
                  <p className="text-xs text-slate-500">Payable Today ({billingCycle})</p>
                  <p className="text-xl font-bold font-mono text-slate-950">{formatNgn(payableAmount)}</p>
                </div>
                <button
                  type="submit"
                  disabled={payingPlan}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg shadow-xs cursor-pointer disabled:opacity-60"
                >
                  <CreditCard className="w-4 h-4" />
                  {payingPlan ? 'Verifying Payment...' : `Pay ${formatNgn(payableAmount)} & Activate ${selectedPlan}`}
                </button>
              </div>
            </div>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-950">Subscription Billing &amp; Receipt History</h3>
              <span className="text-xs font-mono text-slate-500">{subscriptionPayments.length} receipt(s)</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[660px] text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2.5 px-4">Receipt No</th>
                    <th className="py-2.5 px-4">Plan &amp; Cycle</th>
                    <th className="py-2.5 px-4">Gateway Reference</th>
                    <th className="py-2.5 px-4">Coverage Period</th>
                    <th className="py-2.5 px-4 text-right">Amount Paid</th>
                    <th className="py-2.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {subscriptionPayments.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-500">
                        No subscription payments recorded yet. Complete checkout above to activate and issue a receipt.
                      </td>
                    </tr>
                  ) : (
                    subscriptionPayments.map((sp) => (
                      <tr key={sp.id} className="hover:bg-slate-50/75">
                        <td className="py-3 px-4 font-mono font-semibold text-slate-950">{sp.receiptNo}</td>
                        <td className="py-3 px-4">
                          <span className="font-semibold text-slate-900">{sp.plan}</span> · {sp.billingCycle}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-800">{sp.gateway}</p>
                          <p className="font-mono text-[11px] text-slate-500">{sp.reference}</p>
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {formatShortDate(sp.periodStart)} – {formatShortDate(sp.periodEnd)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-[#0F4C46]">
                          {formatNgn(sp.amountNgn)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => setActiveSubReceipt(sp)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-300 rounded hover:bg-slate-100 cursor-pointer"
                          >
                            <Printer className="w-3 h-3" />
                            Receipt
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeSubReceipt && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 modal-backdrop-fast print-modal-overlay">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-xl modal-panel-fast print-sheet">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <p className="text-xs font-semibold text-[#0F4C46]">SchoolHub Subscription Receipt</p>
                <h3 className="text-base font-bold text-slate-950">{school.name}</h3>
              </div>
              <button
                onClick={() => setActiveSubReceipt(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer no-print"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Receipt No</span>
                <span className="font-mono font-semibold text-slate-950">{activeSubReceipt.receiptNo}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Activated Plan</span>
                <span className="font-semibold text-slate-950">
                  {activeSubReceipt.plan} ({activeSubReceipt.billingCycle})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Payment Gateway</span>
                <span className="font-semibold text-slate-950">{activeSubReceipt.gateway}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Transaction Ref</span>
                <span className="font-mono text-slate-700">{activeSubReceipt.reference}</span>
              </div>
              {activeSubReceipt.customAgreementRef && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Agreement Ref</span>
                  <span className="font-mono text-slate-700">{activeSubReceipt.customAgreementRef}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500">Valid Period</span>
                <span className="font-medium text-slate-900">
                  {formatShortDate(activeSubReceipt.periodStart)} – {formatShortDate(activeSubReceipt.periodEnd)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200 text-sm">
                <span className="font-bold text-slate-950">Amount Paid</span>
                <span className="font-mono font-bold text-[#0F4C46]">
                  {formatNgn(activeSubReceipt.amountNgn)}
                </span>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Receipt
              </button>
              <button
                type="button"
                onClick={() => setActiveSubReceipt(null)}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0F4C46] hover:bg-[#0B3B36] rounded-lg cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
