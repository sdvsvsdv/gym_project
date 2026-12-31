import { create } from 'zustand';
import type { Notice } from '../../components/Toast.tsx';
import { db } from '../../db/database.ts';
import type { ProgramExerciseSlot, TrainingProgram } from '../../db/types.ts';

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

/** Turns one program on and every other one off. The caller's transaction must cover `programs`. */
async function activate(id: string | undefined): Promise<void> {
  // `isActive` is a boolean, which IndexedDB cannot index. There are only ever a few rows.
  const rows = await db.programs.toArray();
  if (id !== undefined && !rows.some((row) => row.id === id)) throw new Error(`Unknown program ${id}`);
  const changed = rows
    .filter((row) => row.isActive !== (row.id === id))
    .map((row): TrainingProgram =>
      row.id === id ? { ...row, isActive: true, activatedAt: new Date().toISOString() } : { ...row, isActive: false },
    );
  await db.programs.bulkPut(changed);
}

/** Everything in one transaction, so two programs can never be active together. */
export const setActiveProgram = (id: string) =>
  attempt(
    () =>
      db.transaction('rw', db.programs, async () => {
        await activate(id);
        return true;
      }),
    'البرنامج شغال. تمرينة كل يوم هتستناك في صفحة التمرين.',
  );

/** Back to free sessions. */
export const deactivatePrograms = () =>
  attempt(
    () =>
      db.transaction('rw', db.programs, async () => {
        await activate(undefined);
        return true;
      }),
    'البرنامج وقف، ورجعت للتمرين الحر. تقدر تشغّله تاني وقت ما تحب.',
  );

/** Saves a new program. Resolves to its id. */
export const createProgram = (program: Omit<TrainingProgram, 'id'>, isActive: boolean) =>
  attempt(
    () =>
      db.transaction('rw', db.programs, async () => {
        const id = crypto.randomUUID();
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

export const duplicateProgram = ({ id: _, activatedAt: __, ...program }: TrainingProgram) => {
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
