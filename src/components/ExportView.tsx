import { motion } from 'motion/react';
import { Download, FileJson, Printer } from 'lucide-react';
import {
  interactiveButtonMotion,
  primaryCtaMotion,
  staggerContainerVariants,
  staggerItemVariants,
} from './MotionPrimitives';
import type { ScheduleRun } from '../types';

interface ExportViewProps {
  schedule: ScheduleRun | null;
  onGoToSchedule: () => void;
}

export default function ExportView({ schedule, onGoToSchedule }: ExportViewProps) {
  const handleDownloadCsv = () => {
    if (!schedule) return;
    const headers = [
      'Course Code',
      'Course Name',
      'Exam Date',
      'Day',
      'Start Time',
      'End Time',
      'Room',
      'Building',
      'Registered Students',
    ];
    const rows = schedule.assignments.map((a) => [
      a.course_code,
      a.course_name,
      a.exam_date,
      a.day_label,
      a.start_time,
      a.end_time,
      a.room_name,
      a.building,
      a.student_names.join('; '),
    ]);

    const csvContent = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `examcraft-timetable-${schedule.algorithm.toLowerCase()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadJson = () => {
    if (!schedule) return;
    const payload = {
      generatedAt: schedule.created_at,
      algorithm: schedule.algorithm,
      metrics: {
        nodesExplored: schedule.nodes_explored,
        backtracks: schedule.backtracks,
        executionTimeMs: schedule.execution_time_ms,
        constraintsChecked: schedule.constraints_checked,
      },
      assignments: schedule.assignments,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `examcraft-timetable-${schedule.algorithm.toLowerCase()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!schedule || schedule.assignments.length === 0) {
    return (
      <motion.div
        variants={staggerItemVariants}
        initial="initial"
        animate="animate"
        className="glass-panel rounded-3xl p-10 text-center space-y-4"
      >
        <div className="font-display text-xl font-bold text-slate-900 dark:text-white">
          No Timetable Yet
        </div>
        <p className="text-sm text-slate-600 dark:text-[#94A3B8]">
          Generate a schedule first to export.
        </p>
        <motion.button
          type="button"
          {...primaryCtaMotion}
          onClick={onGoToSchedule}
          className="px-6 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#2563EB] to-[#7C3AED] dark:from-[#E05272] dark:to-[#C83D5E] rounded-full hover:brightness-110 cursor-pointer"
        >
          Open Schedule
        </motion.button>
      </motion.div>
    );
  }

  return (
    <motion.div
      variants={staggerContainerVariants}
      initial="initial"
      animate="animate"
      className="space-y-6"
    >
      <motion.div
        variants={staggerItemVariants}
        className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200 dark:border-white/10"
      >
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Export
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#94A3B8] mt-1">
            {schedule.assignments.length} exams · {schedule.algorithm === 'ASTAR' ? 'A*' : schedule.algorithm}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <motion.button
            type="button"
            {...interactiveButtonMotion}
            onClick={handleDownloadCsv}
            title="Download CSV"
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-white bg-white dark:bg-white/[0.06] border border-slate-300 dark:border-white/15 rounded-full hover:bg-slate-100 dark:hover:bg-white/[0.12] whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-blue-600 dark:text-[#93C5FD]" />
            CSV
          </motion.button>
          <motion.button
            type="button"
            {...interactiveButtonMotion}
            onClick={handleDownloadJson}
            title="Download JSON"
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-white bg-white dark:bg-white/[0.06] border border-slate-300 dark:border-white/15 rounded-full hover:bg-slate-100 dark:hover:bg-white/[0.12] whitespace-nowrap cursor-pointer"
          >
            <FileJson className="w-3.5 h-3.5 text-emerald-600 dark:text-[#6EE7B7]" />
            JSON
          </motion.button>
          <motion.button
            type="button"
            {...primaryCtaMotion}
            onClick={() => window.print()}
            title="Print timetable or save as PDF"
            className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#2563EB] to-[#7C3AED] dark:from-[#E05272] dark:to-[#C83D5E] rounded-full shadow-md hover:brightness-110 whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / PDF
          </motion.button>
        </div>
      </motion.div>

      {/* Official Timetable Sheet */}
      <motion.div
        variants={staggerItemVariants}
        className="glass-panel print-sheet rounded-3xl p-8 space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-5 border-b border-slate-200 dark:border-white/10">
          <div>
            <div className="text-xs font-medium text-blue-600 dark:text-[#E06C84]">
              Innovation University
            </div>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1">
              Examination Timetable
            </h2>
          </div>
          <div className="text-xs text-slate-600 dark:text-[#CBD5E1] font-mono tabular-nums sm:text-right">
            <div>{schedule.algorithm === 'ASTAR' ? 'A*' : schedule.algorithm}</div>
            <div>{schedule.assignments.length} exams</div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/15 text-xs font-semibold text-slate-600 dark:text-[#94A3B8]">
                <th className="py-3 pr-4">Course</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Time</th>
                <th className="py-3 px-4">Room & Building</th>
                <th className="py-3 pl-4">Students</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-white/[0.06] text-sm">
              {schedule.assignments.map((a) => (
                <tr key={a.course_id}>
                  <td className="py-3.5 pr-4">
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {a.course_name}
                    </div>
                    <div className="text-xs font-mono text-blue-600 dark:text-[#93C5FD]">
                      {a.course_code}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-700 dark:text-[#E2E8F0] whitespace-nowrap">
                    <div className="font-semibold">{a.day_label}</div>
                    <div className="font-mono text-slate-500 dark:text-[#94A3B8]">
                      {a.exam_date}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-xs font-mono text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                    {a.start_time} – {a.end_time}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-700 dark:text-[#E2E8F0] whitespace-nowrap">
                    <div className="font-semibold text-emerald-700 dark:text-[#6EE7B7]">
                      {a.room_name}
                    </div>
                    <div className="text-slate-500 dark:text-[#94A3B8]">{a.building}</div>
                  </td>
                  <td className="py-3.5 pl-4 text-xs text-slate-600 dark:text-[#CBD5E1]">
                    {a.student_names.length > 0 ? a.student_names.join(', ') : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </motion.div>
    </motion.div>
  );
}
