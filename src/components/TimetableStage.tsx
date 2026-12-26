import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Calendar, CheckCircle2, MapPin, Users } from 'lucide-react';
import {
  STUDIO_EASE,
  TACTILE_SPRING,
  subViewTransitionVariants,
} from './MotionPrimitives';
import type { ExamDay, ScheduleRun, Student, TimeSlot } from '../types';

interface TimetableStageProps {
  schedule: ScheduleRun;
  students: Student[];
  examDays: ExamDay[];
  timeSlots: TimeSlot[];
}

const CARD_ACCENTS = [
  'bg-rose-50/90 border-rose-200 dark:bg-gradient-to-br dark:from-[#331320] dark:to-[#17121A] dark:border-[#E05272]/35',
  'bg-blue-50/90 border-blue-200 dark:bg-gradient-to-br dark:from-[#10233C] dark:to-[#111722] dark:border-[#4E95E6]/35',
  'bg-emerald-50/90 border-emerald-200 dark:bg-gradient-to-br dark:from-[#0F2920] dark:to-[#11191A] dark:border-[#38B27B]/35',
  'bg-amber-50/90 border-amber-200 dark:bg-gradient-to-br dark:from-[#2B2010] dark:to-[#171411] dark:border-[#E6A23C]/35',
];

export default function TimetableStage({
  schedule,
  students,
  examDays,
  timeSlots,
}: TimetableStageProps) {
  const [viewMode, setViewMode] = useState<'students' | 'matrix' | 'table'>('students');
  const [selectedStudentId, setSelectedStudentId] = useState<number | 'all'>('all');

  const filteredAssignments = useMemo(() => {
    if (selectedStudentId === 'all') return schedule.assignments;
    return schedule.assignments.filter((a) => a.student_ids.includes(selectedStudentId));
  }, [schedule.assignments, selectedStudentId]);

  if (schedule.status === 'no_solution' || schedule.assignments.length === 0) {
    return (
      <div className="glass-panel rounded-3xl p-10 text-center space-y-2">
        <div className="text-base font-semibold text-slate-900 dark:text-white">
          No Valid Timetable Generated
        </div>
        <p className="text-sm text-slate-600 dark:text-[#94A3B8] max-w-md mx-auto">
          The selected days, time slots, or room capacities cannot accommodate all conflicting courses simultaneously. Add another day, slot, or room and try again.
        </p>
      </div>
    );
  }

  const activeDays = examDays.filter((d) =>
    filteredAssignments.some((a) => a.exam_day_id === d.id)
  );
  const activeSlots = timeSlots.filter((s) =>
    filteredAssignments.some((a) => a.time_slot_id === s.id)
  );

  const visibleStudents =
    selectedStudentId === 'all'
      ? students
      : students.filter((s) => s.id === selectedStudentId);

  const selectedStudentObj =
    selectedStudentId === 'all'
      ? null
      : students.find((s) => s.id === selectedStudentId) ?? null;

  return (
    <div className="space-y-5">
      {/* Header & View Mode Controls */}
      <div className="glass-panel rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-[#6EE7B7]" />
          <span className="text-sm font-semibold text-slate-900 dark:text-white">
            {selectedStudentObj ? selectedStudentObj.name : 'Timetable'}
          </span>
          <span className="text-xs text-slate-500 dark:text-[#94A3B8] tabular-nums">
            · {filteredAssignments.length} exams ·{' '}
            {schedule.algorithm === 'ASTAR' ? 'A*' : schedule.algorithm}
          </span>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-white/[0.05] border border-slate-200 dark:border-white/10 rounded-full">
          {(
            [
              { id: 'students', label: 'Students' },
              { id: 'matrix', label: 'Grid' },
              { id: 'table', label: 'Table' },
            ] as const
          ).map((tab) => {
            const active = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id)}
                className={`relative px-3.5 py-1.5 text-xs font-semibold rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="timetable-mode-pill"
                    transition={TACTILE_SPRING}
                    className="absolute inset-0 rounded-full bg-gradient-to-r from-[#2563EB] to-[#7C3AED] dark:bg-none dark:bg-[#E05272]"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Global Student Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-slate-500 dark:text-[#94A3B8] mr-1">
          Student:
        </span>
        <button
          type="button"
          onClick={() => setSelectedStudentId('all')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-full border transition-all cursor-pointer ${
            selectedStudentId === 'all'
              ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-[#090A0F] dark:border-white'
              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100 dark:bg-white/[0.04] dark:text-[#CBD5E1] dark:border-white/15 dark:hover:bg-white/[0.09]'
          }`}
        >
          All ({students.length})
        </button>
        {students.map((st) => (
          <button
            key={st.id}
            type="button"
            onClick={() => setSelectedStudentId(st.id)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-full border transition-all cursor-pointer ${
              selectedStudentId === st.id
                ? 'bg-[#2563EB] text-white border-[#2563EB] dark:bg-[#E05272] dark:border-[#E05272]'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100 dark:bg-white/[0.04] dark:text-[#CBD5E1] dark:border-white/15 dark:hover:bg-white/[0.09]'
            }`}
          >
            {st.name}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {/* View 1: Per-Student Examination Schedule */}
        {viewMode === 'students' && (
          <motion.div
            key="tt-students"
            variants={subViewTransitionVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className={`grid grid-cols-1 ${
              visibleStudents.length === 1 ? '' : 'lg:grid-cols-2'
            } gap-4`}
          >
            {visibleStudents.map((student, idx) => {
              const studentExams = schedule.assignments
                .filter((a) => a.student_ids.includes(student.id))
                .sort(
                  (a, b) =>
                    a.exam_date.localeCompare(b.exam_date) ||
                    a.start_time.localeCompare(b.start_time)
                );

              return (
                <motion.div
                  key={student.id}
                  initial={{ opacity: 0, y: 12, scale: 0.99 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.28, delay: idx * 0.045, ease: STUDIO_EASE }}
                  whileHover={{ y: -2 }}
                  className="glass-panel rounded-3xl overflow-hidden"
                >
                  <div
                    className={`px-5 py-3.5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between ${
                      CARD_ACCENTS[idx % CARD_ACCENTS.length]
                    }`}
                  >
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">
                        {student.name}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-[#CBD5E1]">
                        <span className="font-mono">{student.student_code}</span> ·{' '}
                        {student.department}
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-white/80 dark:bg-white/10 text-xs font-mono font-semibold text-slate-800 dark:text-white tabular-nums">
                      {studentExams.length} exams
                    </span>
                  </div>

                  {studentExams.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-400 dark:text-[#64748B]">
                      No active exams for this student.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
                      {studentExams.map((exam) => (
                        <div
                          key={exam.course_id}
                          className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/80 dark:hover:bg-white/[0.02]"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                              <span className="font-mono text-xs text-blue-600 dark:text-[#93C5FD] mr-2">
                                {exam.course_code}
                              </span>
                              {exam.course_name}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-[#94A3B8] mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="w-3.5 h-3.5 text-violet-600 dark:text-[#E06C84]" />
                                {exam.day_label} ({exam.exam_date})
                              </span>
                              <span className="font-mono tabular-nums text-slate-800 dark:text-white">
                                {exam.start_time} – {exam.end_time}
                              </span>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <div className="text-xs font-semibold text-slate-900 dark:text-white inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-emerald-600 dark:text-[#6EE7B7]" />
                              {exam.room_name}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                              {exam.building}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              );
            })}
          </motion.div>
        )}

        {/* View 2: Day x Time Slot Matrix Grid */}
        {viewMode === 'matrix' && (
          <motion.div
            key="tt-matrix"
            variants={subViewTransitionVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className="glass-panel rounded-3xl overflow-hidden"
          >
            {filteredAssignments.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500 dark:text-[#94A3B8]">
                No examinations scheduled for this student.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03]">
                      <th className="py-3.5 px-4 text-xs font-semibold text-slate-600 dark:text-[#94A3B8] w-44">
                        Time Slot
                      </th>
                      {activeDays.map((day) => (
                        <th
                          key={day.id}
                          className="py-3.5 px-4 text-xs font-semibold text-slate-900 dark:text-white"
                        >
                          <div>{day.label}</div>
                          <div className="text-[11px] font-mono font-normal text-slate-500 dark:text-[#94A3B8]">
                            {day.exam_date}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-white/[0.08]">
                    {activeSlots.map((slot) => (
                      <tr key={slot.id} className="align-top">
                        <td className="py-4 px-4 bg-slate-50/70 dark:bg-white/[0.02] border-r border-slate-200 dark:border-white/10">
                          <div className="text-xs font-semibold text-slate-900 dark:text-white">
                            {slot.label}
                          </div>
                          <div className="text-xs font-mono text-slate-500 dark:text-[#94A3B8] tabular-nums mt-0.5">
                            {slot.start_time} – {slot.end_time}
                          </div>
                        </td>
                        {activeDays.map((day) => {
                          const cellExams = filteredAssignments.filter(
                            (a) => a.exam_day_id === day.id && a.time_slot_id === slot.id
                          );
                          return (
                            <td key={day.id} className="p-3 min-w-[230px]">
                              {cellExams.length === 0 ? (
                                <div className="py-4 text-center text-xs text-slate-400 dark:text-[#475569]">
                                  —
                                </div>
                              ) : (
                                <div className="space-y-2.5">
                                  {cellExams.map((exam, idx) => (
                                    <div
                                      key={exam.course_id}
                                      className={`p-3.5 rounded-2xl border ${
                                        CARD_ACCENTS[idx % CARD_ACCENTS.length]
                                      }`}
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="font-mono text-xs font-semibold text-blue-700 dark:text-[#93C5FD]">
                                          {exam.course_code}
                                        </span>
                                        <span className="px-2 py-0.5 rounded-full bg-white/80 dark:bg-white/10 text-[11px] font-semibold text-slate-800 dark:text-white">
                                          {exam.room_name}
                                        </span>
                                      </div>
                                      <div className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                                        {exam.course_name}
                                      </div>
                                      <div className="text-[11px] text-slate-600 dark:text-[#CBD5E1] mt-0.5">
                                        {exam.building}
                                      </div>
                                      <div className="mt-2 pt-2 border-t border-slate-200/70 dark:border-white/10 text-[11px] text-slate-700 dark:text-[#E2E8F0] flex items-start gap-1.5">
                                        <Users className="w-3.5 h-3.5 shrink-0 mt-0.5 text-violet-600 dark:text-[#E06C84]" />
                                        <span>
                                          {selectedStudentObj
                                            ? selectedStudentObj.name
                                            : exam.student_names.length > 0
                                              ? exam.student_names.join(', ')
                                              : 'No students'}
                                        </span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </motion.div>
        )}

        {/* View 3: Complete Tabular Ledger */}
        {viewMode === 'table' && (
          <motion.div
            key="tt-table"
            variants={subViewTransitionVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className="glass-panel rounded-3xl overflow-hidden"
          >
            {filteredAssignments.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500 dark:text-[#94A3B8]">
                No examinations scheduled for this student.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03]">
                      <th className="py-3 px-4 text-xs font-semibold text-slate-600 dark:text-[#94A3B8]">
                        Course
                      </th>
                      <th className="py-3 px-4 text-xs font-semibold text-slate-600 dark:text-[#94A3B8]">
                        Exam Date
                      </th>
                      <th className="py-3 px-4 text-xs font-semibold text-slate-600 dark:text-[#94A3B8]">
                        Start – End
                      </th>
                      <th className="py-3 px-4 text-xs font-semibold text-slate-600 dark:text-[#94A3B8]">
                        Room
                      </th>
                      <th className="py-3 px-4 text-xs font-semibold text-slate-600 dark:text-[#94A3B8]">
                        Building
                      </th>
                      <th className="py-3 px-4 text-xs font-semibold text-slate-600 dark:text-[#94A3B8]">
                        {selectedStudentObj ? 'Student' : 'Enrolled Students'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
                    {filteredAssignments.map((a) => (
                      <tr
                        key={a.course_id}
                        className="hover:bg-slate-50/80 dark:hover:bg-white/[0.03] transition-colors"
                      >
                        <td className="py-3 px-4">
                          <div className="text-sm font-semibold text-slate-900 dark:text-white">
                            <span className="font-mono text-xs text-blue-600 dark:text-[#93C5FD] mr-2">
                              {a.course_code}
                            </span>
                            {a.course_name}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700 dark:text-[#E2E8F0] whitespace-nowrap">
                          {a.day_label}{' '}
                          <span className="font-mono text-slate-500 dark:text-[#94A3B8]">
                            ({a.exam_date})
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs font-mono text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                          {a.start_time} – {a.end_time}
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold text-emerald-700 dark:text-[#6EE7B7] whitespace-nowrap">
                          {a.room_name}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 dark:text-[#CBD5E1] whitespace-nowrap">
                          {a.building}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 dark:text-[#CBD5E1]">
                          {selectedStudentObj
                            ? selectedStudentObj.name
                            : a.student_names.length > 0
                              ? a.student_names.join(', ')
                              : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
