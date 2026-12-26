import { runScheduleSearch } from '../engine/scheduler';
import type {
  ActivityItem,
  AlgorithmComparisonItem,
  AlgorithmType,
  AppStateResponse,
  Course,
  ExamDay,
  Room,
  ScheduleAssignment,
  ScheduleRun,
  Student,
  TimeSlot,
} from '../types';
import type { OntologyData } from '../ontology/types';

const STORAGE_KEY = 'examcraft_ai_local_state_v1';

interface StoredStudent {
  id: number;
  name: string;
  student_code: string;
  department: string;
  year_level: number;
  course_ids: number[];
}

interface StoredCourse {
  id: number;
  code: string;
  name: string;
  department: string;
  duration_minutes: number;
  exam_enabled: boolean;
}

interface StoredState {
  nextIds: {
    student: number;
    course: number;
    room: number;
    day: number;
    slot: number;
    schedule: number;
  };
  students: StoredStudent[];
  courses: StoredCourse[];
  rooms: Room[];
  examDays: ExamDay[];
  timeSlots: TimeSlot[];
  latestSchedule: ScheduleRun | null;
  scheduleHistory: Omit<ScheduleRun, 'assignments' | 'traces'>[];
  recentActivities: ActivityItem[];
}

function createDefaultStoredState(): StoredState {
  // Exact initial university dataset (never auto-runs any schedule or simulation!)
  const courses: StoredCourse[] = [
    { id: 1, code: 'CS301', name: 'Artificial Intelligence', department: 'Computer Science', duration_minutes: 120, exam_enabled: true },
    { id: 2, code: 'CS204', name: 'Data Structures', department: 'Computer Science', duration_minutes: 120, exam_enabled: true },
    { id: 3, code: 'CS312', name: 'Database Systems', department: 'Information Systems', duration_minutes: 120, exam_enabled: true },
    { id: 4, code: 'CS320', name: 'Operating Systems', department: 'Computer Science', duration_minutes: 120, exam_enabled: true },
    { id: 5, code: 'CS245', name: 'Web Programming', department: 'Software Engineering', duration_minutes: 120, exam_enabled: true },
    { id: 6, code: 'CS330', name: 'Computer Networks', department: 'Computer Science', duration_minutes: 120, exam_enabled: true },
    { id: 7, code: 'SE305', name: 'Software Engineering', department: 'Software Engineering', duration_minutes: 120, exam_enabled: false },
    { id: 8, code: 'IS310', name: 'Information Security', department: 'Information Systems', duration_minutes: 120, exam_enabled: false },
  ];

  const students: StoredStudent[] = [
    {
      id: 1,
      name: 'Abdullah Hossam',
      student_code: 'STU-2026-01',
      department: 'Computer Science',
      year_level: 3,
      course_ids: [1, 2, 3, 4],
    },
    {
      id: 2,
      name: 'Nada Ibrahim',
      student_code: 'STU-2026-02',
      department: 'Computer Science',
      year_level: 3,
      course_ids: [1, 3, 5, 6],
    },
    {
      id: 3,
      name: 'Menna Ahmed',
      student_code: 'STU-2026-03',
      department: 'Software Engineering',
      year_level: 3,
      course_ids: [2, 4, 5, 7],
    },
    {
      id: 4,
      name: 'Mariam Sedky',
      student_code: 'STU-2026-04',
      department: 'Information Systems',
      year_level: 3,
      course_ids: [3, 5, 6, 8],
    },
  ];

  const rooms: Room[] = [
    { id: 1, name: 'Hall A', building: 'Engineering Building', capacity: 120, selected: true },
    { id: 2, name: 'Hall B', building: 'Engineering Building', capacity: 80, selected: true },
    { id: 3, name: 'Room 204', building: 'Science Pavilion', capacity: 45, selected: true },
    { id: 4, name: 'Lab 102', building: 'Computing Center', capacity: 35, selected: true },
    { id: 5, name: 'Auditorium 1', building: 'Main Campus', capacity: 200, selected: false },
  ];

  const examDays: ExamDay[] = [
    { id: 1, exam_date: '2026-06-14', label: 'Sun, Jun 14', selected: true },
    { id: 2, exam_date: '2026-06-15', label: 'Mon, Jun 15', selected: true },
    { id: 3, exam_date: '2026-06-16', label: 'Tue, Jun 16', selected: true },
    { id: 4, exam_date: '2026-06-17', label: 'Wed, Jun 17', selected: false },
  ];

  const timeSlots: TimeSlot[] = [
    { id: 1, label: 'Morning Session', start_time: '09:00', end_time: '11:00', selected: true },
    { id: 2, label: 'Midday Session', start_time: '12:00', end_time: '14:00', selected: true },
    { id: 3, label: 'Afternoon Session', start_time: '15:00', end_time: '17:00', selected: false },
  ];

  return {
    nextIds: {
      student: 5,
      course: 9,
      room: 6,
      day: 5,
      slot: 4,
      schedule: 1,
    },
    students,
    courses,
    rooms,
    examDays,
    timeSlots,
    latestSchedule: null,
    scheduleHistory: [],
    recentActivities: [],
  };
}

function recordActivity(
  raw: StoredState,
  action: string,
  detail: string,
  category: ActivityItem['category']
): void {
  const entry: ActivityItem = {
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    action,
    detail,
    category,
    timestamp: new Date().toISOString(),
  };
  raw.recentActivities = [entry, ...(raw.recentActivities ?? [])].slice(0, 8);
}

let inMemoryFallback: StoredState | null = null;

function readRawState(): StoredState {
  if (typeof window === 'undefined' || !window.localStorage) {
    if (!inMemoryFallback) {
      inMemoryFallback = createDefaultStoredState();
    }
    return inMemoryFallback;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createDefaultStoredState();
      writeRawState(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<StoredState>;
    if (
      !parsed ||
      !Array.isArray(parsed.students) ||
      !Array.isArray(parsed.courses) ||
      !Array.isArray(parsed.rooms) ||
      !Array.isArray(parsed.examDays) ||
      !Array.isArray(parsed.timeSlots) ||
      !parsed.nextIds
    ) {
      const initial = createDefaultStoredState();
      writeRawState(initial);
      return initial;
    }

    return {
      nextIds: parsed.nextIds,
      students: parsed.students,
      courses: parsed.courses,
      rooms: parsed.rooms,
      examDays: parsed.examDays,
      timeSlots: parsed.timeSlots,
      latestSchedule: parsed.latestSchedule ?? null,
      scheduleHistory: Array.isArray(parsed.scheduleHistory) ? parsed.scheduleHistory : [],
      recentActivities: Array.isArray(parsed.recentActivities) ? parsed.recentActivities : [],
    };
  } catch {
    const initial = createDefaultStoredState();
    writeRawState(initial);
    return initial;
  }
}

function writeRawState(state: StoredState): void {
  inMemoryFallback = state;
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // If quota is exceeded by a large trace run, trim trace history while preserving core state
    try {
      const trimmed: StoredState = {
        ...state,
        scheduleHistory: state.scheduleHistory.slice(0, 4),
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      // Fall back silently to in-memory state if storage is completely blocked
    }
  }
}

function hydrateAppState(raw: StoredState): AppStateResponse {
  const validCourseIds = new Set(raw.courses.map((c) => c.id));
  const courseStudentMap = new Map<number, number[]>();

  const students: Student[] = [...raw.students]
    .sort((a, b) => a.id - b.id)
    .map((s) => {
      const cleanCourseIds = Array.from(
        new Set(s.course_ids.filter((cid) => validCourseIds.has(cid)))
      );
      for (const cid of cleanCourseIds) {
        if (!courseStudentMap.has(cid)) courseStudentMap.set(cid, []);
        courseStudentMap.get(cid)!.push(s.id);
      }
      return {
        ...s,
        course_ids: cleanCourseIds,
      };
    });

  const courses: Course[] = [...raw.courses]
    .sort((a, b) => a.code.localeCompare(b.code))
    .map((c) => {
      const studentIds = courseStudentMap.get(c.id) ?? [];
      return {
        ...c,
        enrolled_count: studentIds.length,
        student_ids: studentIds,
      };
    });

  const rooms = [...raw.rooms].sort(
    (a, b) => b.capacity - a.capacity || a.name.localeCompare(b.name)
  );
  const examDays = [...raw.examDays].sort((a, b) => a.exam_date.localeCompare(b.exam_date));
  const timeSlots = [...raw.timeSlots].sort((a, b) => a.start_time.localeCompare(b.start_time));

  return {
    students,
    courses,
    rooms,
    examDays,
    timeSlots,
    latestSchedule: raw.latestSchedule,
    scheduleHistory: raw.scheduleHistory,
    recentActivities: raw.recentActivities ?? [],
  };
}

export function getLocalAppState(): AppStateResponse {
  return hydrateAppState(readRawState());
}

export function resetLocalSampleData(): AppStateResponse {
  const initial = createDefaultStoredState();
  writeRawState(initial);
  return hydrateAppState(initial);
}

export function importOntologyData(data: OntologyData): AppStateResponse {
  const courseIds = new Map(data.courses.map((course, index) => [course.id, index + 1]));
  const examByCourse = new Map(data.exams.map((exam) => [exam.courseId, exam]));

  const courses: StoredCourse[] = data.courses.map((course, index) => {
    const exam = examByCourse.get(course.id);
    if (!exam) {
      throw new Error(`Course "${course.code}" has no exam duration in the OWL data.`);
    }
    return {
      id: index + 1,
      code: course.code,
      name: course.name,
      department: course.department,
      duration_minutes: exam.durationMinutes,
      exam_enabled: true,
    };
  });

  const students: StoredStudent[] = data.students.map((student, index) => {
    if (student.yearNumber === null) {
      throw new Error(`Student "${student.studentCode}" has no academic year in the OWL data.`);
    }
    return {
      id: index + 1,
      name: student.displayName,
      student_code: student.studentCode,
      department: 'Not specified',
      year_level: student.yearNumber,
      course_ids: data.exams
        .filter((exam) => exam.students.includes(student.displayName))
        .map((exam) => courseIds.get(exam.courseId))
        .filter((courseId): courseId is number => courseId !== undefined),
    };
  });

  const importedState: StoredState = {
    nextIds: {
      student: students.length + 1,
      course: courses.length + 1,
      room: data.rooms.length + 1,
      day: 1,
      slot: data.timeSlots.length + 1,
      schedule: 1,
    },
    students,
    courses,
    rooms: data.rooms.map((room, index) => ({
      id: index + 1,
      name: room.name,
      building: room.building,
      capacity: room.capacity,
      selected: room.available,
    })),
    examDays: [],
    timeSlots: data.timeSlots.map((slot, index) => ({
      id: index + 1,
      label: slot.label,
      start_time: slot.startTime,
      end_time: slot.endTime,
      selected: true,
    })),
    latestSchedule: null,
    scheduleHistory: [],
    recentActivities: [],
  };

  writeRawState(importedState);
  return hydrateAppState(importedState);
}

// Students CRUD
export function addLocalStudent(payload: {
  name: string;
  student_code: string;
  department: string;
  year_level: number;
  course_ids: number[];
}): AppStateResponse {
  const raw = readRawState();
  const cleanName = payload.name.trim();
  const cleanCode = payload.student_code.trim().toUpperCase();

  if (!cleanName || !cleanCode) {
    throw new Error('Student name and ID code are required.');
  }
  if (raw.students.some((s) => s.student_code.toUpperCase() === cleanCode)) {
    throw new Error('Student code already exists.');
  }

  const validCourseIds = new Set(raw.courses.map((c) => c.id));
  const enrolledIds = Array.isArray(payload.course_ids)
    ? Array.from(new Set(payload.course_ids.filter((cid) => validCourseIds.has(cid))))
    : [];

  raw.students.push({
    id: raw.nextIds.student++,
    name: cleanName,
    student_code: cleanCode,
    department: payload.department?.trim() || 'Computer Science',
    year_level: Number(payload.year_level) || 3,
    course_ids: enrolledIds,
  });

  recordActivity(raw, 'Added Student', `${cleanName} (${cleanCode})`, 'students');
  writeRawState(raw);
  return hydrateAppState(raw);
}

export function updateLocalStudent(
  id: number,
  payload: { name?: string; department?: string; year_level?: number }
): AppStateResponse {
  const raw = readRawState();
  const student = raw.students.find((s) => s.id === id);
  if (student) {
    if (payload.name?.trim()) student.name = payload.name.trim();
    if (payload.department?.trim()) student.department = payload.department.trim();
    if (typeof payload.year_level === 'number' && payload.year_level >= 1 && payload.year_level <= 6) {
      student.year_level = payload.year_level;
    }
    recordActivity(raw, 'Updated Student', `${student.name} (${student.student_code})`, 'students');
    writeRawState(raw);
  }
  return hydrateAppState(raw);
}

export function deleteLocalStudent(id: number): AppStateResponse {
  const raw = readRawState();
  const target = raw.students.find((s) => s.id === id);
  raw.students = raw.students.filter((s) => s.id !== id);
  if (target) {
    recordActivity(raw, 'Removed Student', `${target.name} (${target.student_code})`, 'students');
  }
  writeRawState(raw);
  return hydrateAppState(raw);
}

export function toggleLocalEnrollment(studentId: number, courseId: number): AppStateResponse {
  const raw = readRawState();
  const student = raw.students.find((s) => s.id === studentId);
  const course = raw.courses.find((c) => c.id === courseId);
  if (student) {
    const removing = student.course_ids.includes(courseId);
    if (removing) {
      student.course_ids = student.course_ids.filter((cid) => cid !== courseId);
    } else {
      student.course_ids = [...student.course_ids, courseId];
    }
    recordActivity(
      raw,
      removing ? 'Unenrolled Student' : 'Enrolled Student',
      `${student.name} · ${course ? course.code : `Course #${courseId}`}`,
      'students'
    );
    writeRawState(raw);
  }
  return hydrateAppState(raw);
}

// Courses CRUD
export function addLocalCourse(payload: {
  code: string;
  name: string;
  department: string;
  duration_minutes: number;
  exam_enabled?: boolean;
}): AppStateResponse {
  const raw = readRawState();
  const cleanCode = payload.code.trim().toUpperCase();
  const cleanName = payload.name.trim();

  if (!cleanCode || !cleanName) {
    throw new Error('Course code and name are required.');
  }
  if (raw.courses.some((c) => c.code.toUpperCase() === cleanCode)) {
    throw new Error('Course code already exists.');
  }

  raw.courses.push({
    id: raw.nextIds.course++,
    code: cleanCode,
    name: cleanName,
    department: payload.department?.trim() || 'Computer Science',
    duration_minutes: Number(payload.duration_minutes) || 120,
    exam_enabled: payload.exam_enabled !== false,
  });

  recordActivity(raw, 'Added Course', `${cleanCode} · ${cleanName}`, 'courses');
  writeRawState(raw);
  return hydrateAppState(raw);
}

export function updateLocalCourse(
  id: number,
  payload: { exam_enabled?: boolean; duration_minutes?: number }
): AppStateResponse {
  const raw = readRawState();
  const course = raw.courses.find((c) => c.id === id);
  if (course) {
    if (typeof payload.exam_enabled === 'boolean') {
      course.exam_enabled = payload.exam_enabled;
    }
    if (
      typeof payload.duration_minutes === 'number' &&
      payload.duration_minutes >= 30 &&
      payload.duration_minutes <= 360
    ) {
      course.duration_minutes = payload.duration_minutes;
    }
    recordActivity(
      raw,
      'Updated Course',
      `${course.code} · ${course.exam_enabled ? 'Included' : 'Excluded'} (${course.duration_minutes} min)`,
      'courses'
    );
    writeRawState(raw);
  }
  return hydrateAppState(raw);
}

export function deleteLocalCourse(id: number): AppStateResponse {
  const raw = readRawState();
  const target = raw.courses.find((c) => c.id === id);
  raw.courses = raw.courses.filter((c) => c.id !== id);
  for (const s of raw.students) {
    s.course_ids = s.course_ids.filter((cid) => cid !== id);
  }
  if (target) {
    recordActivity(raw, 'Removed Course', `${target.code} · ${target.name}`, 'courses');
  }
  writeRawState(raw);
  return hydrateAppState(raw);
}

// Rooms CRUD
export function addLocalRoom(payload: {
  name: string;
  building: string;
  capacity: number;
}): AppStateResponse {
  const raw = readRawState();
  const cleanName = payload.name.trim();
  const cleanBuilding = payload.building.trim();

  if (!cleanName || !cleanBuilding || !payload.capacity) {
    throw new Error('Room name, building, and capacity are required.');
  }
  if (raw.rooms.some((r) => r.name.toLowerCase() === cleanName.toLowerCase())) {
    throw new Error('Room name already exists.');
  }

  raw.rooms.push({
    id: raw.nextIds.room++,
    name: cleanName,
    building: cleanBuilding,
    capacity: Number(payload.capacity),
    selected: true,
  });

  recordActivity(raw, 'Added Room', `${cleanName} · ${payload.capacity} seats`, 'rooms');
  writeRawState(raw);
  return hydrateAppState(raw);
}

export function toggleLocalRoom(id: number, selected: boolean): AppStateResponse {
  const raw = readRawState();
  const room = raw.rooms.find((r) => r.id === id);
  if (room) {
    room.selected = selected;
    recordActivity(
      raw,
      selected ? 'Activated Room' : 'Deactivated Room',
      `${room.name} (${room.building})`,
      'rooms'
    );
    writeRawState(raw);
  }
  return hydrateAppState(raw);
}

export function deleteLocalRoom(id: number): AppStateResponse {
  const raw = readRawState();
  const target = raw.rooms.find((r) => r.id === id);
  raw.rooms = raw.rooms.filter((r) => r.id !== id);
  if (target) {
    recordActivity(raw, 'Removed Room', `${target.name} (${target.building})`, 'rooms');
  }
  writeRawState(raw);
  return hydrateAppState(raw);
}

// Exam Days CRUD
export function addLocalDay(payload: { exam_date: string; label?: string }): AppStateResponse {
  const raw = readRawState();
  const cleanDate = payload.exam_date.trim();
  if (!cleanDate) {
    throw new Error('Exam date is required.');
  }
  if (raw.examDays.some((d) => d.exam_date === cleanDate)) {
    throw new Error('Exam date already exists.');
  }

  const formattedLabel =
    payload.label?.trim() ||
    new Date(`${cleanDate}T00:00:00`).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });

  raw.examDays.push({
    id: raw.nextIds.day++,
    exam_date: cleanDate,
    label: formattedLabel,
    selected: true,
  });

  recordActivity(raw, 'Added Exam Day', `${formattedLabel} (${cleanDate})`, 'rooms');
  writeRawState(raw);
  return hydrateAppState(raw);
}

export function toggleLocalDay(id: number, selected: boolean): AppStateResponse {
  const raw = readRawState();
  const day = raw.examDays.find((d) => d.id === id);
  if (day) {
    day.selected = selected;
    writeRawState(raw);
  }
  return hydrateAppState(raw);
}

export function deleteLocalDay(id: number): AppStateResponse {
  const raw = readRawState();
  raw.examDays = raw.examDays.filter((d) => d.id !== id);
  writeRawState(raw);
  return hydrateAppState(raw);
}

// Time Slots CRUD
export function addLocalSlot(payload: {
  label: string;
  start_time: string;
  end_time: string;
}): AppStateResponse {
  const raw = readRawState();
  const start = payload.start_time.trim();
  const end = payload.end_time.trim();
  if (!start || !end) {
    throw new Error('Start time and end time are required.');
  }
  if (raw.timeSlots.some((s) => s.start_time === start && s.end_time === end)) {
    throw new Error('Time slot already exists.');
  }

  const label = payload.label?.trim() || 'Exam Session';
  raw.timeSlots.push({
    id: raw.nextIds.slot++,
    label,
    start_time: start,
    end_time: end,
    selected: true,
  });

  recordActivity(raw, 'Added Time Slot', `${label} (${start} – ${end})`, 'rooms');
  writeRawState(raw);
  return hydrateAppState(raw);
}

export function toggleLocalSlot(id: number, selected: boolean): AppStateResponse {
  const raw = readRawState();
  const slot = raw.timeSlots.find((s) => s.id === id);
  if (slot) {
    slot.selected = selected;
    writeRawState(raw);
  }
  return hydrateAppState(raw);
}

export function deleteLocalSlot(id: number): AppStateResponse {
  const raw = readRawState();
  raw.timeSlots = raw.timeSlots.filter((s) => s.id !== id);
  writeRawState(raw);
  return hydrateAppState(raw);
}

// Schedule Execution & Algorithm Comparison (purely local, never auto-executed!)
export function generateLocalSchedule(algorithm: AlgorithmType): {
  run: ScheduleRun;
  state: AppStateResponse;
} {
  const raw = readRawState();
  const domain = hydrateAppState(raw);

  const activeCourses = domain.courses.filter((c) => c.exam_enabled);
  const activeDays = domain.examDays.filter((d) => d.selected);
  const activeSlots = domain.timeSlots.filter((s) => s.selected);
  const activeRooms = domain.rooms.filter((r) => r.selected);

  if (domain.students.length === 0) {
    throw new Error('Add at least one student before generating a timetable.');
  }
  if (activeCourses.length === 0) {
    throw new Error('Select at least one examination subject.');
  }
  if (activeDays.length === 0) {
    throw new Error('Select at least one examination day.');
  }
  if (activeSlots.length === 0) {
    throw new Error('Select at least one time slot.');
  }
  if (activeRooms.length === 0) {
    throw new Error('Select at least one examination room.');
  }

  const result = runScheduleSearch({
    algorithm,
    students: domain.students,
    courses: domain.courses,
    rooms: domain.rooms,
    examDays: domain.examDays,
    timeSlots: domain.timeSlots,
  });

  const scheduleId = raw.nextIds.schedule++;

  const assignments: ScheduleAssignment[] = result.assignments
    .map((a, idx) => {
      const enrolledStudents = domain.students.filter((s) => s.course_ids.includes(a.course.id));
      return {
        id: idx + 1,
        course_id: a.course.id,
        course_code: a.course.code,
        course_name: a.course.name,
        room_id: a.room.id,
        room_name: a.room.name,
        building: a.room.building,
        room_capacity: a.room.capacity,
        exam_day_id: a.day.id,
        exam_date: a.day.exam_date,
        day_label: a.day.label,
        time_slot_id: a.slot.id,
        slot_label: a.slot.label,
        start_time: a.slot.start_time,
        end_time: a.slot.end_time,
        student_names: enrolledStudents.map((s) => s.name),
        student_ids: enrolledStudents.map((s) => s.id),
      };
    })
    .sort(
      (a, b) =>
        a.exam_date.localeCompare(b.exam_date) ||
        a.start_time.localeCompare(b.start_time) ||
        a.course_code.localeCompare(b.course_code)
    );

  const run: ScheduleRun = {
    id: scheduleId,
    algorithm: result.algorithm,
    status: result.status,
    nodes_explored: result.nodesExplored,
    backtracks: result.backtracks,
    execution_time_ms: result.executionTimeMs,
    constraints_checked: result.constraintsChecked,
    solution_depth: result.solutionDepth,
    created_at: new Date().toISOString(),
    assignments,
    traces: result.traces,
  };

  const { assignments: _a, traces: _t, ...summary } = run;
  raw.latestSchedule = run;
  raw.scheduleHistory = [summary, ...raw.scheduleHistory].slice(0, 12);

  const algLabel = run.algorithm === 'ASTAR' ? 'A*' : run.algorithm;
  recordActivity(
    raw,
    run.status === 'success'
      ? `Generated Timetable (${algLabel})`
      : `Schedule Attempt Failed (${algLabel})`,
    run.status === 'success'
      ? `${assignments.length} exams scheduled · ${result.executionTimeMs} ms`
      : 'No conflict-free assignment with current constraints',
    'schedule'
  );

  writeRawState(raw);

  return {
    run,
    state: hydrateAppState(raw),
  };
}

export function compareLocalAlgorithms(): AlgorithmComparisonItem[] {
  const domain = getLocalAppState();
  const algorithms: AlgorithmType[] = ['BFS', 'DFS', 'GREEDY', 'ASTAR'];

  return algorithms.map((alg) => {
    const result = runScheduleSearch({
      algorithm: alg,
      students: domain.students,
      courses: domain.courses,
      rooms: domain.rooms,
      examDays: domain.examDays,
      timeSlots: domain.timeSlots,
    });

    return {
      algorithm: alg,
      status: result.status,
      nodes_explored: result.nodesExplored,
      backtracks: result.backtracks,
      execution_time_ms: result.executionTimeMs,
      constraints_checked: result.constraintsChecked,
      solution_depth: result.solutionDepth,
      assignment_count: result.assignments.length,
      same_day_overlaps: result.sameDayOverlaps,
    };
  });
}
