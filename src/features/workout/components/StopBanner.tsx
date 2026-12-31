import { OctagonAlert } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { MidSetReply } from '../../../engine/coachRules.ts';

/** The only red in the workout screens: a pain red flag. */
export function StopBanner({ reply }: { reply: MidSetReply }) {
  const banner = useRef<HTMLDivElement>(null);

  // The answer that raised it may be far down the page. This must not go unseen.
  useEffect(() => {
    // Braces matter: newer browsers return a promise here, which React would take for a cleanup.
    void banner.current?.scrollIntoView({ block: 'center' });
  }, []);

  return (
    <div ref={banner} role="alert" data-red-flag className="rounded-2xl border-2 border-danger bg-danger/10 p-3">
      <p className="flex items-center gap-2 text-lg font-bold text-danger">
        <OctagonAlert aria-hidden className="size-6 shrink-0" />
        {reply.titleAr}
      </p>
      {reply.linesAr.map((line) => (
        <p key={line} className="mt-1.5 leading-relaxed">
          {line}
        </p>
      ))}
    </div>
  );
}
