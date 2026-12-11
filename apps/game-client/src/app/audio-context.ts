let context: AudioContext | undefined;

/** Music and SFX share one browser output, with independent volume controls. */
export function unlockGameAudio() {
  if (!window.AudioContext) return;
  try {
    context ??= new AudioContext();
    if (context.state !== "running") void context.resume().catch(() => {});
    return context;
  } catch {
    // Audio output is optional on this device.
  }
}
