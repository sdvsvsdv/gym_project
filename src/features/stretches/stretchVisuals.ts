import { useEffect, useState } from 'react';

type StretchVisuals = typeof import('./visual/StepGuide.tsx');

let loaded: StretchVisuals | undefined;

/**
 * The drawings, simple cues and video links, in their own file so startup does not carry them. The
 * file is precached. `undefined` until it arrives; if it never does, the player works without it
 * and the next step tries again.
 */
export function useStretchVisuals(): StretchVisuals | undefined {
  const [visuals, setVisuals] = useState(loaded);
  useEffect(() => {
    if (visuals) return;
    let active = true;
    import('./visual/StepGuide.tsx').then(
      (module) => {
        loaded = module;
        if (active) setVisuals(module);
      },
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [visuals]);
  return visuals;
}
