export type AlgorithmType = 'BFS' | 'DFS' | 'GREEDY' | 'ASTAR';

export interface Student {
  id: number;
  name: string;
  student_code: string;
  department: string;
  year_level: number;
  course_ids: number[];
}

export interface Course {
  id: number;
  code: string;
  name: string;
  department: string;
  duration_minutes: number;
  exam_enabled: boolean;
  enrolled_count: number;
  student_ids: number[];
}

export interface Room {
  id: number;
  name: string;
  building: string;
  capacity: number;
  selected: boolean;
}

export interface ExamDay {
  id: number;
  exam_date: string;
  label: string;
  selected: boolean;
}

export interface TimeSlot {
  id: number;
  label: string;
  start_time: string;
  end_time: string;
  selected: boolean;
}

export interface ScheduleAssignment {
  id?: number;
  course_id: number;
  course_code: string;
  course_name: string;
  room_id: number;
  room_name: string;
  building: string;
  room_capacity: number;
  exam_day_id: number;
  exam_date: string;
  day_label: string;
  time_slot_id: number;
  slot_label: string;
  start_time: string;
  end_time: string;
  student_names: string[];
  student_ids: number[];
}

export type TraceEventType =
  | 'select_course'
  | 'check_candidate'
  | 'conflict_student'
  | 'conflict_room'
  | 'conflict_capacity'
  | 'assign'
  | 'backtrack'
  | 'goal_reached'
  | 'no_solution';

export interface AssignedSnapshotItem {
  course_id: number;
  course_code: string;
  course_name: string;
  exam_day_id: number;
  day_label: string;
  time_slot_id: number;
  start_time: string;
  end_time: string;
  room_id: number;
  room_name: string;
  building: string;
}

export interface TraceStep {
  step_index: number;
  node_id: string;
  parent_node_id: string | null;
  event_type: TraceEventType;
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
  frontier_preview: string[];
  assigned_snapshot: AssignedSnapshotItem[];
}

export interface ScheduleRun {
  id: number;
  algorithm: AlgorithmType;
  status: 'success' | 'no_solution';
  nodes_explored: number;
  backtracks: number;
  execution_time_ms: number;
  constraints_checked: number;
  solution_depth: number;
  created_at: string;
  assignments: ScheduleAssignment[];
  traces: TraceStep[];
}

export interface AlgorithmComparisonItem {
  algorithm: AlgorithmType;
  status: 'success' | 'no_solution';
  nodes_explored: number;
  backtracks: number;
  execution_time_ms: number;
  constraints_checked: number;
  solution_depth: number;
  assignment_count: number;
  same_day_overlaps: number;
}

export interface ActivityItem {
  id: string;
  action: string;
  detail: string;
  category: 'schedule' | 'students' | 'courses' | 'rooms';
  timestamp: string;
}

export interface AppStateResponse {
  students: Student[];
  courses: Course[];
  rooms: Room[];
  examDays: ExamDay[];
  timeSlots: TimeSlot[];
  latestSchedule: ScheduleRun | null;
  scheduleHistory: Omit<ScheduleRun, 'assignments' | 'traces'>[];
  recentActivities?: ActivityItem[];
}
