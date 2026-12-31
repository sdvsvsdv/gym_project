import { create } from 'zustand';
import type { Notice } from '../../components/Toast.tsx';
import { db } from '../../db/database.ts';
import type { ProgramExerciseSlot, TrainingProgram, UserProfile, WorkoutLog } from '../../db/types.ts';
import { baselineMaxes, evaluateCommitment } from '../../engine/powerliftingEngine.ts';
import { addDays, toISODate } from '../../utils/dates.ts';

// Writing side of the programs. Only the program screens load it.

/** Result of the last action. Kept outside the screens, because saving usually leaves the one that asked. */
export const useProgramNotice = create<{ notice: Notice | null }>(() => ({ notice: null }));
export const setProgramNotice = (notice: Notice | null) => useProgramNotice.setState({ notice });
export const clearProgramNotice = () => setProgramNotice(null);

/** Runs one write. A failure becomes a message on screen, and `undefined` here. */
async function attempt<T>(write: () => Promise<T>, savedText?: string): Promise<T | undefined> {
  try {
    const result = await write();
    if (savedText) setProgramNotice({ kind: 'success', text: savedText });
    return result;
  } catch (error) {
    console.warn(error);
    setProgramNotice({ kind: 'error', text: 'ماتحفظش. اتأكد إن المتصفح سامح بالحفظ وجرّب تاني.' });
    return undefined;
  }
}

/** Stopping a program for this long still counts as the same run of it. */
const PAUSE_DAYS = 14;

/** Start of the commitment. A short stop or a tap by mistake does not reset the weeks behind the user. */
function startOf(program: TrainingProgram, logs: readonly WorkoutLog[], now: Date): Pick<TrainingProgram, 'startedAt'> | undefined {
  const { id, startedAt } = program;
  if (!startedAt) return undefined;
  const today = toISODate(now);
  const lastUsed = [toISODate(new Date(startedAt)), ...logs.filter(({ programId }) => programId === id).map(({ date }) => date)].sort().at(-1)!;
  const isOver = evaluateCommitment(program, undefined, [], today).status === 'complete';
  return !isOver && addDays(lastUsed, PAUSE_DAYS) >= today ? { startedAt } : undefined;
}

/** What `activate` reads and writes. */
const ACTIVATION_TABLES = [db.programs, db.workoutLogs, db.profile];

/** Turns one program on and every other one off. The caller's transaction must cover `ACTIVATION_TABLES`. */
async function activate(id: string | undefined): Promise<void> {
  // `isActive` is a boolean, which IndexedDB cannot index. There are only ever a few rows.
  const rows = await db.programs.toArray();
  if (id !== undefined && !rows.some((row) => row.id === id)) throw new Error(`Unknown program ${id}`);
  const now = new Date();
  const logs = await db.workoutLogs.toArray();
  const estimated1RM = (await db.profile.get('me'))?.estimated1RM;
  const changed = rows
    .filter((row) => row.isActive !== (row.id === id))
    .map((row): TrainingProgram => {
      if (row.id !== id) return { ...row, isActive: false };
      const isResumed = startOf(row, logs, now) !== undefined;
      return {
        ...row,
        isActive: true,
        activatedAt: now.toISOString(),
        ...(!isResumed && { startedAt: now.toISOString(), baseline1RM: baselineMaxes(estimated1RM, logs) }),
      };
    });
  await db.programs.bulkPut(changed);
}

/** Everything in one transaction, so two programs can never be active together. */
export const setActiveProgram = (id: string) =>
  attempt(
    () =>
      db.transaction('rw', ACTIVATION_TABLES, async () => {
        await activate(id);
        return true;
      }),
    'البرنامج شغال. تمرينة كل يوم هتستناك في صفحة التمرين.',
  );

/** Back to free sessions. */
export const deactivatePrograms = () =>
  attempt(
    () =>
      db.transaction('rw', ACTIVATION_TABLES, async () => {
        await activate(undefined);
        return true;
      }),
    'البرنامج وقف، ورجعت للتمرين الحر. تقدر تشغّله تاني وقت ما تحب.',
  );

/** Saves a new program, and the maxes it was planned with if they changed. Resolves to its id. */
export const createProgram = (
  program: Omit<TrainingProgram, 'id'>,
  isActive: boolean,
  estimated1RM?: UserProfile['estimated1RM'],
) =>
  attempt(
    () =>
      db.transaction('rw', ACTIVATION_TABLES, async () => {
        const id = crypto.randomUUID();
        if (estimated1RM) await db.profile.update('me', { estimated1RM, updatedAt: new Date().toISOString() });
        await db.programs.add({ ...program, id, isActive: false });
        if (isActive) await activate(id);
        return id;
      }),
    isActive ? 'البرنامج شغال. تمرينة كل يوم هتستناك في صفحة التمرين.' : 'اتحفظ في برامجك كمسودة.',
  );

/** Saves the fields the editor changes. Whether it is active is not one of them. */
export const saveProgram = ({ id, name, notesAr, days }: TrainingProgram) =>
  attempt(
    () =>
      db.transaction('rw', db.programs, async () => {
        const stored = await db.programs.get(id);
        if (!stored) throw new Error(`Unknown program ${id}`);
        const { notesAr: _, ...rest } = stored;
        const saved: TrainingProgram = {
          ...rest,
          name,
          ...(notesAr && { notesAr }),
          days,
          updatedAt: new Date().toISOString(),
        };
        await db.programs.put(saved);
        return saved;
      }),
    'التعديلات اتحفظت.',
  );

/** Agrees on a length, or drops the agreement. The weeks already done count. */
export const setCommitment = (id: string, weeks: number | undefined) =>
  attempt(
    () =>
      db.transaction('rw', db.programs, async () => {
        const stored = await db.programs.get(id);
        if (!stored) throw new Error(`Unknown program ${id}`);
        await db.programs.put({
          ...stored,
          commitmentWeeks: weeks,
          startedAt: stored.startedAt ?? stored.activatedAt ?? stored.createdAt,
          updatedAt: new Date().toISOString(),
        });
        return true;
      }),
    weeks === undefined ? 'شلنا مدة الالتزام. البرنامج شغال عادي.' : 'اتفقنا. المدة الجديدة اتحفظت.',
  );

/** Adds an exercise to a day, right after the other forms of the same lift. */
export const addSlotToDay = (
  programId: string,
  dayId: string,
  slot: Omit<ProgramExerciseSlot, 'slotId'>,
  relatedIds: readonly string[],
) =>
  attempt(
    () =>
      db.transaction('rw', db.programs, async () => {
        const stored = await db.programs.get(programId);
        const day = stored?.days.find((entry) => entry.dayId === dayId);
        if (!stored || !day) throw new Error(`Unknown day ${dayId}`);
        if (day.slots.some(({ exerciseId }) => exerciseId === slot.exerciseId)) throw new Error('Already in the day');
        const at = day.slots.map(({ exerciseId }) => relatedIds.includes(exerciseId)).lastIndexOf(true);
        const slots = [...day.slots];
        slots.splice(at < 0 ? slots.length : at + 1, 0, { ...slot, slotId: crypto.randomUUID() });
        await db.programs.put({
          ...stored,
          days: stored.days.map((entry) => (entry === day ? { ...day, slots } : entry)),
          updatedAt: new Date().toISOString(),
        });
        return true;
      }),
    'اتحطت في جدولك. تقدر تعدّل مجموعاتها من صفحة البرنامج.',
  );

export type SlotChanges = Partial<Omit<ProgramExerciseSlot, 'slotId'>>;

/** Changes one slot of a stored program, and nothing else in it. */
export const updateSlot = (programId: string, dayId: string, slotId: string, changes: SlotChanges) =>
  attempt(() =>
    db.transaction('rw', db.programs, async () => {
      const stored = await db.programs.get(programId);
      if (!stored) throw new Error(`Unknown program ${programId}`);
      await db.programs.put({
        ...stored,
        days: stored.days.map((day) =>
          day.dayId === dayId
            ? { ...day, slots: day.slots.map((slot) => (slot.slotId === slotId ? { ...slot, ...changes } : slot)) }
            : day,
        ),
        updatedAt: new Date().toISOString(),
      });
      return true;
    }),
  );

/** A copy starts from zero: the agreed length stays, the weeks behind it do not. */
export const duplicateProgram = ({ id: _, activatedAt: __, startedAt: ___, baseline1RM: ____, ...program }: TrainingProgram) => {
  const now = new Date().toISOString();
  return attempt(
    () =>
      db.programs.add({
        ...program,
        id: crypto.randomUUID(),
        name: `${program.name} (نسخة)`,
        isActive: false,
        createdAt: now,
        updatedAt: now,
        // Sessions find their day by its id, so a copy needs its own.
        days: program.days.map((day) => ({
          ...day,
          dayId: crypto.randomUUID(),
          slots: day.slots.map((slot) => ({ ...slot, slotId: crypto.randomUUID() })),
        })),
      }),
    'اتعملت نسخة تعدّل فيها براحتك.',
  );
};

/** Finished sessions stay: they keep their own copy of what was done. */
export const deleteProgram = (id: string) =>
  attempt(async () => {
    await db.programs.delete(id);
    return true;
  }, 'البرنامج اتمسح. تمريناتك المسجلة زي ما هي.');
