"use client";

let sharedAudioCtx: AudioContext | null = null;
let unlockInstalled = false;
let lastReceivedPlayedAt = 0;

function getAudioContextClass(): typeof AudioContext | undefined {
  if (typeof window === "undefined") return undefined;
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext
  );
}

function getOrCreateAudioContext(): AudioContext | null {
  const Ctx = getAudioContextClass();
  if (!Ctx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
    sharedAudioCtx = new Ctx();
  }
  return sharedAudioCtx;
}

/**
 * Unlocks the shared AudioContext on the first user gesture so incoming
 * message sounds can play cleanly even while a poll runs in the background.
 */
export function installChatAudioUnlock(): void {
  if (typeof window === "undefined" || unlockInstalled) return;
  unlockInstalled = true;

  const unlock = () => {
    const ctx = getOrCreateAudioContext();
    if (ctx && ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }
  };

  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock, { passive: true });
}

async function getReadyAudioContext(): Promise<AudioContext | null> {
  installChatAudioUnlock();
  const ctx = getOrCreateAudioContext();
  if (!ctx) return null;

  if (ctx.state === "suspended") {
    try {
      await ctx.resume();
    } catch {
      return null;
    }
  }

  return ctx.state === "running" ? ctx : null;
}

/**
 * Crisp upward pop played when the current user sends a text, file, or voice message.
 */
export async function playMessageSentSound(): Promise<void> {
  const ctx = await getReadyAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(520, now);
  osc.frequency.exponentialRampToValueAtTime(920, now + 0.075);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.11, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.12);

  const shimmer = ctx.createOscillator();
  const shimmerGain = ctx.createGain();
  shimmer.type = "triangle";
  shimmer.frequency.setValueAtTime(1040, now);
  shimmer.frequency.exponentialRampToValueAtTime(1480, now + 0.055);

  shimmerGain.gain.setValueAtTime(0.0001, now);
  shimmerGain.gain.linearRampToValueAtTime(0.03, now + 0.006);
  shimmerGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

  shimmer.connect(shimmerGain);
  shimmerGain.connect(ctx.destination);
  shimmer.start(now);
  shimmer.stop(now + 0.085);
}

/**
 * Soft two-tone glass chime played when a new message arrives from another participant.
 */
export async function playMessageReceivedSound(): Promise<void> {
  const nowMs = Date.now();
  if (nowMs - lastReceivedPlayedAt < 180) return;

  const ctx = await getReadyAudioContext();
  if (!ctx) return;

  lastReceivedPlayedAt = nowMs;
  const now = ctx.currentTime;

  const scheduleTone = (
    freq: number,
    startOffset: number,
    duration: number,
    peakGain: number,
    type: OscillatorType = "sine"
  ) => {
    const start = now + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peakGain, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.015);
  };

  // E5 -> A5 gentle droplet chime
  scheduleTone(659.25, 0, 0.19, 0.12, "sine");
  scheduleTone(880.0, 0.075, 0.24, 0.13, "sine");
  scheduleTone(1760.0, 0.075, 0.16, 0.022, "triangle");
}
