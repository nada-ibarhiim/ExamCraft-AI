import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Check, Plus, Trash2, X } from 'lucide-react';
import {
  interactiveButtonMotion,
  primaryCtaMotion,
  staggerContainerVariants,
  staggerItemVariants,
} from './MotionPrimitives';
import type { ExamDay, Room, TimeSlot } from '../types';

interface RoomsViewProps {
  rooms: Room[];
  examDays: ExamDay[];
  timeSlots: TimeSlot[];
  onAddRoom: (payload: { name: string; building: string; capacity: number }) => Promise<void>;
  onToggleRoom: (id: number, selected: boolean) => Promise<void>;
  onDeleteRoom: (id: number) => Promise<void>;
  onAddDay: (payload: { exam_date: string }) => Promise<void>;
  onToggleDay: (id: number, selected: boolean) => Promise<void>;
  onDeleteDay: (id: number) => Promise<void>;
  onAddSlot: (payload: { label: string; start_time: string; end_time: string }) => Promise<void>;
  onToggleSlot: (id: number, selected: boolean) => Promise<void>;
  onDeleteSlot: (id: number) => Promise<void>;
  onNextStep: () => void;
}

export default function RoomsView({
  rooms,
  examDays,
  timeSlots,
  onAddRoom,
  onToggleRoom,
  onDeleteRoom,
  onAddDay,
  onToggleDay,
  onDeleteDay,
  onAddSlot,
  onToggleSlot,
  onDeleteSlot,
  onNextStep,
}: RoomsViewProps) {
  const [showAddRoom, setShowAddRoom] = useState(false);
  const [showAddDay, setShowAddDay] = useState(false);
  const [showAddSlot, setShowAddSlot] = useState(false);

  const [roomName, setRoomName] = useState('');
  const [building, setBuilding] = useState('Engineering Building');
  const [capacity, setCapacity] = useState(60);

  const [newDate, setNewDate] = useState('2026-06-18');

  const [slotLabel, setSlotLabel] = useState('Evening Session');
  const [startTime, setStartTime] = useState('16:00');
  const [endTime, setEndTime] = useState('18:00');

  const [error, setError] = useState<string | null>(null);

  const handleAddRoom = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!roomName.trim() || !building.trim()) {
      setError('Enter room name and building.');
      return;
    }
    try {
      await onAddRoom({ name: roomName.trim(), building: building.trim(), capacity });
      setRoomName('');
      setShowAddRoom(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to add room.');
    }
  };

  const handleAddDay = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await onAddDay({ exam_date: newDate });
      setShowAddDay(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to add day.');
    }
  };

  const handleAddSlot = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await onAddSlot({ label: slotLabel, start_time: startTime, end_time: endTime });
      setShowAddSlot(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to add slot.');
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
            Rooms & Exam Grid
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#94A3B8] mt-1 tabular-nums">
            {rooms.filter((r) => r.selected).length} rooms · {examDays.filter((d) => d.selected).length} days · {timeSlots.filter((s) => s.selected).length} slots
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <motion.button
            type="button"
            {...primaryCtaMotion}
            onClick={() => {
              setError(null);
              setShowAddRoom((v) => !v);
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#2563EB] to-[#7C3AED] dark:from-[#E05272] dark:to-[#C83D5E] rounded-full shadow-md hover:brightness-110 transition-all whitespace-nowrap cursor-pointer"
          >
            {showAddRoom ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{showAddRoom ? 'Cancel' : 'Add Room'}</span>
          </motion.button>

          <motion.button
            type="button"
            {...interactiveButtonMotion}
            onClick={onNextStep}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-white bg-white dark:bg-white/[0.06] border border-slate-300 dark:border-white/15 rounded-full hover:bg-slate-100 dark:hover:bg-white/[0.12] transition-all whitespace-nowrap cursor-pointer"
          >
            <span>Schedule</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </motion.button>
        </div>
      </motion.div>

      {error && (
        <div className="p-3.5 text-xs font-medium text-rose-700 dark:text-rose-200 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/35 rounded-2xl">
          {error}
        </div>
      )}

      {/* Rooms */}
      <motion.div variants={staggerItemVariants} className="glass-panel rounded-3xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Rooms</h2>
          <span className="text-xs font-mono text-slate-500 dark:text-[#94A3B8] tabular-nums">
            {rooms.filter((r) => r.selected).length} / {rooms.length}
          </span>
        </div>

        <AnimatePresence initial={false}>
          {showAddRoom && (
            <motion.form
              key="add-room-form"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
              onSubmit={handleAddRoom}
              className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10"
            >
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                  Room
                </label>
                <input
                  type="text"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  placeholder="Hall C"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                  Building
                </label>
                <input
                  type="text"
                  value={building}
                  onChange={(e) => setBuilding(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                  Capacity
                </label>
                <input
                  type="number"
                  min={5}
                  max={500}
                  value={capacity}
                  onChange={(e) => setCapacity(Number(e.target.value))}
                  className={`${inputCls} tabular-nums`}
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#2563EB] to-[#7C3AED] dark:from-[#E05272] dark:to-[#C83D5E] rounded-full hover:brightness-110 transition-all cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                Save
              </button>
            </motion.form>
          )}
        </AnimatePresence>

        <div className="overflow-x-auto border-t border-slate-200 dark:border-white/10 pt-2">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-500 dark:text-[#94A3B8]">
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Room</th>
                <th className="py-2.5 px-3">Building</th>
                <th className="py-2.5 px-3 text-right">Seats</th>
                <th className="py-2.5 px-3 text-right">Delete</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
              {rooms.map((room) => (
                <tr
                  key={room.id}
                  className="hover:bg-slate-50/80 dark:hover:bg-white/[0.03] transition-colors"
                >
                  <td className="py-2.5 px-3">
                    <button
                      type="button"
                      onClick={() => onToggleRoom(room.id, !room.selected)}
                      className={`px-3 py-1 text-xs font-semibold rounded-full border transition-all cursor-pointer ${
                        room.selected
                          ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-[#4E95E6]/20 dark:text-[#93C5FD] dark:border-[#4E95E6]/50'
                          : 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-white/[0.04] dark:text-[#94A3B8] dark:border-white/15'
                      }`}
                    >
                      {room.selected ? 'Selected' : 'Inactive'}
                    </button>
                  </td>
                  <td className="py-2.5 px-3 text-sm font-medium text-slate-900 dark:text-white">
                    {room.name}
                  </td>
                  <td className="py-2.5 px-3 text-xs text-slate-600 dark:text-[#CBD5E1]">
                    {room.building}
                  </td>
                  <td className="py-2.5 px-3 text-xs font-mono font-medium text-slate-900 dark:text-white text-right tabular-nums">
                    {room.capacity}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => onDeleteRoom(room.id)}
                      title="Delete"
                      aria-label={`Delete ${room.name}`}
                      className="p-1.5 text-slate-400 hover:text-rose-600 dark:text-[#94A3B8] dark:hover:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </motion.div>

      {/* Exam Days & Time Slots */}
      <motion.div variants={staggerItemVariants} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-panel rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">Exam Days</h2>
              <span className="text-xs font-mono text-violet-600 dark:text-[#E06C84] tabular-nums">
                {examDays.filter((d) => d.selected).length}/{examDays.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowAddDay((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-white bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/15 rounded-full hover:bg-slate-200/70 dark:hover:bg-white/[0.12] cursor-pointer"
            >
              {showAddDay ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{showAddDay ? 'Cancel' : 'Add Day'}</span>
            </button>
          </div>

          <AnimatePresence initial={false}>
            {showAddDay && (
              <motion.form
                key="add-day-form"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
                onSubmit={handleAddDay}
                className="flex items-end gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10"
              >
                <div className="flex-1">
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-[#2563EB] to-[#7C3AED] dark:from-[#E05272] dark:to-[#C83D5E] rounded-full hover:brightness-110 whitespace-nowrap cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Save
                </button>
              </motion.form>
            )}
          </AnimatePresence>

          <div className="divide-y divide-slate-200/70 dark:divide-white/[0.06] border-t border-slate-200 dark:border-white/10">
            {examDays.map((day) => (
              <div key={day.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onToggleDay(day.id, !day.selected)}
                    className={`px-3 py-1 text-xs font-semibold rounded-full border transition-all cursor-pointer ${
                      day.selected
                        ? 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-[#E05272]/20 dark:text-[#FDA4AF] dark:border-[#E05272]/50'
                        : 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-white/[0.04] dark:text-[#94A3B8] dark:border-white/15'
                    }`}
                  >
                    {day.selected ? 'Selected' : 'Inactive'}
                  </button>
                  <div>
                    <div className="text-sm font-medium text-slate-900 dark:text-white">
                      {day.label}
                    </div>
                    <div className="text-xs font-mono text-slate-500 dark:text-[#94A3B8]">
                      {day.exam_date}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteDay(day.id)}
                  title="Delete"
                  aria-label={`Delete ${day.exam_date}`}
                  className="p-1.5 text-slate-400 hover:text-rose-600 dark:text-[#94A3B8] dark:hover:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-panel rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">Time Slots</h2>
              <span className="text-xs font-mono text-amber-600 dark:text-[#FCD34D] tabular-nums">
                {timeSlots.filter((s) => s.selected).length}/{timeSlots.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowAddSlot((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-white bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/15 rounded-full hover:bg-slate-200/70 dark:hover:bg-white/[0.12] cursor-pointer"
            >
              {showAddSlot ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{showAddSlot ? 'Cancel' : 'Add Slot'}</span>
            </button>
          </div>

          <AnimatePresence initial={false}>
            {showAddSlot && (
              <motion.form
                key="add-slot-form"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
                onSubmit={handleAddSlot}
                className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10"
              >
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                    Label
                  </label>
                  <input
                    type="text"
                    value={slotLabel}
                    onChange={(e) => setSlotLabel(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                    Start
                  </label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className={`${inputCls} px-2.5 font-mono`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                    End
                  </label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className={`${inputCls} px-2.5 font-mono`}
                  />
                </div>
                <button
                  type="submit"
                  className="sm:col-span-4 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#2563EB] to-[#7C3AED] dark:from-[#E05272] dark:to-[#C83D5E] rounded-full hover:brightness-110 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Save
                </button>
              </motion.form>
            )}
          </AnimatePresence>

          <div className="divide-y divide-slate-200/70 dark:divide-white/[0.06] border-t border-slate-200 dark:border-white/10">
            {timeSlots.map((slot) => (
              <div key={slot.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onToggleSlot(slot.id, !slot.selected)}
                    className={`px-3 py-1 text-xs font-semibold rounded-full border transition-all cursor-pointer ${
                      slot.selected
                        ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-[#E6A23C]/20 dark:text-[#FDE68A] dark:border-[#E6A23C]/50'
                        : 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-white/[0.04] dark:text-[#94A3B8] dark:border-white/15'
                    }`}
                  >
                    {slot.selected ? 'Selected' : 'Inactive'}
                  </button>
                  <div>
                    <div className="text-sm font-medium text-slate-900 dark:text-white">
                      {slot.label}
                    </div>
                    <div className="text-xs font-mono text-slate-500 dark:text-[#94A3B8] tabular-nums">
                      {slot.start_time} – {slot.end_time}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteSlot(slot.id)}
                  title="Delete"
                  aria-label={`Delete ${slot.label}`}
                  className="p-1.5 text-slate-400 hover:text-rose-600 dark:text-[#94A3B8] dark:hover:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
