// Browser-side helper for the homepage banner: grabs a still frame of a video so the public page has
// something to show while the video downloads (see ShowcaseSection). Used by /admin/homepage at upload time.

/** The banner is shown in a 1643:294 box with object-fit: cover, so the frame is cut to the same shape. */
const BANNER_ASPECT = 1643 / 294;
const MAX_WIDTH = 1600;

/** Frames darker than this (0-255 mean luminance) are skipped — many clips open on a black or faded-in frame. */
const MIN_LUMINANCE = 28;

/** Moments of the clip to try, in order, until one is bright enough. */
const CANDIDATE_TIMES = [0.05, 0.5, 1, 2, 3.5];

export interface PosterFrame {
  blob: Blob;
  width: number;
  height: number;
  /** Mean luminance (0-255) of the chosen frame, handy for deciding whether to warn. */
  luminance: number;
  /** Second of the clip the frame was taken from. */
  time: number;
}

function once(target: EventTarget, type: string, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const done = (ok: boolean) => {
      window.clearTimeout(timer);
      target.removeEventListener(type, onEvent);
      resolve(ok);
    };
    const onEvent = () => done(true);
    const timer = window.setTimeout(() => done(false), timeoutMs);
    target.addEventListener(type, onEvent, { once: true });
  });
}

function meanLuminance(source: HTMLCanvasElement): number {
  const probe = document.createElement('canvas');
  probe.width = 64;
  probe.height = Math.max(1, Math.round(64 / BANNER_ASPECT));
  const ctx = probe.getContext('2d');
  if (!ctx) return 255;
  ctx.drawImage(source, 0, 0, probe.width, probe.height);
  const { data } = ctx.getImageData(0, 0, probe.width, probe.height);
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
  return sum / (data.length / 4);
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob(
      (webp) => {
        // Browsers that cannot encode WebP hand back a PNG; a JPEG is far smaller for a photographic frame.
        if (webp && webp.type === 'image/webp') return resolve(webp);
        canvas.toBlob((jpeg) => resolve(jpeg), 'image/jpeg', 0.85);
      },
      'image/webp',
      0.82
    );
  });
}

/**
 * Takes a banner-shaped still frame from a video. `source` is a File picked in the admin, or a
 * same-origin URL (for a video that is already live, use adminAssetUrl() — a cross-origin video
 * would taint the canvas and the frame could not be read back).
 */
export async function extractPosterFrame(source: File | string): Promise<PosterFrame> {
  const objectUrl = typeof source === 'string' ? null : URL.createObjectURL(source);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = objectUrl ?? (source as string);

  try {
    // First frame decoded (or the file turns out to be unreadable).
    const loaded = await Promise.race([once(video, 'loadeddata', 25000), once(video, 'error', 25000).then(() => false)]);
    if (!loaded || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
      throw new Error('This video could not be opened to make a preview image.');
    }

    const width = Math.min(MAX_WIDTH, video.videoWidth);
    const height = Math.round(width / BANNER_ASPECT);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Your browser cannot draw the preview image.');

    // Cut the frame the way object-fit: cover / object-position: center will show it.
    const scale = Math.max(width / video.videoWidth, height / video.videoHeight);
    const sw = width / scale;
    const sh = height / scale;
    const sx = (video.videoWidth - sw) / 2;
    const sy = (video.videoHeight - sh) / 2;
    const grab = () => ctx.drawImage(video, sx, sy, sw, sh, 0, 0, width, height);

    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    let best: { luminance: number; time: number } | null = null;
    let bestCanvas: HTMLCanvasElement | null = null;

    for (const t of CANDIDATE_TIMES) {
      if (duration && t >= duration - 0.05) continue;
      if (Math.abs(video.currentTime - t) > 0.01) {
        // Seeking needs the browser to have that part of the file; skip a moment that cannot be reached.
        if (video.seekable.length === 0 || video.seekable.end(video.seekable.length - 1) < t) continue;
        const seeked = once(video, 'seeked', 3000);
        video.currentTime = t;
        if (!(await seeked)) continue;
      }
      grab();
      const luminance = meanLuminance(canvas);
      if (!best || luminance > best.luminance) {
        best = { luminance, time: video.currentTime };
        bestCanvas = document.createElement('canvas');
        bestCanvas.width = width;
        bestCanvas.height = height;
        bestCanvas.getContext('2d')!.drawImage(canvas, 0, 0);
      }
      if (luminance >= MIN_LUMINANCE) break;
    }

    if (!best || !bestCanvas) {
      // Nothing could be seeked to: use whatever frame is showing.
      grab();
      best = { luminance: meanLuminance(canvas), time: video.currentTime };
      bestCanvas = canvas;
    }

    const blob = await toBlob(bestCanvas);
    if (!blob) throw new Error('The preview image could not be encoded.');
    return { blob, width, height, luminance: best.luminance, time: best.time };
  } catch (err) {
    // A video from another site taints the canvas; say so plainly instead of showing the browser's technical text.
    if (err instanceof DOMException && err.name === 'SecurityError') {
      throw new Error('This video cannot be read by the browser to make a preview image.');
    }
    throw err;
  } finally {
    video.removeAttribute('src');
    video.load();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}
