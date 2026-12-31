import { create } from 'zustand';

interface RestState {
  /** Clock time the rest ends at. A deadline stays right when the browser slows timers down. */
  endsAt?: number | undefined;
  totalMs: number;
  /** The alert went off and the lifter has not reacted yet. */
  done: boolean;
}

/** Only on screen, never stored: a rest is over long before anyone looks for it again. */
export const useRest = create<RestState>(() => ({ totalMs: 0, done: false }));

const DONE_VISIBLE_MS = 60_000;
let timer: ReturnType<typeof setTimeout> | undefined;
let audio: AudioContext | undefined;
let soundOn = false;

/** Browsers allow sound only after a tap, so call this from a click handler. */
export function unlockSound(): void {
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume().catch(() => undefined);
  } catch {
    // No Web Audio: the timer still vibrates and shows on screen.
  }
}

/** Two soft rising notes. */
function beep(): void {
  if (!audio || audio.state !== 'running') return;
  const start = audio.currentTime;
  for (const [i, frequency] of [660, 880].entries()) {
    const from = start + i * 0.22;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0, from);
    volume.gain.linearRampToValueAtTime(0.18, from + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.001, from + 0.2);
    tone.connect(volume).connect(audio.destination);
    tone.start(from);
    tone.stop(from + 0.22);
  }
}

/** Vibration, plus the soft notes when `sound` is on and a tap has unlocked it. */
export function alertLifter(sound: boolean): void {
  try {
    navigator.vibrate?.([200, 120, 200]);
  } catch {
    // Some browsers throw instead of ignoring it.
  }
  if (sound) beep();
}

function schedule(): void {
  clearTimeout(timer);
  const { endsAt } = useRest.getState();
  if (endsAt === undefined) return;
  timer = setTimeout(
    () => {
      if (Date.now() < endsAt) return schedule();
      useRest.setState({ endsAt: undefined, done: true });
      alertLifter(soundOn);
      timer = setTimeout(stopRest, DONE_VISIBLE_MS);
    },
    Math.max(0, endsAt - Date.now()),
  );
}

/** Call from a tap, so the beep is allowed later. */
export function startRest(seconds: number, sound: boolean): void {
  soundOn = sound;
  if (sound) unlockSound();
  useRest.setState({ endsAt: Date.now() + seconds * 1000, totalMs: seconds * 1000, done: false });
  schedule();
}

export function extendRest(seconds: number): void {
  const { endsAt, totalMs } = useRest.getState();
  if (endsAt === undefined) return;
  const next = endsAt + seconds * 1000;
  if (next <= Date.now()) return stopRest();
  useRest.setState({ endsAt: next, totalMs: Math.max(totalMs, next - Date.now()) });
  schedule();
}

export function setRestSound(sound: boolean): void {
  soundOn = sound;
  if (sound) unlockSound();
}

export function stopRest(): void {
  clearTimeout(timer);
  useRest.setState({ endsAt: undefined, done: false });
}
