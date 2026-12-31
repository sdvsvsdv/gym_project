import { Dumbbell } from 'lucide-react';

/** Temporary entry screen for task 0.1 — replaced by the layout shell in 0.2. */
export function PlaceholderPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      <Dumbbell aria-hidden className="size-12 text-lime-400" />
      <h1 className="text-4xl font-bold">الكوتش</h1>
      <p className="max-w-xs text-lg leading-relaxed text-neutral-300">
        أهلاً يا بطل! بنجهّز الجيم، وقريب نبدأ أول تمرينة سوا.
      </p>
    </main>
  );
}
