import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import db, { initializeDatabase, seedSampleData } from './src/db/database.ts';
import { runScheduleSearch } from './src/engine/scheduler.ts';
import { readOntologyData } from './src/ontology/ontology.ts';
import type {
  AlgorithmComparisonItem,
  AlgorithmType,
  Course,
  ExamDay,
  Room,
  ScheduleAssignment,
  ScheduleRun,
  Student,
  TimeSlot,
  TraceStep,
} from './src/types.ts';

//connect owl by backend
const owlFilePath = process.env.EXAMCRAFT_OWL_PATH
  ? path.resolve(process.env.EXAMCRAFT_OWL_PATH)
  : path.resolve(process.cwd(), 'data', 'ExamCraft (4).owl');

initializeDatabase();

const app = express();
app.use(express.json());

function loadDomainData() {
  const studentsRows = db.prepare('SELECT * FROM students ORDER BY id ASC').all() as Array<{
    id: number;
    name: string;
    student_code: string;
    department: string;
    year_level: number;
  }>;

  const coursesRows = db.prepare('SELECT * FROM courses ORDER BY code ASC').all() as Array<{
    id: number;
    code: string;
    name: string;
    department: string;
    duration_minutes: number;
    exam_enabled: number;
  }>;

  const enrollmentsRows = db.prepare('SELECT student_id, course_id FROM enrollments').all() as Array<{
    student_id: number;
    course_id: number;
  }>;

  const studentCourseMap = new Map<number, number[]>();
  const courseStudentMap = new Map<number, number[]>();

  for (const e of enrollmentsRows) {
    if (!studentCourseMap.has(e.student_id)) studentCourseMap.set(e.student_id, []);
    studentCourseMap.get(e.student_id)!.push(e.course_id);

    if (!courseStudentMap.has(e.course_id)) courseStudentMap.set(e.course_id, []);
    courseStudentMap.get(e.course_id)!.push(e.student_id);
  }

  const students: Student[] = studentsRows.map((s) => ({
    ...s,
    course_ids: studentCourseMap.get(s.id) ?? [],
  }));

  const courses: Course[] = coursesRows.map((c) => {
    const sIds = courseStudentMap.get(c.id) ?? [];
    return {
      ...c,
      exam_enabled: Boolean(c.exam_enabled),
      enrolled_count: sIds.length,
      student_ids: sIds,
    };
  });

  const rooms = (
    db.prepare('SELECT * FROM rooms ORDER BY capacity DESC, name ASC').all() as Array<{
      id: number;
      name: string;
      building: string;
      capacity: number;
      selected: number;
    }>
  ).map((r) => ({ ...r, selected: Boolean(r.selected) })) as Room[];

  const examDays = (
    db.prepare('SELECT * FROM exam_days ORDER BY exam_date ASC').all() as Array<{
      id: number;
      exam_date: string;
      label: string;
      selected: number;
    }>
  ).map((d) => ({ ...d, selected: Boolean(d.selected) })) as ExamDay[];

  const timeSlots = (
    db.prepare('SELECT * FROM time_slots ORDER BY start_time ASC').all() as Array<{
      id: number;
      label: string;
      start_time: string;
      end_time: string;
      selected: number;
    }>
  ).map((t) => ({ ...t, selected: Boolean(t.selected) })) as TimeSlot[];

  return { students, courses, rooms, examDays, timeSlots };
}

function getScheduleById(scheduleId: number): ScheduleRun | null {
  const row = db.prepare('SELECT * FROM schedules WHERE id = ?').get(scheduleId) as
    | {
        id: number;
        algorithm: AlgorithmType;
        status: 'success' | 'no_solution';
        nodes_explored: number;
        backtracks: number;
        execution_time_ms: number;
        constraints_checked: number;
        solution_depth: number;
        created_at: string;
      }
    | undefined;

  if (!row) return null;

  const { students } = loadDomainData();
  const assignmentRows = db
    .prepare(
      `SELECT
        sa.id,
        sa.course_id,
        c.code as course_code,
        c.name as course_name,
        sa.room_id,
        r.name as room_name,
        r.building as building,
        r.capacity as room_capacity,
        sa.exam_day_id,
        ed.exam_date as exam_date,
        ed.label as day_label,
        sa.time_slot_id,
        ts.label as slot_label,
        ts.start_time as start_time,
        ts.end_time as end_time
      FROM schedule_assignments sa
      JOIN courses c ON c.id = sa.course_id
      JOIN rooms r ON r.id = sa.room_id
      JOIN exam_days ed ON ed.id = sa.exam_day_id
      JOIN time_slots ts ON ts.id = sa.time_slot_id
      WHERE sa.schedule_id = ?
      ORDER BY ed.exam_date ASC, ts.start_time ASC, c.code ASC`
    )
    .all(scheduleId) as Array<Omit<ScheduleAssignment, 'student_names' | 'student_ids'>>;

  const assignments: ScheduleAssignment[] = assignmentRows.map((a) => {
    const enrolledStudents = students.filter((s) => s.course_ids.includes(a.course_id));
    return {
      ...a,
      student_names: enrolledStudents.map((s) => s.name),
      student_ids: enrolledStudents.map((s) => s.id),
    };
  });

  const traceRows = db
    .prepare('SELECT * FROM schedule_traces WHERE schedule_id = ? ORDER BY step_index ASC')
    .all(scheduleId) as Array<{
    step_index: number;
    node_id: string;
    parent_node_id: string | null;
    event_type: TraceStep['event_type'];
    course_code: string;
    course_name: string;
    day_label: string;
    slot_label: string;
    room_name: string;
    conflict_reason: string | null;
    heuristic_score: number | null;
    g_score: number | null;
    h_score: number | null;
    depth: number;
    frontier_size: number;
    frontier_preview_json?: string;
    assigned_snapshot_json: string;
  }>;

  const traces: TraceStep[] = traceRows.map((t) => ({
    step_index: t.step_index,
    node_id: t.node_id,
    parent_node_id: t.parent_node_id,
    event_type: t.event_type,
    course_code: t.course_code,
    course_name: t.course_name,
    day_label: t.day_label,
    slot_label: t.slot_label,
    room_name: t.room_name,
    conflict_reason: t.conflict_reason,
    heuristic_score: t.heuristic_score,
    g_score: t.g_score,
    h_score: t.h_score,
    depth: t.depth,
    frontier_size: t.frontier_size,
    frontier_preview: t.frontier_preview_json ? JSON.parse(t.frontier_preview_json) : [],
    assigned_snapshot: JSON.parse(t.assigned_snapshot_json),
  }));

  return {
    ...row,
    assignments,
    traces,
  };
}

// Get full application state
app.get('/api/state', (_req, res) => {
  const domain = loadDomainData();
  const latestRow = db.prepare('SELECT id FROM schedules ORDER BY id DESC LIMIT 1').get() as
    | { id: number }
    | undefined;
  const latestSchedule = latestRow ? getScheduleById(latestRow.id) : null;

  const scheduleHistory = db
    .prepare(
      'SELECT id, algorithm, status, nodes_explored, backtracks, execution_time_ms, constraints_checked, solution_depth, created_at FROM schedules ORDER BY id DESC LIMIT 12'
    )
    .all();

  res.json({
    ...domain,
    latestSchedule,
    scheduleHistory,
  });
});

//return data at json file
app.get('/api/ontology', async (_req, res) => {
  try {
    res.json(await readOntologyData(owlFilePath));
  } catch (error: unknown) {
    console.error('Unable to load ExamCraft OWL data:', error);
    res.status(500).json({
      error: 'Unable to load the OWL data. Check the file path and ontology contents.',
    });
  }
});

// Reset sample data
app.post('/api/reset-sample', (_req, res) => {
  seedSampleData();
  res.json({ ok: true });
});

// Students CRUD
app.post('/api/students', (req, res) => {
  const { name, student_code, department, year_level, course_ids } = req.body as {
    name?: string;
    student_code?: string;
    department?: string;
    year_level?: number;
    course_ids?: number[];
  };

  if (!name?.trim() || !student_code?.trim()) {
    res.status(400).json({ error: 'Student name and ID code are required.' });
    return;
  }

  try {
    const insertTx = db.transaction(() => {
      const result = db
        .prepare('INSERT INTO students (name, student_code, department, year_level) VALUES (?, ?, ?, ?)')
        .run(
          name.trim(),
          student_code.trim().toUpperCase(),
          department?.trim() || 'Computer Science',
          Number(year_level) || 3
        );
      const studentId = Number(result.lastInsertRowid);
      if (Array.isArray(course_ids)) {
        const enroll = db.prepare('INSERT OR IGNORE INTO enrollments (student_id, course_id) VALUES (?, ?)');
        for (const cid of course_ids) {
          enroll.run(studentId, cid);
        }
      }
      return studentId;
    });

    const id = insertTx();
    res.status(201).json({ id });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create student.';
    res.status(400).json({ error: message.includes('UNIQUE') ? 'Student code already exists.' : message });
  }
});

app.patch('/api/students/:id', (req, res) => {
  const { name, department, year_level } = req.body as {
    name?: string;
    department?: string;
    year_level?: number;
  };
  const id = Number(req.params.id);
  if (name?.trim()) {
    db.prepare('UPDATE students SET name = ? WHERE id = ?').run(name.trim(), id);
  }
  if (department?.trim()) {
    db.prepare('UPDATE students SET department = ? WHERE id = ?').run(department.trim(), id);
  }
  if (typeof year_level === 'number' && year_level >= 1 && year_level <= 6) {
    db.prepare('UPDATE students SET year_level = ? WHERE id = ?').run(year_level, id);
  }
  res.json({ ok: true });
});

app.delete('/api/students/:id', (req, res) => {
  db.prepare('DELETE FROM students WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// Enrollments toggle
app.post('/api/enrollments/toggle', (req, res) => {
  const { student_id, course_id } = req.body as { student_id: number; course_id: number };
  const existing = db
    .prepare('SELECT id FROM enrollments WHERE student_id = ? AND course_id = ?')
    .get(student_id, course_id);

  if (existing) {
    db.prepare('DELETE FROM enrollments WHERE student_id = ? AND course_id = ?').run(student_id, course_id);
    res.json({ enrolled: false });
  } else {
    db.prepare('INSERT INTO enrollments (student_id, course_id) VALUES (?, ?)').run(student_id, course_id);
    res.json({ enrolled: true });
  }
});

// Courses CRUD
app.post('/api/courses', (req, res) => {
  const { code, name, department, duration_minutes, exam_enabled } = req.body as {
    code?: string;
    name?: string;
    department?: string;
    duration_minutes?: number;
    exam_enabled?: boolean;
  };
  if (!code?.trim() || !name?.trim()) {
    res.status(400).json({ error: 'Course code and name are required.' });
    return;
  }
  try {
    const info = db
      .prepare('INSERT INTO courses (code, name, department, duration_minutes, exam_enabled) VALUES (?, ?, ?, ?, ?)')
      .run(
        code.trim().toUpperCase(),
        name.trim(),
        department?.trim() || 'Computer Science',
        Number(duration_minutes) || 120,
        exam_enabled === false ? 0 : 1
      );
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create course.';
    res.status(400).json({ error: message.includes('UNIQUE') ? 'Course code already exists.' : message });
  }
});

app.patch('/api/courses/:id', (req, res) => {
  const { exam_enabled, duration_minutes } = req.body as {
    exam_enabled?: boolean;
    duration_minutes?: number;
  };
  const id = Number(req.params.id);
  if (typeof exam_enabled === 'boolean') {
    db.prepare('UPDATE courses SET exam_enabled = ? WHERE id = ?').run(
      exam_enabled ? 1 : 0,
      id
    );
  }
  if (typeof duration_minutes === 'number' && duration_minutes >= 30 && duration_minutes <= 360) {
    db.prepare('UPDATE courses SET duration_minutes = ? WHERE id = ?').run(duration_minutes, id);
  }
  res.json({ ok: true });
});

app.delete('/api/courses/:id', (req, res) => {
  db.prepare('DELETE FROM courses WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// Rooms CRUD
app.post('/api/rooms', (req, res) => {
  const { name, building, capacity } = req.body as {
    name?: string;
    building?: string;
    capacity?: number;
  };
  if (!name?.trim() || !building?.trim() || !capacity) {
    res.status(400).json({ error: 'Room name, building, and capacity are required.' });
    return;
  }
  try {
    const info = db
      .prepare('INSERT INTO rooms (name, building, capacity, selected) VALUES (?, ?, ?, 1)')
      .run(name.trim(), building.trim(), Number(capacity));
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to add room.';
    res.status(400).json({ error: message.includes('UNIQUE') ? 'Room name already exists.' : message });
  }
});

app.patch('/api/rooms/:id', (req, res) => {
  const { selected } = req.body as { selected?: boolean };
  if (typeof selected === 'boolean') {
    db.prepare('UPDATE rooms SET selected = ? WHERE id = ?').run(selected ? 1 : 0, Number(req.params.id));
  }
  res.json({ ok: true });
});

app.delete('/api/rooms/:id', (req, res) => {
  db.prepare('DELETE FROM rooms WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// Exam days CRUD
app.post('/api/days', (req, res) => {
  const { exam_date, label } = req.body as { exam_date?: string; label?: string };
  if (!exam_date?.trim()) {
    res.status(400).json({ error: 'Exam date is required.' });
    return;
  }
  const formattedLabel =
    label?.trim() ||
    new Date(`${exam_date}T00:00:00`).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });

  try {
    const info = db
      .prepare('INSERT INTO exam_days (exam_date, label, selected) VALUES (?, ?, 1)')
      .run(exam_date.trim(), formattedLabel);
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to add exam day.';
    res.status(400).json({ error: message.includes('UNIQUE') ? 'Exam date already exists.' : message });
  }
});

app.patch('/api/days/:id', (req, res) => {
  const { selected } = req.body as { selected?: boolean };
  if (typeof selected === 'boolean') {
    db.prepare('UPDATE exam_days SET selected = ? WHERE id = ?').run(selected ? 1 : 0, Number(req.params.id));
  }
  res.json({ ok: true });
});

app.delete('/api/days/:id', (req, res) => {
  db.prepare('DELETE FROM exam_days WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// Time slots CRUD
app.post('/api/slots', (req, res) => {
  const { label, start_time, end_time } = req.body as {
    label?: string;
    start_time?: string;
    end_time?: string;
  };
  if (!start_time?.trim() || !end_time?.trim()) {
    res.status(400).json({ error: 'Start time and end time are required.' });
    return;
  }
  try {
    const info = db
      .prepare('INSERT INTO time_slots (label, start_time, end_time, selected) VALUES (?, ?, ?, 1)')
      .run(label?.trim() || 'Exam Session', start_time.trim(), end_time.trim());
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to add time slot.';
    res.status(400).json({ error: message.includes('UNIQUE') ? 'Time slot already exists.' : message });
  }
});

app.patch('/api/slots/:id', (req, res) => {
  const { selected } = req.body as { selected?: boolean };
  if (typeof selected === 'boolean') {
    db.prepare('UPDATE time_slots SET selected = ? WHERE id = ?').run(selected ? 1 : 0, Number(req.params.id));
  }
  res.json({ ok: true });
});

app.delete('/api/slots/:id', (req, res) => {
  db.prepare('DELETE FROM time_slots WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// Generate schedule using selected algorithm
app.post('/api/schedules/generate', (req, res) => {
  const { algorithm } = req.body as { algorithm?: AlgorithmType };
  const validAlgorithms: AlgorithmType[] = ['BFS', 'DFS', 'GREEDY', 'ASTAR'];
  if (!algorithm || !validAlgorithms.includes(algorithm)) {
    res.status(400).json({ error: 'Please select a valid search algorithm (BFS, DFS, Greedy, or A*).' });
    return;
  }
  const chosenAlg: AlgorithmType = algorithm;

  const domain = loadDomainData();
  const activeCourses = domain.courses.filter((c) => c.exam_enabled);
  const activeDays = domain.examDays.filter((d) => d.selected);
  const activeSlots = domain.timeSlots.filter((s) => s.selected);
  const activeRooms = domain.rooms.filter((r) => r.selected);

  if (domain.students.length === 0) {
    res.status(400).json({ error: 'Add at least one student before generating a timetable.' });
    return;
  }
  if (activeCourses.length === 0) {
    res.status(400).json({ error: 'Select at least one examination subject.' });
    return;
  }
  if (activeDays.length === 0) {
    res.status(400).json({ error: 'Select at least one examination day.' });
    return;
  }
  if (activeSlots.length === 0) {
    res.status(400).json({ error: 'Select at least one time slot.' });
    return;
  }
  if (activeRooms.length === 0) {
    res.status(400).json({ error: 'Select at least one examination room.' });
    return;
  }

  const result = runScheduleSearch({
    algorithm: chosenAlg,
    ...domain,
  });

  const persistTx = db.transaction(() => {
    const schedInfo = db
      .prepare(
        `INSERT INTO schedules (algorithm, status, nodes_explored, backtracks, execution_time_ms, constraints_checked, solution_depth)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        result.algorithm,
        result.status,
        result.nodesExplored,
        result.backtracks,
        result.executionTimeMs,
        result.constraintsChecked,
        result.solutionDepth
      );

    const scheduleId = Number(schedInfo.lastInsertRowid);

    const insertAssign = db.prepare(
      `INSERT INTO schedule_assignments (schedule_id, course_id, room_id, exam_day_id, time_slot_id)
       VALUES (?, ?, ?, ?, ?)`
    );
    for (const a of result.assignments) {
      insertAssign.run(scheduleId, a.course.id, a.room.id, a.day.id, a.slot.id);
    }

    const insertTrace = db.prepare(
      `INSERT INTO schedule_traces (
        schedule_id, step_index, node_id, parent_node_id, event_type,
        course_code, course_name, day_label, slot_label, room_name,
        conflict_reason, heuristic_score, g_score, h_score, depth, frontier_size, frontier_preview_json, assigned_snapshot_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const t of result.traces) {
      insertTrace.run(
        scheduleId,
        t.step_index,
        t.node_id,
        t.parent_node_id,
        t.event_type,
        t.course_code,
        t.course_name,
        t.day_label,
        t.slot_label,
        t.room_name,
        t.conflict_reason,
        t.heuristic_score,
        t.g_score,
        t.h_score,
        t.depth,
        t.frontier_size,
        JSON.stringify(t.frontier_preview),
        JSON.stringify(t.assigned_snapshot)
      );
    }

    return scheduleId;
  });

  const scheduleId = persistTx();
  const savedSchedule = getScheduleById(scheduleId);
  res.json(savedSchedule);
});

// Compare all 4 algorithms on live data
app.post('/api/schedules/compare', (_req, res) => {
  const domain = loadDomainData();
  const algorithms: AlgorithmType[] = ['BFS', 'DFS', 'GREEDY', 'ASTAR'];

  const comparisons: AlgorithmComparisonItem[] = algorithms.map((alg) => {
    const result = runScheduleSearch({
      algorithm: alg,
      ...domain,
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

  res.json({ comparisons });
});

app.get('/examcraft-ai.zip', (_req, res) => {
  res.download(path.resolve(process.cwd(), 'public', 'examcraft-ai.zip'), 'examcraft-ai.zip');
});

async function startServer() {
  const PORT = Number(process.env.PORT ?? 3000);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ExamCraft AI running at http://localhost:${PORT}`);
  });
}

startServer();
