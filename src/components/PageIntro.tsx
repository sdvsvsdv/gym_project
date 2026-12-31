import type { ReactNode } from 'react';

export function PageIntro({ children }: { children: ReactNode }) {
  return <p className="mb-4 text-lg leading-relaxed">{children}</p>;
}
