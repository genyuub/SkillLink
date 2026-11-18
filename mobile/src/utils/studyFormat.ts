/** 6900 -> "1:55:00", 750 -> "12:30", bad input -> "0:00". Pure. */
export function formatClock(totalSeconds: number): string {
  const s = Number.isFinite(totalSeconds) && totalSeconds > 0 ? Math.floor(totalSeconds) : 0;
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const two = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${two(m)}:${two(sec)}` : `${m}:${two(sec)}`;
}

/** Plain-language explanation of a YouTube player error code (the number the player reports when it refuses to play). */
export function describePlayerError(code: number | string): { message: string; canRetry: boolean } {
  const n = Number(code);
  if (code === "load") return { message: "The YouTube player couldn't load. Check your internet connection and try again.", canRetry: true };
  if (n === 100) return { message: "This video was removed or is private, so it can't be played.", canRetry: false };
  if (n === 101 || n === 150) return { message: "The owner of this video doesn't allow it to be played inside other apps.", canRetry: false };
  if (n === 152 || n === 153) return { message: "YouTube refused to play this video inside the app (a player configuration problem). Try again; if it keeps happening, tell the developer the error code below.", canRetry: true };
  if (n === 2) return { message: "The video link isn't valid.", canRetry: false };
  if (n === 5) return { message: "The player ran into a problem while loading the video. Try again.", canRetry: true };
  return { message: "The video couldn't be played inside the app.", canRetry: true };
}
