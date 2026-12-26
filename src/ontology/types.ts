export interface OntologyStudent {
  id: string;
  studentCode: string;
  displayName: string;
  yearNumber: number | null;
  academicYear: string;
}

export interface OntologyCourse {
  id: string;
  code: string;
  name: string;
  department: string;
}

export interface OntologyRoom {
  id: string;
  name: string;
  capacity: number;
  available: boolean;
  building: string;
}

export interface OntologyTimeSlot {
  id: string;
  label: string;
  startTime: string;
  endTime: string;
}

export interface OntologyExam {
  id: string;
  courseId: string;
  courseCode: string;
  courseName: string;
  roomId: string;
  roomName: string;
  timeSlotId: string;
  timeSlotLabel: string;
  examDate: null;
  numberOfStudents: number;
  durationMinutes: number;
  students: string[];
}

export interface OntologyData {
  source: string;
  description: string;
  students: OntologyStudent[];
  courses: OntologyCourse[];
  rooms: OntologyRoom[];
  timeSlots: OntologyTimeSlot[];
  departments: string[];
  academicYears: Array<{ id: string; yearNumber: number }>;
  exams: OntologyExam[];
}
