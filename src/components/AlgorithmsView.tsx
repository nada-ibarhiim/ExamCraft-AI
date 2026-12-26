import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Compass,
  GitBranch,
  Info,
  Layers,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  TACTILE_SPRING,
  primaryCtaMotion,
  staggerContainerVariants,
  staggerItemVariants,
} from './MotionPrimitives';
import type { AlgorithmType } from '../types';

interface AlgorithmsViewProps {
  selectedAlgorithm: AlgorithmType;
  onSelectAndRun: (alg: AlgorithmType) => void;
}

const ALGORITHM_SPECS: {
  id: AlgorithmType;
  name: string;
  shortDesc: string;
  icon: typeof Layers;
  iconStyle: string;
  selectedBorder: string;
  strategy: string;
  dataStructure: string;
  completeness: string;
  optimality: string;
  howItWorks: string[];
}[] = [
  {
    id: 'BFS',
    name: 'BFS',
    shortDesc: 'Level-by-level exploration with a FIFO queue.',
    icon: Layers,
    iconStyle:
      'bg-amber-50 text-amber-600 border-amber-200 dark:bg-[#E6A23C]/15 dark:text-[#FDE68A] dark:border-[#E6A23C]/35',
    selectedBorder:
      'border-amber-400 dark:border-[#E6A23C] shadow-[0_0_20px_rgba(230,162,60,0.16)]',
    strategy: 'Breadth-First Search · Level-order expansion',
    dataStructure: 'FIFO Queue',
    completeness: 'Complete',
    optimality: 'Minimum search depth',
    howItWorks: [
      'Picks the next course at the current tree depth in fixed order.',
      'Checks student overlaps, room exclusivity, and room seating capacity.',
      'Enqueues valid partial timetables into a FIFO queue level-by-level.',
    ],
  },
  {
    id: 'DFS',
    name: 'DFS',
    shortDesc: 'Deep branch exploration with chronological backtracking.',
    icon: GitBranch,
    iconStyle:
      'bg-rose-50 text-rose-600 border-rose-200 dark:bg-[#E05272]/15 dark:text-[#FDA4AF] dark:border-[#E05272]/35',
    selectedBorder:
      'border-rose-400 dark:border-[#E05272] shadow-[0_0_20px_rgba(224,82,114,0.18)]',
    strategy: 'Depth-First Search · Chronological backtracking',
    dataStructure: 'LIFO Stack',
    completeness: 'Complete',
    optimality: 'First valid branch',
    howItWorks: [
      'Pushes valid slot and room branches onto a LIFO stack.',
      'Descends into the next course until all courses are placed or blocked.',
      'Backtracks immediately whenever no conflict-free slot remains.',
    ],
  },
  {
    id: 'GREEDY',
    name: 'Greedy Best-First Search',
    shortDesc: 'Fast heuristic search prioritizing constrained courses.',
    icon: Zap,
    iconStyle:
      'bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-[#38B27B]/15 dark:text-[#6EE7B7] dark:border-[#38B27B]/35',
    selectedBorder:
      'border-emerald-400 dark:border-[#38B27B] shadow-[0_0_20px_rgba(56,178,123,0.16)]',
    strategy: 'Informed Heuristic Search h(n)',
    dataStructure: 'Priority Queue',
    completeness: 'Complete',
    optimality: 'Fast heuristic solution',
    howItWorks: [
      'Orders courses by highest student conflict degree first.',
      'Scores candidate assignments using remaining-course heuristic h(n).',
      'Expands the frontier state closest to completion.',
    ],
  },
  {
    id: 'ASTAR',
    name: 'A*',
    shortDesc: 'Optimal search balancing exam spread and room fit.',
    icon: Compass,
    iconStyle:
      'bg-blue-50 text-blue-600 border-blue-200 dark:bg-[#4E95E6]/15 dark:text-[#93C5FD] dark:border-[#4E95E6]/35',
    selectedBorder:
      'border-blue-500 dark:border-[#4E95E6] shadow-[0_0_20px_rgba(78,149,230,0.18)]',
    strategy: 'Cost + Heuristic f(n) = g(n) + h(n)',
    dataStructure: 'Min-Heap',
    completeness: 'Complete',
    optimality: 'Optimal schedule cost',
    howItWorks: [
      'Orders courses by student conflict degree.',
      'Computes penalty g(n) for same-day student exams and room capacity waste.',
      'Expands the lowest total f(n) = g(n) + h(n) state.',
    ],
  },
];

export default function AlgorithmsView({
  selectedAlgorithm,
  onSelectAndRun,
}: AlgorithmsViewProps) {
  const [expandedId, setExpandedId] = useState<AlgorithmType | null>(null);
  const [showConstraints, setShowConstraints] = useState(false);

  return (
    <motion.div
      variants={staggerContainerVariants}
      initial="initial"
      animate="animate"
      className="space-y-6"
    >
      {/* Clean Page Header */}
      <motion.div
        variants={staggerItemVariants}
        className="pb-4 border-b border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Algorithms
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#94A3B8] mt-1">
            Choose a scheduling strategy
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowConstraints((v) => !v)}
          title="View enforced scheduling constraints"
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-full border transition-all self-start sm:self-auto cursor-pointer ${
            showConstraints
              ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-white/12 dark:text-white dark:border-white/25'
              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100 dark:bg-white/[0.05] dark:text-[#CBD5E1] dark:border-white/15 dark:hover:bg-white/[0.1]'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Constraints</span>
        </button>
      </motion.div>

      {/* Expandable Constraints Info Panel (Progressive Disclosure) */}
      <AnimatePresence initial={false}>
        {showConstraints && (
          <motion.div
            key="constraints-panel"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="glass-panel rounded-3xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-600 dark:text-[#CBD5E1]"
          >
            <div className="p-3.5 bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 rounded-2xl">
              <div className="font-semibold text-rose-600 dark:text-[#FDA4AF] mb-1">
                No Student Overlap
              </div>
              Students cannot have two exams in the same day and time slot.
            </div>
            <div className="p-3.5 bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 rounded-2xl">
              <div className="font-semibold text-blue-600 dark:text-[#93C5FD] mb-1">
                One Exam Per Room
              </div>
              Each room holds at most one exam per time slot.
            </div>
            <div className="p-3.5 bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 rounded-2xl">
              <div className="font-semibold text-emerald-600 dark:text-[#6EE7B7] mb-1">
                Room Capacity
              </div>
              Room seating must fit all enrolled students.
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 4 Clean Algorithm Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {ALGORITHM_SPECS.map((alg) => {
          const Icon = alg.icon;
          const isSelected = selectedAlgorithm === alg.id;
          const isExpanded = expandedId === alg.id;

          return (
            <motion.div
              key={alg.id}
              variants={staggerItemVariants}
              whileHover={{ y: -3 }}
              transition={TACTILE_SPRING}
              className={`glass-panel rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-4 transition-all ${
                isSelected ? alg.selectedBorder : 'hover:border-slate-300 dark:hover:border-white/20'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${alg.iconStyle}`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      {alg.name}
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-0.5">
                      {alg.shortDesc}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : alg.id)}
                    title={isExpanded ? 'Hide details' : 'View details'}
                    aria-label={`Details for ${alg.name}`}
                    className={`p-2 rounded-full border transition-colors cursor-pointer ${
                      isExpanded
                        ? 'bg-blue-50 text-blue-600 border-blue-200 dark:bg-white/15 dark:text-white dark:border-white/25'
                        : 'text-slate-400 border-slate-200 hover:text-slate-700 hover:bg-slate-100 dark:text-[#94A3B8] dark:border-white/10 dark:hover:text-white dark:hover:bg-white/[0.08]'
                    }`}
                  >
                    <Info className="w-4 h-4" />
                  </button>

                  <motion.button
                    type="button"
                    {...primaryCtaMotion}
                    onClick={() => onSelectAndRun(alg.id)}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-full transition-all whitespace-nowrap cursor-pointer ${
                      isSelected
                        ? 'text-white bg-gradient-to-r from-[#2563EB] to-[#7C3AED] dark:from-[#E05272] dark:to-[#C83D5E] shadow-sm'
                        : 'text-slate-700 dark:text-white bg-slate-100 hover:bg-blue-600 hover:text-white dark:bg-white/[0.08] dark:hover:bg-[#E05272]'
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5" />}
                    <span>{isSelected ? 'Selected' : 'Select'}</span>
                  </motion.button>
                </div>
              </div>

              {/* Progressive Disclosure Details Panel */}
              <AnimatePresence initial={false}>
                {isExpanded && (
                  <motion.div
                    key="alg-details"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-3 text-xs">
                      <div className="font-medium text-blue-600 dark:text-[#93C5FD]">
                        {alg.strategy}
                      </div>

                      <div className="grid grid-cols-3 gap-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10">
                        <div>
                          <div className="text-slate-500 dark:text-[#94A3B8]">Frontier</div>
                          <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                            {alg.dataStructure}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500 dark:text-[#94A3B8]">Complete</div>
                          <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                            {alg.completeness}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500 dark:text-[#94A3B8]">Optimal</div>
                          <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                            {alg.optimality}
                          </div>
                        </div>
                      </div>

                      <ul className="space-y-1 text-slate-600 dark:text-[#CBD5E1] list-disc pl-4">
                        {alg.howItWorks.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ul>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
}
