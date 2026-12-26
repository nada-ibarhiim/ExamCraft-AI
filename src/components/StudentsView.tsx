import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Check, Info, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  interactiveButtonMotion,
  primaryCtaMotion,
  staggerContainerVariants,
  staggerItemVariants,
} from './MotionPrimitives';
import type { Course, Student } from '../types';

interface StudentsViewProps {
  students: Student[];
  courses: Course[];
  onAddStudent: (payload: {
    name: string;
    student_code: string;
    department: string;
    year_level: number;
    course_ids: number[];
  }) => Promise<void>;
  onUpdateStudent: (
    id: number,
    payload: { name?: string; department?: string; year_level?: number }
  ) => Promise<void>;
  onDeleteStudent: (id: number) => Promise<void>;
  onToggleEnrollment: (studentId: number, courseId: number) => Promise<void>;
  onNextStep: () => void;
}

export default function StudentsView({
  students,
  courses,
  onAddStudent,
  onUpdateStudent,
  onDeleteStudent,
  onToggleEnrollment,
  onNextStep,
}: StudentsViewProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [studentCode, setStudentCode] = useState('');
  const [department, setDepartment] = useState('Computer Science');
  const [yearLevel, setYearLevel] = useState(3);
  const [selectedCourses, setSelectedCourses] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');

  const toggleNewCourse = (cid: number) => {
    setSelectedCourses((prev) =>
      prev.includes(cid) ? prev.filter((id) => id !== cid) : [...prev, cid]
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !studentCode.trim()) {
      setError('Enter student name and ID.');
      return;
    }
    setSubmitting(true);
    try {
      await onAddStudent({
        name: name.trim(),
        student_code: studentCode.trim(),
        department,
        year_level: yearLevel,
        course_ids: selectedCourses,
      });
      setName('');
      setStudentCode('');
      setSelectedCourses([]);
      setShowAddForm(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to add student.');
    } finally {
      setSubmitting(false);
    }
  };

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
            Students
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#94A3B8] mt-1">
            {students.length} students · {courses.length} courses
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
            <span>{showAddForm ? 'Cancel' : 'Add Student'}</span>
          </motion.button>

          <motion.button
            type="button"
            {...interactiveButtonMotion}
            onClick={onNextStep}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-white bg-white dark:bg-white/[0.06] border border-slate-300 dark:border-white/15 rounded-full hover:bg-slate-100 dark:hover:bg-white/[0.12] transition-all whitespace-nowrap cursor-pointer"
          >
            <span>Courses</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </motion.button>
        </div>
      </motion.div>

      {/* Expandable Add Student Form (Progressive Disclosure) */}
      <AnimatePresence initial={false}>
        {showAddForm && (
          <motion.form
            key="add-student-form"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            onSubmit={handleSubmit}
            className="glass-panel rounded-3xl p-6 space-y-5"
          >
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              Add Student
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1.5">
                  Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Omar Khaled"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1.5">
                  Student ID
                </label>
                <input
                  type="text"
                  value={studentCode}
                  onChange={(e) => setStudentCode(e.target.value)}
                  placeholder="STU-2026-05"
                  className={`${inputCls} font-mono`}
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
                  <option value="Artificial Intelligence">Artificial Intelligence</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1.5">
                  Year
                </label>
                <select
                  value={yearLevel}
                  onChange={(e) => setYearLevel(Number(e.target.value))}
                  className={inputCls}
                >
                  <option value={1}>Year 1</option>
                  <option value={2}>Year 2</option>
                  <option value={3}>Year 3</option>
                  <option value={4}>Year 4</option>
                </select>
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-2">
                Courses
              </div>
              <div className="flex flex-wrap gap-2">
                {courses.map((course) => {
                  const checked = selectedCourses.includes(course.id);
                  return (
                    <button
                      key={course.id}
                      type="button"
                      onClick={() => toggleNewCourse(course.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full border transition-all cursor-pointer ${
                        checked
                          ? 'bg-[#2563EB] dark:bg-[#E05272] text-white border-[#2563EB] dark:border-[#E05272] shadow-sm'
                          : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200/70 dark:bg-white/[0.04] dark:text-[#CBD5E1] dark:border-white/15 dark:hover:bg-white/[0.09]'
                      }`}
                    >
                      <span className="font-mono">{course.code}</span>
                      <span>{course.name}</span>
                    </button>
                  );
                })}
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

      {/* Registration Matrix */}
      <motion.div variants={staggerItemVariants} className="glass-panel rounded-3xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Course Registrations
            </h2>
            <span
              title="Click any grid cell to enroll or remove a student from a course"
              className="text-slate-400 hover:text-slate-600 dark:text-[#64748B] dark:hover:text-[#94A3B8] cursor-help"
            >
              <Info className="w-3.5 h-3.5" />
            </span>
          </div>
          <span className="text-xs font-mono font-medium text-blue-600 dark:text-[#93C5FD] tabular-nums">
            {students.length} students
          </span>
        </div>

        {students.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-[#94A3B8] space-y-3">
            <div>No students yet.</div>
            <button
              type="button"
              onClick={() => setShowAddForm(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#2563EB] to-[#7C3AED] dark:from-[#E05272] dark:to-[#C83D5E] rounded-full cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Student
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03]">
                  <th className="py-3 px-4 text-xs font-semibold text-slate-600 dark:text-[#94A3B8] whitespace-nowrap">
                    Student
                  </th>
                  <th className="py-3 px-3 text-xs font-semibold text-slate-600 dark:text-[#94A3B8] whitespace-nowrap">
                    Department
                  </th>
                  {courses.map((c) => (
                    <th
                      key={c.id}
                      className="py-3 px-2.5 text-center text-xs font-semibold text-slate-900 dark:text-white whitespace-nowrap"
                      title={c.name}
                    >
                      <div className="font-mono text-blue-600 dark:text-[#93C5FD]">{c.code}</div>
                      <div className="text-[11px] font-normal text-slate-500 dark:text-[#94A3B8] max-w-[96px] truncate mx-auto">
                        {c.name}
                      </div>
                    </th>
                  ))}
                  <th className="py-3 px-4 text-right text-xs font-semibold text-slate-600 dark:text-[#94A3B8] whitespace-nowrap">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
                {students.map((student) => {
                  const isEditing = editingId === student.id;
                  return (
                    <tr
                      key={student.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="py-3 px-4 whitespace-nowrap">
                        {isEditing ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className="px-2.5 py-1 text-xs text-slate-900 dark:text-white bg-white dark:bg-[#0B0D14] border border-blue-500 dark:border-[#E05272] rounded-lg w-40 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={async () => {
                                if (editName.trim()) {
                                  await onUpdateStudent(student.id, { name: editName.trim() });
                                }
                                setEditingId(null);
                              }}
                              className="p-1 rounded-md bg-blue-600 dark:bg-[#E05272] text-white cursor-pointer"
                              title="Save"
                              aria-label="Save student name"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="p-1 rounded-md border border-slate-300 dark:border-white/15 text-slate-500 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white cursor-pointer"
                              title="Cancel"
                              aria-label="Cancel editing"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="text-sm font-semibold text-slate-900 dark:text-white">
                              {student.name}
                            </div>
                            <div className="text-xs font-mono text-slate-500 dark:text-[#94A3B8]">
                              {student.student_code} · Yr {student.year_level}
                            </div>
                          </>
                        )}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 dark:text-[#CBD5E1] whitespace-nowrap">
                        {student.department}
                      </td>
                      {courses.map((c) => {
                        const enrolled = student.course_ids.includes(c.id);
                        return (
                          <td key={c.id} className="py-3 px-2.5 text-center">
                            <motion.button
                              type="button"
                              whileTap={{ scale: 0.9 }}
                              onClick={() => onToggleEnrollment(student.id, c.id)}
                              title={`${student.name} — ${c.code}`}
                              aria-label={`Toggle ${student.name} in ${c.name}`}
                              className={`w-7 h-7 inline-flex items-center justify-center rounded-lg border transition-all cursor-pointer ${
                                enrolled
                                  ? 'bg-[#2563EB] border-[#2563EB] dark:bg-[#E05272] dark:border-[#E05272] text-white shadow-sm'
                                  : 'bg-slate-100 border-slate-300 dark:bg-[#0B0D14] dark:border-white/15 text-transparent hover:border-blue-400 dark:hover:border-white/40'
                              }`}
                            >
                              <Check className="w-3.5 h-3.5" />
                            </motion.button>
                          </td>
                        );
                      })}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(student.id);
                            setEditName(student.name);
                          }}
                          className="p-1.5 text-slate-400 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer mr-1"
                          title="Edit"
                          aria-label="Edit student"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteStudent(student.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 dark:text-[#94A3B8] dark:hover:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors cursor-pointer"
                          title="Delete"
                          aria-label="Delete student"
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
        )}
      </motion.div>
    </motion.div>
  );
}
