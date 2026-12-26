import type {
  AlgorithmType,
  AssignedSnapshotItem,
  Course,
  ExamDay,
  Room,
  Student,
  TimeSlot,
  TraceEventType,
  TraceStep,
} from '../types.ts';

export interface SolverInput {
  algorithm: AlgorithmType;
  students: Student[];
  courses: Course[];
  rooms: Room[];
  examDays: ExamDay[];
  timeSlots: TimeSlot[];
}

export interface SolverAssignment {
  course: Course;
  day: ExamDay;
  slot: TimeSlot;
  room: Room;
}

export interface SolverResult {
  algorithm: AlgorithmType;
  status: 'success' | 'no_solution';
  assignments: SolverAssignment[];
  traces: TraceStep[];
  nodesExplored: number;
  backtracks: number;
  executionTimeMs: number;
  constraintsChecked: number;
  solutionDepth: number;
  sameDayOverlaps: number;
}

interface SearchState {
  nodeId: string;
  parentNodeId: string | null;
  assignments: SolverAssignment[];
  depth: number;
  gScore: number;
  hScore: number;
  fScore: number;
}

const MAX_NODES = 1800;
const MAX_TRACE_STEPS = 360;

function toSnapshot(assignments: SolverAssignment[]): AssignedSnapshotItem[] {
  return assignments.map((a) => ({
    course_id: a.course.id,
    course_code: a.course.code,
    course_name: a.course.name,
    exam_day_id: a.day.id,
    day_label: a.day.label,
    time_slot_id: a.slot.id,
    start_time: a.slot.start_time,
    end_time: a.slot.end_time,
    room_id: a.room.id,
    room_name: a.room.name,
    building: a.room.building,
  }));
}

export function runScheduleSearch(input: SolverInput): SolverResult {
  const startTime = performance.now();

  const activeCourses = input.courses.filter((c) => c.exam_enabled);
  const activeDays = input.examDays.filter((d) => d.selected);
  const activeSlots = input.timeSlots.filter((s) => s.selected);
  const activeRooms = input.rooms.filter((r) => r.selected);

  const studentById = new Map<number, Student>();
  for (const s of input.students) {
    studentById.set(s.id, s);
  }

  // Build adjacency conflict map between courses based on shared enrolled students
  const conflictDegree = new Map<number, number>();
  for (const c of activeCourses) {
    let degree = 0;
    const cSet = new Set(c.student_ids);
    for (const other of activeCourses) {
      if (other.id === c.id) continue;
      if (other.student_ids.some((sid) => cSet.has(sid))) {
        degree++;
      }
    }
    conflictDegree.set(c.id, degree);
  }

  // Order courses:
  // BFS/DFS keep natural code order; Greedy & A* use MRV / highest conflict degree first
  const orderedCourses = [...activeCourses].sort((a, b) => {
    if (input.algorithm === 'GREEDY' || input.algorithm === 'ASTAR') {
      const degDiff = (conflictDegree.get(b.id) ?? 0) - (conflictDegree.get(a.id) ?? 0);
      if (degDiff !== 0) return degDiff;
      return b.enrolled_count - a.enrolled_count;
    }
    return a.code.localeCompare(b.code);
  });

  // Sort rooms by capacity ascending for tighter room fit
  const orderedRooms = [...activeRooms].sort((a, b) => a.capacity - b.capacity);

  const traces: TraceStep[] = [];
  let stepCounter = 0;
  let nodeCounter = 0;
  let nodesExplored = 0;
  let backtracks = 0;
  let constraintsChecked = 0;

  const formatFrontierPreview = (items: SearchState[]): string[] => {
    const slice = input.algorithm === 'DFS' ? [...items].reverse().slice(0, 5) : items.slice(0, 5);
    return slice.map((st) => {
      const last = st.assignments[st.assignments.length - 1];
      const tag = last ? `${last.course.code}@${last.day.label.split(',')[0]} ${last.slot.start_time}` : 'ROOT';
      if (input.algorithm === 'ASTAR') return `${tag} (f=${st.fScore})`;
      if (input.algorithm === 'GREEDY') return `${tag} (h=${st.hScore})`;
      return `${tag} (d=${st.depth})`;
    });
  };

  const pushTrace = (params: {
    nodeId: string;
    parentNodeId: string | null;
    eventType: TraceEventType;
    course?: Course;
    day?: ExamDay;
    slot?: TimeSlot;
    room?: Room;
    conflictReason?: string | null;
    heuristicScore?: number | null;
    gScore?: number | null;
    hScore?: number | null;
    depth: number;
    frontierSize: number;
    frontierPreview?: string[];
    assignments: SolverAssignment[];
  }) => {
    if (traces.length >= MAX_TRACE_STEPS) return;
    traces.push({
      step_index: stepCounter++,
      node_id: params.nodeId,
      parent_node_id: params.parentNodeId,
      event_type: params.eventType,
      course_code: params.course?.code ?? 'ROOT',
      course_name: params.course?.name ?? 'Initial State',
      day_label: params.day?.label ?? '—',
      slot_label: params.slot ? `${params.slot.start_time}–${params.slot.end_time}` : '—',
      room_name: params.room?.name ?? '—',
      conflict_reason: params.conflictReason ?? null,
      heuristic_score: params.heuristicScore ?? null,
      g_score: params.gScore ?? null,
      h_score: params.hScore ?? null,
      depth: params.depth,
      frontier_size: params.frontierSize,
      frontier_preview: params.frontierPreview ?? [],
      assigned_snapshot: toSnapshot(params.assignments),
    });
  };

  if (
    orderedCourses.length === 0 ||
    activeDays.length === 0 ||
    activeSlots.length === 0 ||
    orderedRooms.length === 0
  ) {
    const reason =
      orderedCourses.length === 0
        ? 'No courses enabled for examination.'
        : activeDays.length === 0
          ? 'No examination days selected.'
          : activeSlots.length === 0
            ? 'No time slots selected.'
            : 'No examination rooms selected.';

    pushTrace({
      nodeId: 'node-0',
      parentNodeId: null,
      eventType: 'no_solution',
      conflictReason: reason,
      depth: 0,
      frontierSize: 0,
      frontierPreview: [],
      assignments: [],
    });

    return {
      algorithm: input.algorithm,
      status: 'no_solution',
      assignments: [],
      traces,
      nodesExplored: 1,
      backtracks: 0,
      executionTimeMs: Number((performance.now() - startTime).toFixed(2)),
      constraintsChecked: 0,
      solutionDepth: 0,
      sameDayOverlaps: 0,
    };
  }

  const checkAssignmentValidity = (
    course: Course,
    day: ExamDay,
    slot: TimeSlot,
    room: Room,
    currentAssignments: SolverAssignment[]
  ): {
    valid: boolean;
    eventType?: TraceEventType;
    reason?: string;
  } => {
    constraintsChecked++;
    // 1. Room capacity check
    if (room.capacity < course.enrolled_count) {
      return {
        valid: false,
        eventType: 'conflict_capacity',
        reason: `Capacity exceeded: ${room.name} holds ${room.capacity}, ${course.code} has ${course.enrolled_count} students.`,
      };
    }

    const courseStudents = new Set(course.student_ids);

    for (const existing of currentAssignments) {
      if (existing.day.id === day.id && existing.slot.id === slot.id) {
        // 2. Room double-booking check
        constraintsChecked++;
        if (existing.room.id === room.id) {
          return {
            valid: false,
            eventType: 'conflict_room',
            reason: `Room occupied: ${room.name} already hosts ${existing.course.code} on ${day.label} (${slot.start_time}).`,
          };
        }

        // 3. Student overlap check
        constraintsChecked++;
        const overlappingNames: string[] = [];
        for (const sid of existing.course.student_ids) {
          if (courseStudents.has(sid)) {
            const st = studentById.get(sid);
            if (st) overlappingNames.push(st.name);
          }
        }
        if (overlappingNames.length > 0) {
          return {
            valid: false,
            eventType: 'conflict_student',
            reason: `Student conflict with ${existing.course.code}: ${overlappingNames.join(', ')} already scheduled at ${day.label} ${slot.start_time}.`,
          };
        }
      }
    }

    return { valid: true };
  };

  const validateFinalAssignments = (
    assignments: SolverAssignment[]
  ): { valid: boolean; reason?: string } => {
    if (assignments.length !== orderedCourses.length) {
      return {
        valid: false,
        reason: `Final verification failed: expected ${orderedCourses.length} examinations but found ${assignments.length}.`,
      };
    }

    const courseIds = new Set<number>();
    for (let i = 0; i < assignments.length; i++) {
      const assignment = assignments[i];
      if (courseIds.has(assignment.course.id)) {
        return {
          valid: false,
          reason: `Final verification failed: ${assignment.course.code} was assigned more than once.`,
        };
      }
      courseIds.add(assignment.course.id);

      const check = checkAssignmentValidity(
        assignment.course,
        assignment.day,
        assignment.slot,
        assignment.room,
        assignments.slice(0, i)
      );
      if (!check.valid) {
        return {
          valid: false,
          reason: `Final verification failed for ${assignment.course.code}: ${check.reason ?? 'constraint conflict.'}`,
        };
      }
    }

    return { valid: true };
  };

  const computeTransitionCost = (
    course: Course,
    day: ExamDay,
    slotIndex: number,
    dayIndex: number,
    room: Room,
    currentAssignments: SolverAssignment[]
  ): number => {
    let cost = 1; // base step cost matching h(n) = 1 per remaining course
    // Same-day student fatigue penalty (encourages spreading a student's exams across different days)
    const courseStudents = new Set(course.student_ids);
    for (const existing of currentAssignments) {
      if (existing.day.id === day.id) {
        const shared = existing.course.student_ids.filter((sid) => courseStudents.has(sid)).length;
        cost += shared * 0.35;
      }
    }
    // Room capacity waste tie-breaker
    const wasteRatio = room.capacity > 0 ? (room.capacity - course.enrolled_count) / room.capacity : 0;
    cost += Math.max(0, wasteRatio) * 0.08;
    // Slight preference for earlier slots when costs tie
    cost += dayIndex * 0.02 + slotIndex * 0.01;
    return Number(cost.toFixed(2));
  };

  const computeHeuristic = (depthAfterAssign: number): number => {
    const remaining = orderedCourses.length - depthAfterAssign;
    return Number((remaining * 1.0).toFixed(2));
  };

  const rootState: SearchState = {
    nodeId: `node-${nodeCounter++}`,
    parentNodeId: null,
    assignments: [],
    depth: 0,
    gScore: 0,
    hScore: computeHeuristic(0),
    fScore: computeHeuristic(0),
  };

  const frontier: SearchState[] = [rootState];

  while (frontier.length > 0 && nodesExplored < MAX_NODES) {
    let current: SearchState;
    if (input.algorithm === 'BFS') {
      current = frontier.shift()!;
    } else if (input.algorithm === 'DFS') {
      current = frontier.pop()!;
    } else if (input.algorithm === 'GREEDY') {
      frontier.sort((a, b) => a.hScore - b.hScore || a.gScore - b.gScore);
      current = frontier.shift()!;
    } else {
      // A*
      frontier.sort((a, b) => a.fScore - b.fScore || a.hScore - b.hScore);
      current = frontier.shift()!;
    }

    nodesExplored++;

    if (current.depth === orderedCourses.length) {
      const finalVerification = validateFinalAssignments(current.assignments);
      if (!finalVerification.valid) {
        pushTrace({
          nodeId: `node-${nodeCounter++}`,
          parentNodeId: current.nodeId,
          eventType: 'no_solution',
          conflictReason: finalVerification.reason,
          depth: current.depth,
          frontierSize: frontier.length,
          frontierPreview: formatFrontierPreview(frontier),
          assignments: current.assignments,
        });
        return {
          algorithm: input.algorithm,
          status: 'no_solution',
          assignments: [],
          traces,
          nodesExplored,
          backtracks,
          executionTimeMs: Number((performance.now() - startTime).toFixed(2)),
          constraintsChecked,
          solutionDepth: 0,
          sameDayOverlaps: 0,
        };
      }

      pushTrace({
        nodeId: current.nodeId,
        parentNodeId: current.parentNodeId,
        eventType: 'goal_reached',
        course: current.assignments[current.assignments.length - 1]?.course,
        day: current.assignments[current.assignments.length - 1]?.day,
        slot: current.assignments[current.assignments.length - 1]?.slot,
        room: current.assignments[current.assignments.length - 1]?.room,
        heuristicScore: current.fScore,
        gScore: current.gScore,
        hScore: current.hScore,
        depth: current.depth,
        frontierSize: frontier.length,
        frontierPreview: formatFrontierPreview(frontier),
        assignments: current.assignments,
      });

      const sameDayOverlaps = countSameDayStudentOverlaps(current.assignments);
      return {
        algorithm: input.algorithm,
        status: 'success',
        assignments: current.assignments,
        traces,
        nodesExplored,
        backtracks,
        executionTimeMs: Number((performance.now() - startTime).toFixed(2)),
        constraintsChecked,
        solutionDepth: current.depth,
        sameDayOverlaps,
      };
    }

    const nextCourse = orderedCourses[current.depth];

    pushTrace({
      nodeId: current.nodeId,
      parentNodeId: current.parentNodeId,
      eventType: 'select_course',
      course: nextCourse,
      heuristicScore: current.fScore,
      gScore: current.gScore,
      hScore: current.hScore,
      depth: current.depth,
      frontierSize: frontier.length,
      frontierPreview: formatFrontierPreview(frontier),
      assignments: current.assignments,
    });

    const validChildren: SearchState[] = [];
    let loggedConflictForNode = 0;
    let loggedCheckForNode = false;

    for (let dIdx = 0; dIdx < activeDays.length; dIdx++) {
      const day = activeDays[dIdx];
      for (let sIdx = 0; sIdx < activeSlots.length; sIdx++) {
        const slot = activeSlots[sIdx];
        let pickedRoomForSlot = false;
        for (const room of orderedRooms) {
          if (pickedRoomForSlot) break;
          const check = checkAssignmentValidity(nextCourse, day, slot, room, current.assignments);
          if (!check.valid) {
            if (loggedConflictForNode < 2) {
              const prunedId = `node-${nodeCounter++}`;
              pushTrace({
                nodeId: prunedId,
                parentNodeId: current.nodeId,
                eventType: check.eventType!,
                course: nextCourse,
                day,
                slot,
                room,
                conflictReason: check.reason,
                depth: current.depth + 1,
                frontierSize: frontier.length,
                frontierPreview: formatFrontierPreview(frontier),
                assignments: current.assignments,
              });
              loggedConflictForNode++;
            }
            continue;
          }

          pickedRoomForSlot = true;
          if (!loggedCheckForNode) {
            loggedCheckForNode = true;
            pushTrace({
              nodeId: current.nodeId,
              parentNodeId: current.parentNodeId,
              eventType: 'check_candidate',
              course: nextCourse,
              day,
              slot,
              room,
              depth: current.depth,
              frontierSize: frontier.length,
              frontierPreview: formatFrontierPreview(frontier),
              assignments: current.assignments,
            });
          }

          const stepCost = computeTransitionCost(
            nextCourse,
            day,
            sIdx,
            dIdx,
            room,
            current.assignments
          );
          const gScore = Number((current.gScore + stepCost).toFixed(2));
          const hScore = computeHeuristic(current.depth + 1);
          const fScore =
            input.algorithm === 'GREEDY'
              ? Number((hScore + stepCost * 0.1).toFixed(2))
              : Number((gScore + hScore).toFixed(2));

          const childId = `node-${nodeCounter++}`;
          const newAssignments = [
            ...current.assignments,
            { course: nextCourse, day, slot, room },
          ];

          validChildren.push({
            nodeId: childId,
            parentNodeId: current.nodeId,
            assignments: newAssignments,
            depth: current.depth + 1,
            gScore,
            hScore: input.algorithm === 'GREEDY' ? Number((hScore + stepCost * 0.1).toFixed(2)) : hScore,
            fScore,
          });
        }
      }
    }

    if (validChildren.length === 0) {
      backtracks++;
      pushTrace({
        nodeId: current.nodeId,
        parentNodeId: current.parentNodeId,
        eventType: 'backtrack',
        course: nextCourse,
        conflictReason: `Dead end at ${nextCourse.code}: no valid day, time slot, and room available without conflict.`,
        depth: current.depth,
        frontierSize: frontier.length,
        frontierPreview: formatFrontierPreview(frontier),
        assignments: current.assignments,
      });
      continue;
    }

    if (input.algorithm === 'DFS') {
      const ordered = [...validChildren].reverse();
      for (const child of ordered) {
        frontier.push(child);
      }
      const chosen = validChildren[0];
      const last = chosen.assignments[chosen.assignments.length - 1];
      pushTrace({
        nodeId: chosen.nodeId,
        parentNodeId: chosen.parentNodeId,
        eventType: 'assign',
        course: last.course,
        day: last.day,
        slot: last.slot,
        room: last.room,
        heuristicScore: chosen.fScore,
        gScore: chosen.gScore,
        hScore: chosen.hScore,
        depth: chosen.depth,
        frontierSize: frontier.length,
        frontierPreview: formatFrontierPreview(frontier),
        assignments: chosen.assignments,
      });
    } else if (input.algorithm === 'BFS') {
      const childrenToQueue = validChildren.slice(0, 3);
      for (const child of childrenToQueue) {
        frontier.push(child);
        const last = child.assignments[child.assignments.length - 1];
        pushTrace({
          nodeId: child.nodeId,
          parentNodeId: child.parentNodeId,
          eventType: 'assign',
          course: last.course,
          day: last.day,
          slot: last.slot,
          room: last.room,
          heuristicScore: child.fScore,
          gScore: child.gScore,
          hScore: child.hScore,
          depth: child.depth,
          frontierSize: frontier.length,
          frontierPreview: formatFrontierPreview(frontier),
          assignments: child.assignments,
        });
      }
    } else {
      validChildren.sort((a, b) => a.fScore - b.fScore);
      const childrenToQueue = validChildren.slice(0, 4);
      for (const child of childrenToQueue) {
        frontier.push(child);
      }
      const bestChild = childrenToQueue[0];
      const last = bestChild.assignments[bestChild.assignments.length - 1];
      pushTrace({
        nodeId: bestChild.nodeId,
        parentNodeId: bestChild.parentNodeId,
        eventType: 'assign',
        course: last.course,
        day: last.day,
        slot: last.slot,
        room: last.room,
        heuristicScore: bestChild.fScore,
        gScore: bestChild.gScore,
        hScore: bestChild.hScore,
        depth: bestChild.depth,
        frontierSize: frontier.length,
        frontierPreview: formatFrontierPreview(frontier),
        assignments: bestChild.assignments,
      });
    }
  }

  pushTrace({
    nodeId: `node-${nodeCounter++}`,
    parentNodeId: 'node-0',
    eventType: 'no_solution',
    conflictReason:
      nodesExplored >= MAX_NODES
        ? 'Search space limit reached without finding a conflict-free timetable.'
        : 'No conflict-free timetable exists with the selected days, time slots, and rooms.',
    depth: 0,
    frontierSize: 0,
    frontierPreview: [],
    assignments: [],
  });

  return {
    algorithm: input.algorithm,
    status: 'no_solution',
    assignments: [],
    traces,
    nodesExplored,
    backtracks,
    executionTimeMs: Number((performance.now() - startTime).toFixed(2)),
    constraintsChecked,
    solutionDepth: 0,
    sameDayOverlaps: 0,
  };
}

function countSameDayStudentOverlaps(assignments: SolverAssignment[]): number {
  let overlaps = 0;
  for (let i = 0; i < assignments.length; i++) {
    for (let j = i + 1; j < assignments.length; j++) {
      if (assignments[i].day.id === assignments[j].day.id) {
        const setA = new Set(assignments[i].course.student_ids);
        for (const sid of assignments[j].course.student_ids) {
          if (setA.has(sid)) overlaps++;
        }
      }
    }
  }
  return overlaps;
}
