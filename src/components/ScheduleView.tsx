import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  BookOpen,
  Building2,
  Calendar,
  CalendarCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Cpu,
  GitBranch,
  Info,
  Layers,
  Play,
  SlidersHorizontal,
  Table2,
  Users,
  XCircle,
  Zap,
} from 'lucide-react';
import type {
  AlgorithmType,
  Course,
  ExamDay,
  Room,
  ScheduleRun,
  Student,
  TimeSlot,
} from '../types';
import {
  TACTILE_SPRING,
  interactiveButtonMotion,
  primaryCtaMotion,
  staggerContainerVariants,
  staggerItemVariants,
  subViewTransitionVariants,
} from './MotionPrimitives';
import SimulationStage from './SimulationStage';
import TimetableStage from './TimetableStage';

export type ScheduleMode = 'select' | 'result' | 'simulation' | 'timetable';

interface ScheduleViewProps {
  schedule: ScheduleRun | null;
  students: Student[];
  courses: Course[];
  rooms: Room[];
  examDays: ExamDay[];
  timeSlots: TimeSlot[];
  mode: ScheduleMode;
  onModeChange: (mode: ScheduleMode) => void;
  selectedAlgorithm: AlgorithmType;
  onSelectAlgorithm: (alg: AlgorithmType) => void;
  onGenerate: () => void;
  onWatchSimulation: () => void;
  isGenerating: boolean;
  generateError: string | null;
  startPlaySignal: number;
  onNavigateToRooms?: () => void;
}

const ALGORITHM_CARDS: {
  id: AlgorithmType;
  title: string;
  shortDesc: string;
  details: string;
  icon: typeof Layers;
  iconStyle: string;
  selectedGlow: string;
}[] = [
  {
    id: 'BFS',
    title: 'BFS',
    shortDesc: 'Level-by-level FIFO queue search',
    details: 'Explores all partial timetables level-by-level before going deeper.',
    icon: Layers,
    iconStyle:
      'bg-amber-50 text-amber-600 border-amber-200 dark:bg-[#E6A23C]/15 dark:text-[#FDE68A] dark:border-[#E6A23C]/35',
    selectedGlow:
      'border-amber-400 dark:border-[#E6A23C] shadow-[0_0_20px_rgba(230,162,60,0.16)]',
  },
  {
    id: 'DFS',
    title: 'DFS',
    shortDesc: 'Deep search with backtracking',
    details: 'Assigns courses along the first valid branch and backtracks on conflict.',
    icon: GitBranch,
    iconStyle:
      'bg-rose-50 text-rose-600 border-rose-200 dark:bg-[#E05272]/15 dark:text-[#FDA4AF] dark:border-[#E05272]/35',
    selectedGlow:
      'border-rose-400 dark:border-[#E05272] shadow-[0_0_20px_rgba(224,82,114,0.18)]',
  },
  {
    id: 'GREEDY',
    title: 'Greedy Best-First Search',
    shortDesc: 'Fast conflict-degree heuristic',
    details: 'Prioritizes highly conflicted courses and picks low-waste slots.',
    icon: Zap,
    iconStyle:
      'bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-[#38B27B]/15 dark:text-[#6EE7B7] dark:border-[#38B27B]/35',
    selectedGlow:
      'border-emerald-400 dark:border-[#38B27B] shadow-[0_0_20px_rgba(56,178,123,0.16)]',
  },
  {
    id: 'ASTAR',
    title: 'A*',
    shortDesc: 'Optimal spread & room capacity',
    details: 'Balances same-day exam spread penalty and room capacity waste.',
    icon: Compass,
    iconStyle:
      'bg-blue-50 text-blue-600 border-blue-200 dark:bg-[#4E95E6]/15 dark:text-[#93C5FD] dark:border-[#4E95E6]/35',
    selectedGlow:
      'border-blue-500 dark:border-[#4E95E6] shadow-[0_0_20px_rgba(78,149,230,0.18)]',
  },
];

export default function ScheduleView({
  schedule,
  students,
  courses,
  rooms,
  examDays,
  timeSlots,
  mode,
  onModeChange,
  selectedAlgorithm,
  onSelectAlgorithm,
  onGenerate,
  onWatchSimulation,
  isGenerating,
  generateError,
  startPlaySignal,
  onNavigateToRooms,
}: ScheduleViewProps) {
  const activeCourses = courses.filter((c) => c.exam_enabled);
  const activeDays = examDays.filter((d) => d.selected);
  const activeSlots = timeSlots.filter((s) => s.selected);
  const activeRooms = rooms.filter((r) => r.selected);

  const [showCalendarPanel, setShowCalendarPanel] = useState(false);
  const [showInputDetails, setShowInputDetails] = useState(false);
  const [detailTab, setDetailTab] = useState<'students' | 'courses' | 'rooms'>('courses');

  const initialCalDate = useMemo(() => {
    const firstDate = activeDays[0]?.exam_date || examDays[0]?.exam_date;
    if (firstDate) {
      const parsed = new Date(`${firstDate}T00:00:00`);
      if (!Number.isNaN(parsed.getTime())) {
        return { year: parsed.getFullYear(), month: parsed.getMonth() };
      }
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  }, [activeDays, examDays]);

  const [calMonth, setCalMonth] = useState(initialCalDate);
  const [selectedCalDate, setSelectedCalDate] = useState<string>(
    activeDays[0]?.exam_date || examDays[0]?.exam_date || ''
  );

  useEffect(() => {
    if (!selectedCalDate && activeDays[0]?.exam_date) {
      setSelectedCalDate(activeDays[0].exam_date);
      setCalMonth(initialCalDate);
    }
  }, [activeDays, initialCalDate, selectedCalDate]);

  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(calMonth.year, calMonth.month, 1);
    const startWeekday = firstOfMonth.getDay();
    const daysInMonth = new Date(calMonth.year, calMonth.month + 1, 0).getDate();
    const cells: { dateStr: string; dayNum: number }[] = [];
    for (let i = 0; i < startWeekday; i += 1) {
      cells.push({ dateStr: `empty-start-${i}`, dayNum: 0 });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const mm = String(calMonth.month + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      cells.push({ dateStr: `${calMonth.year}-${mm}-${dd}`, dayNum: d });
    }
    return cells;
  }, [calMonth]);

  const monthHeading = useMemo(
    () =>
      new Date(calMonth.year, calMonth.month, 1).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      }),
    [calMonth]
  );

  const scheduledByDate = useMemo(() => {
    const map = new Map<string, NonNullable<ScheduleRun>['assignments']>();
    if (!schedule) return map;
    for (const a of schedule.assignments) {
      const list = map.get(a.exam_date) ?? [];
      list.push(a);
      map.set(a.exam_date, list);
    }
    return map;
  }, [schedule]);

  const maxRoomCapacity =
    activeRooms.length > 0 ? Math.max(...activeRooms.map((r) => r.capacity)) : 0;
  const oversizedCourse = activeCourses.find((c) => c.enrolled_count > maxRoomCapacity);

  const canGenerate =
    students.length > 0 &&
    activeCourses.length > 0 &&
    activeDays.length > 0 &&
    activeSlots.length > 0 &&
    activeRooms.length > 0;

  const isSimulation = mode === 'simulation' && schedule !== null;

  const shiftMonth = (delta: number) => {
    setCalMonth((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const reviewStats = [
    { label: 'Students', value: students.length, icon: Users },
    { label: 'Courses', value: activeCourses.length, icon: BookOpen },
    { label: 'Exam Days', value: activeDays.length, icon: Calendar },
    { label: 'Time Slots', value: activeSlots.length, icon: Clock },
    { label: 'Rooms', value: activeRooms.length, icon: Building2 },
  ];

  return (
    <div className={isSimulation ? 'space-y-3' : 'space-y-6'}>
      {/* Clean Page Header & Mode Switcher */}
      <div
        className={`flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3 border-b border-slate-200 dark:border-white/10 ${
          isSimulation ? 'pb-2.5' : 'pb-4'
        }`}
      >
        <div>
          <h1
            className={`font-display font-bold tracking-tight text-slate-900 dark:text-white ${
              isSimulation ? 'text-lg sm:text-xl' : 'text-2xl sm:text-3xl'
            }`}
          >
            {isSimulation && schedule
              ? `${schedule.algorithm === 'ASTAR' ? 'A*' : schedule.algorithm} Simulation`
              : 'Schedule'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-white/[0.05] border border-slate-200 dark:border-white/10 rounded-full">
          {(
            [
              { id: 'select', label: 'Setup', onClick: () => onModeChange('select'), visible: true },
              { id: 'result', label: 'Results', onClick: () => onModeChange('result'), visible: Boolean(schedule) },
              { id: 'simulation', label: 'Simulation', onClick: onWatchSimulation, visible: Boolean(schedule) },
              { id: 'timetable', label: 'Timetable', onClick: () => onModeChange('timetable'), visible: Boolean(schedule) },
            ] as const
          )
            .filter((t) => t.visible)
            .map((tab) => {
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={tab.onClick}
                  className={`relative px-3.5 py-1.5 text-xs font-semibold rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="schedule-mode-pill"
                      transition={TACTILE_SPRING}
                      className="absolute inset-0 rounded-full bg-gradient-to-r from-[#2563EB] to-[#7C3AED] dark:bg-none dark:bg-[#E05272] shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {/* Setup Flow: STEP 1 -> STEP 2 -> STEP 3 */}
        {mode === 'select' && (
          <motion.div
            key="mode-select"
            variants={subViewTransitionVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className="space-y-6"
          >
            {/* Clean 4-Step Workflow Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              {[
                { num: 1, title: 'Choose Algorithm', active: true, onClick: undefined },
                { num: 2, title: 'Review Inputs', active: true, onClick: undefined },
                { num: 3, title: 'Generate Schedule', active: canGenerate, onClick: undefined },
                {
                  num: 4,
                  title: 'View Results',
                  active: Boolean(schedule),
                  onClick: schedule ? () => onModeChange('result') : undefined,
                },
              ].map((step) => {
                const Tag = step.onClick ? 'button' : 'div';
                return (
                  <Tag
                    key={step.num}
                    type={step.onClick ? 'button' : undefined}
                    onClick={step.onClick}
                    className={`px-3.5 py-2.5 rounded-2xl border flex items-center gap-2.5 text-left transition-colors ${
                      step.onClick
                        ? 'bg-emerald-50/70 border-emerald-200 hover:border-emerald-400 dark:bg-[#38B27B]/10 dark:border-[#38B27B]/35 cursor-pointer'
                        : step.active
                          ? 'bg-white/80 border-slate-200 dark:bg-white/[0.04] dark:border-white/10'
                          : 'bg-slate-50/60 border-slate-200/70 opacity-65 dark:bg-white/[0.02] dark:border-white/[0.06]'
                    }`}
                  >
                    <span className="w-6 h-6 rounded-full bg-slate-100 dark:bg-white/10 text-xs font-bold text-slate-700 dark:text-white flex items-center justify-center shrink-0 tabular-nums">
                      {step.num}
                    </span>
                    <span className="text-xs font-semibold text-slate-800 dark:text-white truncate">
                      {step.title}
                    </span>
                  </Tag>
                );
              })}
            </div>

            {/* STEP 1: Choose Algorithm */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Step 1 · Choose Algorithm
                </h2>
              </div>

              <motion.div
                variants={staggerContainerVariants}
                initial="initial"
                animate="animate"
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
              >
                {ALGORITHM_CARDS.map((alg) => {
                  const Icon = alg.icon;
                  const isSelected = selectedAlgorithm === alg.id;
                  return (
                    <motion.button
                      key={alg.id}
                      type="button"
                      variants={staggerItemVariants}
                      whileHover={{ y: -3 }}
                      whileTap={{ scale: 0.985 }}
                      transition={TACTILE_SPRING}
                      onClick={() => onSelectAlgorithm(alg.id)}
                      className={`text-left p-4 rounded-2xl border transition-all cursor-pointer glass-panel flex flex-col justify-between gap-3 ${
                        isSelected
                          ? alg.selectedGlow
                          : 'hover:border-slate-300 dark:hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div
                          className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${alg.iconStyle}`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span
                            title={alg.details}
                            className="p-1 text-slate-400 hover:text-slate-700 dark:text-[#64748B] dark:hover:text-white"
                          >
                            <Info className="w-3.5 h-3.5" />
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                              isSelected
                                ? 'bg-slate-900 text-white dark:bg-white dark:text-[#090A0F]'
                                : 'bg-slate-100 text-slate-600 dark:bg-white/[0.06] dark:text-[#94A3B8]'
                            }`}
                          >
                            {isSelected ? 'Selected' : 'Select'}
                          </span>
                        </div>
                      </div>

                      <div>
                        <div className="font-display text-sm font-bold text-slate-900 dark:text-white">
                          {alg.title}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5 line-clamp-1">
                          {alg.shortDesc}
                        </p>
                      </div>
                    </motion.button>
                  );
                })}
              </motion.div>
            </section>

            {/* STEP 2: Review Inputs (Compact Stat Cards + Expandable Calendar & Details) */}
            <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Step 2 · Scheduling Overview
                </h2>
                {onNavigateToRooms && (
                  <button
                    type="button"
                    onClick={onNavigateToRooms}
                    className="text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-[#93C5FD] dark:hover:text-white cursor-pointer"
                  >
                    Edit Inputs
                  </button>
                )}
              </div>

              {/* 5 Compact Stat Cards (1 number, 1 label, 1 icon) */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {reviewStats.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.label}
                      className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                          {item.value}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-[#94A3B8]">
                          {item.label}
                        </div>
                      </div>
                      <Icon className="w-4 h-4 text-slate-400 dark:text-[#94A3B8] shrink-0" />
                    </div>
                  );
                })}
              </div>

              {!canGenerate && (
                <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/35 text-xs text-rose-700 dark:text-rose-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                  <span>
                    Select at least 1 student, 1 course, 1 exam day, 1 time slot, and 1 room.
                  </span>
                </div>
              )}

              {oversizedCourse && (
                <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/35 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>
                    {oversizedCourse.code} ({oversizedCourse.enrolled_count} students) exceeds max room capacity ({maxRoomCapacity}).
                  </span>
                </div>
              )}

              {/* Progressive Disclosure Triggers */}
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowCalendarPanel((v) => !v)}
                  className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-full border transition-colors cursor-pointer ${
                    showCalendarPanel
                      ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-white/15 dark:text-white dark:border-white/25'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100 dark:bg-white/[0.04] dark:text-[#CBD5E1] dark:border-white/15 dark:hover:bg-white/[0.08]'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Examination Calendar</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${
                      showCalendarPanel ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => setShowInputDetails((v) => !v)}
                  className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-full border transition-colors cursor-pointer ${
                    showInputDetails
                      ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-white/15 dark:text-white dark:border-white/25'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100 dark:bg-white/[0.04] dark:text-[#CBD5E1] dark:border-white/15 dark:hover:bg-white/[0.08]'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>View Details</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${
                      showInputDetails ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </div>

              {/* Expandable Examination Calendar + Dates & Time Slots */}
              <AnimatePresence initial={false}>
                {showCalendarPanel && (
                  <motion.div
                    key="expand-calendar"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.22 }}
                    className="overflow-hidden"
                  >
                    <div className="pt-4 border-t border-slate-200 dark:border-white/10 grid grid-cols-1 lg:grid-cols-12 gap-5">
                      {/* Month Grid */}
                      <div className="lg:col-span-7 space-y-3">
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-xs font-semibold text-slate-900 dark:text-white">
                            Calendar
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => shiftMonth(-1)}
                              aria-label="Previous month"
                              title="Previous month"
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                            >
                              <ChevronLeft className="w-4 h-4" />
                            </button>
                            <span className="text-xs font-semibold text-slate-900 dark:text-white min-w-[112px] text-center">
                              {monthHeading}
                            </span>
                            <button
                              type="button"
                              onClick={() => shiftMonth(1)}
                              aria-label="Next month"
                              title="Next month"
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-7 gap-1.5 text-center">
                          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((wd) => (
                            <div
                              key={wd}
                              className="py-1 text-xs font-medium text-slate-500 dark:text-[#94A3B8]"
                            >
                              {wd}
                            </div>
                          ))}

                          {calendarCells.map((cell) => {
                            if (cell.dayNum === 0) {
                              return <div key={cell.dateStr} className="h-10" />;
                            }
                            const examDay = examDays.find((d) => d.exam_date === cell.dateStr);
                            const isExamDayActive = Boolean(examDay?.selected);
                            const dayExams = scheduledByDate.get(cell.dateStr) ?? [];
                            const isSelectedDate = selectedCalDate === cell.dateStr;

                            return (
                              <button
                                key={cell.dateStr}
                                type="button"
                                onClick={() => setSelectedCalDate(cell.dateStr)}
                                className={`h-10 rounded-xl border text-xs font-medium flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer tabular-nums ${
                                  isSelectedDate
                                    ? 'border-[#2563EB] bg-blue-600 text-white dark:border-[#E05272] dark:bg-[#E05272] shadow-sm'
                                    : isExamDayActive
                                      ? 'border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100 dark:border-[#E05272]/45 dark:bg-[#E05272]/15 dark:text-[#FDA4AF] dark:hover:bg-[#E05272]/25'
                                      : examDay
                                        ? 'border-slate-200 bg-slate-100/70 text-slate-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-[#64748B]'
                                        : 'border-transparent text-slate-700 hover:bg-slate-100/80 dark:text-[#CBD5E1] dark:hover:bg-white/[0.05]'
                                }`}
                              >
                                <span>{cell.dayNum}</span>
                                {(isExamDayActive || dayExams.length > 0) && (
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${
                                      isSelectedDate
                                        ? 'bg-white'
                                        : dayExams.length > 0
                                          ? 'bg-emerald-500 dark:bg-[#6EE7B7]'
                                          : 'bg-blue-500 dark:bg-[#E05272]'
                                    }`}
                                  />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Exam Days & Time Slots */}
                      <div className="lg:col-span-5 space-y-4">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-900 dark:text-white">
                              Exam Days
                            </span>
                            {onNavigateToRooms && (
                              <button
                                type="button"
                                onClick={onNavigateToRooms}
                                className="font-semibold text-blue-600 hover:text-blue-700 dark:text-[#93C5FD] dark:hover:text-white cursor-pointer"
                              >
                                Edit
                              </button>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {activeDays.map((day) => (
                              <button
                                key={day.id}
                                type="button"
                                onClick={() => {
                                  setSelectedCalDate(day.exam_date);
                                  const parsed = new Date(`${day.exam_date}T00:00:00`);
                                  if (!Number.isNaN(parsed.getTime())) {
                                    setCalMonth({
                                      year: parsed.getFullYear(),
                                      month: parsed.getMonth(),
                                    });
                                  }
                                }}
                                className={`px-2.5 py-1 rounded-lg border text-xs font-medium cursor-pointer ${
                                  selectedCalDate === day.exam_date
                                    ? 'bg-[#2563EB] text-white border-[#2563EB] dark:bg-[#E05272] dark:border-[#E05272]'
                                    : 'bg-slate-50 text-slate-700 border-slate-200 dark:bg-white/[0.04] dark:text-[#CBD5E1] dark:border-white/10'
                                }`}
                              >
                                {day.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-2">
                          <div className="text-xs font-semibold text-slate-900 dark:text-white">
                            Time Slots
                          </div>
                          <div className="space-y-1.5">
                            {activeSlots.map((slot) => (
                              <div
                                key={slot.id}
                                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 flex items-center justify-between text-xs"
                              >
                                <span className="font-medium text-slate-900 dark:text-white">
                                  {slot.label}
                                </span>
                                <span className="font-mono text-slate-500 dark:text-[#94A3B8] tabular-nums">
                                  {slot.start_time} – {slot.end_time}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>

                        {selectedCalDate && (scheduledByDate.get(selectedCalDate)?.length ?? 0) > 0 && (
                          <div className="space-y-1.5">
                            <div className="text-xs font-semibold text-emerald-600 dark:text-[#6EE7B7]">
                              {selectedCalDate}
                            </div>
                            <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
                              {scheduledByDate.get(selectedCalDate)!.map((exam) => (
                                <div
                                  key={exam.course_id}
                                  className="px-3 py-1.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 flex items-center justify-between gap-2 text-xs"
                                >
                                  <span className="font-mono font-semibold text-slate-900 dark:text-white">
                                    {exam.course_code}
                                  </span>
                                  <span className="font-mono text-slate-600 dark:text-[#CBD5E1]">
                                    {exam.start_time} · {exam.room_name}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Expandable Students, Courses & Rooms Summary */}
              <AnimatePresence initial={false}>
                {showInputDetails && (
                  <motion.div
                    key="expand-inputs"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.22 }}
                    className="overflow-hidden"
                  >
                    <div className="pt-4 border-t border-slate-200 dark:border-white/10 space-y-3">
                      <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-white/[0.05] rounded-full w-fit">
                        {(['courses', 'students', 'rooms'] as const).map((tab) => (
                          <button
                            key={tab}
                            type="button"
                            onClick={() => setDetailTab(tab)}
                            className={`px-3 py-1 text-xs font-semibold rounded-full capitalize transition-colors cursor-pointer ${
                              detailTab === tab
                                ? 'bg-white text-slate-900 dark:bg-white/15 dark:text-white shadow-xs'
                                : 'text-slate-600 dark:text-[#94A3B8]'
                            }`}
                          >
                            {tab}
                          </button>
                        ))}
                      </div>

                      {detailTab === 'courses' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                          {activeCourses.map((c) => (
                            <div
                              key={c.id}
                              className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0 truncate">
                                <span className="font-mono font-semibold text-blue-600 dark:text-[#93C5FD] mr-1.5">
                                  {c.code}
                                </span>
                                <span className="text-slate-900 dark:text-white">{c.name}</span>
                              </div>
                              <span className="font-mono text-slate-500 dark:text-[#94A3B8] shrink-0 tabular-nums">
                                {c.enrolled_count}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {detailTab === 'students' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                          {students.map((st) => (
                            <div
                              key={st.id}
                              className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-2"
                            >
                              <span className="font-medium text-slate-900 dark:text-white truncate">
                                {st.name}
                              </span>
                              <span className="font-mono text-slate-500 dark:text-[#94A3B8] shrink-0 tabular-nums">
                                {st.course_ids.length}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {detailTab === 'rooms' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                          {activeRooms.map((r) => (
                            <div
                              key={r.id}
                              className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-2"
                            >
                              <span className="font-medium text-slate-900 dark:text-white truncate">
                                {r.name}
                              </span>
                              <span className="font-mono text-slate-500 dark:text-[#94A3B8] shrink-0 tabular-nums">
                                {r.capacity}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>

            {generateError && (
              <div className="p-3.5 text-xs font-medium text-rose-700 dark:text-rose-200 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/35 rounded-2xl">
                {generateError}
              </div>
            )}

            {/* STEP 3: Generate Schedule */}
            <div className="glass-panel rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Cpu className="w-4 h-4 text-blue-600 dark:text-[#E05272]" />
                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                  Step 3 · Generate Schedule
                </span>
                <span className="text-xs text-slate-500 dark:text-[#94A3B8]">
                  {selectedAlgorithm === 'ASTAR' ? 'A*' : selectedAlgorithm}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {schedule && (
                  <button
                    type="button"
                    onClick={() => onModeChange('result')}
                    className="px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-white bg-slate-100 dark:bg-white/[0.06] border border-slate-300 dark:border-white/15 rounded-full hover:bg-slate-200/70 dark:hover:bg-white/[0.12] cursor-pointer"
                  >
                    View Results
                  </button>
                )}

                <motion.button
                  type="button"
                  {...primaryCtaMotion}
                  onClick={onGenerate}
                  disabled={!canGenerate || isGenerating}
                  className="inline-flex items-center gap-2 px-7 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-[#2563EB] to-[#7C3AED] dark:from-[#E05272] dark:to-[#C83D5E] rounded-full shadow-lg hover:brightness-110 disabled:opacity-50 transition-all cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  {isGenerating ? 'Generating...' : 'Generate'}
                </motion.button>
              </div>
            </div>
          </motion.div>
        )}

        {/* STEP 4: View Results */}
        {mode === 'result' && schedule && (
          <motion.div
            key="mode-result"
            variants={subViewTransitionVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className="glass-panel rounded-3xl p-6 sm:p-7 space-y-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-white/10">
              <div className="flex items-center gap-3.5">
                {schedule.status === 'success' ? (
                  <div className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-[#38B27B]/20 border border-emerald-200 dark:border-[#38B27B]/50 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-[#6EE7B7]" />
                  </div>
                ) : (
                  <div className="w-10 h-10 rounded-full bg-rose-50 dark:bg-rose-500/20 border border-rose-200 dark:border-rose-500/50 flex items-center justify-center shrink-0">
                    <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400" />
                  </div>
                )}
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                    {schedule.status === 'success' ? 'Schedule Ready' : 'No Valid Schedule'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">
                    {schedule.algorithm === 'ASTAR' ? 'A*' : schedule.algorithm} · Run #{schedule.id}
                  </p>
                </div>
              </div>
            </div>

            {/* 5 Compact Metric Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10">
                <div className="text-lg font-bold text-slate-900 dark:text-white">
                  {schedule.algorithm === 'ASTAR' ? 'A*' : schedule.algorithm}
                </div>
                <div className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">Algorithm</div>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10">
                <div className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                  {schedule.assignments.length}
                </div>
                <div className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">Exams</div>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10">
                <div className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                  {schedule.nodes_explored}
                </div>
                <div className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">Nodes</div>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10">
                <div className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                  {schedule.constraints_checked}
                </div>
                <div className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">Checks</div>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10">
                <div className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                  {schedule.execution_time_ms} ms
                </div>
                <div className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">Runtime</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-200 dark:border-white/10">
              <button
                type="button"
                onClick={() => onModeChange('select')}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white transition-colors cursor-pointer"
              >
                ← Back
              </button>

              <div className="flex flex-wrap items-center gap-3">
                <motion.button
                  type="button"
                  {...interactiveButtonMotion}
                  onClick={onWatchSimulation}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-blue-700 dark:text-white bg-blue-50 border border-blue-200 hover:bg-blue-100 dark:bg-[#4E95E6]/20 dark:border-[#4E95E6]/50 rounded-full dark:hover:bg-[#4E95E6]/30 transition-all cursor-pointer"
                >
                  <CalendarCheck className="w-4 h-4 text-blue-600 dark:text-[#93C5FD]" />
                  Watch Simulation
                </motion.button>

                <motion.button
                  type="button"
                  {...primaryCtaMotion}
                  onClick={() => onModeChange('timetable')}
                  className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#2563EB] to-[#7C3AED] dark:from-[#E05272] dark:to-[#C83D5E] rounded-full shadow-md hover:brightness-110 transition-all cursor-pointer"
                >
                  <Table2 className="w-4 h-4" />
                  View Timetable
                </motion.button>
              </div>
            </div>
          </motion.div>
        )}

        {/* Simulation */}
        {mode === 'simulation' && schedule && (
          <motion.div
            key="mode-simulation"
            variants={subViewTransitionVariants}
            initial="initial"
            animate="animate"
            exit="exit"
          >
            <SimulationStage
              schedule={schedule}
              startPlaySignal={startPlaySignal}
              onGoToTimetable={() => onModeChange('timetable')}
              onStop={() => onModeChange('result')}
            />
          </motion.div>
        )}

        {/* Final Timetable */}
        {mode === 'timetable' && schedule && (
          <motion.div
            key="mode-timetable"
            variants={subViewTransitionVariants}
            initial="initial"
            animate="animate"
            exit="exit"
          >
            <TimetableStage
              schedule={schedule}
              students={students}
              examDays={examDays}
              timeSlots={timeSlots}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
