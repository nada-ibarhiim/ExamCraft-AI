import { readFile } from 'node:fs/promises';
import type {
  OntologyCourse,
  OntologyData,
  OntologyExam,
  OntologyRoom,
  OntologyStudent,
  OntologyTimeSlot,
} from './types';

interface NamedIndividual {
  id: string;
  body: string;
}

function decodeXml(value: string): string {
  return value.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (entity) => {
    const namedEntities: Record<string, string> = {
      '&amp;': '&',
      '&lt;': '<',
      '&gt;': '>',
      '&quot;': '"',
      '&apos;': "'",
    };
    const named = namedEntities[entity.toLowerCase()];
    if (named) return named;
    if (entity.startsWith('&#x') || entity.startsWith('&#X')) {
      return String.fromCodePoint(parseInt(entity.slice(3, -1), 16));
    }
    if (entity.startsWith('&#')) {
      return String.fromCodePoint(parseInt(entity.slice(2, -1), 10));
    }
    return entity;
  });
}

function localName(value: string): string {
  return decodeXml(value.trim().split(/[\/#]/).pop() ?? value.trim());
}

function humanize(identifier: string): string {
  return identifier
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/([A-Za-z])(\d)/g, '$1 $2')
    .trim();
}

function readIndividuals(xml: string): NamedIndividual[] {
  const individuals: NamedIndividual[] = [];
  const pattern = /<owl:NamedIndividual\b([^>]*)>([\s\S]*?)<\/owl:NamedIndividual>/g;
  for (const match of xml.matchAll(pattern)) {
    const about = /\brdf:about\s*=\s*"([^"]+)"/.exec(match[1])?.[1];
    if (!about) {
      throw new Error('An OWL individual is missing its rdf:about identifier.');
    }
    individuals.push({ id: localName(about), body: match[2] });
  }
  if (individuals.length === 0) {
    throw new Error('The OWL file contains no named individuals.');
  }
  return individuals;
}

function readResource(individual: NamedIndividual, property: string): string | null {
  const escapedProperty = property.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(
    `<${escapedProperty}\\b[^>]*\\brdf:resource\\s*=\\s*"([^"]+)"[^>]*/>`
  );
  const value = pattern.exec(individual.body)?.[1];
  return value ? localName(value) : null;
}

function readResources(individual: NamedIndividual, property: string): string[] {
  const escapedProperty = property.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(
    `<${escapedProperty}\\b[^>]*\\brdf:resource\\s*=\\s*"([^"]+)"[^>]*/>`,
    'g'
  );
  return Array.from(individual.body.matchAll(pattern), (match) => localName(match[1]));
}

function readLiteral(individual: NamedIndividual, property: string): string | null {
  const escapedProperty = property.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(
    `<${escapedProperty}\\b[^>]*>([\\s\\S]*?)<\\/${escapedProperty}>`
  );
  const value = pattern.exec(individual.body)?.[1];
  return value === undefined ? null : decodeXml(value.replace(/<[^>]+>/g, '').trim());
}

function requiredLiteral(individual: NamedIndividual, property: string): string {
  const value = readLiteral(individual, property);
  if (value === null || value.length === 0) {
    throw new Error(`OWL individual "${individual.id}" is missing "${property}".`);
  }
  return value;
}

function requiredInteger(individual: NamedIndividual, property: string): number {
  const value = readLiteral(individual, property);
  if (value === null) {
    throw new Error(`OWL individual "${individual.id}" is missing "${property}".`);
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new Error(`OWL individual "${individual.id}" has an invalid "${property}".`);
  }
  return parsed;
}

function requiredResource(individual: NamedIndividual, property: string): string {
  const value = readResource(individual, property);
  if (!value) {
    throw new Error(`OWL individual "${individual.id}" is missing "${property}".`);
  }
  return value;
}

function findByType(individuals: NamedIndividual[], type: string): NamedIndividual[] {
  return individuals.filter((individual) => readResources(individual, 'rdf:type').includes(type));
}

function requiredReference<T>(
  entities: Map<string, T>,
  source: NamedIndividual,
  property: string
): T {
  const reference = requiredResource(source, property);
  const entity = entities.get(reference);
  if (!entity) {
    throw new Error(`OWL individual "${source.id}" refers to unknown "${reference}".`);
  }
  return entity;
}
//read owl file
export async function readOntologyData(filePath: string): Promise<OntologyData> {
  const xml = await readFile(filePath, 'utf8');
  if (!/<rdf:RDF\b/.test(xml) || !/<\/rdf:RDF>/.test(xml)) {
    throw new Error('The OWL file is not a valid RDF/XML document.');
  }

  const individuals = readIndividuals(xml);
  const years = findByType(individuals, 'AcademicYear').map((individual) => ({
    id: individual.id,
    yearNumber: requiredInteger(individual, 'yearNumber'),
  }));
  const yearsById = new Map(years.map((year) => [year.id, year]));

  const departmentIndividuals = findByType(individuals, 'Department');
  const departmentsById = new Map(departmentIndividuals.map((department) => [department.id, department]));
  const departments = departmentIndividuals.map((department) => humanize(department.id));
  const rooms: OntologyRoom[] = findByType(individuals, 'Room').map((room) => {
    const availableValue = readLiteral(room, 'isAvailable');
    if (availableValue !== 'true' && availableValue !== 'false') {
      throw new Error(`OWL individual "${room.id}" has an invalid "isAvailable" value.`);
    }
    return {
      id: room.id,
      name: humanize(room.id),
      capacity: requiredInteger(room, 'roomCapacity'),
      available: availableValue === 'true',
      building: 'Not specified',
    };
  });
  const roomsById = new Map(rooms.map((room) => [room.id, room]));

  const timeSlots: OntologyTimeSlot[] = findByType(individuals, 'TimeSlot').map((slot) => ({
    id: slot.id,
    label: humanize(slot.id),
    startTime: requiredLiteral(slot, 'startTime'),
    endTime: requiredLiteral(slot, 'endTime'),
  }));
  const timeSlotsById = new Map(timeSlots.map((slot) => [slot.id, slot]));

  const courses: OntologyCourse[] = findByType(individuals, 'Course').map((course) => {
    const department = requiredReference(departmentsById, course, 'belongsToDepartment');
    return {
      id: course.id,
      code: course.id,
      name: requiredLiteral(course, 'courseName'),
      department: humanize(department.id),
    };
  });
  const coursesById = new Map(courses.map((course) => [course.id, course]));

  const students: OntologyStudent[] = findByType(individuals, 'Student').map((student) => {
    const studentCode = requiredLiteral(student, 'studentID');
    const year = requiredReference(yearsById, student, 'belongsToYear');
    return {
      id: student.id,
      studentCode,
      displayName: studentCode,
      yearNumber: year.yearNumber,
      academicYear: `Year ${year.yearNumber}`,
    };
  });
  const studentsById = new Map(students.map((student) => [student.id, student]));

  const exams: OntologyExam[] = findByType(individuals, 'Exam').map((exam) => {
    const course = requiredReference(coursesById, exam, 'hasCourse');
    const room = requiredReference(roomsById, exam, 'assignedToRoom');
    const timeSlot = requiredReference(timeSlotsById, exam, 'scheduledAt');
    const examStudents = readResources(exam, 'hasStudent').map((studentId) => {
      const student = studentsById.get(studentId);
      if (!student) {
        throw new Error(`OWL individual "${exam.id}" refers to unknown student "${studentId}".`);
      }
      return student.displayName;
    });

    return {
      id: exam.id,
      courseId: course.id,
      courseCode: course.code,
      courseName: course.name,
      roomId: room.id,
      roomName: room.name,
      timeSlotId: timeSlot.id,
      timeSlotLabel: `${timeSlot.label} · ${timeSlot.startTime}–${timeSlot.endTime}`,
      examDate: null,
      numberOfStudents: requiredInteger(exam, 'numberOfStudents'),
      durationMinutes: requiredInteger(exam, 'examDuration'),
      students: examStudents,
    };
  });

  const ontologyBlock = /<owl:Ontology\b[^>]*>([\s\S]*?)<\/owl:Ontology>/.exec(xml)?.[1] ?? '';
  const description = /<rdfs:comment\b[^>]*>([\s\S]*?)<\/rdfs:comment>/.exec(ontologyBlock)?.[1];

  return {
    source: 'ExamCraft (4).owl',
    description: description ? decodeXml(description.trim()) : 'ExamCraft ontology data',
    students,
    courses,
    rooms,
    timeSlots,
    departments,
    academicYears: years,
    exams,
  };
}
