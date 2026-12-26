import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  CalendarCheck,
  ChevronDown,
  Cpu,
  Download,
  LayoutDashboard,
  Menu,
  Moon,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Search,
  Sun,
  Users,
  X,
} from 'lucide-react';
import innovationUniversityImg from './assets/images/innovation_university.png';
import AlgorithmsView from './components/AlgorithmsView';
import CompareView from './components/CompareView';
import CoursesView from './components/CoursesView';
import DashboardView from './components/DashboardView';
import ExportView from './components/ExportView';
import OntologyView from './components/OntologyView';
import RoomsView from './components/RoomsView';
import ScheduleView, { type ScheduleMode } from './components/ScheduleView';
import StudentsView from './components/StudentsView';
import {
  STUDIO_EASE,
  TACTILE_SPRING,
  pageTransitionVariants,
} from './components/MotionPrimitives';
import { stopSimulationAudio, unlockSimulationAudio } from './utils/simulationAudio';
import {
  addLocalCourse,
  addLocalDay,
  addLocalRoom,
  addLocalSlot,
  addLocalStudent,
  compareLocalAlgorithms,
  deleteLocalCourse,
  deleteLocalDay,
  deleteLocalRoom,
  deleteLocalSlot,
  deleteLocalStudent,
  generateLocalSchedule,
  getLocalAppState,
  importOntologyData,
  resetLocalSampleData,
  toggleLocalDay,
  toggleLocalEnrollment,
  toggleLocalRoom,
  toggleLocalSlot,
  updateLocalCourse,
  updateLocalStudent,
} from './storage/localStore';
import type {
  AlgorithmComparisonItem,
  AlgorithmType,
  AppStateResponse,
} from './types';
import type { OntologyData } from './ontology/types';

type NavTab =
  | 'dashboard'
  | 'students'
  | 'courses'
  | 'rooms'
  | 'schedule'
  | 'algorithms'
  | 'compare'
  | 'export'
  | 'ontology';

type SearchScope = 'all' | 'students' | 'courses' | 'rooms';
type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'examcraft_theme';
const SIDEBAR_STORAGE_KEY = 'examcraft_sidebar_collapsed';

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'dark';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Fallback cleanly if storage is unavailable
  }
  return 'dark';
}

function getInitialSidebarCollapsed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

const MANAGEMENT_NAV: { id: NavTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
  { id: 'students', label: 'Students', icon: Users },
  { id: 'courses', label: 'Courses', icon: BookOpen },
  { id: 'rooms', label: 'Rooms', icon: Building2 },
  { id: 'schedule', label: 'Schedule', icon: CalendarCheck },
];

const ANALYSIS_NAV: { id: NavTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'algorithms', label: 'Algorithms', icon: Cpu },
  { id: 'compare', label: 'Compare', icon: BarChart3 },
  { id: 'export', label: 'Export', icon: Download },
  { id: 'ontology', label: 'OWL Data', icon: Network },
];

const ALL_NAV = [...MANAGEMENT_NAV, ...ANALYSIS_NAV];

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(getInitialSidebarCollapsed);
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const [state, setState] = useState<AppStateResponse>(() => getLocalAppState());
  const [error, setError] = useState<string | null>(null);

  const [selectedAlgorithm, setSelectedAlgorithm] = useState<AlgorithmType>('BFS');
  const [scheduleMode, setScheduleMode] = useState<ScheduleMode>('select');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [startPlaySignal, setStartPlaySignal] = useState(0);

  const [comparisons, setComparisons] = useState<AlgorithmComparisonItem[]>([]);
  const [isComparing, setIsComparing] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchScope, setSearchScope] = useState<SearchScope>('all');

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.style.colorScheme = theme;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage write issues
    }
  }, [theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(sidebarCollapsed));
    } catch {
      // Ignore storage write issues
    }
  }, [sidebarCollapsed]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const fetchState = useCallback(() => {
    try {
      setState(getLocalAppState());
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load local data.');
    }
  }, []);

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Focus inline search pill with Ctrl+K / Cmd+K and close popovers with Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
        window.setTimeout(() => searchInputRef.current?.focus(), 20);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Executes selected algorithm locally and opens the RESULT page (never starts simulation automatically)
  const handleGenerate = async (overrideAlg?: AlgorithmType) => {
    const alg = overrideAlg ?? selectedAlgorithm;
    if (overrideAlg) setSelectedAlgorithm(overrideAlg);
    setIsGenerating(true);
    setGenerateError(null);
    try {
      const { state: nextState } = generateLocalSchedule(alg);
      setState(nextState);
      setScheduleMode('result');
      setActiveTab('schedule');
      setDrawerOpen(false);
    } catch (err: unknown) {
      setGenerateError(err instanceof Error ? err.message : 'Failed to generate timetable.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleWatchSimulation = () => {
    unlockSimulationAudio();
    setScheduleMode('simulation');
    setStartPlaySignal((n) => n + 1);
    setActiveTab('schedule');
  };

  const handleRunComparison = async () => {
    setIsComparing(true);
    try {
      const results = compareLocalAlgorithms();
      setComparisons(results);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to compare algorithms.');
    } finally {
      setIsComparing(false);
    }
  };

  const handleResetSample = () => {
    stopSimulationAudio();
    const fresh = resetLocalSampleData();
    setState(fresh);
    setComparisons([]);
    setScheduleMode('select');
    setStartPlaySignal(0);
    setError(null);
  };

  const handleImportOntology = (data: OntologyData) => {
    stopSimulationAudio();
    try {
      const importedState = importOntologyData(data);
      setState(importedState);
      setComparisons([]);
      setScheduleMode('select');
      setStartPlaySignal(0);
      setGenerateError(null);
      setError(null);
      setActiveTab('dashboard');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load OWL data into the app.');
    }
  };

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !state) return [];
    const results: Array<{
      id: string;
      title: string;
      subtitle: string;
      category: 'Students' | 'Courses' | 'Rooms';
      targetTab: NavTab;
    }> = [];

    if (searchScope === 'all' || searchScope === 'students') {
      for (const s of state.students) {
        if (s.name.toLowerCase().includes(q) || s.student_code.toLowerCase().includes(q)) {
          results.push({
            id: `st-${s.id}`,
            title: s.name,
            subtitle: `${s.student_code} · ${s.department}`,
            category: 'Students',
            targetTab: 'students',
          });
        }
      }
    }
    if (searchScope === 'all' || searchScope === 'courses') {
      for (const c of state.courses) {
        if (c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)) {
          results.push({
            id: `cr-${c.id}`,
            title: `${c.code} · ${c.name}`,
            subtitle: `${c.enrolled_count} students · ${c.department}`,
            category: 'Courses',
            targetTab: 'courses',
          });
        }
      }
    }
    if (searchScope === 'all' || searchScope === 'rooms') {
      for (const r of state.rooms) {
        if (r.name.toLowerCase().includes(q) || r.building.toLowerCase().includes(q)) {
          results.push({
            id: `rm-${r.id}`,
            title: r.name,
            subtitle: `${r.building} · ${r.capacity} seats`,
            category: 'Rooms',
            targetTab: 'rooms',
          });
        }
      }
    }
    return results.slice(0, 6);
  }, [searchQuery, searchScope, state]);

  const navigateToTab = (tab: NavTab) => {
    if (tab !== 'schedule') {
      stopSimulationAudio();
    }
    if (tab === 'schedule' && !state?.latestSchedule) {
      setScheduleMode('select');
    }
    setActiveTab(tab);
    setDrawerOpen(false);
    setSearchOpen(false);
  };

  if (error) {
    return (
      <div className="min-h-screen studio-backdrop flex items-center justify-center p-6">
        <div className="glass-panel rounded-2xl p-8 max-w-md w-full space-y-4 text-center">
          <div className="text-lg font-display font-semibold text-slate-900 dark:text-white">
            Storage Error
          </div>
          <p className="text-sm text-slate-600 dark:text-[#94A3B8]">{error}</p>
          <button
            type="button"
            onClick={fetchState}
            className="px-6 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#2563EB] to-[#7C3AED] rounded-full hover:brightness-110 transition-all cursor-pointer"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const isSimulationActive = activeTab === 'schedule' && scheduleMode === 'simulation';

  const renderSidebarNavItems = (
    items: typeof MANAGEMENT_NAV,
    collapsed: boolean
  ) =>
    items.map((item) => {
      const Icon = item.icon;
      const active = activeTab === item.id;
      return (
        <button
          key={item.id}
          type="button"
          onClick={() => navigateToTab(item.id)}
          title={collapsed ? item.label : undefined}
          aria-label={item.label}
          className={`w-full flex items-center ${
            collapsed ? 'justify-center px-0 py-2.5' : 'gap-3 px-3.5 py-2.5'
          } rounded-xl text-sm font-medium transition-all cursor-pointer ${
            active
              ? 'bg-[#E05272]/12 text-[#C83D5E] border border-[#E05272]/30 dark:bg-[#E05272]/15 dark:text-white dark:border-[#E05272]/35 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-transparent dark:text-[#CBD5E1]/80 dark:hover:text-white dark:hover:bg-white/[0.05]'
          }`}
        >
          <Icon
            className={`w-4 h-4 shrink-0 ${
              active
                ? 'text-[#E05272]'
                : 'text-slate-400 dark:text-[#94A3B8]'
            }`}
          />
          {!collapsed && <span className="truncate">{item.label}</span>}
        </button>
      );
    });

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen studio-backdrop text-slate-900 dark:text-[#F8FAFC] flex relative isolate transition-colors duration-300">
        {/* Softly Blurred Innovation University Ambient Backdrop Layer */}
        <div
          aria-hidden="true"
          className="no-print fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none"
        >
          <img
            src={innovationUniversityImg}
            alt=""
            className="w-full h-full object-cover object-center scale-110 blur-2xl opacity-10 dark:opacity-28 saturate-125 brightness-105 dark:brightness-75 transition-opacity duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-[#F4F6FB]/92 via-[#F8FAFC]/88 to-[#EEF2FF]/92 dark:from-[#161922]/78 dark:via-[#121520]/84 dark:to-[#0C0E14]/94 transition-colors duration-300" />
        </div>

        {/* Permanent Collapsible Left Sidebar (Desktop lg+) */}
        <aside
          aria-label="Primary sidebar navigation"
          className={`no-print hidden lg:flex flex-col justify-between sticky top-0 h-screen shrink-0 border-r border-slate-200/90 dark:border-white/10 bg-white/95 dark:bg-[#0D1017]/95 backdrop-blur-xl py-5 z-30 transition-[width] duration-250 ease-out ${
            sidebarCollapsed ? 'w-[74px]' : 'w-60'
          }`}
        >
          <div className="space-y-6">
            {/* Sidebar Header: Pink Diamond Logo + ExamCraft + Collapse Toggle */}
            <div
              className={`flex items-center ${
                sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-5'
              }`}
            >
              {!sidebarCollapsed ? (
                <>
                  <button
                    type="button"
                    onClick={() => navigateToTab('dashboard')}
                    className="flex items-center gap-2.5 cursor-pointer group"
                  >
                    <span className="w-2.5 h-2.5 rotate-45 bg-[#E05272] shadow-[0_0_12px_rgba(224,82,114,0.7)] shrink-0 transition-transform group-hover:scale-110" />
                    <span className="font-display text-lg font-bold text-slate-900 dark:text-white whitespace-nowrap">
                      ExamCraft
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSidebarCollapsed(true)}
                    title="Collapse sidebar"
                    aria-label="Collapse sidebar"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 dark:text-[#94A3B8] dark:hover:text-white dark:hover:bg-white/[0.08] cursor-pointer"
                  >
                    <PanelLeftClose className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setSidebarCollapsed(false)}
                  title="Expand sidebar"
                  aria-label="Expand sidebar"
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-[#CBD5E1] dark:hover:text-white dark:hover:bg-white/[0.08] cursor-pointer relative group"
                >
                  <span className="w-2.5 h-2.5 rotate-45 bg-[#E05272] shadow-[0_0_10px_rgba(224,82,114,0.7)] group-hover:hidden" />
                  <PanelLeftOpen className="w-4 h-4 hidden group-hover:block" />
                </button>
              )}
            </div>

            {/* Navigation Groups */}
            <div className="space-y-5 px-3">
              {/* Workflow Group */}
              <div>
                {!sidebarCollapsed ? (
                  <div className="px-3 pb-2 text-xs font-medium text-slate-400 dark:text-[#64748B]">
                    Workflow
                  </div>
                ) : (
                  <div className="mx-3 mb-2 h-px bg-slate-200 dark:bg-white/10" />
                )}
                <div className="space-y-1">
                  {renderSidebarNavItems(MANAGEMENT_NAV, sidebarCollapsed)}
                </div>
              </div>

              {/* Analysis Group */}
              <div className="pt-4 border-t border-slate-200/80 dark:border-white/[0.08]">
                {!sidebarCollapsed && (
                  <div className="px-3 pb-2 text-xs font-medium text-slate-400 dark:text-[#64748B]">
                    Analysis
                  </div>
                )}
                <div className="space-y-1">
                  {renderSidebarNavItems(ANALYSIS_NAV, sidebarCollapsed)}
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Section: Reset sample dataset */}
          <div className="px-3 pt-4 border-t border-slate-200/80 dark:border-white/[0.08]">
            <button
              type="button"
              onClick={handleResetSample}
              title="Reset sample dataset"
              aria-label="Reset sample dataset"
              className={`w-full flex items-center ${
                sidebarCollapsed ? 'justify-center px-0 py-2.5' : 'gap-2.5 px-3.5 py-2.5'
              } rounded-xl text-xs font-medium text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-[#94A3B8] dark:hover:text-white dark:hover:bg-white/[0.05] transition-colors cursor-pointer`}
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              {!sidebarCollapsed && <span className="truncate">Reset sample dataset</span>}
            </button>
          </div>
        </aside>

        {/* Right Main Content Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Top Horizontal Navigation Bar (Preserved Labels, Order & Functionality) */}
          <header className="no-print sticky top-0 z-30 pt-3 pb-2 px-4 sm:px-6 lg:px-8">
            <div
              className={`mx-auto flex items-center justify-between gap-3 ${
                isSimulationActive ? 'max-w-[1600px]' : 'max-w-[1440px]'
              }`}
            >
              {/* Left: Mobile Drawer Trigger + Inline Search Pill */}
              <div className="flex items-center gap-2.5 shrink-0 relative">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setDrawerOpen(true)}
                  className="lg:hidden w-10 h-10 rounded-full frosted-pill flex items-center justify-center text-slate-700 dark:text-white/90 hover:bg-slate-100 dark:hover:bg-white/20 cursor-pointer"
                  aria-label="Open navigation menu"
                >
                  <Menu className="w-4 h-4" />
                </motion.button>

                <div className="relative">
                  <div className="frosted-pill rounded-full px-3.5 py-2 flex items-center gap-2 w-44 sm:w-52 2xl:w-60 transition-all focus-within:border-blue-500/40 dark:focus-within:border-white/40">
                    <Search className="w-4 h-4 text-slate-400 dark:text-white/80 shrink-0" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={searchQuery}
                      onFocus={() => setSearchOpen(true)}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setSearchOpen(true);
                      }}
                      placeholder="Search Here..."
                      className="w-full bg-transparent text-xs sm:text-[13px] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/65 focus:outline-none"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setSearchOpen(false);
                        }}
                        className="text-slate-400 hover:text-slate-700 dark:text-white/60 dark:hover:text-white cursor-pointer"
                        aria-label="Clear search"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Live Search Results Dropdown */}
                  <AnimatePresence>
                    {searchOpen && (searchQuery.trim().length > 0 || searchResults.length > 0) && (
                      <motion.div
                        initial={{ opacity: 0, y: -6, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.98 }}
                        transition={{ duration: 0.16, ease: STUDIO_EASE }}
                        className="absolute left-0 mt-2 w-80 max-w-[90vw] glass-panel rounded-2xl p-2.5 shadow-2xl z-50 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-1 px-1">
                          <div className="flex items-center gap-1 text-[11px]">
                            {(['all', 'students', 'courses', 'rooms'] as const).map((scope) => (
                              <button
                                key={scope}
                                type="button"
                                onClick={() => setSearchScope(scope)}
                                className={`relative px-2 py-0.5 rounded-full capitalize cursor-pointer ${
                                  searchScope === scope
                                    ? 'bg-blue-600 text-white dark:bg-white dark:text-[#111827] font-semibold'
                                    : 'text-slate-600 hover:text-slate-900 dark:text-white/70 dark:hover:text-white'
                                }`}
                              >
                                {scope}
                              </button>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() => setSearchOpen(false)}
                            className="p-1 text-slate-400 hover:text-slate-700 dark:text-white/60 dark:hover:text-white cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {searchResults.length === 0 ? (
                          <div className="py-3 text-center text-xs text-slate-500 dark:text-white/60">
                            No matching students, courses, or rooms.
                          </div>
                        ) : (
                          <div className="space-y-1 max-h-64 overflow-y-auto">
                            {searchResults.map((res) => (
                              <button
                                key={res.id}
                                type="button"
                                onClick={() => {
                                  navigateToTab(res.targetTab);
                                  setSearchQuery('');
                                }}
                                className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-white/12 flex items-center justify-between gap-3 cursor-pointer transition-colors"
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                    {res.title}
                                  </div>
                                  <div className="text-[11px] text-slate-500 dark:text-white/65 truncate">
                                    {res.subtitle}
                                  </div>
                                </div>
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-white/12 dark:text-[#7DD3FC] shrink-0">
                                  {res.category}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* Center: Preserved Horizontal Navigation Bar */}
              <nav
                aria-label="Main horizontal navigation"
                className="hidden xl:flex items-center gap-0.5 2xl:gap-1 p-1 rounded-full frosted-pill overflow-x-auto"
              >
                {ALL_NAV.map((item) => {
                  const active = activeTab === item.id;
                  return (
                    <motion.button
                      key={item.id}
                      type="button"
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => navigateToTab(item.id)}
                      className={`relative px-3 2xl:px-4 py-1.5 rounded-full text-xs 2xl:text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'text-white font-semibold'
                          : 'text-slate-600 hover:text-slate-900 dark:text-white/75 dark:hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="top-nav-pill"
                          transition={TACTILE_SPRING}
                          className="absolute inset-0 rounded-full bg-gradient-to-r from-[#2563EB] to-[#7C3AED] dark:bg-none dark:bg-white/22 dark:border dark:border-white/25 shadow-sm"
                        />
                      )}
                      <span className="relative z-10">{item.label}</span>
                    </motion.button>
                  );
                })}
              </nav>

              {/* Right: Theme Switcher + Notification Bell + Profile Pill */}
              <div className="flex items-center gap-2 shrink-0">
                {/* Light / Dark Mode Switcher */}
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.06 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={toggleTheme}
                  title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                  aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                  className="w-10 h-10 rounded-full frosted-pill flex items-center justify-center text-slate-700 hover:text-blue-600 dark:text-amber-300 dark:hover:text-amber-200 hover:bg-slate-100 dark:hover:bg-white/20 cursor-pointer"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {theme === 'dark' ? (
                      <motion.span
                        key="icon-sun"
                        initial={{ opacity: 0, rotate: -45, scale: 0.75 }}
                        animate={{ opacity: 1, rotate: 0, scale: 1 }}
                        exit={{ opacity: 0, rotate: 45, scale: 0.75 }}
                        transition={{ duration: 0.16 }}
                        className="flex items-center justify-center"
                      >
                        <Sun className="w-4 h-4" />
                      </motion.span>
                    ) : (
                      <motion.span
                        key="icon-moon"
                        initial={{ opacity: 0, rotate: 45, scale: 0.75 }}
                        animate={{ opacity: 1, rotate: 0, scale: 1 }}
                        exit={{ opacity: 0, rotate: -45, scale: 0.75 }}
                        transition={{ duration: 0.16 }}
                        className="flex items-center justify-center"
                      >
                        <Moon className="w-4 h-4" />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ scale: 1.06 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={() => {
                    if (state.latestSchedule) {
                      setScheduleMode('timetable');
                    } else {
                      setScheduleMode('select');
                    }
                    setActiveTab('schedule');
                  }}
                  title={
                    state.latestSchedule
                      ? 'Latest timetable ready — click to view'
                      : 'Open Schedule Generator'
                  }
                  aria-label={
                    state.latestSchedule
                      ? 'Latest timetable ready — click to view'
                      : 'Open Schedule Generator'
                  }
                  className="relative w-10 h-10 rounded-full frosted-pill flex items-center justify-center text-slate-700 dark:text-white/90 hover:bg-slate-100 dark:hover:bg-white/20 cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                  {state.latestSchedule && (
                    <span className="absolute top-2 right-2.5 w-2 h-2 rounded-full bg-[#2563EB] dark:bg-[#FF5A4E] ring-2 ring-white dark:ring-[#1E232E]" />
                  )}
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ y: -1, scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => {
                    setScheduleMode('select');
                    setActiveTab('schedule');
                  }}
                  className="frosted-pill rounded-full pl-1.5 pr-3.5 py-1 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-white/18 cursor-pointer"
                >
                  <img
                    src={innovationUniversityImg}
                    alt="Innovation University"
                    className="w-7 h-7 rounded-full object-cover border border-slate-200 dark:border-white/30"
                  />
                  <div className="hidden md:block text-left leading-tight">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                      ExamCraft AI
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-white/65 whitespace-nowrap">
                      Innovation Univ.
                    </div>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 dark:text-white/70 hidden sm:block" />
                </motion.button>
              </div>
            </div>
          </header>

          {/* Active View Viewport */}
          <main
            className={`flex-1 w-full mx-auto px-4 sm:px-6 lg:px-8 ${
              isSimulationActive ? 'max-w-[1600px] py-4' : 'max-w-[1440px] py-6 sm:py-8'
            }`}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={`${activeTab}-${activeTab === 'schedule' ? scheduleMode : ''}`}
                variants={pageTransitionVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                style={{ willChange: 'transform, opacity' }}
              >
                {activeTab === 'dashboard' && (
                  <DashboardView
                    students={state.students}
                    courses={state.courses}
                    rooms={state.rooms}
                    examDays={state.examDays}
                    timeSlots={state.timeSlots}
                    latestSchedule={state.latestSchedule}
                    recentActivities={state.recentActivities ?? []}
                    onNavigate={(tab) => navigateToTab(tab)}
                    onStartNewSchedule={() => {
                      setScheduleMode('select');
                      setActiveTab('schedule');
                    }}
                    onSelectAlgorithm={(alg) => {
                      setSelectedAlgorithm(alg);
                      setScheduleMode('select');
                      setActiveTab('schedule');
                    }}
                    onOpenTimetable={() => {
                      setScheduleMode('timetable');
                      setActiveTab('schedule');
                    }}
                  />
                )}

                {activeTab === 'students' && (
                  <StudentsView
                    students={state.students}
                    courses={state.courses}
                    onAddStudent={async (payload) => {
                      setState(addLocalStudent(payload));
                    }}
                    onUpdateStudent={async (id, payload) => {
                      setState(updateLocalStudent(id, payload));
                    }}
                    onDeleteStudent={async (id) => {
                      setState(deleteLocalStudent(id));
                    }}
                    onToggleEnrollment={async (studentId, courseId) => {
                      setState(toggleLocalEnrollment(studentId, courseId));
                    }}
                    onNextStep={() => setActiveTab('courses')}
                  />
                )}

                {activeTab === 'courses' && (
                  <CoursesView
                    courses={state.courses}
                    students={state.students}
                    onAddCourse={async (payload) => {
                      setState(addLocalCourse(payload));
                    }}
                    onToggleCourse={async (id, examEnabled) => {
                      setState(updateLocalCourse(id, { exam_enabled: examEnabled }));
                    }}
                    onUpdateCourseDuration={async (id, durationMinutes) => {
                      setState(updateLocalCourse(id, { duration_minutes: durationMinutes }));
                    }}
                    onDeleteCourse={async (id) => {
                      setState(deleteLocalCourse(id));
                    }}
                    onNextStep={() => setActiveTab('rooms')}
                  />
                )}

                {activeTab === 'rooms' && (
                  <RoomsView
                    rooms={state.rooms}
                    examDays={state.examDays}
                    timeSlots={state.timeSlots}
                    onAddRoom={async (payload) => {
                      setState(addLocalRoom(payload));
                    }}
                    onToggleRoom={async (id, selected) => {
                      setState(toggleLocalRoom(id, selected));
                    }}
                    onDeleteRoom={async (id) => {
                      setState(deleteLocalRoom(id));
                    }}
                    onAddDay={async (payload) => {
                      setState(addLocalDay(payload));
                    }}
                    onToggleDay={async (id, selected) => {
                      setState(toggleLocalDay(id, selected));
                    }}
                    onDeleteDay={async (id) => {
                      setState(deleteLocalDay(id));
                    }}
                    onAddSlot={async (payload) => {
                      setState(addLocalSlot(payload));
                    }}
                    onToggleSlot={async (id, selected) => {
                      setState(toggleLocalSlot(id, selected));
                    }}
                    onDeleteSlot={async (id) => {
                      setState(deleteLocalSlot(id));
                    }}
                    onNextStep={() => {
                      setScheduleMode('select');
                      setActiveTab('schedule');
                    }}
                  />
                )}

                {activeTab === 'schedule' && (
                  <ScheduleView
                    schedule={state.latestSchedule}
                    students={state.students}
                    courses={state.courses}
                    rooms={state.rooms}
                    examDays={state.examDays}
                    timeSlots={state.timeSlots}
                    mode={scheduleMode}
                    onModeChange={setScheduleMode}
                    selectedAlgorithm={selectedAlgorithm}
                    onSelectAlgorithm={setSelectedAlgorithm}
                    onGenerate={() => handleGenerate()}
                    onWatchSimulation={handleWatchSimulation}
                    onNavigateToRooms={() => navigateToTab('rooms')}
                    isGenerating={isGenerating}
                    generateError={generateError}
                    startPlaySignal={startPlaySignal}
                  />
                )}

                {activeTab === 'algorithms' && (
                  <AlgorithmsView
                    selectedAlgorithm={selectedAlgorithm}
                    onSelectAndRun={(alg) => {
                      setSelectedAlgorithm(alg);
                      setScheduleMode('select');
                      setActiveTab('schedule');
                    }}
                  />
                )}

                {activeTab === 'compare' && (
                  <CompareView
                    comparisons={comparisons}
                    isComparing={isComparing}
                    onRunComparison={handleRunComparison}
                    onSelectAndRun={(alg) => handleGenerate(alg)}
                  />
                )}

                {activeTab === 'export' && (
                  <ExportView
                    schedule={state.latestSchedule}
                    onGoToSchedule={() => {
                      setScheduleMode('select');
                      setActiveTab('schedule');
                    }}
                  />
                )}
                
                
                {activeTab === 'ontology' && <OntologyView onImport={handleImportOntology} />}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

        {/* Slide-Out Mobile / Tablet Navigation Drawer (< lg) */}
        <AnimatePresence>
          {drawerOpen && (
            <div className="no-print fixed inset-0 z-50 flex lg:hidden">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-slate-900/45 dark:bg-black/65 backdrop-blur-xs"
                onClick={() => setDrawerOpen(false)}
              />
              <motion.aside
                initial={{ x: -280 }}
                animate={{ x: 0 }}
                exit={{ x: -280 }}
                transition={{ type: 'spring', stiffness: 360, damping: 34 }}
                className="relative w-72 max-w-full bg-white dark:bg-[#0D1017] border-r border-slate-200 dark:border-white/10 text-slate-900 dark:text-white h-full flex flex-col justify-between py-6 z-10 shadow-2xl"
              >
                <div className="space-y-6">
                  <div className="px-6 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="w-2.5 h-2.5 rotate-45 bg-[#E05272] shadow-[0_0_12px_rgba(224,82,114,0.8)]" />
                      <span className="font-display text-xl font-bold text-slate-900 dark:text-white">
                        ExamCraft
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDrawerOpen(false)}
                      aria-label="Close navigation menu"
                      className="p-1.5 rounded-full text-slate-500 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="space-y-5 px-3">
                    <div>
                      <div className="px-3 pb-2 text-xs font-medium text-slate-400 dark:text-[#64748B]">
                        Workflow
                      </div>
                      <div className="space-y-1">
                        {renderSidebarNavItems(MANAGEMENT_NAV, false)}
                      </div>
                    </div>

                    <div className="pt-4 border-t border-slate-200 dark:border-white/[0.08]">
                      <div className="px-3 pb-2 text-xs font-medium text-slate-400 dark:text-[#64748B]">
                        Analysis
                      </div>
                      <div className="space-y-1">
                        {renderSidebarNavItems(ANALYSIS_NAV, false)}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="px-5 pt-4 border-t border-slate-200 dark:border-white/10 space-y-2">
                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-[#94A3B8] dark:hover:text-white dark:hover:bg-white/[0.05] cursor-pointer"
                  >
                    {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                    <span>{theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleResetSample();
                      setDrawerOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-[#94A3B8] dark:hover:text-white dark:hover:bg-white/[0.05] cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Reset sample dataset</span>
                  </button>
                </div>
              </motion.aside>
            </div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
