import Database from 'better-sqlite3';
import path from 'path';

const DB_PATH = path.resolve(process.cwd(), 'examcraft.db');
const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initializeDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      student_code TEXT NOT NULL UNIQUE,
      department TEXT NOT NULL,
      year_level INTEGER NOT NULL DEFAULT 3,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS courses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      department TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL DEFAULT 120,
      exam_enabled INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS enrollments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      course_id INTEGER NOT NULL,
      UNIQUE(student_id, course_id),
      FOREIGN KEY(student_id) REFERENCES students(id) ON DELETE CASCADE,
      FOREIGN KEY(course_id) REFERENCES courses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS rooms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      building TEXT NOT NULL,
      capacity INTEGER NOT NULL,
      selected INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS exam_days (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      exam_date TEXT NOT NULL UNIQUE,
      label TEXT NOT NULL,
      selected INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS time_slots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      label TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      selected INTEGER NOT NULL DEFAULT 1,
      UNIQUE(start_time, end_time)
    );

    CREATE TABLE IF NOT EXISTS schedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      algorithm TEXT NOT NULL,
      status TEXT NOT NULL,
      nodes_explored INTEGER NOT NULL,
      backtracks INTEGER NOT NULL,
      execution_time_ms REAL NOT NULL,
      constraints_checked INTEGER NOT NULL,
      solution_depth INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS schedule_assignments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      schedule_id INTEGER NOT NULL,
      course_id INTEGER NOT NULL,
      room_id INTEGER NOT NULL,
      exam_day_id INTEGER NOT NULL,
      time_slot_id INTEGER NOT NULL,
      FOREIGN KEY(schedule_id) REFERENCES schedules(id) ON DELETE CASCADE,
      FOREIGN KEY(course_id) REFERENCES courses(id) ON DELETE CASCADE,
      FOREIGN KEY(room_id) REFERENCES rooms(id) ON DELETE CASCADE,
      FOREIGN KEY(exam_day_id) REFERENCES exam_days(id) ON DELETE CASCADE,
      FOREIGN KEY(time_slot_id) REFERENCES time_slots(id) ON DELETE CASCADE
    );

    -- Keep only the first assignment for duplicate course or room/time placements.
    DELETE FROM schedule_assignments
    WHERE id NOT IN (
      SELECT MIN(id)
      FROM schedule_assignments
      GROUP BY schedule_id, course_id
    );

    DELETE FROM schedule_assignments
    WHERE id NOT IN (
      SELECT MIN(id)
      FROM schedule_assignments
      GROUP BY schedule_id, room_id, exam_day_id, time_slot_id
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_schedule_assignments_course
    ON schedule_assignments(schedule_id, course_id);

    CREATE UNIQUE INDEX IF NOT EXISTS idx_schedule_assignments_room_slot
    ON schedule_assignments(schedule_id, room_id, exam_day_id, time_slot_id);

    CREATE TABLE IF NOT EXISTS schedule_traces (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      schedule_id INTEGER NOT NULL,
      step_index INTEGER NOT NULL,
      node_id TEXT NOT NULL,
      parent_node_id TEXT,
      event_type TEXT NOT NULL,
      course_code TEXT NOT NULL,
      course_name TEXT NOT NULL,
      day_label TEXT NOT NULL,
      slot_label TEXT NOT NULL,
      room_name TEXT NOT NULL,
      conflict_reason TEXT,
      heuristic_score REAL,
      g_score REAL,
      h_score REAL,
      depth INTEGER NOT NULL,
      frontier_size INTEGER NOT NULL,
      frontier_preview_json TEXT NOT NULL DEFAULT '[]',
      assigned_snapshot_json TEXT NOT NULL,
      FOREIGN KEY(schedule_id) REFERENCES schedules(id) ON DELETE CASCADE
    );
  `);

  const traceCols = db.prepare('PRAGMA table_info(schedule_traces)').all() as Array<{ name: string }>;
  if (!traceCols.some((c) => c.name === 'frontier_preview_json')) {
    db.exec(`ALTER TABLE schedule_traces ADD COLUMN frontier_preview_json TEXT NOT NULL DEFAULT '[]';`);
  }

  const studentCount = (db.prepare('SELECT COUNT(*) as count FROM students').get() as { count: number }).count;
  if (studentCount === 0) {
    seedSampleData();
  }
}

export function seedSampleData(): void {
  const clearAndSeed = db.transaction(() => {
    db.exec(`
      DELETE FROM schedule_traces;
      DELETE FROM schedule_assignments;
      DELETE FROM schedules;
      DELETE FROM enrollments;
      DELETE FROM students;
      DELETE FROM courses;
      DELETE FROM rooms;
      DELETE FROM exam_days;
      DELETE FROM time_slots;
    `);

    const insertStudent = db.prepare(
      'INSERT INTO students (name, student_code, department, year_level) VALUES (?, ?, ?, ?)'
    );
    const abdullahId = Number(insertStudent.run('Abdullah Hossam', 'STU-2026-01', 'Computer Science', 3).lastInsertRowid);
    const nadaId = Number(insertStudent.run('Nada Ibrahim', 'STU-2026-02', 'Computer Science', 3).lastInsertRowid);
    const mennaId = Number(insertStudent.run('Menna Ahmed', 'STU-2026-03', 'Software Engineering', 3).lastInsertRowid);
    const mariamId = Number(insertStudent.run('Mariam Sedky', 'STU-2026-04', 'Information Systems', 3).lastInsertRowid);

    const insertCourse = db.prepare(
      'INSERT INTO courses (code, name, department, duration_minutes, exam_enabled) VALUES (?, ?, ?, ?, ?)'
    );
    const aiId = Number(insertCourse.run('CS301', 'Artificial Intelligence', 'Computer Science', 120, 1).lastInsertRowid);
    const dsId = Number(insertCourse.run('CS204', 'Data Structures', 'Computer Science', 120, 1).lastInsertRowid);
    const dbId = Number(insertCourse.run('CS312', 'Database Systems', 'Information Systems', 120, 1).lastInsertRowid);
    const osId = Number(insertCourse.run('CS320', 'Operating Systems', 'Computer Science', 120, 1).lastInsertRowid);
    const webId = Number(insertCourse.run('CS245', 'Web Programming', 'Software Engineering', 120, 1).lastInsertRowid);
    const netId = Number(insertCourse.run('CS330', 'Computer Networks', 'Computer Science', 120, 1).lastInsertRowid);
    const seId = Number(insertCourse.run('SE305', 'Software Engineering', 'Software Engineering', 120, 0).lastInsertRowid);
    const secId = Number(insertCourse.run('IS310', 'Information Security', 'Information Systems', 120, 0).lastInsertRowid);

    const insertEnrollment = db.prepare('INSERT INTO enrollments (student_id, course_id) VALUES (?, ?)');
    // Overlapping enrollments create real scheduling conflicts:
    // Abdullah Hossam: AI, Data Structures, Database Systems, Operating Systems
    for (const cid of [aiId, dsId, dbId, osId]) insertEnrollment.run(abdullahId, cid);
    // Nada Ibrahim: AI, Database Systems, Web Programming, Computer Networks
    for (const cid of [aiId, dbId, webId, netId]) insertEnrollment.run(nadaId, cid);
    // Menna Ahmed: Data Structures, Operating Systems, Web Programming, Software Engineering
    for (const cid of [dsId, osId, webId, seId]) insertEnrollment.run(mennaId, cid);
    // Mariam Sedky: Database Systems, Web Programming, Computer Networks, Information Security
    for (const cid of [dbId, webId, netId, secId]) insertEnrollment.run(mariamId, cid);

    const insertRoom = db.prepare('INSERT INTO rooms (name, building, capacity, selected) VALUES (?, ?, ?, ?)');
    insertRoom.run('Hall A', 'Engineering Building', 120, 1);
    insertRoom.run('Hall B', 'Engineering Building', 80, 1);
    insertRoom.run('Room 204', 'Science Pavilion', 45, 1);
    insertRoom.run('Lab 102', 'Computing Center', 35, 1);
    insertRoom.run('Auditorium 1', 'Main Campus', 200, 0);

    const insertDay = db.prepare('INSERT INTO exam_days (exam_date, label, selected) VALUES (?, ?, ?)');
    insertDay.run('2026-06-14', 'Sun, Jun 14', 1);
    insertDay.run('2026-06-15', 'Mon, Jun 15', 1);
    insertDay.run('2026-06-16', 'Tue, Jun 16', 1);
    insertDay.run('2026-06-17', 'Wed, Jun 17', 0);

    const insertSlot = db.prepare('INSERT INTO time_slots (label, start_time, end_time, selected) VALUES (?, ?, ?, ?)');
    insertSlot.run('Morning Session', '09:00', '11:00', 1);
    insertSlot.run('Midday Session', '12:00', '14:00', 1);
    insertSlot.run('Afternoon Session', '15:00', '17:00', 0);
  });

  clearAndSeed();
}

export default db;
