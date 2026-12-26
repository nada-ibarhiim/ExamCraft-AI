import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { AlertCircle, BookOpen, Building2, CalendarDays, Clock3, Network, Users } from 'lucide-react';
import type { OntologyData } from '../ontology/types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isOntologyData(value: unknown): value is OntologyData {
  if (!isRecord(value)) return false;
  return (
    typeof value.source === 'string' &&
    typeof value.description === 'string' &&
    Array.isArray(value.students) &&
    Array.isArray(value.courses) &&
    Array.isArray(value.rooms) &&
    Array.isArray(value.timeSlots) &&
    Array.isArray(value.departments) &&
    Array.isArray(value.academicYears) &&
    Array.isArray(value.exams)
  );
}

function Section({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: ReactNode;
}) {
  return (
    <section className="glass-panel rounded-2xl p-5 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">{title}</h2>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:bg-white/[0.08] dark:text-[#CBD5E1]">
          {count}
        </span>
      </div>
      {children}
    </section>
  );
}

function Stat({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: number;
  icon: typeof Users;
}) {
  return (
    <div className="glass-panel rounded-2xl p-4 flex items-center gap-3">
      <span className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-400/10 dark:text-blue-300 flex items-center justify-center">
        <Icon className="w-5 h-5" />
      </span>
      <div>
        <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-white">{value}</div>
        <div className="text-xs text-slate-500 dark:text-[#94A3B8]">{label}</div>
      </div>
    </div>
  );
}

export default function OntologyView({ onImport }: { onImport: (data: OntologyData) => void }) {
  const [data, setData] = useState<OntologyData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      //get data 
      const response = await fetch('/api/ontology');
      const payload: unknown = await response.json();
      if (!response.ok) {
        const message = isRecord(payload) && typeof payload.error === 'string'
          ? payload.error
          : 'Unable to load OWL data.';
        throw new Error(message);
      }
      if (!isOntologyData(payload)) {
        throw new Error('The backend returned data in an unexpected format.');
      }
      setData(payload);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load OWL data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (loading) {
    return (
      <div className="glass-panel rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-[#94A3B8]">
        Loading ontology data from the backend…
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="glass-panel rounded-2xl p-8 text-center space-y-3">
        <AlertCircle className="w-6 h-6 mx-auto text-rose-500" />
        <p className="text-sm text-slate-700 dark:text-[#CBD5E1]">
          {error ?? 'No ontology data was returned.'}
        </p>
        <button
          type="button"
          onClick={() => void loadData()}
          className="px-4 py-2 rounded-full bg-slate-900 text-white text-xs font-semibold dark:bg-white dark:text-slate-900"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="pb-4 border-b border-slate-200 dark:border-white/10">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-[#C83D5E] dark:text-[#E05272]">
              <Network className="w-5 h-5" />
              <span className="text-xs font-semibold uppercase tracking-wider">Backend data source</span>
            </div>
            <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              OWL Ontology
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-[#94A3B8]">
              {data.description} · {data.source}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            className="px-4 py-2 rounded-full border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:text-[#CBD5E1] dark:hover:bg-white/[0.06]"
          >
            Refresh data
          </button>
          <button
            type="button"
            onClick={() => onImport(data)}
            className="px-4 py-2 rounded-full bg-slate-900 text-xs font-semibold text-white hover:bg-slate-700 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
          >
            Use OWL as app data
          </button>
        </div>
      </header>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Stat label="Students" value={data.students.length} icon={Users} />
        <Stat label="Courses" value={data.courses.length} icon={BookOpen} />
        <Stat label="Rooms" value={data.rooms.length} icon={Building2} />
        <Stat label="Time slots" value={data.timeSlots.length} icon={Clock3} />
        <Stat label="Exams" value={data.exams.length} icon={CalendarDays} />
      </div>

      <div className="rounded-2xl border border-amber-300/70 bg-amber-50/80 px-4 py-3 text-xs leading-relaxed text-amber-900 dark:border-amber-300/20 dark:bg-amber-400/[0.08] dark:text-amber-100">
        The ontology does not include student names, room buildings, or calendar dates. Identifiers are shown as labels, and missing values are marked as not specified. Using this data replaces the browser-stored students, courses, rooms, and time slots. No exam days are imported, so add exam dates before generating a timetable.
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Section title="Students" count={data.students.length}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-slate-500 dark:text-[#94A3B8]">
                <tr>
                  <th className="pb-2 font-medium">Student ID</th>
                  <th className="pb-2 font-medium">Year</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-white/[0.07]">
                {data.students.map((student) => (
                  <tr key={student.id}>
                    <td className="py-2.5 font-mono text-slate-800 dark:text-white">{student.displayName}</td>
                    <td className="py-2.5 text-slate-600 dark:text-[#CBD5E1]">{student.academicYear}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section title="Courses" count={data.courses.length}>
          <div className="space-y-2">
            {data.courses.map((course) => (
              <div key={course.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-2 last:border-0 dark:border-white/[0.07]">
                <div>
                  <span className="mr-2 font-mono text-xs font-semibold text-blue-600 dark:text-blue-300">{course.code}</span>
                  <span className="text-sm font-medium text-slate-900 dark:text-white">{course.name}</span>
                </div>
                <span className="text-xs text-slate-500 dark:text-[#94A3B8]">{course.department}</span>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Rooms" count={data.rooms.length}>
          <div className="grid sm:grid-cols-2 gap-3">
            {data.rooms.map((room) => (
              <div key={room.id} className="rounded-xl border border-slate-200 bg-white/60 p-3 dark:border-white/10 dark:bg-white/[0.03]">
                <div className="font-semibold text-sm text-slate-900 dark:text-white">{room.name}</div>
                <div className="mt-1 text-xs text-slate-500 dark:text-[#94A3B8]">
                  {room.capacity} seats · {room.available ? 'Available' : 'Unavailable'}
                </div>
                <div className="text-xs text-slate-500 dark:text-[#94A3B8]">{room.building}</div>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Time slots" count={data.timeSlots.length}>
          <div className="space-y-2">
            {data.timeSlots.map((slot) => (
              <div key={slot.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-white/[0.04]">
                <span className="text-sm font-medium text-slate-800 dark:text-white">{slot.label}</span>
                <span className="font-mono text-xs text-slate-500 dark:text-[#94A3B8]">
                  {slot.startTime}–{slot.endTime}
                </span>
              </div>
            ))}
          </div>
        </Section>
      </div>

      <Section title="Exam assignments" count={data.exams.length}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="text-xs text-slate-500 dark:text-[#94A3B8]">
              <tr>
                <th className="pb-2 font-medium">Course</th>
                <th className="pb-2 font-medium">Room</th>
                <th className="pb-2 font-medium">Time slot</th>
                <th className="pb-2 font-medium">Date</th>
                <th className="pb-2 font-medium">Students</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-white/[0.07]">
              {data.exams.map((exam) => (
                <tr key={exam.id}>
                  <td className="py-3">
                    <div className="font-medium text-slate-900 dark:text-white">{exam.courseName}</div>
                    <div className="font-mono text-xs text-slate-500 dark:text-[#94A3B8]">{exam.courseCode}</div>
                  </td>
                  <td className="py-3 text-slate-700 dark:text-[#CBD5E1]">{exam.roomName}</td>
                  <td className="py-3 text-slate-700 dark:text-[#CBD5E1]">{exam.timeSlotLabel}</td>
                  <td className="py-3 text-slate-500 dark:text-[#94A3B8]">Not specified</td>
                  <td className="py-3 text-slate-700 dark:text-[#CBD5E1]">
                    {exam.students.length} linked · {exam.numberOfStudents} total · {exam.durationMinutes} min
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="Departments and academic years" count={data.departments.length + data.academicYears.length}>
        <div className="flex flex-wrap gap-2">
          {data.departments.map((department) => (
            <span key={department} className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-800 dark:bg-blue-400/10 dark:text-blue-200">
              {department}
            </span>
          ))}
          {data.academicYears.map((year) => (
            <span key={year.id} className="rounded-full bg-violet-50 px-3 py-1.5 text-xs font-medium text-violet-800 dark:bg-violet-400/10 dark:text-violet-200">
              Year {year.yearNumber}
            </span>
          ))}
        </div>
      </Section>
    </div>
  );
}
