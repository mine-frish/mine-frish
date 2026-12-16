"use client";

let audioCtx: AudioContext | null = null;
let mutedCache: boolean | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSoundMuted(): boolean {
  if (typeof window === "undefined") return false;
  if (mutedCache === null) {
    mutedCache = window.localStorage.getItem("mf_muted") === "1";
  }
  return mutedCache;
}

export function setSoundMuted(val: boolean): void {
  mutedCache = val;
  if (typeof window !== "undefined") {
    window.localStorage.setItem("mf_muted", val ? "1" : "0");
  }
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = "sine",
  volume = 0.06,
  delay = 0,
  endFreq?: number
) {
  if (isSoundMuted()) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playTick(pitch = 680) {
  playTone(pitch, 0.035, "triangle", 0.04, 0, pitch * 0.72);
}

export function playCoin() {
  playTone(1046, 0.08, "sine", 0.06, 0);
  playTone(1568, 0.14, "sine", 0.06, 0.055);
}

export function playReveal(rarity: string) {
  if (rarity === "mythic" || rarity === "legendary") {
    playTone(523.25, 0.16, "triangle", 0.08, 0);
    playTone(659.25, 0.16, "triangle", 0.08, 0.09);
    playTone(783.99, 0.18, "triangle", 0.08, 0.18);
    playTone(1046.5, 0.45, "sine", 0.09, 0.27);
    playTone(1318.5, 0.5, "sine", 0.05, 0.32);
  } else if (rarity === "epic" || rarity === "rare") {
    playTone(440, 0.12, "triangle", 0.07, 0);
    playTone(554.37, 0.14, "triangle", 0.07, 0.08);
    playTone(659.25, 0.28, "sine", 0.08, 0.16);
  } else {
    playTone(392, 0.1, "sine", 0.05, 0);
    playTone(523.25, 0.18, "sine", 0.05, 0.07);
  }
}

export function playUpgradeWin() {
  playTone(587.33, 0.12, "triangle", 0.08, 0);
  playTone(783.99, 0.14, "triangle", 0.08, 0.08);
  playTone(1174.66, 0.42, "sine", 0.09, 0.17);
}

export function playUpgradeLose() {
  playTone(260, 0.18, "sawtooth", 0.05, 0, 140);
  playTone(165, 0.28, "sawtooth", 0.045, 0.12, 95);
}

export function playClick() {
  playTone(520, 0.025, "sine", 0.025, 0, 620);
}
