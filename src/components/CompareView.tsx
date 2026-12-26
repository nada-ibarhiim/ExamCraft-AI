import { motion } from 'motion/react';
import { Play, RefreshCw } from 'lucide-react';
import {
  STUDIO_EASE,
  interactiveButtonMotion,
  primaryCtaMotion,
  staggerContainerVariants,
  staggerItemVariants,
} from './MotionPrimitives';
import type { AlgorithmComparisonItem, AlgorithmType } from '../types';

interface CompareViewProps {
  comparisons: AlgorithmComparisonItem[];
  isComparing: boolean;
  onRunComparison: () => void;
  onSelectAndRun: (alg: AlgorithmType) => void;
}

const ALG_NAMES: Record<AlgorithmType, string> = {
  BFS: 'Breadth-First Search',
  DFS: 'Depth-First Search',
  GREEDY: 'Greedy Best-First',
  ASTAR: 'A* Search',
};

const BAR_COLORS: Record<AlgorithmType, string> = {
  BFS: 'bg-gradient-to-r from-[#D97706] to-[#FBBF24]',
  DFS: 'bg-gradient-to-r from-[#E11D48] to-[#FB7185]',
  GREEDY: 'bg-gradient-to-r from-[#059669] to-[#34D399]',
  ASTAR: 'bg-gradient-to-r from-[#2563EB] to-[#60A5FA]',
};

export default function CompareView({
  comparisons,
  isComparing,
  onRunComparison,
  onSelectAndRun,
}: CompareViewProps) {
  const maxNodes = Math.max(1, ...comparisons.map((c) => c.nodes_explored));
  const maxChecks = Math.max(1, ...comparisons.map((c) => c.constraints_checked));

  return (
    <motion.div
      variants={staggerContainerVariants}
      initial="initial"
      animate="animate"
      className="space-y-6"
    >
      <motion.div
        variants={staggerItemVariants}
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200 dark:border-white/10"
      >
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Compare
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#94A3B8] mt-1">
            BFS, DFS, Greedy & A* metrics
          </p>
        </div>

        <motion.button
          type="button"
          {...primaryCtaMotion}
          onClick={onRunComparison}
          disabled={isComparing}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#2563EB] to-[#7C3AED] dark:from-[#E05272] dark:to-[#C83D5E] rounded-full shadow-md hover:brightness-110 disabled:opacity-60 transition-all whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isComparing ? 'animate-spin' : ''}`} />
          {isComparing ? 'Comparing...' : 'Compare'}
        </motion.button>
      </motion.div>

      {comparisons.length === 0 ? (
        <motion.div
          variants={staggerItemVariants}
          className="glass-panel rounded-3xl p-10 text-center space-y-4"
        >
          <div className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Compare Algorithms
          </div>
          <p className="text-sm text-slate-600 dark:text-[#94A3B8]">
            Run all four algorithms on your current data.
          </p>
          <motion.button
            type="button"
            {...primaryCtaMotion}
            onClick={onRunComparison}
            disabled={isComparing}
            className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#2563EB] to-[#7C3AED] dark:from-[#E05272] dark:to-[#C83D5E] rounded-full hover:brightness-110 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            Compare
          </motion.button>
        </motion.div>
      ) : (
        <motion.div
          variants={staggerContainerVariants}
          initial="initial"
          animate="animate"
          className="space-y-6"
        >
          <motion.div variants={staggerItemVariants} className="glass-panel rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03]">
                    <th className="py-3.5 px-4 text-xs font-semibold text-slate-600 dark:text-[#94A3B8]">
                      Algorithm
                    </th>
                    <th className="py-3.5 px-4 text-xs font-semibold text-slate-600 dark:text-[#94A3B8]">
                      Status
                    </th>
                    <th className="py-3.5 px-4 text-xs font-semibold text-slate-600 dark:text-[#94A3B8] text-right">
                      Nodes
                    </th>
                    <th className="py-3.5 px-4 text-xs font-semibold text-slate-600 dark:text-[#94A3B8] text-right">
                      Checks
                    </th>
                    <th className="py-3.5 px-4 text-xs font-semibold text-slate-600 dark:text-[#94A3B8] text-right">
                      Backtracks
                    </th>
                    <th className="py-3.5 px-4 text-xs font-semibold text-slate-600 dark:text-[#94A3B8] text-right">
                      Same-Day
                    </th>
                    <th className="py-3.5 px-4 text-xs font-semibold text-slate-600 dark:text-[#94A3B8] text-right">
                      Time (ms)
                    </th>
                    <th className="py-3.5 px-4 text-xs font-semibold text-slate-600 dark:text-[#94A3B8] text-right">
                      Run
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
                  {comparisons.map((row) => (
                    <tr
                      key={row.algorithm}
                      className="hover:bg-slate-50/80 dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <div className="text-sm font-semibold text-slate-900 dark:text-white">
                          {row.algorithm === 'ASTAR' ? 'A*' : row.algorithm}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-[#94A3B8]">
                          {ALG_NAMES[row.algorithm]}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2.5 py-1 rounded-full border text-xs font-semibold ${
                            row.status === 'success'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-[#38B27B]/20 dark:text-[#6EE7B7] dark:border-[#38B27B]/40'
                              : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-500/40'
                          }`}
                        >
                          {row.status === 'success'
                            ? `Solved (${row.assignment_count})`
                            : 'No Solution'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-sm font-mono text-slate-900 dark:text-white text-right tabular-nums">
                        {row.nodes_explored}
                      </td>
                      <td className="py-3.5 px-4 text-sm font-mono text-slate-900 dark:text-white text-right tabular-nums">
                        {row.constraints_checked}
                      </td>
                      <td className="py-3.5 px-4 text-sm font-mono text-slate-900 dark:text-white text-right tabular-nums">
                        {row.backtracks}
                      </td>
                      <td className="py-3.5 px-4 text-sm font-mono text-slate-900 dark:text-white text-right tabular-nums">
                        {row.same_day_overlaps}
                      </td>
                      <td className="py-3.5 px-4 text-sm font-mono text-slate-900 dark:text-white text-right tabular-nums">
                        {row.execution_time_ms.toFixed(2)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <motion.button
                          type="button"
                          {...interactiveButtonMotion}
                          onClick={() => onSelectAndRun(row.algorithm)}
                          className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-white bg-slate-100 border border-slate-300 hover:bg-blue-600 hover:border-blue-600 hover:text-white dark:bg-white/[0.08] dark:border-white/15 dark:hover:bg-[#E05272] dark:hover:border-[#E05272] rounded-full transition-all whitespace-nowrap cursor-pointer"
                        >
                          <Play className="w-3 h-3" />
                          Watch
                        </motion.button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>

          <motion.div variants={staggerItemVariants} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass-panel rounded-3xl p-6 space-y-4">
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Nodes Explored
              </div>
              <div className="space-y-3">
                {comparisons.map((row) => (
                  <div key={row.algorithm} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {row.algorithm === 'ASTAR' ? 'A*' : row.algorithm}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-[#94A3B8]">
                        {row.nodes_explored} nodes
                      </span>
                    </div>
                    <div className="h-3 bg-slate-200/80 dark:bg-white/[0.06] rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{
                          width: `${Math.max(4, Math.round((row.nodes_explored / maxNodes) * 100))}%`,
                        }}
                        transition={{ duration: 0.45, ease: STUDIO_EASE }}
                        className={`h-full rounded-full ${BAR_COLORS[row.algorithm]}`}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="glass-panel rounded-3xl p-6 space-y-4">
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Constraint Evaluations
              </div>
              <div className="space-y-3">
                {comparisons.map((row) => (
                  <div key={row.algorithm} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {row.algorithm === 'ASTAR' ? 'A*' : row.algorithm}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-[#94A3B8]">
                        {row.constraints_checked} checks
                      </span>
                    </div>
                    <div className="h-3 bg-slate-200/80 dark:bg-white/[0.06] rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{
                          width: `${Math.max(4, Math.round((row.constraints_checked / maxChecks) * 100))}%`,
                        }}
                        transition={{ duration: 0.45, ease: STUDIO_EASE }}
                        className={`h-full rounded-full ${BAR_COLORS[row.algorithm]}`}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </motion.div>
  );
}
