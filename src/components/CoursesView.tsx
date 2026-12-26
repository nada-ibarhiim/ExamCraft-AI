import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Check, Plus, Trash2, X } from 'lucide-react';
import {
  interactiveButtonMotion,
  primaryCtaMotion,
  staggerContainerVariants,
  staggerItemVariants,
} from './MotionPrimitives';
import type { Course, Student } from '../types';

interface CoursesViewProps {
  courses: Course[];
  students: Student[];
  onAddCourse: (payload: {
    code: string;
    name: string;
    department: string;
    duration_minutes: number;
  }) => Promise<void>;
  onToggleCourse: (id: number, examEnabled: boolean) => Promise<void>;
  onUpdateCourseDuration: (id: number, durationMinutes: number) => Promise<void>;
  onDeleteCourse: (id: number) => Promise<void>;
  onNextStep: () => void;
}

export default function CoursesView({
  courses,
  students,
  onAddCourse,
  onToggleCourse,
  onUpdateCourseDuration,
  onDeleteCourse,
  onNextStep,
}: CoursesViewProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [department, setDepartment] = useState('Computer Science');
  const [durationMinutes, setDurationMinutes] = useState(120);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!code.trim() || !name.trim()) {
      setError('Enter course code and name.');
      return;
    }
    setSubmitting(true);
    try {
      await onAddCourse({
        code: code.trim(),
        name: name.trim(),
        department,
        duration_minutes: durationMinutes,
      });
      setCode('');
      setName('');
      setShowAddForm(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to add course.');
    } finally {
      setSubmitting(false);
    }
  };

  const activeCount = courses.filter((c) => c.exam_enabled).length;

  const inputCls =
    'w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#64748B] bg-white dark:bg-[#0B0D14] border border-slate-300 dark:border-white/15 rounded-xl focus:outline-none focus:border-blue-500 dark:focus:border-[#E05272]';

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
            Courses
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#94A3B8] mt-1 tabular-nums">
            {activeCount} of {courses.length} active
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <motion.button
            type="button"
            {...primaryCtaMotion}
            onClick={() => {
              setError(null);
              setShowAddForm((prev) => !prev);
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#2563EB] to-[#7C3AED] dark:from-[#E05272] dark:to-[#C83D5E] rounded-full shadow-md hover:brightness-110 transition-all whitespace-nowrap cursor-pointer"
          >
            {showAddForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{showAddForm ? 'Cancel' : 'Add Course'}</span>
          </motion.button>

          <motion.button
            type="button"
            {...interactiveButtonMotion}
            onClick={onNextStep}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-white bg-white dark:bg-white/[0.06] border border-slate-300 dark:border-white/15 rounded-full hover:bg-slate-100 dark:hover:bg-white/[0.12] transition-all whitespace-nowrap cursor-pointer"
          >
            <span>Rooms</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </motion.button>
        </div>
      </motion.div>

      {/* Expandable Add Course Form */}
      <AnimatePresence initial={false}>
        {showAddForm && (
          <motion.form
            key="add-course-form"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            onSubmit={handleSubmit}
            className="glass-panel rounded-3xl p-6 space-y-4"
          >
            <div className="text-sm font-semibold text-slate-900 dark:text-white">Add Course</div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1.5">
                  Code
                </label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="CS401"
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1.5">
                  Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Machine Learning"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1.5">
                  Department
                </label>
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className={inputCls}
                >
                  <option value="Computer Science">Computer Science</option>
                  <option value="Software Engineering">Software Engineering</option>
                  <option value="Information Systems">Information Systems</option>
                  <option value="Mathematics">Mathematics</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1.5">
                  Duration (min)
                </label>
                <input
                  type="number"
                  min={30}
                  max={240}
                  step={15}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className={`${inputCls} tabular-nums`}
                />
              </div>
            </div>

            {error && (
              <div className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</div>
            )}

            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <motion.button
                type="submit"
                {...primaryCtaMotion}
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#2563EB] to-[#7C3AED] dark:from-[#E05272] dark:to-[#C83D5E] rounded-full hover:brightness-110 disabled:opacity-60 transition-all whitespace-nowrap cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                {submitting ? 'Saving...' : 'Save'}
              </motion.button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Courses Table */}
      <motion.div variants={staggerItemVariants} className="glass-panel rounded-3xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-white/10 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Subjects</h2>
          <span className="text-xs font-mono font-medium text-emerald-600 dark:text-[#6EE7B7] tabular-nums">
            {activeCount} active
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03]">
                <th className="py-3 px-4 text-xs font-semibold text-slate-600 dark:text-[#94A3B8]">
                  Status
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-slate-600 dark:text-[#94A3B8]">
                  Code
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-slate-600 dark:text-[#94A3B8]">
                  Course
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-slate-600 dark:text-[#94A3B8]">
                  Department
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-slate-600 dark:text-[#94A3B8]">
                  Duration
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-slate-600 dark:text-[#94A3B8]">
                  Students
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-slate-600 dark:text-[#94A3B8] text-right">
                  Delete
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
              {courses.map((course) => {
                const enrolledNames = students
                  .filter((s) => s.course_ids.includes(course.id))
                  .map((s) => s.name);

                return (
                  <tr
                    key={course.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-white/[0.03] transition-colors"
                  >
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => onToggleCourse(course.id, !course.exam_enabled)}
                        title={course.exam_enabled ? 'Click to exclude from exam cycle' : 'Click to include in exam cycle'}
                        className={`px-3 py-1 text-xs font-semibold rounded-full border transition-all whitespace-nowrap cursor-pointer ${
                          course.exam_enabled
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-[#38B27B]/20 dark:text-[#6EE7B7] dark:border-[#38B27B]/50'
                            : 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-white/[0.04] dark:text-[#94A3B8] dark:border-white/15'
                        }`}
                      >
                        {course.exam_enabled ? 'Included' : 'Excluded'}
                      </button>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-blue-600 dark:text-[#93C5FD] whitespace-nowrap">
                      {course.code}
                    </td>
                    <td className="py-3 px-4 text-sm font-medium text-slate-900 dark:text-white whitespace-nowrap">
                      {course.name}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-[#CBD5E1] whitespace-nowrap">
                      {course.department}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <select
                        value={course.duration_minutes}
                        onChange={(e) =>
                          onUpdateCourseDuration(course.id, Number(e.target.value))
                        }
                        aria-label={`Duration for ${course.code}`}
                        className="px-2.5 py-1 text-xs font-mono tabular-nums text-slate-900 dark:text-white bg-white dark:bg-[#0B0D14] border border-slate-300 dark:border-white/15 rounded-lg cursor-pointer"
                      >
                        <option value={60}>60 min</option>
                        <option value={90}>90 min</option>
                        <option value={120}>120 min</option>
                        <option value={150}>150 min</option>
                        <option value={180}>180 min</option>
                      </select>
                    </td>
                    <td
                      className="py-3 px-4 text-xs text-slate-600 dark:text-[#CBD5E1] max-w-[260px] truncate"
                      title={enrolledNames.length > 0 ? enrolledNames.join(', ') : 'No students'}
                    >
                      {enrolledNames.length > 0 ? (
                        <span>
                          <strong className="text-slate-900 dark:text-white tabular-nums">
                            {enrolledNames.length}
                          </strong>{' '}
                          · {enrolledNames.join(', ')}
                        </span>
                      ) : (
                        <span className="text-slate-400 dark:text-[#64748B]">0</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteCourse(course.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 dark:text-[#94A3B8] dark:hover:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors cursor-pointer"
                        title="Delete"
                        aria-label={`Delete ${course.code}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </motion.div>
    </motion.div>
  );
}
