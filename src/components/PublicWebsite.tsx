import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  FileSpreadsheet,
  Landmark,
  Lock,
  Menu,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { apiRequest } from '../lib/api';
import { DRAWER_TRANSITION, FAST_EASE, PAGE_ENTER_TRANSITION, PANEL_SWITCH_TRANSITION, PILL_SLIDE_TRANSITION } from '../lib/motion';

export type PublicPage =
  | 'home'
  | 'about'
  | 'features'
  | 'how-it-works'
  | 'pricing'
  | 'contact'
  | 'privacy'
  | 'terms';

interface PublicWebsiteProps {
  page: PublicPage;
  onNavigate: (page: PublicPage) => void;
  onOpenLogin: () => void;
  onOpenRegister: (plan?: 'Starter' | 'Professional' | 'Enterprise') => void;
}

type PreviewTab = 'principal' | 'teacher' | 'report' | 'bursar';

const HERO_SLIDES = [
  {
    src: '/src/assets/images/hero_digital_school_1796726275463.jpg',
    alt: 'Private secondary school students and educator reviewing digital analytics in modern school library',
    eyebrow: 'Academic Governance Hub',
    title: 'Real-Time Score Oversight & Digital Learning',
    caption: 'Live CA & Exam entry across Creche to SSS 3 · Instant A4 PDF transcripts',
    statLabel: 'Result Workflow',
    statValue: '4-Stage Verified Lock',
  },
  {
    src: '/src/assets/images/hero_school_campus_1796672958612.jpg',
    alt: 'Private secondary school campus courtyard in Lagos',
    eyebrow: 'Verified Pilot Institution',
    title: 'Oakridge Royal Academy, Lekki Phase 1',
    caption: '100% Digital Report Cards, Admissions & Reconciled Naira Bursary',
    statLabel: 'Bank Reconciliation',
    statValue: '₦0 Ledger Variance',
  },
  {
    src: '/src/assets/images/classroom_teacher_session_1796672959338.jpg',
    alt: 'Secondary school teacher guiding students through mathematics lesson in classroom',
    eyebrow: 'Structured Classroom Delivery',
    title: 'Science, Arts & Commercial Streams',
    caption: 'Subject-level teacher approvals, class attendance, and guardian portal sync',
    statLabel: 'School Coverage',
    statValue: 'Creche → SSS 3',
  },
] as const;

export const PublicWebsite: React.FC<PublicWebsiteProps> = ({
  page,
  onNavigate,
  onOpenLogin,
  onOpenRegister,
}) => {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [previewTab, setPreviewTab] = useState<PreviewTab>('principal');
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [failedSlides, setFailedSlides] = useState<Record<number, boolean>>({});
  const [classroomImgFailed, setClassroomImgFailed] = useState(false);

  useEffect(() => {
    if (page !== 'home' || heroPaused) return;
    const timer = window.setInterval(() => {
      setHeroSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 4800);
    return () => window.clearInterval(timer);
  }, [page, heroPaused]);

  const [contactForm, setContactForm] = useState({
    name: '',
    email: '',
    schoolName: '',
    message: '',
  });
  const [contactState, setContactState] = useState<{
    submitting: boolean;
    error: string | null;
    reference: string | null;
  }>({ submitting: false, error: null, reference: null });

  const handleNav = (target: PublicPage) => {
    onNavigate(target);
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactState({ submitting: true, error: null, reference: null });
    try {
      const res = await apiRequest<{ ok: boolean; reference: string }>('/api/public/contact', {
        method: 'POST',
        body: contactForm,
      });
      setContactState({ submitting: false, error: null, reference: res.reference });
      setContactForm({ name: '', email: '', schoolName: '', message: '' });
    } catch (err) {
      setContactState({
        submitting: false,
        error: err instanceof Error ? err.message : 'Unable to send message.',
        reference: null,
      });
    }
  };

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen flex flex-col bg-[#FAFBFC] text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 sm:py-3.5 flex items-center justify-between gap-3 sm:gap-8">
          <button
            onClick={() => handleNav('home')}
            className="inline-flex items-center gap-2 sm:gap-2.5 text-base sm:text-lg font-bold tracking-tight text-slate-900 font-display whitespace-nowrap shrink-0 cursor-pointer"
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 28 28"
              fill="none"
              aria-hidden="true"
              className="shrink-0 sm:w-[26px] sm:h-[26px]"
            >
              <rect width="28" height="28" rx="7" fill="#0F4C46" />
              <path
                d="M7.5 10.5L14 7L20.5 10.5L14 14L7.5 10.5Z"
                stroke="#F8FAFC"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <path
                d="M9.5 12.2V17.2C9.5 18.6 11.5 20 14 20C16.5 20 18.5 18.6 18.5 17.2V12.2"
                stroke="#99F6E4"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
            <span>SchoolHub</span>
          </button>

          <nav className="hidden md:flex items-center gap-5 lg:gap-7 text-sm font-medium text-slate-600">
            {(
              [
                ['features', 'Features'],
                ['how-it-works', 'How It Works'],
                ['pricing', 'Pricing'],
                ['about', 'About'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => handleNav(id)}
                className={`relative py-1 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  page === id ? 'text-[#0F4C46] font-semibold' : ''
                }`}
              >
                {label}
                {page === id && (
                  <motion.span
                    layoutId="public-nav-indicator"
                    transition={PILL_SLIDE_TRANSITION}
                    className="absolute inset-x-0 -bottom-0.5 h-0.5 bg-[#0F4C46] rounded-full"
                  />
                )}
              </button>
            ))}
            <button
              onClick={onOpenLogin}
              className="py-1 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              onClick={() => setMobileNavOpen(!mobileNavOpen)}
              className="md:hidden p-2 text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
              aria-label="Toggle navigation menu"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <button
              onClick={() => onOpenRegister('Professional')}
              className="px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#0F4C46] rounded-lg hover:bg-[#0B3B36] active:scale-[0.985] shadow-xs transition-[transform,background-color] duration-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="sm:hidden">Register</span>
              <span className="hidden sm:inline">Register Your School</span>
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileNavOpen && (
            <motion.div
              key="mobile-public-nav"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={DRAWER_TRANSITION}
              className="md:hidden border-t border-slate-200 bg-white px-6 py-4 space-y-2"
            >
              {(
                [
                  ['features', 'Features'],
                  ['how-it-works', 'How It Works'],
                  ['pricing', 'Pricing'],
                  ['about', 'About'],
                  ['contact', 'Contact'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => handleNav(id)}
                  className="block w-full text-left py-2 text-sm font-medium text-slate-700 hover:text-slate-900 cursor-pointer"
                >
                  {label}
                </button>
              ))}
              <button
                onClick={onOpenLogin}
                className="block w-full text-left py-2 text-sm font-semibold text-teal-900 cursor-pointer"
              >
                Sign In to Workspace
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="flex-1">
        <motion.div
          key={page}
          initial={{ opacity: 0, y: 3 }}
          animate={{ opacity: 1, y: 0 }}
          transition={PAGE_ENTER_TRANSITION}
        >
        {(page === 'home' || page === 'features') && (
          <>
            {page === 'home' && (
              <section className="bg-white border-b border-slate-200/90">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-12 sm:pt-14 sm:pb-16 lg:pt-20 lg:pb-24">
                  <div className="grid md:grid-cols-12 gap-8 lg:gap-12 items-stretch">
                    <div className="md:col-span-6 flex flex-col justify-between py-1 sm:py-2">
                      <div>
                        <p className="text-xs font-semibold tracking-wide text-[#0F4C46] mb-3 sm:mb-4">
                          Institutional School Management &amp; Governance Platform
                        </p>
                        <h1 className="text-3xl sm:text-4xl lg:text-[50px] font-bold tracking-[-0.03em] text-slate-950 leading-[1.1] lg:leading-[1.08] [text-wrap:balance] mb-5 sm:mb-6">
                          One platform. Every school operation. Built for accountability.
                        </h1>
                        <p className="text-sm sm:text-base lg:text-lg text-slate-600 leading-relaxed max-w-xl mb-6 sm:mb-8">
                          Unify admissions, teacher score submission, management-approved report cards, Naira fee collection, and reconciled bank balances inside an isolated workspace built for private nursery, primary, and secondary schools.
                        </p>
                      </div>

                      <div className="space-y-4 sm:space-y-6">
                        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 sm:gap-3.5">
                          <button
                            onClick={() => onOpenRegister('Professional')}
                            className="group inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#0F4C46] rounded-lg hover:bg-[#0B3B36] active:scale-[0.985] shadow-sm transition-[transform,background-color] duration-100 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Register Your School
                            <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform duration-100" />
                          </button>
                          <button
                            onClick={onOpenLogin}
                            className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 hover:border-slate-400 active:scale-[0.985] transition-[transform,background-color,border-color] duration-100 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Explore Pilot Demo
                          </button>
                        </div>
                        <p className="text-xs text-slate-500">
                          Instant isolated workspace · Role-based access for Principals, Teachers &amp; Bursars
                        </p>
                      </div>
                    </div>

                    <div className="md:col-span-6">
                      <div
                        onMouseEnter={() => setHeroPaused(true)}
                        onMouseLeave={() => setHeroPaused(false)}
                        className="relative h-72 sm:h-96 md:h-full md:min-h-[420px] lg:min-h-[460px] rounded-2xl overflow-hidden border border-slate-200 shadow-[0_18px_44px_-14px_rgba(15,23,42,0.2)] bg-slate-900"
                      >
                        <AnimatePresence mode="wait">
                          <motion.div
                            key={heroSlideIdx}
                            initial={{ opacity: 0, scale: 1.03 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.35, ease: FAST_EASE }}
                            className="absolute inset-0"
                          >
                            {failedSlides[heroSlideIdx] ? (
                              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#0B1320] via-[#0F4C46] to-slate-900 text-white">
                                <Building2 className="w-10 h-10 text-teal-200 mb-3" />
                                <p className="text-base font-bold font-display">
                                  {HERO_SLIDES[heroSlideIdx].title}
                                </p>
                                <p className="text-xs text-slate-300 mt-1 max-w-xs">
                                  {HERO_SLIDES[heroSlideIdx].caption}
                                </p>
                              </div>
                            ) : (
                              <motion.img
                                src={HERO_SLIDES[heroSlideIdx].src}
                                alt={HERO_SLIDES[heroSlideIdx].alt}
                                referrerPolicy="no-referrer"
                                onError={() =>
                                  setFailedSlides((prev) => ({ ...prev, [heroSlideIdx]: true }))
                                }
                                initial={{ scale: 1 }}
                                animate={{ scale: 1.05 }}
                                transition={{ duration: 5.5, ease: 'linear' }}
                                className="w-full h-full object-cover"
                              />
                            )}
                          </motion.div>
                        </AnimatePresence>

                        {/* Top-Right Animated Operational Highlight */}
                        <div className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 z-10 pointer-events-none">
                          <AnimatePresence mode="wait">
                            <motion.div
                              key={heroSlideIdx}
                              initial={{ opacity: 0, y: -6 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: 4 }}
                              transition={{ duration: 0.22, ease: FAST_EASE }}
                              className="bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-xl px-3.5 py-2.5 shadow-lg text-left"
                            >
                              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                                {HERO_SLIDES[heroSlideIdx].statLabel}
                              </p>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <ShieldCheck className="w-3.5 h-3.5 text-[#0F4C46] shrink-0" />
                                <span className="text-xs font-bold text-slate-950 whitespace-nowrap">
                                  {HERO_SLIDES[heroSlideIdx].statValue}
                                </span>
                              </div>
                            </motion.div>
                          </AnimatePresence>
                        </div>

                        {/* Bottom Animated Caption & Slide Controls */}
                        <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-transparent p-4 sm:p-6 text-white">
                          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                            <AnimatePresence mode="wait">
                              <motion.div
                                key={heroSlideIdx}
                                initial={{ opacity: 0, y: 4 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -3 }}
                                transition={{ duration: 0.2, ease: FAST_EASE }}
                                className="min-w-0"
                              >
                                <p className="text-[11px] text-teal-200 font-semibold uppercase tracking-wider">
                                  {HERO_SLIDES[heroSlideIdx].eyebrow}
                                </p>
                                <p className="text-sm sm:text-base font-bold text-white mt-0.5 leading-snug">
                                  {HERO_SLIDES[heroSlideIdx].title}
                                </p>
                                <p className="text-xs text-slate-200/90 mt-0.5">
                                  {HERO_SLIDES[heroSlideIdx].caption}
                                </p>
                              </motion.div>
                            </AnimatePresence>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {HERO_SLIDES.map((slide, idx) => (
                                <button
                                  key={slide.src}
                                  type="button"
                                  aria-label={`Show highlight ${idx + 1}: ${slide.title}`}
                                  onClick={() => setHeroSlideIdx(idx)}
                                  className={`h-1.5 rounded-full transition-all duration-200 cursor-pointer ${
                                    idx === heroSlideIdx
                                      ? 'w-6 bg-teal-300'
                                      : 'w-2 bg-white/45 hover:bg-white/75'
                                  }`}
                                />
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 4-Column Operational Assurances */}
                  <div className="mt-10 sm:mt-14 pt-8 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
                    <div>
                      <p className="text-xl sm:text-2xl font-bold text-slate-950 font-display tabular-nums">100%</p>
                      <p className="text-sm text-slate-600 mt-1">
                        Logical tenant isolation across every registered school
                      </p>
                    </div>
                    <div>
                      <p className="text-xl sm:text-2xl font-bold text-slate-950 font-display tabular-nums">4-Stage</p>
                      <p className="text-sm text-slate-600 mt-1">
                        Score draft, review, approval & locked PDF publication
                      </p>
                    </div>
                    <div>
                      <p className="text-xl sm:text-2xl font-bold text-slate-950 font-display tabular-nums">₦0 Variance</p>
                      <p className="text-sm text-slate-600 mt-1">
                        Actual bank balances reconciled apart from unpaid fees
                      </p>
                    </div>
                    <div>
                      <p className="text-xl sm:text-2xl font-bold text-slate-950 font-display tabular-nums">Audited</p>
                      <p className="text-sm text-slate-600 mt-1">
                        Immutable trails for reopened reports & payment reversals
                      </p>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Interactive Product Architecture Preview */}
            {page === 'home' && (
              <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 lg:py-24">
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8 sm:mb-10">
                  <div className="max-w-2xl">
                    <p className="text-xs font-semibold tracking-wide text-[#0F4C46] mb-2">
                      Role-Specific Workspaces
                    </p>
                    <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-slate-950 [text-wrap:balance]">
                      Every staff member sees only what their role requires
                    </h2>
                  </div>

                  <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-full sm:w-fit">
                    {(
                      [
                        ['principal', 'Principal Overview'],
                        ['teacher', 'Teacher Score Sheet'],
                        ['report', 'Official Report Card'],
                        ['bursar', 'Bursar Cash Flow'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        onClick={() => setPreviewTab(id)}
                        className={`relative px-3 sm:px-3.5 py-2 sm:py-1.5 text-xs font-semibold rounded-md transition-colors duration-100 whitespace-nowrap shrink-0 cursor-pointer text-center ${
                          previewTab === id
                            ? 'text-slate-950'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {previewTab === id && (
                          <motion.span
                            layoutId="preview-tab-pill"
                            transition={PILL_SLIDE_TRANSITION}
                            className="absolute inset-0 bg-white rounded-md shadow-xs"
                          />
                        )}
                        <span className="relative z-10">{label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Interactive UI Showcase Frame */}
                <div className="bg-white border border-slate-200 rounded-2xl shadow-[0_8px_30px_-12px_rgba(15,23,42,0.08)] overflow-hidden">
                  <div className="bg-slate-950 text-slate-300 px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                      <span className="font-semibold text-white">Oakridge Royal Academy</span>
                      <span className="text-slate-600 hidden sm:inline">/</span>
                      <span className="text-teal-300">2026/2027 · First Term</span>
                    </div>
                    <button
                      onClick={onOpenLogin}
                      className="text-white hover:text-teal-200 font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      Open Live Sandbox <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {previewTab === 'principal' && (
                    <motion.div
                      key="principal"
                      initial={{ opacity: 0, y: 2 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={PANEL_SWITCH_TRANSITION}
                      className="p-5 sm:p-6 lg:p-8 grid lg:grid-cols-12 gap-6 lg:gap-8 items-center"
                    >
                      <div className="lg:col-span-5 space-y-4">
                        <h3 className="text-lg sm:text-xl font-bold text-slate-950">
                          School-wide academic & financial oversight in one glance
                        </h3>
                        <p className="text-sm text-slate-600 leading-relaxed">
                          Principals and school owners monitor active enrollment, pending score reviews, published report completion, and real-time fee collection without chasing spreadsheets across offices.
                        </p>
                        <ul className="space-y-2.5 text-sm text-slate-700 pt-2">
                          <li className="flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-[#0F4C46] shrink-0" />
                            <span>Approve or return submitted subject marks with feedback</span>
                          </li>
                          <li className="flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-[#0F4C46] shrink-0" />
                            <span>Authorize staff roles and granular module permissions</span>
                          </li>
                          <li className="flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-[#0F4C46] shrink-0" />
                            <span>Inspect full audit logs for published edits and reversals</span>
                          </li>
                        </ul>
                      </div>
                      <div className="lg:col-span-7 bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="bg-white p-3.5 border border-slate-200 rounded-lg">
                            <p className="text-[11px] text-slate-500 font-medium">Active Students</p>
                            <p className="text-xl font-bold text-slate-950 tabular-nums mt-0.5">418</p>
                          </div>
                          <div className="bg-white p-3.5 border border-slate-200 rounded-lg">
                            <p className="text-[11px] text-slate-500 font-medium">Fee Collection</p>
                            <p className="text-xl font-bold text-[#0F4C46] tabular-nums mt-0.5">86%</p>
                          </div>
                          <div className="bg-white p-3.5 border border-slate-200 rounded-lg">
                            <p className="text-[11px] text-slate-500 font-medium">Pending Approvals</p>
                            <p className="text-xl font-bold text-amber-700 tabular-nums mt-0.5">3 Sheets</p>
                          </div>
                        </div>
                        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100 text-xs">
                          <div className="p-3 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1">
                            <span className="font-semibold text-slate-900">JSS 1 A · Mathematics</span>
                            <span className="text-emerald-700 font-medium">Approved · Avg 78.8%</span>
                          </div>
                          <div className="p-3 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1">
                            <span className="font-semibold text-slate-900">JSS 1 A · Civic Education</span>
                            <span className="text-teal-800 font-medium">Submitted for Review</span>
                          </div>
                          <div className="p-3 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1">
                            <span className="font-semibold text-slate-900">SSS 1 Science · Physics</span>
                            <span className="text-red-700 font-medium">Returned to Teacher</span>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {previewTab === 'teacher' && (
                    <motion.div
                      key="teacher"
                      initial={{ opacity: 0, y: 2 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={PANEL_SWITCH_TRANSITION}
                      className="p-5 sm:p-6 lg:p-8 grid lg:grid-cols-12 gap-6 lg:gap-8 items-center"
                    >
                      <div className="lg:col-span-5 space-y-4">
                        <h3 className="text-lg sm:text-xl font-bold text-slate-950">
                          Scoped score entry with automatic validation
                        </h3>
                        <p className="text-sm text-slate-600 leading-relaxed">
                          Teachers see only their assigned classes and subjects. Continuous assessment and exam components validate against school limits, save drafts safely, and lock once approved by management.
                        </p>
                      </div>
                      <div className="lg:col-span-7 bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5 overflow-x-auto">
                        <table className="w-full min-w-[460px] text-xs text-left bg-white border border-slate-200 rounded-lg">
                          <thead className="bg-slate-100 text-slate-600 border-b border-slate-200">
                            <tr>
                              <th className="py-2.5 px-3">Student</th>
                              <th className="py-2.5 px-2 text-right">CA 1 (10)</th>
                              <th className="py-2.5 px-2 text-right">CA 2 (10)</th>
                              <th className="py-2.5 px-2 text-right">Assign (10)</th>
                              <th className="py-2.5 px-2 text-right">Exam (70)</th>
                              <th className="py-2.5 px-3 text-right">Total</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                            <tr>
                              <td className="py-2.5 px-3 font-sans font-semibold text-slate-900">Adaeze Chukwuemeka</td>
                              <td className="py-2.5 px-2 text-right">9</td>
                              <td className="py-2.5 px-2 text-right">9</td>
                              <td className="py-2.5 px-2 text-right">10</td>
                              <td className="py-2.5 px-2 text-right">62</td>
                              <td className="py-2.5 px-3 text-right font-bold text-[#0F4C46]">90</td>
                            </tr>
                            <tr>
                              <td className="py-2.5 px-3 font-sans font-semibold text-slate-900">Khadijah Abdullahi</td>
                              <td className="py-2.5 px-2 text-right">9</td>
                              <td className="py-2.5 px-2 text-right">8</td>
                              <td className="py-2.5 px-2 text-right">9</td>
                              <td className="py-2.5 px-2 text-right">57</td>
                              <td className="py-2.5 px-3 text-right font-bold text-[#0F4C46]">83</td>
                            </tr>
                            <tr>
                              <td className="py-2.5 px-3 font-sans font-semibold text-slate-900">Oluwatobi Adeyemi</td>
                              <td className="py-2.5 px-2 text-right">8</td>
                              <td className="py-2.5 px-2 text-right">7</td>
                              <td className="py-2.5 px-2 text-right">9</td>
                              <td className="py-2.5 px-2 text-right">52</td>
                              <td className="py-2.5 px-3 text-right font-bold text-slate-900">76</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </motion.div>
                  )}

                  {previewTab === 'report' && (
                    <motion.div
                      key="report"
                      initial={{ opacity: 0, y: 2 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={PANEL_SWITCH_TRANSITION}
                      className="p-5 sm:p-6 lg:p-8 grid lg:grid-cols-12 gap-6 lg:gap-8 items-center"
                    >
                      <div className="lg:col-span-5 space-y-4">
                        <h3 className="text-lg sm:text-xl font-bold text-slate-950">
                          Immutable, print-ready terminal report cards
                        </h3>
                        <p className="text-sm text-slate-600 leading-relaxed">
                          Generate verified student report cards combining approved subject marks, attendance summaries, class averages, and management remarks. Published reports lock automatically and print cleanly as A4 PDFs.
                        </p>
                      </div>
                      <div className="lg:col-span-7 bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
                        <div className="border-b border-slate-300 pb-3 flex flex-col sm:flex-row sm:justify-between sm:items-start gap-1">
                          <div>
                            <p className="text-sm font-bold text-slate-950">OAKRIDGE ROYAL ACADEMY, LEKKI</p>
                            <p className="text-xs text-slate-500">First Term Terminal Transcript · 2026/2027</p>
                          </div>
                          <span className="text-xs font-mono font-semibold text-emerald-700">Published v1</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3 text-xs">
                          <div>
                            <span className="text-slate-500">Student:</span>{' '}
                            <span className="font-semibold">Adaeze C.</span>
                          </div>
                          <div>
                            <span className="text-slate-500">Attendance:</span>{' '}
                            <span className="font-mono font-semibold">62/64 days</span>
                          </div>
                          <div>
                            <span className="text-slate-500">Average:</span>{' '}
                            <span className="font-mono font-bold text-[#0F4C46]">88.0% (Pos 1/4)</span>
                          </div>
                        </div>
                        <p className="text-xs text-slate-600 bg-white p-3 border border-slate-200 rounded">
                          Principal Remark: "An exemplary First Term performance. Keep soaring."
                        </p>
                      </div>
                    </motion.div>
                  )}

                  {previewTab === 'bursar' && (
                    <motion.div
                      key="bursar"
                      initial={{ opacity: 0, y: 2 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={PANEL_SWITCH_TRANSITION}
                      className="p-5 sm:p-6 lg:p-8 grid lg:grid-cols-12 gap-6 lg:gap-8 items-center"
                    >
                      <div className="lg:col-span-5 space-y-4">
                        <h3 className="text-lg sm:text-xl font-bold text-slate-950">
                          Clear distinction between bank balances & unpaid invoices
                        </h3>
                        <p className="text-sm text-slate-600 leading-relaxed">
                          Track partial or full fee settlements across Bank Transfer, POS, Cash, and Paystack. Issue unique receipts, log school expenses, and audit refunds without silent deletions.
                        </p>
                      </div>
                      <div className="lg:col-span-7 bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          <div className="bg-white p-3.5 border border-slate-200 rounded-lg">
                            <p className="text-slate-500">Actual Zenith Bank + Petty Cash</p>
                            <p className="text-lg font-bold font-mono tabular-nums text-slate-950 mt-0.5">
                              ₦4,862,000
                            </p>
                          </div>
                          <div className="bg-white p-3.5 border border-slate-200 rounded-lg">
                            <p className="text-slate-500">Outstanding Student Receivables</p>
                            <p className="text-lg font-bold font-mono tabular-nums text-amber-700 mt-0.5">
                              ₦610,000
                            </p>
                          </div>
                        </div>
                        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100 text-xs">
                          <div className="p-3 flex flex-col sm:flex-row sm:justify-between gap-1">
                            <span className="font-mono text-slate-600">RCP-ORA-2026-0005</span>
                            <span className="text-slate-800">Amara Eze (Partial Tuition)</span>
                            <span className="font-mono font-semibold text-emerald-700">+₦200,000</span>
                          </div>
                          <div className="p-3 flex flex-col sm:flex-row sm:justify-between gap-1">
                            <span className="font-mono text-slate-600">PAY-2026-10</span>
                            <span className="text-slate-800">October Staff Payroll (18 Staff)</span>
                            <span className="font-mono font-semibold text-slate-900">-₦540,000</span>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </div>
              </section>
            )}

            {/* Core Capabilities Asymmetric Bento */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 lg:py-20">
              <div className="max-w-2xl mb-10 sm:mb-12">
                <p className="text-xs font-semibold tracking-wide text-[#0F4C46] mb-2">
                  Platform Architecture
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-slate-950 [text-wrap:balance] mb-3">
                  Structured around real Nigerian private school governance
                </h2>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                  Built to preserve academic history across promotions, separate bursary accounting from classroom instruction, and enforce strict multi-school isolation.
                </p>
              </div>

              <div className="grid md:grid-cols-3 gap-5 sm:gap-6">
                <div className="md:col-span-2 p-6 sm:p-8 bg-white border border-slate-200 rounded-2xl flex flex-col justify-between shadow-[0_1px_3px_rgba(15,23,42,0.03)] hover:-translate-y-0.5 hover:border-slate-300 transition-[transform,border-color,box-shadow] duration-100">
                  <div>
                    <div className="flex items-center gap-2.5 text-[#0F4C46] mb-4">
                      <FileSpreadsheet className="w-5 h-5" />
                      <span className="text-sm font-semibold">01. Controlled Report Card Pipeline</span>
                    </div>
                    <h3 className="text-xl font-bold text-slate-950 mb-3">
                      Teachers submit scores; only management approves and publishes official reports
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
                      Define custom CA and examination weights, grade boundaries, and ranking policies. Teachers enter scores strictly for assigned classes and subjects, while principals review, return discrepancies, approve, and publish locked PDF transcripts.
                    </p>
                  </div>
                  <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap gap-5 text-xs text-slate-500">
                    <span>Configurable CA & Exam Weights</span>
                    <span>·</span>
                    <span>Immutable Published Versions</span>
                    <span>·</span>
                    <span>Controlled Audited Reopen</span>
                  </div>
                </div>

                <div className="p-8 bg-slate-950 text-white border border-slate-800 rounded-2xl flex flex-col justify-between hover:-translate-y-0.5 transition-[transform,border-color] duration-100">
                  <div>
                    <div className="flex items-center gap-2.5 text-teal-300 mb-4">
                      <Landmark className="w-5 h-5" />
                      <span className="text-sm font-semibold">02. Bursary & Cash Flow</span>
                    </div>
                    <h3 className="text-xl font-bold mb-3">
                      Accurate Naira accounting from invoice to bank balance
                    </h3>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      Issue class-based invoices, record partial or full payments via Bank Transfer, POS, Cash, or Paystack references, log expenses, and track actual cash balances apart from unpaid fees.
                    </p>
                  </div>
                  <div className="mt-6 pt-5 border-t border-slate-800 text-xs text-slate-400">
                    Controlled reversals & audit trails — never silent deletion.
                  </div>
                </div>

                <div className="p-8 bg-white border border-slate-200 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.03)] hover:-translate-y-0.5 hover:border-slate-300 transition-[transform,border-color,box-shadow] duration-100">
                  <div className="flex items-center gap-2.5 text-[#0F4C46] mb-4">
                    <Users className="w-5 h-5" />
                    <span className="text-sm font-semibold">03. Student & Staff Registers</span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-950 mb-2">
                    Admission-to-graduation lifecycle
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Auto-generate admission IDs, manage guardian contacts, restrict medical notes, record daily attendance, and run bulk class promotions or CSV imports.
                  </p>
                </div>

                <div className="p-8 bg-white border border-slate-200 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.03)] hover:-translate-y-0.5 hover:border-slate-300 transition-[transform,border-color,box-shadow] duration-100">
                  <div className="flex items-center gap-2.5 text-[#0F4C46] mb-4">
                    <BookOpen className="w-5 h-5" />
                    <span className="text-sm font-semibold">04. Dual E-Book Library</span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-950 mb-2">
                    Central curriculum & school uploads
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Pair licensed NERDC-aligned texts with school-uploaded teaching packs, complete with an inline chapter reader, class filtering, and teacher bookmarks.
                  </p>
                </div>

                <div className="p-8 bg-white border border-slate-200 rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.03)] hover:-translate-y-0.5 hover:border-slate-300 transition-[transform,border-color,box-shadow] duration-100">
                  <div className="flex items-center gap-2.5 text-[#0F4C46] mb-4">
                    <Lock className="w-5 h-5" />
                    <span className="text-sm font-semibold">05. Multi-Tenant Isolation</span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-950 mb-2">
                    Strict workspace boundaries
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Every API request validates school membership and role permissions on the server. Teachers cannot view finances, and schools cannot access another school's records.
                  </p>
                </div>
              </div>
            </section>
          </>
        )}

        {(page === 'how-it-works' || page === 'about') && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 lg:py-24">
            <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-stretch mb-12 sm:mb-16">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-xs font-semibold tracking-wide text-[#0F4C46] mb-3">
                  {page === 'about' ? 'About SchoolHub' : 'Operational Workflow'}
                </p>
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-[-0.02em] text-slate-950 [text-wrap:balance] mb-5">
                  Built to bring order, speed, and financial clarity to private schools
                </h1>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed mb-6">
                  Private nursery, primary, and secondary schools manage thousands of academic marks, fee receipts, and attendance records every term. SchoolHub replaces disconnected spreadsheets and paper ledgers with one unified platform.
                </p>
                <div className="p-5 sm:p-6 bg-white border border-slate-200 rounded-xl shadow-xs">
                  <p className="text-sm text-slate-800 leading-relaxed">
                    "Before SchoolHub, compiling First Term report cards for JSS and SSS took our staff two weeks of spreadsheet reconciliation. Last term, teachers submitted marks online and we published verified PDF report cards in 48 hours."
                  </p>
                  <p className="text-xs font-semibold text-slate-900 mt-4">
                    Dr. Adewale Ogunleye
                  </p>
                  <p className="text-xs text-slate-500">
                    Principal & Proprietor, Oakridge Royal Academy, Lekki Phase 1, Lagos
                  </p>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="h-64 sm:h-80 lg:h-full lg:min-h-[340px] rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-slate-900">
                  {classroomImgFailed ? (
                    <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-slate-900 via-[#0F4C46] to-slate-950 text-white">
                      <BookOpen className="w-10 h-10 text-teal-200 mb-3" />
                      <p className="text-base font-bold font-display">Academic Operations Workflow</p>
                      <p className="text-xs text-slate-300 mt-1 max-w-xs">
                        Structured classroom score entry, moderation, and official report publication.
                      </p>
                    </div>
                  ) : (
                    <img
                      src="/src/assets/images/classroom_teacher_session_1796672959338.jpg"
                      alt="Teacher instructing secondary school students in classroom"
                      referrerPolicy="no-referrer"
                      onError={() => setClassroomImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-10 sm:pt-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
              <div>
                <p className="text-sm font-bold text-[#0F4C46] mb-2">01. Register & Structure</p>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Create your school workspace, configure sessions, terms, departments, class arms, and grading scales.
                </p>
              </div>
              <div>
                <p className="text-sm font-bold text-[#0F4C46] mb-2">02. Onboard Staff & Students</p>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Assign teachers to exact classes and subjects, and enroll or CSV-import student profiles with guardians.
                </p>
              </div>
              <div>
                <p className="text-sm font-bold text-[#0F4C46] mb-2">03. Submit & Approve Marks</p>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Teachers save drafts and submit scores; management reviews, generates, approves, and publishes report cards.
                </p>
              </div>
              <div>
                <p className="text-sm font-bold text-[#0F4C46] mb-2">04. Track Fees & Cash Flow</p>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Issue invoices, print receipts for full or partial payments, log expenses, and reconcile bank balances.
                </p>
              </div>
            </div>
          </section>
        )}

        {page === 'pricing' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 lg:py-24 space-y-12 sm:space-y-16">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-wide text-[#0F4C46] mb-2">
                Transparent Subscriptions
              </p>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-[-0.02em] text-slate-950 [text-wrap:balance] mb-4">
                Predictable monthly pricing for every school size
              </h1>
              <p className="text-sm sm:text-base text-slate-600">
                Every plan includes isolated tenant storage, role-based access control, and full academic history preservation.
              </p>
            </div>

            <div className="grid lg:grid-cols-3 gap-6">
              <div className="p-8 bg-white border border-slate-200 rounded-2xl flex flex-col justify-between shadow-xs hover:-translate-y-0.5 hover:border-slate-300 transition-[transform,border-color,box-shadow] duration-100">
                <div>
                  <p className="text-xs font-medium text-slate-500 mb-1">For early-stage primary & day schools</p>
                  <h2 className="text-2xl font-bold text-slate-950 mb-4">Starter Plan</h2>
                  <p className="text-3xl font-bold text-slate-950 tabular-nums mb-6">
                    ₦15,000 <span className="text-sm font-normal text-slate-500">/ month</span>
                  </p>
                  <ul className="space-y-3 text-sm text-slate-700 border-t border-slate-100 pt-6">
                    <li className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-[#0F4C46] shrink-0 mt-0.5" />
                      <span>Up to 350 active student records</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-[#0F4C46] shrink-0 mt-0.5" />
                      <span>Class, arm, subject & teacher assignments</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-[#0F4C46] shrink-0 mt-0.5" />
                      <span>Score submission & management PDF report cards</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-[#0F4C46] shrink-0 mt-0.5" />
                      <span>School-uploaded teaching resources</span>
                    </li>
                  </ul>
                </div>
                <button
                  onClick={() => onOpenRegister('Starter')}
                  className="mt-8 w-full py-2.5 px-4 text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 active:scale-[0.985] rounded-lg transition-[transform,background-color] duration-100 cursor-pointer"
                >
                  Start with Starter
                </button>
              </div>

              <div className="p-8 bg-slate-950 text-white border border-slate-800 rounded-2xl flex flex-col justify-between shadow-md hover:-translate-y-0.5 transition-[transform,border-color] duration-100">
                <div>
                  <p className="text-xs font-medium text-teal-300 mb-1">For full-operations private schools</p>
                  <h2 className="text-2xl font-bold mb-4">Professional Plan</h2>
                  <p className="text-3xl font-bold tabular-nums mb-6">
                    ₦35,000 <span className="text-sm font-normal text-slate-400">/ month</span>
                  </p>
                  <ul className="space-y-3 text-sm text-slate-200 border-t border-slate-800 pt-6">
                    <li className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                      <span>Unlimited students & full staff RBAC accounts</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                      <span>Complete fees, invoices, receipts & reversals</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                      <span>Income, expenses, bank & cash-flow ledger</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                      <span>Central NERDC e-book library + school uploads</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                      <span>Student & staff attendance + full audit trail logs</span>
                    </li>
                  </ul>
                </div>
                <button
                  onClick={() => onOpenRegister('Professional')}
                  className="mt-8 w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-teal-700 active:scale-[0.985] rounded-lg transition-[transform,background-color] duration-100 cursor-pointer"
                >
                  Choose Professional
                </button>
              </div>

              <div className="p-8 bg-white border border-slate-200 rounded-2xl flex flex-col justify-between shadow-xs hover:-translate-y-0.5 hover:border-slate-300 transition-[transform,border-color,box-shadow] duration-100">
                <div>
                  <p className="text-xs font-medium text-slate-500 mb-1">For school groups & multi-campus networks</p>
                  <h2 className="text-2xl font-bold text-slate-950 mb-4">Enterprise Plan</h2>
                  <p className="text-3xl font-bold text-slate-950 tabular-nums mb-6">
                    Custom <span className="text-sm font-normal text-slate-500">/ annual agreement</span>
                  </p>
                  <ul className="space-y-3 text-sm text-slate-700 border-t border-slate-100 pt-6">
                    <li className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-[#0F4C46] shrink-0 mt-0.5" />
                      <span>Multi-campus governance under one organization</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-[#0F4C46] shrink-0 mt-0.5" />
                      <span>Custom report card templates & crest branding</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-[#0F4C46] shrink-0 mt-0.5" />
                      <span>Dedicated staff onboarding & spreadsheet migration</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-[#0F4C46] shrink-0 mt-0.5" />
                      <span>Priority SLA support & custom payment gateway setup</span>
                    </li>
                  </ul>
                </div>
                <button
                  onClick={() => onOpenRegister('Enterprise')}
                  className="mt-8 w-full py-2.5 px-4 text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  Register Enterprise Workspace
                </button>
              </div>
            </div>

            {/* Plan Comparison Matrix */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 bg-slate-50">
                <h3 className="text-sm font-bold text-slate-900">Plan Limits & Capabilities</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="py-3 px-6">Capability</th>
                      <th className="py-3 px-6">Starter</th>
                      <th className="py-3 px-6">Professional</th>
                      <th className="py-3 px-6">Enterprise</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    <tr>
                      <td className="py-3 px-6 font-medium text-slate-900">Active Student Capacity</td>
                      <td className="py-3 px-6 font-mono">Up to 350</td>
                      <td className="py-3 px-6 font-mono">Unlimited</td>
                      <td className="py-3 px-6 font-mono">Unlimited (Multi-campus)</td>
                    </tr>
                    <tr>
                      <td className="py-3 px-6 font-medium text-slate-900">Report Card Approval & PDF</td>
                      <td className="py-3 px-6">Included</td>
                      <td className="py-3 px-6">Included + Audited Reopen</td>
                      <td className="py-3 px-6">Custom Templates</td>
                    </tr>
                    <tr>
                      <td className="py-3 px-6 font-medium text-slate-900">Bursary, Invoices & Cash Flow</td>
                      <td className="py-3 px-6 text-slate-500">Basic Fee List</td>
                      <td className="py-3 px-6">Full Ledger & Bank Reconciliation</td>
                      <td className="py-3 px-6">Multi-Campus Consolidation</td>
                    </tr>
                    <tr>
                      <td className="py-3 px-6 font-medium text-slate-900">E-Book Resource Library</td>
                      <td className="py-3 px-6">School Uploads Only</td>
                      <td className="py-3 px-6">Central NERDC + School Uploads</td>
                      <td className="py-3 px-6">Central + Custom Licensing</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {page === 'contact' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 lg:py-20">
            <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-start">
              <div className="lg:col-span-5 space-y-6">
                <div>
                  <p className="text-xs font-semibold tracking-wide text-[#0F4C46] mb-2">
                    Implementation &amp; Onboarding
                  </p>
                  <h1 className="text-2xl sm:text-3xl font-bold text-slate-950 [text-wrap:balance] mb-3">
                    Contact SchoolHub Onboarding
                  </h1>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                    Speak with our Lagos and Abuja implementation specialists regarding pilot onboarding, CSV record migration, or multi-campus agreements.
                  </p>
                </div>

                <div className="p-6 bg-white border border-slate-200 rounded-2xl space-y-4 text-sm shadow-xs">
                  <div>
                    <p className="text-xs font-semibold text-slate-500">Migration &amp; Onboarding</p>
                    <p className="font-semibold text-slate-950 mt-0.5">
                      Spreadsheet import for students, classes &amp; opening balances
                    </p>
                  </div>
                  <div className="border-t border-slate-100 pt-4">
                    <p className="text-xs font-semibold text-slate-500">Regional Desks</p>
                    <p className="font-semibold text-slate-950 mt-0.5">Lagos · Abuja · Ibadan · Port Harcourt</p>
                  </div>
                  <div className="border-t border-slate-100 pt-4">
                    <p className="text-xs font-semibold text-slate-500">Response Commitment</p>
                    <p className="text-slate-700 mt-0.5">Within 1 business day for verified school inquiries.</p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7">
                {contactState.reference && (
                  <div className="mb-6 p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-sm text-emerald-900">
                    Inquiry received (Reference <span className="font-mono font-semibold">{contactState.reference}</span>). Our onboarding team will respond within one business day.
                  </div>
                )}
                {contactState.error && (
                  <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800">
                    {contactState.error}
                  </div>
                )}

                <form onSubmit={handleContactSubmit} className="space-y-5 bg-white p-5 sm:p-8 border border-slate-200 rounded-2xl shadow-xs">
              <div className="grid sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Your Name</label>
                  <input
                    required
                    value={contactForm.name}
                    onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
                    placeholder="Mrs. Folake Adeyemi"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Email Address</label>
                  <input
                    required
                    type="email"
                    value={contactForm.email}
                    onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
                    placeholder="principal@school.edu.ng"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">School Name</label>
                <input
                  value={contactForm.schoolName}
                  onChange={(e) => setContactForm({ ...contactForm, schoolName: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
                  placeholder="Emerald Crest Montessori, Ibadan"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Message</label>
                <textarea
                  required
                  rows={4}
                  value={contactForm.message}
                  onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C46]/25 focus:border-[#0F4C46]"
                  placeholder="Tell us about your student population and target term launch..."
                />
              </div>
              <button
                disabled={contactState.submitting}
                type="submit"
                className="w-full sm:w-auto px-6 py-2.5 text-sm font-semibold text-white bg-[#0F4C46] rounded-lg hover:bg-[#0B3B36] active:scale-[0.985] transition-[transform,background-color] duration-100 cursor-pointer disabled:opacity-60"
              >
                {contactState.submitting ? 'Sending...' : 'Send Inquiry'}
              </button>
            </form>
              </div>
            </div>
          </section>
        )}

        {page === 'privacy' && (
          <section className="max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-6">
            <div className="flex items-center gap-2 text-[#0F4C46] text-sm font-semibold">
              <ShieldCheck className="w-4 h-4" />
              <span>Nigeria Data Protection Act (NDPA) Alignment</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-950">Privacy Policy</h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Each school registered on SchoolHub acts as the Data Controller for its student, guardian, staff, academic, and financial records. SchoolHub operates strictly as a multi-tenant Data Processor enforcing workspace isolation, role-based access controls, and restricted access to children's medical and personal records.
            </p>
            <p className="text-sm text-slate-600 leading-relaxed">
              Schools retain full ownership and export rights over their records at all times. Platform administrators do not casually access children's personal data or school financial ledgers; any exceptional support inspection requires explicit justification and leaves an immutable audit entry.
            </p>
          </section>
        )}

        {page === 'terms' && (
          <section className="max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-6">
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-950">Terms of Service</h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Registered schools certify that uploaded teaching resources and e-books are either school-authored, open educational resources, or properly licensed for classroom distribution. SchoolHub reserves the right to act on verified copyright notices.
            </p>
            <p className="text-sm text-slate-600 leading-relaxed">
              Subscriptions are billed monthly or annually in Nigerian Naira (₦). Schools may export their student, academic, and financial registers in CSV or printable PDF formats prior to workspace closure.
            </p>
          </section>
        )}
        </motion.div>
      </main>

      {/* Conversion Banner on Public Pages */}
      {(page === 'home' || page === 'features' || page === 'how-it-works') && (
        <section className="bg-slate-950 text-white border-t border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-14 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
                Ready to bring your school's academics and finances onto one system?
              </h2>
              <p className="text-sm text-slate-300 mt-1.5">
                Register your school workspace in under two minutes or explore a live pilot campus.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 w-full md:w-auto shrink-0">
              <button
                onClick={() => onOpenRegister('Professional')}
                className="flex-1 sm:flex-none px-5 py-2.5 text-sm font-semibold text-white bg-[#0F4C46] hover:bg-teal-700 active:scale-[0.985] rounded-lg transition-[transform,background-color] duration-100 cursor-pointer whitespace-nowrap text-center"
              >
                Register Your School
              </button>
              <button
                onClick={onOpenLogin}
                className="flex-1 sm:flex-none px-5 py-2.5 text-sm font-semibold text-slate-200 border border-slate-700 hover:bg-slate-900 active:scale-[0.985] rounded-lg transition-[transform,background-color] duration-100 cursor-pointer whitespace-nowrap text-center"
              >
                Explore Demo
              </button>
            </div>
          </div>
        </section>
      )}

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 text-sm text-slate-600">
          <div>
            <p className="font-bold text-slate-950 font-display">SchoolHub</p>
            <p className="text-xs text-slate-500 mt-1">
              Multi-tenant school operating system for private schools across Nigeria.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs">
            <button onClick={() => handleNav('about')} className="hover:text-slate-900 cursor-pointer">
              About
            </button>
            <button onClick={() => handleNav('features')} className="hover:text-slate-900 cursor-pointer">
              Features
            </button>
            <button onClick={() => handleNav('pricing')} className="hover:text-slate-900 cursor-pointer">
              Pricing
            </button>
            <button onClick={() => handleNav('contact')} className="hover:text-slate-900 cursor-pointer">
              Contact
            </button>
            <button onClick={() => handleNav('privacy')} className="hover:text-slate-900 cursor-pointer">
              Privacy Policy
            </button>
            <button onClick={() => handleNav('terms')} className="hover:text-slate-900 cursor-pointer">
              Terms of Service
            </button>
          </div>
        </div>
      </footer>
    </div>
    </MotionConfig>
  );
};
