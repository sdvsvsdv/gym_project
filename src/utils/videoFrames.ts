const FRAME_WIDTH = 320;
const TIMEOUT_MS = 20_000;

/** Shares of the length to grab: past the intro, the middle, and before the outro. */
const MOMENTS = [0.2, 0.5, 0.8];

function once(target: HTMLVideoElement, event: string, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(new Error(`Video timed out before ${event}`)), { once: true });
    target.addEventListener('error', () => reject(new Error('Video cannot be decoded')), { once: true });
    target.addEventListener(event, () => resolve(), { once: true });
  });
}

/** Phone and screen recordings may not state their length until the end has been reached. */
async function readDuration(video: HTMLVideoElement, signal: AbortSignal): Promise<number> {
  if (Number.isFinite(video.duration)) return video.duration;
  const seeked = once(video, 'seeked', signal);
  video.currentTime = Number.MAX_SAFE_INTEGER;
  await seeked;
  return Number.isFinite(video.duration) ? video.duration : video.currentTime;
}

/**
 * Small JPEG stills (data URLs) from a video on this device. The file is only read by the
 * browser: it is not uploaded, and nothing is stored. Rejects when it cannot be decoded.
 */
export async function extractVideoFrames(file: File): Promise<string[]> {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  try {
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    const loaded = once(video, 'loadeddata', timeout);
    video.src = url;
    video.load();
    await loaded;
    if (!video.videoWidth) throw new Error('No picture in this file');

    const duration = await readDuration(video, timeout);
    const canvas = document.createElement('canvas');
    canvas.width = Math.min(FRAME_WIDTH, video.videoWidth);
    canvas.height = Math.round((canvas.width * video.videoHeight) / video.videoWidth);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas unavailable');

    const frames: string[] = [];
    for (const moment of duration > 1 ? MOMENTS : [0.5]) {
      const seeked = once(video, 'seeked', timeout);
      video.currentTime = duration * moment;
      await seeked;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      frames.push(canvas.toDataURL('image/jpeg', 0.75));
    }
    return frames;
  } finally {
    video.removeAttribute('src');
    video.load(); // lets the browser drop the decoded file
    URL.revokeObjectURL(url);
  }
}
