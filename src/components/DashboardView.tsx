import { useMemo, useRef, useState, type MouseEvent } from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import {
  Activity,
  ArrowRight,
  BookOpen,
  Building2,
  CalendarCheck,
  Clock,
  Cpu,
  GraduationCap,
  Play,
  Users,
} from 'lucide-react';
import innovationUniversityImg from '../assets/images/innovation_university.png';
import {
  TACTILE_SPRING,
  interactiveButtonMotion,
  staggerContainerVariants,
  staggerItemVariants,
} from './MotionPrimitives';
import type {
  ActivityItem,
  AlgorithmType,
  Course,
  ExamDay,
  Room,
  ScheduleRun,
  Student,
  TimeSlot,
} from '../types';

interface DashboardViewProps {
  students: Student[];
  courses: Course[];
  rooms: Room[];
  examDays: ExamDay[];
  timeSlots: TimeSlot[];
  latestSchedule: ScheduleRun | null;
  recentActivities: ActivityItem[];
  onNavigate: (
    tab: 'students' | 'courses' | 'rooms' | 'schedule' | 'algorithms' | 'compare' | 'export'
  ) => void;
  onStartNewSchedule: () => void;
  onSelectAlgorithm: (alg: AlgorithmType) => void;
  onOpenTimetable: () => void;
}

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function DashboardView({
  students,
  courses,
  rooms,
  examDays,
  timeSlots,
  latestSchedule,
  recentActivities,
  onNavigate,
  onStartNewSchedule,
  onOpenTimetable,
}: DashboardViewProps) {
  const [imageLoaded, setImageLoaded] = useState(false);
  const heroRef = useRef<HTMLDivElement | null>(null);

  const activeCourses = useMemo(() => courses.filter((c) => c.exam_enabled), [courses]);
  const activeRooms = useMemo(() => rooms.filter((r) => r.selected), [rooms]);
  const activeDays = useMemo(() => examDays.filter((d) => d.selected), [examDays]);
  const activeSlots = useMemo(() => timeSlots.filter((s) => s.selected), [timeSlots]);

  // Subtle interactive mouse & scroll parallax for the Innovation University Hero Section
  const rawMouseX = useMotionValue(0);
  const rawMouseY = useMotionValue(0);
  const smoothMouseX = useSpring(rawMouseX, { stiffness: 135, damping: 22, mass: 0.65 });
  const smoothMouseY = useSpring(rawMouseY, { stiffness: 135, damping: 22, mass: 0.65 });

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });

  const frameRotateY = useTransform(smoothMouseX, [-0.5, 0.5], [-2.5, 2.5]);
  const frameRotateX = useTransform(smoothMouseY, [-0.5, 0.5], [2, -2]);
  const campusImgX = useTransform(smoothMouseX, [-0.5, 0.5], [-14, 14]);
  const campusImgY = useTransform(smoothMouseY, [-0.5, 0.5], [-10, 10]);
  const scrollImgY = useTransform(scrollYProgress, [0, 1], [0, 22]);

  const spotX = useTransform(smoothMouseX, [-0.5, 0.5], ['18%', '82%']);
  const spotY = useTransform(smoothMouseY, [-0.5, 0.5], ['18%', '82%']);
  const spotlightGradient = useMotionTemplate`radial-gradient(circle at ${spotX} ${spotY}, rgba(147, 197, 253, 0.16) 0%, rgba(124, 58, 237, 0.08) 32%, transparent 62%)`;

  const hudX = useTransform(smoothMouseX, [-0.5, 0.5], [5, -5]);
  const hudY = useTransform(smoothMouseY, [-0.5, 0.5], [4, -4]);

  const handleHeroMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    rawMouseX.set(Math.max(-0.5, Math.min(0.5, nx)));
    rawMouseY.set(Math.max(-0.5, Math.min(0.5, ny)));
  };

  const handleHeroMouseLeave = () => {
    rawMouseX.set(0);
    rawMouseY.set(0);
  };

  const quickStats = [
    {
      label: 'Total Students',
      value: students.length,
      icon: Users,
      iconStyle:
        'bg-blue-50 text-blue-600 border-blue-200/70 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-400/25',
      onClick: () => onNavigate('students'),
    },
    {
      label: 'Total Courses',
      value: courses.length,
      icon: BookOpen,
      iconStyle:
        'bg-violet-50 text-violet-600 border-violet-200/70 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-400/25',
      onClick: () => onNavigate('courses'),
    },
    {
      label: 'Available Rooms',
      value: activeRooms.length,
      icon: Building2,
      iconStyle:
        'bg-sky-50 text-sky-600 border-sky-200/70 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-400/25',
      onClick: () => onNavigate('rooms'),
    },
    {
      label: 'Scheduled Exams',
      value: latestSchedule ? latestSchedule.assignments.length : 0,
      icon: CalendarCheck,
      iconStyle:
        'bg-emerald-50 text-emerald-600 border-emerald-200/70 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/25',
      onClick: () => (latestSchedule ? onOpenTimetable() : onStartNewSchedule()),
    },
  ];

  const quickActions = [
    {
      title: 'Manage Students',
      hint: `${students.length} students`,
      icon: Users,
      accent:
        'text-blue-600 bg-blue-50 border-blue-200/70 dark:text-blue-300 dark:bg-blue-500/15 dark:border-blue-400/25',
      onClick: () => onNavigate('students'),
    },
    {
      title: 'Manage Courses',
      hint: `${activeCourses.length} active`,
      icon: BookOpen,
      accent:
        'text-violet-600 bg-violet-50 border-violet-200/70 dark:text-violet-300 dark:bg-violet-500/15 dark:border-violet-400/25',
      onClick: () => onNavigate('courses'),
    },
    {
      title: 'Manage Rooms',
      hint: `${activeDays.length} days · ${activeSlots.length} slots`,
      icon: Building2,
      accent:
        'text-sky-600 bg-sky-50 border-sky-200/70 dark:text-sky-300 dark:bg-sky-500/15 dark:border-sky-400/25',
      onClick: () => onNavigate('rooms'),
    },
    {
      title: 'View Schedule',
      hint: latestSchedule
        ? `${latestSchedule.algorithm === 'ASTAR' ? 'A*' : latestSchedule.algorithm}`
        : 'Not generated',
      icon: CalendarCheck,
      accent:
        'text-indigo-600 bg-indigo-50 border-indigo-200/70 dark:text-indigo-300 dark:bg-indigo-500/15 dark:border-indigo-400/25',
      onClick: () => (latestSchedule ? onOpenTimetable() : onStartNewSchedule()),
    },
  ];

  const visibleActivities = recentActivities.slice(0, 4);

  const getActivityCategoryStyle = (category: ActivityItem['category']) => {
    switch (category) {
      case 'schedule':
        return {
          icon: CalendarCheck,
          badge:
            'bg-blue-50 text-blue-600 border-blue-200/70 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-400/25',
          target: () => (latestSchedule ? onOpenTimetable() : onStartNewSchedule()),
        };
      case 'students':
        return {
          icon: Users,
          badge:
            'bg-violet-50 text-violet-600 border-violet-200/70 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-400/25',
          target: () => onNavigate('students'),
        };
      case 'courses':
        return {
          icon: BookOpen,
          badge:
            'bg-sky-50 text-sky-600 border-sky-200/70 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-400/25',
          target: () => onNavigate('courses'),
        };
      case 'rooms':
        return {
          icon: Building2,
          badge:
            'bg-emerald-50 text-emerald-600 border-emerald-200/70 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/25',
          target: () => onNavigate('rooms'),
        };
    }
  };

  return (
    <motion.div
      variants={staggerContainerVariants}
      initial="initial"
      animate="animate"
      className="space-y-6 pb-8 max-w-6xl mx-auto"
    >
      {/* 1. MAIN HERO SECTION (Preserves Innovation University photo, title, and main action buttons) */}
      <motion.section
        ref={heroRef}
        onMouseMove={handleHeroMouseMove}
        onMouseLeave={handleHeroMouseLeave}
        variants={staggerItemVariants}
        style={{ perspective: 1200 }}
        className="relative"
      >
        <motion.div
          style={{
            rotateX: frameRotateX,
            rotateY: frameRotateY,
            transformStyle: 'preserve-3d',
          }}
          className="group relative rounded-[28px] overflow-hidden border border-slate-200/80 dark:border-white/20 bg-[#121620] shadow-[0_24px_60px_rgba(15,23,42,0.16)] dark:shadow-[0_28px_75px_rgba(0,0,0,0.5)] min-h-[340px] sm:min-h-[390px] flex flex-col justify-between p-6 sm:p-9"
        >
          {/* Real Innovation University Campus Photo Background Parallax Layer */}
          <motion.div
            style={{ x: campusImgX, y: campusImgY }}
            className="absolute inset-0 pointer-events-none"
          >
            <motion.img
              src={innovationUniversityImg}
              alt="Innovation University campus building and examination courtyard"
              referrerPolicy="no-referrer"
              onLoad={() => setImageLoaded(true)}
              style={{ y: scrollImgY }}
              className={`w-full h-full object-cover object-[22%_42%] scale-[1.09] brightness-[0.88] contrast-[1.05] transition-opacity duration-700 ${
                imageLoaded ? 'opacity-100' : 'opacity-0'
              }`}
            />
          </motion.div>

          {/* Atmospheric Scrim — Keeps Campus Architecture Visible While Ensuring High Contrast */}
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
            style={{
              backgroundImage:
                'linear-gradient(180deg, rgba(16,20,28,0.18) 0%, rgba(16,20,28,0.14) 36%, rgba(12,15,22,0.86) 100%), linear-gradient(90deg, rgba(12,15,22,0.74) 0%, rgba(12,15,22,0.32) 52%, rgba(12,15,22,0.12) 100%)',
            }}
          />

          {/* Cursor-Reactive Spotlight Sheen */}
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-75 group-hover:opacity-100 transition-opacity duration-300"
            style={{ backgroundImage: spotlightGradient }}
          />

          {/* Top University Identity Badge */}
          <motion.div
            style={{ x: hudX, y: hudY }}
            className="relative z-10 flex items-center justify-between gap-3"
          >
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/40 backdrop-blur-md border border-white/20 text-xs font-medium text-white">
              <GraduationCap className="w-3.5 h-3.5 text-[#93C5FD]" />
              <span>Innovation University</span>
            </div>

            {latestSchedule && (
              <button
                type="button"
                onClick={onOpenTimetable}
                title="View latest timetable"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/40 backdrop-blur-md border border-white/20 hover:border-white/45 text-xs font-medium text-white/95 cursor-pointer"
              >
                <span>
                  {latestSchedule.algorithm === 'ASTAR' ? 'A*' : latestSchedule.algorithm} ·{' '}
                  {latestSchedule.assignments.length} exams
                </span>
              </button>
            )}
          </motion.div>

          {/* Main Heading + Action Buttons */}
          <motion.div
            style={{ x: hudX, y: hudY }}
            className="relative z-10 max-w-2xl space-y-4 pt-16"
          >
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-white leading-[1.12] drop-shadow-sm">
              ExamCraft AI:
              <br />
              University Exam Scheduling
            </h1>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <motion.button
                type="button"
                whileHover={{ y: -2, scale: 1.025 }}
                whileTap={{ scale: 0.96 }}
                transition={TACTILE_SPRING}
                onClick={() => onNavigate('students')}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-white text-[#0F172A] text-xs sm:text-sm font-semibold shadow-[0_10px_28px_rgba(0,0,0,0.35)] hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current text-[#2563EB]" />
                <span>Start Scheduling</span>
              </motion.button>

              <motion.button
                type="button"
                {...interactiveButtonMotion}
                onClick={onStartNewSchedule}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-black/45 backdrop-blur-md border border-white/30 hover:bg-black/60 hover:border-white/50 text-white text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap"
              >
                <Cpu className="w-3.5 h-3.5 text-[#93C5FD]" />
                <span>Choose Algorithm</span>
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      </motion.section>

      {/* 2. QUICK STATISTICS (4 Clean Compact Cards Using Real Data) */}
      <motion.section variants={staggerItemVariants} className="space-y-3">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {quickStats.map((stat) => {
            const Icon = stat.icon;
            return (
              <motion.button
                key={stat.label}
                type="button"
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.98 }}
                transition={TACTILE_SPRING}
                onClick={stat.onClick}
                className="glass-panel rounded-2xl p-5 text-left flex items-center justify-between gap-4 hover:border-blue-500/35 dark:hover:border-white/30 transition-colors cursor-pointer"
              >
                <div className="space-y-1 min-w-0">
                  <div className="text-xs font-medium text-slate-500 dark:text-[#94A3B8] truncate">
                    {stat.label}
                  </div>
                  <div className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
                    {stat.value}
                  </div>
                </div>
                <div
                  className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${stat.iconStyle}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
              </motion.button>
            );
          })}
        </div>
      </motion.section>

      {/* 3. QUICK ACTIONS + 4. RECENT ACTIVITY */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Quick Actions */}
        <motion.section
          variants={staggerItemVariants}
          className="lg:col-span-7 glass-panel rounded-3xl p-5 sm:p-6 flex flex-col justify-between space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Quick Actions
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <motion.button
                  key={action.title}
                  type="button"
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.985 }}
                  transition={TACTILE_SPRING}
                  onClick={action.onClick}
                  className="group rounded-2xl p-4 bg-slate-50/90 hover:bg-white border border-slate-200/80 hover:border-blue-400/50 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] dark:border-white/10 dark:hover:border-white/25 flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${action.accent}`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {action.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-[#94A3B8] truncate tabular-nums">
                        {action.hint}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 dark:text-white/40 dark:group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0" />
                </motion.button>
              );
            })}
          </div>
        </motion.section>

        {/* Recent Activity */}
        <motion.section
          variants={staggerItemVariants}
          className="lg:col-span-5 glass-panel rounded-3xl p-5 sm:p-6 flex flex-col space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-blue-600 dark:text-[#93C5FD]" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Recent Activity
              </h2>
            </div>
          </div>

          {visibleActivities.length === 0 ? (
            <div className="flex-1 flex flex-col justify-between gap-4 rounded-2xl p-4 bg-slate-50/90 border border-slate-200/80 dark:bg-white/[0.03] dark:border-white/10">
              <div className="space-y-1">
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  No recent activity
                </div>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8] tabular-nums">
                  {students.length} students · {activeCourses.length} courses · {activeRooms.length} rooms
                </p>
              </div>
              <button
                type="button"
                onClick={onStartNewSchedule}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-[#93C5FD] dark:hover:text-white self-start cursor-pointer"
              >
                <span>Open Schedule</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200/70 dark:divide-white/[0.08] flex-1">
              {visibleActivities.map((item) => {
                const meta = getActivityCategoryStyle(item.category);
                const Icon = meta.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={meta.target}
                    className="w-full py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-left group cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${meta.badge}`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-[#93C5FD] transition-colors truncate">
                          {item.action}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-[#94A3B8] truncate">
                          {item.detail}
                        </div>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 dark:text-[#64748B] whitespace-nowrap shrink-0 tabular-nums">
                      <Clock className="w-3 h-3" />
                      {formatRelativeTime(item.timestamp)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </motion.section>
      </div>
    </motion.div>
  );
}
