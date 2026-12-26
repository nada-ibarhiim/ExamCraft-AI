import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Crosshair,
  GitBranch,
  Layers,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Square,
  Volume2,
  VolumeX,
  XCircle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { TACTILE_SPRING } from './MotionPrimitives';
import {
  playTraceStepSound,
  stopSimulationAudio,
  unlockSimulationAudio,
} from '../utils/simulationAudio';
import type { ScheduleRun, TraceEventType, TraceStep } from '../types';

interface SimulationStageProps {
  schedule: ScheduleRun;
  startPlaySignal: number;
  onGoToTimetable: () => void;
  onStop: () => void;
}

interface TreeNodeVisual {
  nodeId: string;
  parentNodeId: string | null;
  depth: number;
  courseCode: string;
  courseName: string;
  dayLabel: string;
  slotLabel: string;
  roomName: string;
  status: TraceEventType;
  conflictReason: string | null;
  fScore: number | null;
  gScore: number | null;
  hScore: number | null;
  stepIndex: number;
  x: number;
  y: number;
}

interface TreeEdgeVisual {
  id: string;
  from: TreeNodeVisual;
  to: TreeNodeVisual;
  isConflict: boolean;
  isBacktrack: boolean;
  isActivePath: boolean;
  isCurrentTarget: boolean;
}

const NODE_W = 200;
const NODE_H = 92;
const COL_GAP = 28;
const ROW_GAP = 64;
const PAD_X = 64;
const PAD_Y = 52;

const MIN_ZOOM = 0.3;
const MAX_ZOOM = 1.75;

function clampZoom(z: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(z.toFixed(2))));
}

function formatEventShort(eventType: TraceEventType): string {
  switch (eventType) {
    case 'select_course':
      return 'Select';
    case 'check_candidate':
      return 'Checking';
    case 'assign':
      return 'Assigned';
    case 'conflict_student':
      return 'Student Conflict';
    case 'conflict_room':
      return 'Room Conflict';
    case 'conflict_capacity':
      return 'Capacity Conflict';
    case 'backtrack':
      return 'Backtrack';
    case 'goal_reached':
      return 'Solved';
    case 'no_solution':
      return 'No Solution';
  }
}

export default function SimulationStage({
  schedule,
  startPlaySignal,
  onGoToTimetable,
  onStop,
}: SimulationStageProps) {
  const traces = schedule.traces;
  const [stepIdx, setStepIdx] = useState(0);
  // NEVER auto-start when component mounts unless explicitly triggered by Watch Simulation
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<0.5 | 1 | 2 | 4>(1);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [autoFollow, setAutoFollow] = useState(true);
  const [showAllStepsInStrip, setShowAllStepsInStrip] = useState(false);

  // Interactive pan & zoom state
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 32, y: 24 });
  const [isDragging, setIsDragging] = useState(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [viewportSize, setViewportSize] = useState({ width: 1100, height: 560 });
  const filmstripRef = useRef<HTMLDivElement | null>(null);
  const lastHandledSignalRef = useRef<number>(0);
  const wasPlayingRef = useRef(false);
  const lastAutoSoundStepRef = useRef<number>(-1);

  const dragStartRef = useRef<{
    pointerX: number;
    pointerY: number;
    panX: number;
    panY: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    stopSimulationAudio();
    setStepIdx(0);
    setIsPlaying(false);
    setAutoFollow(true);
    setZoom(1);
    wasPlayingRef.current = false;
    lastAutoSoundStepRef.current = -1;
  }, [schedule.id]);

  // Clean up any active simulation sound if user exits simulation view
  useEffect(() => {
    return () => {
      stopSimulationAudio();
    };
  }, []);

  useEffect(() => {
    if (startPlaySignal > 0 && startPlaySignal !== lastHandledSignalRef.current) {
      lastHandledSignalRef.current = startPlaySignal;
      unlockSimulationAudio();
      lastAutoSoundStepRef.current = -1;
      setStepIdx(0);
      setAutoFollow(true);
      setIsPlaying(traces.length > 1);
    }
  }, [startPlaySignal, traces.length]);

  useEffect(() => {
    if (!isPlaying || traces.length === 0) return;
    if (stepIdx >= traces.length - 1) {
      setIsPlaying(false);
      return;
    }
    const intervalMs = Math.round(650 / speed);
    const timer = window.setTimeout(() => {
      setStepIdx((prev) => Math.min(prev + 1, traces.length - 1));
    }, intervalMs);
    return () => window.clearTimeout(timer);
  }, [isPlaying, stepIdx, speed, traces.length]);

  // Trigger audio exclusively while simulation is actively playing steps
  useEffect(() => {
    if (!isPlaying) {
      wasPlayingRef.current = false;
      return;
    }

    const justStarted = !wasPlayingRef.current;
    wasPlayingRef.current = true;

    if (!soundEnabled || traces.length === 0) {
      lastAutoSoundStepRef.current = stepIdx;
      return;
    }

    if (justStarted || lastAutoSoundStepRef.current !== stepIdx) {
      lastAutoSoundStepRef.current = stepIdx;
      const step = traces[stepIdx];
      if (step) {
        playTraceStepSound(step.event_type, step.depth, speed);
      }
    }
  }, [isPlaying, stepIdx, soundEnabled, traces, speed]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const updateSize = () => {
      setViewportSize({
        width: el.clientWidth || 1100,
        height: el.clientHeight || 560,
      });
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [isFullscreen]);

  const currentStep = traces[stepIdx] ?? traces[0];

  // Tidy hierarchical subtree layout (eliminates edge crossings)
  const { nodes, edges, activePathIds, canvasWidth, canvasHeight } = useMemo(() => {
    const slice = traces.slice(0, stepIdx + 1);
    const nodeMap = new Map<string, Omit<TreeNodeVisual, 'x' | 'y'>>();
    const insertionOrder: string[] = [];

    for (const t of slice) {
      const existing = nodeMap.get(t.node_id);
      if (!existing) {
        insertionOrder.push(t.node_id);
        nodeMap.set(t.node_id, {
          nodeId: t.node_id,
          parentNodeId: t.parent_node_id,
          depth: t.depth,
          courseCode: t.course_code,
          courseName: t.course_name,
          dayLabel: t.day_label,
          slotLabel: t.slot_label,
          roomName: t.room_name,
          status: t.event_type,
          conflictReason: t.conflict_reason,
          fScore: t.heuristic_score,
          gScore: t.g_score,
          hScore: t.h_score,
          stepIndex: t.step_index,
        });
      } else {
        existing.status = t.event_type;
        if (t.conflict_reason) existing.conflictReason = t.conflict_reason;
        if (t.day_label !== '—') existing.dayLabel = t.day_label;
        if (t.slot_label !== '—') existing.slotLabel = t.slot_label;
        if (t.room_name !== '—') existing.roomName = t.room_name;
        if (t.heuristic_score !== null) existing.fScore = t.heuristic_score;
        if (t.g_score !== null) existing.gScore = t.g_score;
        if (t.h_score !== null) existing.hScore = t.h_score;
        existing.stepIndex = t.step_index;
      }
    }

    const childrenMap = new Map<string, string[]>();
    const roots: string[] = [];
    for (const id of insertionOrder) {
      const n = nodeMap.get(id)!;
      if (!n.parentNodeId || !nodeMap.has(n.parentNodeId)) {
        roots.push(id);
      } else {
        if (!childrenMap.has(n.parentNodeId)) childrenMap.set(n.parentNodeId, []);
        childrenMap.get(n.parentNodeId)!.push(id);
      }
    }

    const subtreeWidth = new Map<string, number>();
    const measureVisited = new Set<string>();
    const measure = (id: string): number => {
      if (measureVisited.has(id)) return NODE_W;
      measureVisited.add(id);
      const kids = childrenMap.get(id) ?? [];
      if (kids.length === 0) {
        subtreeWidth.set(id, NODE_W);
        return NODE_W;
      }
      let total = 0;
      kids.forEach((kid, idx) => {
        total += measure(kid);
        if (idx > 0) total += COL_GAP;
      });
      const w = Math.max(NODE_W, total);
      subtreeWidth.set(id, w);
      return w;
    };

    let totalRootsWidth = 0;
    roots.forEach((r, idx) => {
      totalRootsWidth += measure(r);
      if (idx > 0) totalRootsWidth += COL_GAP * 1.5;
    });

    let maxDepth = 0;
    for (const n of nodeMap.values()) {
      if (n.depth > maxDepth) maxDepth = n.depth;
    }

    const width = Math.max(960, totalRootsWidth + PAD_X * 2);
    const height = Math.max(500, (maxDepth + 1) * (NODE_H + ROW_GAP) + PAD_Y * 2);

    const positioned = new Map<string, TreeNodeVisual>();
    const assignVisited = new Set<string>();

    const assignCoords = (id: string, leftX: number) => {
      if (assignVisited.has(id)) return;
      assignVisited.add(id);
      const base = nodeMap.get(id)!;
      const w = subtreeWidth.get(id) ?? NODE_W;
      const x = leftX + (w - NODE_W) / 2;
      const y = PAD_Y + base.depth * (NODE_H + ROW_GAP);
      positioned.set(id, { ...base, x, y });

      const kids = childrenMap.get(id) ?? [];
      if (kids.length === 0) return;

      let kidsTotalW = 0;
      kids.forEach((kid, idx) => {
        kidsTotalW += subtreeWidth.get(kid) ?? NODE_W;
        if (idx > 0) kidsTotalW += COL_GAP;
      });

      let cursorX = leftX + (w - kidsTotalW) / 2;
      for (const kid of kids) {
        const kw = subtreeWidth.get(kid) ?? NODE_W;
        assignCoords(kid, cursorX);
        cursorX += kw + COL_GAP;
      }
    };

    let rootCursor = Math.max(PAD_X, (width - totalRootsWidth) / 2);
    for (const r of roots) {
      const rw = subtreeWidth.get(r) ?? NODE_W;
      assignCoords(r, rootCursor);
      rootCursor += rw + COL_GAP * 1.5;
    }

    const pathSet = new Set<string>();
    let cursorId: string | null = currentStep?.node_id ?? null;
    while (cursorId && !pathSet.has(cursorId)) {
      pathSet.add(cursorId);
      cursorId = positioned.get(cursorId)?.parentNodeId ?? null;
    }

    const edgeList: TreeEdgeVisual[] = [];
    for (const node of positioned.values()) {
      if (!node.parentNodeId) continue;
      const parent = positioned.get(node.parentNodeId);
      if (!parent) continue;
      const isConflict =
        node.status === 'conflict_student' ||
        node.status === 'conflict_room' ||
        node.status === 'conflict_capacity';
      const isBacktrack = node.status === 'backtrack';
      const isCurrentTarget = currentStep?.node_id === node.nodeId;
      const isActivePath = pathSet.has(node.nodeId) && pathSet.has(parent.nodeId);

      edgeList.push({
        id: `${parent.nodeId}->${node.nodeId}`,
        from: parent,
        to: node,
        isConflict,
        isBacktrack,
        isActivePath,
        isCurrentTarget,
      });
    }

    return {
      nodes: Array.from(positioned.values()),
      edges: edgeList,
      activePathIds: pathSet,
      canvasWidth: width,
      canvasHeight: height,
    };
  }, [traces, stepIdx, currentStep?.node_id]);

  const handleFitAll = useCallback(() => {
    if (nodes.length === 0) return;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const n of nodes) {
      if (n.x < minX) minX = n.x;
      if (n.y < minY) minY = n.y;
      if (n.x + NODE_W > maxX) maxX = n.x + NODE_W;
      if (n.y + NODE_H > maxY) maxY = n.y + NODE_H;
    }

    const treeW = Math.max(NODE_W, maxX - minX);
    const treeH = Math.max(NODE_H, maxY - minY);
    const availW = Math.max(320, viewportSize.width - 72);
    const availH = Math.max(260, viewportSize.height - 96);

    const nextZoom = clampZoom(Math.min(1.05, availW / treeW, availH / treeH));
    const centerX = minX + treeW / 2;
    const centerY = minY + treeH / 2;

    setZoom(nextZoom);
    setPan({
      x: viewportSize.width / 2 - centerX * nextZoom,
      y: Math.max(28, viewportSize.height / 2 - centerY * nextZoom),
    });
  }, [nodes, viewportSize.width, viewportSize.height]);

  const handleCenterActive = useCallback(
    (targetZoom?: number) => {
      if (!currentStep) return;
      const activeNode = nodes.find((n) => n.nodeId === currentStep.node_id);
      if (!activeNode) return;
      const z = targetZoom ?? zoom;
      const cx = activeNode.x + NODE_W / 2;
      const cy = activeNode.y + NODE_H / 2;
      setPan({
        x: viewportSize.width / 2 - cx * z,
        y: viewportSize.height / 2 - cy * z,
      });
    },
    [currentStep, nodes, zoom, viewportSize.width, viewportSize.height]
  );

  useEffect(() => {
    if (!autoFollow || !currentStep) return;
    const activeNode = nodes.find((n) => n.nodeId === currentStep.node_id);
    if (!activeNode) return;

    const screenLeft = activeNode.x * zoom + pan.x;
    const screenTop = activeNode.y * zoom + pan.y;
    const screenRight = (activeNode.x + NODE_W) * zoom + pan.x;
    const screenBottom = (activeNode.y + NODE_H) * zoom + pan.y;

    const marginX = 90;
    const marginY = 80;
    const outOfBounds =
      screenLeft < marginX ||
      screenRight > viewportSize.width - marginX ||
      screenTop < marginY ||
      screenBottom > viewportSize.height - marginY;

    if (stepIdx === 0 || outOfBounds) {
      const cx = activeNode.x + NODE_W / 2;
      const cy = activeNode.y + NODE_H / 2;
      setPan({
        x: viewportSize.width / 2 - cx * zoom,
        y: Math.min(
          84,
          Math.max(
            viewportSize.height / 2 - cy * zoom,
            viewportSize.height - (activeNode.y + NODE_H + 64) * zoom
          )
        ),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepIdx, currentStep?.node_id, autoFollow, viewportSize.width, viewportSize.height]);

  useEffect(() => {
    const strip = filmstripRef.current;
    if (!strip) return;
    const activeCard = strip.querySelector<HTMLElement>(`[data-step-card="${stepIdx}"]`);
    if (activeCard) {
      activeCard.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }, [stepIdx]);

  const zoomBy = useCallback(
    (delta: number) => {
      setZoom((prev) => {
        const next = clampZoom(prev + delta);
        if (next === prev) return prev;
        const cx = viewportSize.width / 2;
        const cy = viewportSize.height / 2;
        const ratio = next / prev;
        setPan((p) => ({
          x: cx - (cx - p.x) * ratio,
          y: cy - (cy - p.y) * ratio,
        }));
        return next;
      });
    },
    [viewportSize.width, viewportSize.height]
  );

  // Let normal wheel gestures scroll the page; reserve wheel zoom for Ctrl/Cmd.
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const handleNativeWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.1 : 0.9;

      setZoom((prev) => {
        const next = clampZoom(prev * factor);
        if (next === prev) return prev;
        const ratio = next / prev;
        setPan((p) => ({
          x: mouseX - (mouseX - p.x) * ratio,
          y: mouseY - (mouseY - p.y) * ratio,
        }));
        return next;
      });
    };

    el.addEventListener('wheel', handleNativeWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleNativeWheel);
  }, [isFullscreen]);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('[data-canvas-hud="true"]')) return;

    dragStartRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      panX: pan.x,
      panY: pan.y,
      moved: false,
    };
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start) return;
    const dx = e.clientX - start.pointerX;
    const dy = e.clientY - start.pointerY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      start.moved = true;
      setAutoFollow(false);
    }
    setPan({
      x: start.panX + dx,
      y: start.panY + dy,
    });
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    dragStartRef.current = null;
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if capture was already released
    }
  };

  const jumpToStepWithSound = useCallback(
    (nextIdx: number) => {
      const clamped = Math.min(Math.max(0, nextIdx), Math.max(0, traces.length - 1));
      setIsPlaying(false);
      setStepIdx(clamped);
      lastAutoSoundStepRef.current = clamped;
      if (soundEnabled && traces[clamped]) {
        unlockSimulationAudio();
        playTraceStepSound(traces[clamped].event_type, traces[clamped].depth, speed);
      }
    },
    [traces, soundEnabled, speed]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((p) => {
          if (!p) {
            unlockSimulationAudio();
            if (stepIdx >= traces.length - 1) setStepIdx(0);
          } else {
            stopSimulationAudio();
          }
          return !p;
        });
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        jumpToStepWithSound(stepIdx + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        jumpToStepWithSound(stepIdx - 1);
      } else if (e.key === '=' || e.key === '+') {
        zoomBy(0.15);
      } else if (e.key === '-') {
        zoomBy(-0.15);
      } else if (e.key === '0') {
        handleFitAll();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullscreen, stepIdx, traces.length, zoomBy, handleFitAll, jumpToStepWithSound]);

  if (!currentStep) {
    return (
      <div className="glass-panel rounded-3xl p-10 text-center text-sm text-slate-600 dark:text-[#94A3B8]">
        No trace events recorded for this run.
      </div>
    );
  }

  const isAtEnd = stepIdx >= traces.length - 1;
  const isSolved = currentStep.event_type === 'goal_reached';
  const isConflict =
    currentStep.event_type === 'conflict_student' ||
    currentStep.event_type === 'conflict_room' ||
    currentStep.event_type === 'conflict_capacity';

  const frontierLabel =
    schedule.algorithm === 'BFS'
      ? 'FIFO Queue'
      : schedule.algorithm === 'DFS'
        ? 'LIFO Stack'
        : schedule.algorithm === 'GREEDY'
          ? 'Priority Queue h(n)'
          : 'Min-Heap f(n)';

  const algDisplayName = schedule.algorithm === 'ASTAR' ? 'A* Search' : schedule.algorithm;

  const handlePlayClick = () => {
    unlockSimulationAudio();
    lastAutoSoundStepRef.current = -1;
    if (isAtEnd) {
      setStepIdx(0);
    }
    setAutoFollow(true);
    setIsPlaying(true);
  };

  const handlePauseClick = () => {
    setIsPlaying(false);
    stopSimulationAudio();
  };

  const handleStopClick = () => {
    setIsPlaying(false);
    stopSimulationAudio();
    onStop();
  };

  const handleToggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      if (next) {
        unlockSimulationAudio();
      } else {
        stopSimulationAudio();
      }
      return next;
    });
  };

  const visibleStripSteps: TraceStep[] = showAllStepsInStrip
    ? traces
    : traces.slice(0, stepIdx + 1);

  const wrapperClass = isFullscreen
    ? 'fixed inset-2 sm:inset-3 z-50 bg-[#F4F6FB] dark:bg-[#090A0F] border border-slate-300 dark:border-white/15 rounded-3xl p-3 sm:p-4 shadow-2xl flex flex-col gap-3 overflow-y-auto'
    : 'space-y-3';

  const canvasHeightClass = isFullscreen
    ? 'min-h-[480px] h-[59vh]'
    : 'min-h-[550px] h-[64vh]';

  return (
    <div className={wrapperClass}>
      {/* Top Playback Controls + Timeline Scrubber */}
      <div className="glass-panel rounded-2xl px-4 py-2.5 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isPlaying ? (
            <button
              type="button"
              onClick={handlePlayClick}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-[#2563EB] to-[#7C3AED] dark:from-[#E05272] dark:to-[#C83D5E] rounded-full shadow-sm hover:brightness-110 transition-all whitespace-nowrap cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              Play
            </button>
          ) : (
            <button
              type="button"
              onClick={handlePauseClick}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-[#2563EB] to-[#7C3AED] dark:from-[#E05272] dark:to-[#C83D5E] rounded-full shadow-sm hover:brightness-110 transition-all whitespace-nowrap cursor-pointer"
            >
              <Pause className="w-3.5 h-3.5" />
              Pause
            </button>
          )}

          <button
            type="button"
            onClick={() => jumpToStepWithSound(stepIdx - 1)}
            disabled={stepIdx === 0}
            title="Step Back"
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-[#E2E8F0] bg-slate-100 dark:bg-white/[0.05] border border-slate-300 dark:border-white/15 rounded-full hover:bg-slate-200/70 dark:hover:bg-white/[0.1] disabled:opacity-40 whitespace-nowrap cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            Back
          </button>

          <button
            type="button"
            onClick={() => jumpToStepWithSound(stepIdx + 1)}
            disabled={isAtEnd}
            title="Step Forward"
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-[#E2E8F0] bg-slate-100 dark:bg-white/[0.05] border border-slate-300 dark:border-white/15 rounded-full hover:bg-slate-200/70 dark:hover:bg-white/[0.1] disabled:opacity-40 whitespace-nowrap cursor-pointer"
          >
            Next
            <ChevronRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => jumpToStepWithSound(traces.length - 1)}
            disabled={isAtEnd}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-[#E2E8F0] bg-slate-100 dark:bg-white/[0.05] border border-slate-300 dark:border-white/15 rounded-full hover:bg-slate-200/70 dark:hover:bg-white/[0.1] disabled:opacity-40 whitespace-nowrap cursor-pointer"
            title="Jump to final step to inspect full search tree"
          >
            <SkipForward className="w-3.5 h-3.5" />
            End
          </button>

          <button
            type="button"
            onClick={() => {
              stopSimulationAudio();
              setIsPlaying(false);
              setStepIdx(0);
              setAutoFollow(true);
              lastAutoSoundStepRef.current = -1;
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-[#E2E8F0] bg-slate-100 dark:bg-white/[0.05] border border-slate-300 dark:border-white/15 rounded-full hover:bg-slate-200/70 dark:hover:bg-white/[0.1] whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>

        {/* Scrubber Slider */}
        <div className="flex-1 flex items-center gap-3 min-w-[200px]">
          <input
            type="range"
            min={0}
            max={Math.max(0, traces.length - 1)}
            value={stepIdx}
            onChange={(e) => jumpToStepWithSound(Number(e.target.value))}
            aria-label="Simulation Step Timeline"
            className="flex-1 accent-[#2563EB] dark:accent-[#E05272] cursor-pointer h-1.5 bg-slate-300 dark:bg-white/15 rounded-lg"
          />
          <div className="text-xs font-medium text-slate-600 dark:text-[#94A3B8] tabular-nums whitespace-nowrap shrink-0">
            Step <strong className="text-slate-900 dark:text-white">{stepIdx + 1}</strong> / {traces.length}
          </div>

        </div>

        {/* Speed, Simulation Audio & Fullscreen Controls */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">Speed:</span>
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-white/[0.05] border border-slate-200 dark:border-white/10 p-1 rounded-full">
              {([0.5, 1, 2, 4] as const).map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => setSpeed(spd)}
                  className={`relative px-2.5 py-0.5 text-xs font-semibold rounded-full tabular-nums transition-colors cursor-pointer ${
                    speed === spd
                      ? 'text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white'
                  }`}
                >
                  {speed === spd && (
                    <motion.span
                      layoutId="sim-speed-pill"
                      transition={TACTILE_SPRING}
                      className="absolute inset-0 rounded-full bg-[#2563EB] dark:bg-[#E05272]"
                    />
                  )}
                  <span className="relative z-10">{spd}x</span>
                </button>
              ))}
              {createPortal(
                <button
                  type="button"
                  onClick={handleStopClick}
                  title="Stop simulation and return to the schedule result"
                  className="fixed bottom-5 right-5 z-[9999] inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-gradient-to-r from-rose-600 to-pink-600 rounded-full shadow-xl hover:brightness-110 transition-all whitespace-nowrap cursor-pointer"
                >
                  <Square className="w-4 h-4" />
                  Stop Simulation
                </button>,
                document.body
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleSound}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-full border transition-all whitespace-nowrap cursor-pointer ${
              soundEnabled
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100 dark:bg-[#38B27B]/15 dark:border-[#38B27B]/45 dark:text-[#6EE7B7] dark:hover:bg-[#38B27B]/25'
                : 'bg-slate-100 border-slate-300 text-slate-600 hover:text-slate-900 dark:bg-white/[0.05] dark:border-white/15 dark:text-[#94A3B8] dark:hover:text-white dark:hover:bg-white/[0.1]'
            }`}
            title={
              soundEnabled
                ? 'Mute algorithm simulation audio'
                : 'Enable algorithm simulation audio'
            }
          >
            {soundEnabled ? (
              <>
                <Volume2 className="w-3.5 h-3.5" />
                <span>Sound</span>
                {isPlaying && (
                  <span className="inline-flex items-end gap-[2px] h-3 ml-0.5" aria-hidden="true">
                    <motion.span
                      animate={{ height: ['35%', '100%', '45%'] }}
                      transition={{ duration: 0.45, repeat: Infinity, ease: 'easeInOut' }}
                      className="w-[2px] rounded-full bg-emerald-600 dark:bg-[#6EE7B7]"
                    />
                    <motion.span
                      animate={{ height: ['90%', '35%', '95%'] }}
                      transition={{ duration: 0.38, repeat: Infinity, ease: 'easeInOut' }}
                      className="w-[2px] rounded-full bg-emerald-600 dark:bg-[#6EE7B7]"
                    />
                    <motion.span
                      animate={{ height: ['50%', '85%', '30%'] }}
                      transition={{ duration: 0.5, repeat: Infinity, ease: 'easeInOut' }}
                      className="w-[2px] rounded-full bg-emerald-600 dark:bg-[#6EE7B7]"
                    />
                  </span>
                )}
              </>
            ) : (
              <>
                <VolumeX className="w-3.5 h-3.5" />
                <span>Muted</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreen((f) => !f)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-white bg-slate-100 dark:bg-white/[0.08] border border-slate-300 dark:border-white/15 hover:bg-slate-200/70 dark:hover:bg-white/[0.14] rounded-full transition-colors whitespace-nowrap cursor-pointer"
            title={isFullscreen ? 'Exit Fullscreen (Esc)' : 'Expand Visualization Fullscreen'}
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5 text-blue-600 dark:text-[#E05272]" />
                Exit Fullscreen
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5 text-blue-600 dark:text-[#93C5FD]" />
                Fullscreen
              </>
            )}
          </button>
        </div>
      </div>

      {/* Compact Separate Execution Metrics Panel */}
      <div className="glass-panel rounded-2xl px-4 py-2.5">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 items-center">
          <div className="flex items-center justify-between sm:block px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 dark:bg-[#E05272]/15 dark:border-[#E05272]/30">
            <div className="text-[11px] font-medium text-rose-700 dark:text-[#FDA4AF]">Algorithm</div>
            <div className="text-sm font-bold text-slate-900 dark:text-white whitespace-nowrap">
              {algDisplayName}
            </div>
          </div>

          <div className="flex items-center justify-between sm:block px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 dark:bg-[#E6A23C]/15 dark:border-[#E6A23C]/30">
            <div className="text-[11px] font-medium text-amber-700 dark:text-[#FDE68A]">Nodes</div>
            <div className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
              {schedule.nodes_explored}
            </div>
          </div>

          <div className="flex items-center justify-between sm:block px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 dark:bg-[#4E95E6]/15 dark:border-[#4E95E6]/30">
            <div className="text-[11px] font-medium text-blue-700 dark:text-[#93C5FD]">Checks</div>
            <div className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
              {schedule.constraints_checked}
            </div>
          </div>

          <div className="flex items-center justify-between sm:block px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 dark:bg-white/[0.04] dark:border-white/10">
            <div className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">Backtracks</div>
            <div className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
              {schedule.backtracks}
            </div>
          </div>

          <div className="flex items-center justify-between sm:block px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 dark:bg-[#38B27B]/15 dark:border-[#38B27B]/30">
            <div className="text-[11px] font-medium text-emerald-700 dark:text-[#6EE7B7]">Depth</div>
            <div className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
              {currentStep.depth} / {schedule.solution_depth || currentStep.assigned_snapshot.length}
            </div>
          </div>

          <div className="flex items-center justify-between sm:block px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 dark:bg-white/[0.04] dark:border-white/10">
            <div className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">Runtime</div>
            <div className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
              {schedule.execution_time_ms} ms
            </div>
          </div>
        </div>
      </div>

      {/* Completion or Failure Callout */}
      {isSolved && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-emerald-50 border border-emerald-200 dark:bg-gradient-to-r dark:from-[#0E2820] dark:to-[#111E26] dark:border-[#38B27B]/50 rounded-2xl px-5 py-2.5 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-emerald-900 dark:text-[#D8F9EA]">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-[#6EE7B7] shrink-0" />
            <span className="text-sm font-medium">
              Solved in {schedule.nodes_explored} states ({schedule.execution_time_ms} ms)
              <span className="ml-2 text-xs opacity-75">Verified: capacity, room & student constraints</span>
            </span>
          </div>
          <button
            type="button"
            onClick={onGoToTimetable}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-[#2563EB] to-[#7C3AED] dark:from-[#E05272] dark:to-[#C83D5E] rounded-full hover:brightness-110 transition-all whitespace-nowrap cursor-pointer"
          >
            View Timetable
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </motion.div>
      )}

      {currentStep.event_type === 'no_solution' && (
        <div className="bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/40 rounded-2xl px-5 py-2.5 flex items-center gap-2.5 text-rose-800 dark:text-rose-200">
          <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
          <span className="text-sm font-medium">
            {currentStep.conflict_reason || 'No valid timetable found.'}
          </span>
        </div>
      )}

      {/* HERO FULL-WIDTH SEARCH STATE TREE CANVAS WITH PAN & ZOOM */}
      <div className="w-full glass-panel rounded-3xl flex flex-col overflow-hidden">
        {/* Canvas Top Bar */}
        <div className="px-4 py-2.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 bg-[#0C0E14]/90">
          <div className="flex items-center gap-3 text-sm font-semibold text-white">
            <span className="inline-flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-[#E05272]" />
              <span>Search Tree</span>
            </span>
            <span className="text-xs font-normal text-[#94A3B8] tabular-nums">
              {nodes.length} nodes · {edges.length} edges
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-[#CBD5E1]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#4E95E6] inline-block" />
              Checking
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#38B27B] inline-block" />
              Assigned
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#F43F5E] inline-block" />
              Conflict
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#E6A23C] inline-block" />
              Backtrack
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#E05272] ring-2 ring-white/40 inline-block" />
              Solved
            </span>
          </div>
        </div>

        {/* Pan & Zoom Interactive Viewport */}
        <div
          ref={viewportRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{
            backgroundColor: '#07080D',
            backgroundImage:
              'radial-gradient(circle at 18% 22%, rgba(224, 82, 114, 0.09) 0%, transparent 45%), radial-gradient(circle at 75% 80%, rgba(46, 107, 176, 0.14) 0%, transparent 50%), radial-gradient(rgba(255,255,255,0.09) 1px, transparent 1px)',
            backgroundSize: '100% 100%, 100% 100%, 24px 24px',
            backgroundPosition: `0 0, 0 0, ${pan.x % 24}px ${pan.y % 24}px`,
          }}
          className={`relative w-full ${canvasHeightClass} overflow-hidden select-none touch-pan-y ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          {/* Floating Live Event HUD (Top-Left inside Canvas) */}
          <div
            data-canvas-hud="true"
            className="absolute top-3 left-3 z-20 max-w-md bg-[#11141E]/92 backdrop-blur-md border border-white/15 rounded-2xl px-4 py-2.5 shadow-xl pointer-events-auto"
          >
            <div className="flex items-center justify-between gap-4 text-[11px] text-[#94A3B8]">
              <span className="font-semibold text-[#E06C84]">
                {formatEventShort(currentStep.event_type)}
              </span>
              <span className="font-mono tabular-nums">
                Step #{currentStep.step_index + 1} · Depth {currentStep.depth}
              </span>
            </div>
            <div className="text-xs font-semibold text-white mt-1 leading-snug">
              {currentStep.event_type === 'select_course' &&
                `Selected ${currentStep.course_code} (${currentStep.course_name})`}
              {currentStep.event_type === 'check_candidate' &&
                `Checking ${currentStep.course_code} → ${currentStep.day_label}, ${currentStep.slot_label} · ${currentStep.room_name}`}
              {currentStep.event_type === 'assign' &&
                `Assigned ${currentStep.course_code} → ${currentStep.day_label}, ${currentStep.slot_label} · ${currentStep.room_name}`}
              {isConflict &&
                `Conflict on ${currentStep.course_code}: ${currentStep.conflict_reason ?? 'Constraint violated'}`}
              {currentStep.event_type === 'backtrack' &&
                `Backtracking from ${currentStep.course_code} — ${currentStep.conflict_reason ?? 'dead end'}`}
              {currentStep.event_type === 'goal_reached' &&
                'Goal reached — all examination courses placed without conflict'}
              {currentStep.event_type === 'no_solution' &&
                (currentStep.conflict_reason || 'No valid timetable found')}
            </div>
          </div>

          {/* Floating Pan / Zoom Toolbar (Bottom-Right inside Canvas) */}
          <div
            data-canvas-hud="true"
            className="absolute bottom-3 right-3 z-20 flex flex-wrap items-center gap-1.5 bg-[#11141E]/92 backdrop-blur-md border border-white/15 rounded-full px-2.5 py-1.5 shadow-xl pointer-events-auto"
          >
            <button
              type="button"
              onClick={() => zoomBy(-0.15)}
              className="p-1.5 rounded-full hover:bg-white/10 text-[#E2E8F0] cursor-pointer"
              title="Zoom Out (-)"
              aria-label="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-mono font-semibold text-white tabular-nums min-w-[44px] text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => zoomBy(0.15)}
              className="p-1.5 rounded-full hover:bg-white/10 text-[#E2E8F0] cursor-pointer"
              title="Zoom In (+)"
              aria-label="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>

            <span className="h-4 w-px bg-white/15 mx-0.5" aria-hidden="true" />

            <button
              type="button"
              onClick={handleFitAll}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold text-[#E2E8F0] hover:bg-white/10 cursor-pointer whitespace-nowrap"
              title="Fit entire search tree inside screen (0)"
            >
              <Compass className="w-3.5 h-3.5 text-[#93C5FD]" />
              Fit All
            </button>

            <button
              type="button"
              onClick={() => {
                setAutoFollow(true);
                handleCenterActive();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold text-[#E2E8F0] hover:bg-white/10 cursor-pointer whitespace-nowrap"
              title="Center active search node"
            >
              <Crosshair className="w-3.5 h-3.5 text-[#E05272]" />
              Center
            </button>

            <button
              type="button"
              onClick={() => setAutoFollow((f) => !f)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                autoFollow
                  ? 'bg-[#E05272] text-white'
                  : 'bg-white/[0.06] text-[#94A3B8] hover:text-white'
              }`}
              title="Automatically follow the active node during playback"
            >
              Auto-Follow
            </button>
          </div>

          {/* Transformed Graph Stage */}
          <div
            style={{
              width: `${canvasWidth}px`,
              height: `${canvasHeight}px`,
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: '0 0',
              transition: isDragging ? 'none' : 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
            className="relative"
          >
            {/* SVG Directed Edges & Markers */}
            <svg
              width={canvasWidth}
              height={canvasHeight}
              className="absolute inset-0 pointer-events-none overflow-visible"
            >
              <defs>
                <marker
                  id="arrow-default"
                  markerWidth="9"
                  markerHeight="9"
                  refX="8"
                  refY="4.5"
                  orient="auto"
                >
                  <path d="M0,1 L8,4.5 L0,8 Z" fill="#64748B" />
                </marker>
                <marker
                  id="arrow-active"
                  markerWidth="10"
                  markerHeight="10"
                  refX="8"
                  refY="5"
                  orient="auto"
                >
                  <path d="M0,1 L9,5 L0,9 Z" fill="#F8FAFC" />
                </marker>
                <marker
                  id="arrow-conflict"
                  markerWidth="9"
                  markerHeight="9"
                  refX="8"
                  refY="4.5"
                  orient="auto"
                >
                  <path d="M0,1 L8,4.5 L0,8 Z" fill="#F43F5E" />
                </marker>
                <marker
                  id="arrow-backtrack"
                  markerWidth="9"
                  markerHeight="9"
                  refX="8"
                  refY="4.5"
                  orient="auto"
                >
                  <path d="M0,1 L8,4.5 L0,8 Z" fill="#E6A23C" />
                </marker>
              </defs>

              {edges.map((edge) => {
                const x1 = edge.from.x + NODE_W / 2;
                const y1 = edge.from.y + NODE_H;
                const x2 = edge.to.x + NODE_W / 2;
                const y2 = edge.to.y - 4;
                const midY = (y1 + y2) / 2;
                const pathD = `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;

                const stroke = edge.isConflict
                  ? '#F43F5E'
                  : edge.isBacktrack
                    ? '#E6A23C'
                    : edge.isActivePath
                      ? '#F8FAFC'
                      : '#475569';

                const markerEnd = edge.isConflict
                  ? 'url(#arrow-conflict)'
                  : edge.isBacktrack
                    ? 'url(#arrow-backtrack)'
                    : edge.isActivePath
                      ? 'url(#arrow-active)'
                      : 'url(#arrow-default)';

                const midX = (x1 + x2) / 2;

                return (
                  <g key={edge.id}>
                    <path
                      d={pathD}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={edge.isCurrentTarget ? 2.8 : edge.isActivePath ? 2.2 : 1.5}
                      strokeDasharray={edge.isConflict || edge.isBacktrack ? '6 4' : undefined}
                      markerEnd={markerEnd}
                      opacity={edge.isActivePath || edge.isConflict || edge.isBacktrack ? 0.95 : 0.65}
                    />
                    {edge.isConflict && (
                      <g transform={`translate(${midX}, ${midY})`}>
                        <circle r="8.5" fill="#2D1018" stroke="#F43F5E" strokeWidth="1.4" />
                        <text
                          x="0"
                          y="3.5"
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight="700"
                          fill="#FDA4AF"
                        >
                          ✕
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Tree Nodes */}
            {nodes.map((node) => {
              const isActive = currentStep.node_id === node.nodeId;
              const isOnActivePath = activePathIds.has(node.nodeId);
              const nodeIsConflict =
                node.status === 'conflict_student' ||
                node.status === 'conflict_room' ||
                node.status === 'conflict_capacity';
              const nodeIsBacktrack = node.status === 'backtrack';
              const nodeIsGoal = node.status === 'goal_reached';
              const nodeIsAssign = node.status === 'assign';

              let cardStyle = 'border-[#4E95E6]/65 bg-[#102136] text-white';
              let badgeLabel = 'Checking';
              let badgeColor = 'text-[#93C5FD]';

              if (nodeIsGoal) {
                cardStyle =
                  'border-[#E05272] bg-gradient-to-br from-[#3B1527] to-[#23142C] text-white shadow-[0_0_26px_rgba(224,82,114,0.45)]';
                badgeLabel = '✓ Solved';
                badgeColor = 'text-[#FDA4AF]';
              } else if (nodeIsConflict) {
                cardStyle = 'border-[#F43F5E]/75 bg-[#2A1018] text-rose-50';
                badgeLabel = '✕ Conflict';
                badgeColor = 'text-[#FDA4AF]';
              } else if (nodeIsBacktrack) {
                cardStyle = 'border-[#E6A23C]/75 bg-[#2A1F0D] text-amber-50';
                badgeLabel = '↺ Backtrack';
                badgeColor = 'text-[#FDE68A]';
              } else if (nodeIsAssign) {
                cardStyle = 'border-[#38B27B]/70 bg-[#0E261E] text-emerald-50';
                badgeLabel = '✓ Assigned';
                badgeColor = 'text-[#6EE7B7]';
              }

              return (
                <motion.button
                  key={node.nodeId}
                  type="button"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.18 }}
                  onClick={() => jumpToStepWithSound(node.stepIndex)}
                  style={{
                    left: `${node.x}px`,
                    top: `${node.y}px`,
                    width: `${NODE_W}px`,
                    height: `${NODE_H}px`,
                  }}
                  className={`absolute text-left px-3 py-2 rounded-2xl border transition-shadow duration-150 cursor-pointer flex flex-col justify-between ${cardStyle} ${
                    isActive
                      ? 'ring-2 ring-white shadow-[0_0_28px_rgba(255,255,255,0.28)] z-10'
                      : isOnActivePath
                        ? 'ring-1 ring-white/50 shadow-md'
                        : 'hover:border-white/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-mono text-xs font-bold truncate text-white">
                      {node.courseCode}
                    </span>
                    <span className={`text-[10px] font-bold whitespace-nowrap ${badgeColor}`}>
                      {badgeLabel}
                    </span>
                  </div>

                  <div className="text-[11px] font-medium truncate text-white/85">
                    {node.dayLabel !== '—'
                      ? `${node.dayLabel.split(',')[0]} · ${node.slotLabel}`
                      : node.courseName}
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[10px] text-[#CBD5E1]/75 font-mono tabular-nums">
                    <span className="truncate">
                      {node.roomName !== '—' ? node.roomName : `Depth ${node.depth}`}
                    </span>
                    <span>
                      {node.fScore !== null
                        ? `f=${node.fScore}`
                        : `#${node.stepIndex + 1}`}
                    </span>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Simultaneous Multi-Step Execution Filmstrip */}
      <div className="glass-panel rounded-2xl p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
            <span>Steps</span>
            <span className="font-normal text-slate-500 dark:text-[#94A3B8] tabular-nums">
              {visibleStripSteps.length} / {traces.length}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowAllStepsInStrip((v) => !v)}
            className="text-xs font-semibold text-slate-700 dark:text-white px-3 py-1 rounded-full bg-slate-100 dark:bg-white/[0.08] border border-slate-300 dark:border-white/15 hover:bg-slate-200/70 dark:hover:bg-white/[0.14] transition-colors cursor-pointer whitespace-nowrap"
          >
            {showAllStepsInStrip ? 'Executed Only' : 'All Steps'}
          </button>
        </div>

        <div ref={filmstripRef} className="flex items-stretch gap-2 overflow-x-auto pb-1">
          {visibleStripSteps.map((st) => {
            const isCurr = st.step_index === stepIdx;
            const isFuture = st.step_index > stepIdx;
            const stConflict =
              st.event_type === 'conflict_student' ||
              st.event_type === 'conflict_room' ||
              st.event_type === 'conflict_capacity';

            let pillBg =
              'bg-slate-50 border-slate-200 dark:bg-white/[0.04] dark:border-white/10';
            if (st.event_type === 'goal_reached')
              pillBg =
                'bg-rose-50 border-rose-300 dark:bg-[#E05272]/20 dark:border-[#E05272]/50';
            else if (stConflict)
              pillBg =
                'bg-rose-50 border-rose-200 dark:bg-rose-500/15 dark:border-rose-500/40';
            else if (st.event_type === 'backtrack')
              pillBg =
                'bg-amber-50 border-amber-200 dark:bg-amber-500/15 dark:border-amber-500/40';
            else if (st.event_type === 'assign')
              pillBg =
                'bg-emerald-50 border-emerald-200 dark:bg-[#38B27B]/15 dark:border-[#38B27B]/40';
            else if (st.event_type === 'check_candidate')
              pillBg =
                'bg-blue-50 border-blue-200 dark:bg-[#4E95E6]/15 dark:border-[#4E95E6]/40';

            return (
              <button
                key={st.step_index}
                type="button"
                data-step-card={st.step_index}
                onClick={() => jumpToStepWithSound(st.step_index)}
                className={`shrink-0 w-44 text-left px-3 py-2 rounded-xl border transition-all cursor-pointer ${pillBg} ${
                  isCurr
                    ? 'ring-2 ring-blue-600 dark:ring-white shadow-md'
                    : isFuture
                      ? 'opacity-45 hover:opacity-100'
                      : 'hover:border-slate-400 dark:hover:border-white/40'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-[10px] font-mono tabular-nums text-slate-500 dark:text-[#94A3B8]">
                  <span>#{st.step_index + 1}</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {formatEventShort(st.event_type)}
                  </span>
                </div>
                <div className="text-xs font-bold text-slate-900 dark:text-white truncate mt-0.5 font-mono">
                  {st.course_code}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-[#94A3B8] truncate">
                  {st.day_label !== '—'
                    ? `${st.day_label.split(',')[0]} · ${st.room_name}`
                    : `Depth ${st.depth}`}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Compact 3-Column Bottom Inspection Deck */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* 1. Active Step & Constraint Check */}
        <div className="glass-panel rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-900 dark:text-white">
              Active Step Details
            </span>
            <span className="font-mono text-xs text-blue-600 dark:text-[#93C5FD] tabular-nums">
              Depth {currentStep.depth}
            </span>
          </div>

          <div className="text-xs text-slate-600 dark:text-[#CBD5E1] bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2.5 space-y-1">
            <div>
              Course:{' '}
              <strong className="text-slate-900 dark:text-white font-mono">
                {currentStep.course_code}
              </strong>{' '}
              · <span className="text-slate-800 dark:text-white">{currentStep.course_name}</span>
            </div>
            {currentStep.room_name !== '—' && (
              <div>
                Slot:{' '}
                <strong className="text-slate-900 dark:text-white">{currentStep.day_label}</strong>{' '}
                ·{' '}
                <span className="font-mono text-blue-600 dark:text-[#93C5FD]">
                  {currentStep.slot_label}
                </span>{' '}
                ·{' '}
                <strong className="text-slate-900 dark:text-white">{currentStep.room_name}</strong>
              </div>
            )}
            {(currentStep.g_score !== null ||
              currentStep.h_score !== null ||
              currentStep.heuristic_score !== null) && (
              <div className="font-mono text-[11px] text-amber-700 dark:text-[#FDE68A] tabular-nums">
                {currentStep.g_score !== null && `g=${currentStep.g_score}  `}
                {currentStep.h_score !== null && `h=${currentStep.h_score}  `}
                {currentStep.heuristic_score !== null && `f=${currentStep.heuristic_score}`}
              </div>
            )}
          </div>

          {currentStep.conflict_reason && (
            <div className="p-2.5 text-xs bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/40 rounded-xl text-rose-700 dark:text-rose-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <span>{currentStep.conflict_reason}</span>
            </div>
          )}
        </div>

        {/* 2. Frontier / Stack / Queue Activity */}
        <div className="glass-panel rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-blue-600 dark:text-[#E05272]" />
              {frontierLabel}
            </span>
            <span className="font-mono text-blue-600 dark:text-[#93C5FD] tabular-nums">
              {currentStep.frontier_size} queued
            </span>
          </div>

          {currentStep.frontier_preview && currentStep.frontier_preview.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {currentStep.frontier_preview.map((item, i) => (
                <span
                  key={`${item}-${i}`}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/[0.05] border border-slate-200 dark:border-white/10 font-mono text-[11px] text-slate-700 dark:text-[#E2E8F0]"
                >
                  {item}
                </span>
              ))}
            </div>
          ) : (
            <div className="py-4 text-center text-xs text-slate-400 dark:text-[#64748B] border border-dashed border-slate-300 dark:border-white/15 rounded-xl">
              Frontier empty at this step
            </div>
          )}
        </div>

        {/* 3. Partial Timetable Snapshot */}
        <div className="glass-panel rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-900 dark:text-white">
              Partial Timetable State
            </span>
            <span className="text-xs font-mono font-medium text-emerald-600 dark:text-[#6EE7B7] tabular-nums">
              {currentStep.assigned_snapshot.length} placed
            </span>
          </div>

          {currentStep.assigned_snapshot.length === 0 ? (
            <div className="py-4 text-center text-xs text-slate-400 dark:text-[#64748B] border border-dashed border-slate-300 dark:border-white/15 rounded-xl">
              No exams placed at this step yet.
            </div>
          ) : (
            <div className="space-y-1.5 max-h-[150px] overflow-y-auto pr-1">
              {currentStep.assigned_snapshot.map((item) => (
                <div
                  key={item.course_id}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      <span className="font-mono text-blue-600 dark:text-[#93C5FD] mr-1.5">
                        {item.course_code}
                      </span>
                      {item.course_name}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-[#94A3B8]">
                      {item.day_label} · <span className="font-mono">{item.start_time}</span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      {item.room_name}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-[#94A3B8]">
                      {item.building}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
