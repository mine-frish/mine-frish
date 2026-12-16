"use client";

import { getSkinVisual, type SkinVisualSpec } from "./skin-catalog";

export interface SkinTextures {
  headFront: string;
  headBack: string;
  headSide: string;
  headTop: string;
  headBottom: string;
  bodyFront: string;
  bodyBack: string;
  bodySide: string;
  bodyTop: string;
  armFront: string;
  armSide: string;
  armTop: string;
  legFront: string;
  legSide: string;
  legTop: string;
  cape: string;
  avatar: string;
}

const cache = new Map<string, SkinTextures>();

function makeCanvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  return { c, ctx };
}

function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function shade(hex: string, factor: number): string {
  const clean = hex.replace("#", "");
  const num = parseInt(clean, 16);
  const r = Math.min(255, Math.max(0, Math.round(((num >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((num >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((num & 255) * factor)));
  return `rgb(${r},${g},${b})`;
}

function addNoise(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number, amount = 0.08) {
  let s = seed;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      s = (s * 1664525 + 1013904223) >>> 0;
      const v = (s & 255) / 255;
      if (v > 0.72) {
        ctx.fillStyle = `rgba(255,255,255,${amount})`;
        ctx.fillRect(x, y, 1, 1);
      } else if (v < 0.25) {
        ctx.fillStyle = `rgba(0,0,0,${amount})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}

function hashSlug(slug: string): number {
  let h = 2166136261;
  for (let i = 0; i < slug.length; i++) {
    h ^= slug.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function drawHeadFront(spec: SkinVisualSpec, seed: number): string {
  const { c, ctx } = makeCanvas(8, 8);
  px(ctx, 0, 0, 8, 8, spec.skin);
  addNoise(ctx, 8, 8, seed + 1, 0.06);

  // Subtle jaw shading
  px(ctx, 0, 7, 8, 1, spec.skinShade);
  px(ctx, 0, 5, 1, 2, spec.skinShade);
  px(ctx, 7, 5, 1, 2, spec.skinShade);

  // Hair base
  if (spec.slug !== "santa-creeper") {
    px(ctx, 0, 0, 8, 2, spec.hair);
    px(ctx, 0, 2, 1, 1, spec.hairShade);
    px(ctx, 7, 2, 1, 1, spec.hairShade);
    px(ctx, 2, 1, 4, 1, spec.hairShade);
  }

  // Eyes & Mouth
  if (spec.slug === "santa-creeper") {
    px(ctx, 1, 2, 2, 2, "#052E16");
    px(ctx, 5, 2, 2, 2, "#052E16");
    px(ctx, 3, 4, 2, 1, "#052E16");
    px(ctx, 2, 5, 4, 2, "#052E16");
    px(ctx, 2, 6, 1, 2, "#052E16");
    px(ctx, 5, 6, 1, 2, "#052E16");
    px(ctx, 3, 6, 2, 1, spec.skin);
  } else {
    px(ctx, 1, 4, 2, 1, spec.eyes);
    px(ctx, 5, 4, 2, 1, spec.eyes);
    if (spec.pupil) {
      px(ctx, 2, 4, 1, 1, spec.pupil);
      px(ctx, 5, 4, 1, 1, spec.pupil);
    } else if (spec.eyeGlow) {
      px(ctx, 1, 3, 2, 1, "rgba(255,255,255,0.22)");
      px(ctx, 5, 3, 2, 1, "rgba(255,255,255,0.22)");
    }
    if (spec.mouth) {
      px(ctx, 3, 6, 2, 1, spec.mouth);
    } else {
      px(ctx, 3, 6, 2, 1, spec.skinShade);
    }
  }

  // Headgear overlay details
  if (spec.hatStyle === "crown") {
    px(ctx, 0, 1, 8, 1, spec.hatColor);
    px(ctx, 0, 0, 2, 1, spec.hatColor);
    px(ctx, 3, 0, 2, 1, spec.hatColor);
    px(ctx, 6, 0, 2, 1, spec.hatColor);
    px(ctx, 3, 1, 2, 1, spec.hatAccent);
    px(ctx, 1, 1, 1, 1, shade(spec.hatColor, 0.78));
    px(ctx, 6, 1, 1, 1, shade(spec.hatColor, 0.78));
  } else if (spec.hatStyle === "santa") {
    px(ctx, 0, 0, 8, 1, spec.hatColor);
    px(ctx, 0, 1, 8, 1, spec.hatAccent);
    px(ctx, 6, 2, 2, 1, spec.hatColor);
    px(ctx, 7, 3, 1, 1, spec.hatAccent);
  } else if (spec.hatStyle === "hood") {
    px(ctx, 0, 0, 8, 2, spec.hatColor);
    px(ctx, 0, 2, 1, 6, spec.hatColor);
    px(ctx, 7, 2, 1, 6, spec.hatColor);
    px(ctx, 1, 1, 6, 1, shade(spec.hatColor, 0.75));
    px(ctx, 1, 7, 6, 1, spec.hatAccent);
    if (spec.slug === "snow-ninja") {
      px(ctx, 1, 5, 6, 2, spec.hatColor);
      px(ctx, 1, 2, 6, 1, spec.hatColor);
    }
  } else if (spec.hatStyle === "knight") {
    px(ctx, 0, 0, 8, 3, spec.hatColor);
    px(ctx, 0, 3, 1, 5, spec.hatColor);
    px(ctx, 7, 3, 1, 5, spec.hatColor);
    px(ctx, 3, 3, 2, 3, spec.hatAccent);
    px(ctx, 1, 6, 6, 2, spec.hatColor);
    px(ctx, 2, 0, 4, 1, spec.hatAccent);
  } else if (spec.hatStyle === "visor") {
    px(ctx, 0, 0, 8, 3, spec.hatColor);
    px(ctx, 0, 3, 8, 2, "#020617");
    px(ctx, 1, 3, 6, 2, spec.hatAccent);
    px(ctx, 2, 4, 4, 1, "#FFFFFF");
    px(ctx, 0, 5, 8, 3, spec.hatColor);
    px(ctx, 2, 6, 4, 1, shade(spec.hatColor, 0.6));
  } else if (spec.hatStyle === "helmet") {
    px(ctx, 0, 0, 8, 3, spec.hatColor);
    px(ctx, 3, 1, 2, 1, spec.hatAccent);
    px(ctx, 0, 2, 8, 1, shade(spec.hatColor, 0.8));
  } else if (spec.hatStyle === "beanie" || spec.hatStyle === "ushanka") {
    px(ctx, 0, 0, 8, 2, spec.hatColor);
    px(ctx, 0, 2, 8, 1, spec.hatAccent);
    if (spec.hatStyle === "ushanka") {
      px(ctx, 0, 3, 1, 3, spec.hatAccent);
      px(ctx, 7, 3, 1, 3, spec.hatAccent);
    }
  } else if (spec.hatStyle === "witch") {
    px(ctx, 0, 1, 8, 1, spec.hatColor);
    px(ctx, 1, 0, 6, 1, spec.hatAccent);
    px(ctx, 0, 2, 8, 1, shade(spec.hatColor, 0.72));
  } else if (spec.hatStyle === "horns") {
    px(ctx, 0, 0, 2, 2, spec.hatAccent);
    px(ctx, 6, 0, 2, 2, spec.hatAccent);
    px(ctx, 2, 1, 4, 1, spec.hatColor);
  } else if (spec.hatStyle === "fox") {
    px(ctx, 0, 0, 2, 2, spec.hatColor);
    px(ctx, 6, 0, 2, 2, spec.hatColor);
    px(ctx, 0, 1, 1, 1, spec.hatAccent);
    px(ctx, 7, 1, 1, 1, spec.hatAccent);
    px(ctx, 3, 5, 2, 2, "#FFFFFF");
    px(ctx, 3, 5, 2, 1, "#0F172A");
  }

  return c.toDataURL();
}

function drawHeadBack(spec: SkinVisualSpec, seed: number): string {
  const { c, ctx } = makeCanvas(8, 8);
  const base =
    spec.hatStyle === "hood" || spec.hatStyle === "knight" || spec.hatStyle === "visor"
      ? spec.hatColor
      : spec.slug === "santa-creeper"
      ? spec.skin
      : spec.hair;
  px(ctx, 0, 0, 8, 8, base);
  addNoise(ctx, 8, 8, seed + 2, 0.08);
  if (spec.hatStyle === "crown") {
    px(ctx, 0, 1, 8, 1, spec.hatColor);
    px(ctx, 3, 0, 2, 1, spec.hatColor);
  } else if (spec.hatStyle === "santa" || spec.hatStyle === "beanie" || spec.hatStyle === "helmet" || spec.hatStyle === "ushanka") {
    px(ctx, 0, 0, 8, 2, spec.hatColor);
    px(ctx, 0, 2, 8, 1, spec.hatAccent);
  }
  return c.toDataURL();
}

function drawHeadSide(spec: SkinVisualSpec, seed: number): string {
  const { c, ctx } = makeCanvas(8, 8);
  px(ctx, 0, 0, 8, 8, spec.skin);
  addNoise(ctx, 8, 8, seed + 3, 0.06);
  const topColor =
    spec.hatStyle === "hood" || spec.hatStyle === "knight" || spec.hatStyle === "visor"
      ? spec.hatColor
      : spec.slug === "santa-creeper"
      ? spec.skin
      : spec.hair;
  px(ctx, 0, 0, 8, 3, topColor);
  if (spec.hatStyle === "hood" || spec.hatStyle === "knight" || spec.hatStyle === "visor") {
    px(ctx, 0, 3, 8, 5, topColor);
  } else if (spec.slug !== "santa-creeper") {
    px(ctx, 0, 3, 3, 4, spec.hairShade);
  }
  if (spec.hatStyle === "crown") {
    px(ctx, 0, 1, 8, 1, spec.hatColor);
    px(ctx, 1, 0, 2, 1, spec.hatColor);
    px(ctx, 5, 0, 2, 1, spec.hatColor);
  } else if (spec.hatStyle === "beanie" || spec.hatStyle === "santa" || spec.hatStyle === "ushanka") {
    px(ctx, 0, 0, 8, 2, spec.hatColor);
    px(ctx, 0, 2, 8, 1, spec.hatAccent);
    if (spec.hatStyle === "ushanka") px(ctx, 2, 3, 4, 3, spec.hatColor);
  }
  return c.toDataURL();
}

function drawHeadTop(spec: SkinVisualSpec, seed: number): string {
  const { c, ctx } = makeCanvas(8, 8);
  const base =
    spec.hatStyle === "none"
      ? spec.hair
      : spec.hatStyle === "crown"
      ? spec.hair
      : spec.hatColor;
  px(ctx, 0, 0, 8, 8, base);
  addNoise(ctx, 8, 8, seed + 4, 0.08);
  if (spec.hatStyle === "crown") {
    px(ctx, 0, 0, 8, 1, spec.hatColor);
    px(ctx, 0, 7, 8, 1, spec.hatColor);
    px(ctx, 0, 0, 1, 8, spec.hatColor);
    px(ctx, 7, 0, 1, 8, spec.hatColor);
    px(ctx, 3, 3, 2, 2, spec.hatAccent);
  } else if (spec.hatStyle === "halo") {
    px(ctx, 1, 1, 6, 6, spec.hatColor);
    px(ctx, 2, 2, 4, 4, spec.hair);
  } else if (spec.hatStyle === "beanie" || spec.hatStyle === "santa") {
    px(ctx, 3, 3, 2, 2, spec.hatAccent);
  }
  return c.toDataURL();
}

function drawBodyFront(spec: SkinVisualSpec, seed: number): string {
  const { c, ctx } = makeCanvas(8, 12);
  px(ctx, 0, 0, 8, 12, spec.shirt);
  addNoise(ctx, 8, 12, seed + 5, 0.07);
  // Side shading
  px(ctx, 0, 0, 1, 12, spec.shirtShade);
  px(ctx, 7, 0, 1, 12, spec.shirtShade);

  if (spec.chestPattern === "armor" || spec.chestPattern === "diamond") {
    px(ctx, 1, 1, 6, 4, spec.accent);
    px(ctx, 2, 2, 4, 2, spec.shirt);
    px(ctx, 3, 2, 2, 2, spec.accent2);
    px(ctx, 1, 6, 6, 3, shade(spec.shirt, 1.18));
    px(ctx, 3, 6, 2, 3, spec.accent);
  } else if (spec.chestPattern === "coat") {
    px(ctx, 3, 0, 2, 12, spec.accent2);
    px(ctx, 2, 0, 1, 3, spec.accent);
    px(ctx, 5, 0, 1, 3, spec.accent);
    px(ctx, 3, 4, 1, 1, spec.shirtShade);
    px(ctx, 3, 7, 1, 1, spec.shirtShade);
  } else if (spec.chestPattern === "crystal" || spec.chestPattern === "rune") {
    px(ctx, 3, 2, 2, 5, spec.accent);
    px(ctx, 2, 3, 4, 3, spec.accent2);
    px(ctx, 3, 4, 2, 1, "#FFFFFF");
    px(ctx, 1, 1, 1, 8, spec.accent);
    px(ctx, 6, 1, 1, 8, spec.accent);
  } else if (spec.chestPattern === "ninja") {
    px(ctx, 1, 1, 2, 2, spec.accent2);
    px(ctx, 2, 3, 2, 2, spec.accent2);
    px(ctx, 4, 5, 2, 2, spec.accent2);
    px(ctx, 5, 7, 2, 2, spec.accent2);
    px(ctx, 5, 2, 1, 1, spec.accent);
  } else if (spec.chestPattern === "santa") {
    px(ctx, 3, 0, 2, 12, "#FFFFFF");
    px(ctx, 0, 10, 8, 2, "#FFFFFF");
  } else if (spec.chestPattern === "stripe") {
    px(ctx, 0, 3, 8, 2, spec.accent);
    px(ctx, 0, 7, 8, 2, spec.accent2);
  } else if (spec.chestPattern === "wings") {
    px(ctx, 1, 2, 2, 4, spec.accent);
    px(ctx, 5, 2, 2, 4, spec.accent);
    px(ctx, 3, 3, 2, 5, spec.accent2);
    px(ctx, 3, 4, 2, 2, "#FFFFFF");
  } else if (spec.chestPattern === "ginger") {
    px(ctx, 3, 3, 2, 2, spec.accent);
    px(ctx, 3, 6, 2, 2, spec.accent2);
    px(ctx, 1, 1, 6, 1, spec.accent);
  }

  // Scarf
  if (spec.scarfColor) {
    px(ctx, 0, 0, 8, 2, spec.scarfColor);
    px(ctx, 5, 2, 2, 4, spec.scarfColor);
    px(ctx, 5, 5, 2, 1, shade(spec.scarfColor, 0.8));
  } else {
    px(ctx, 2, 0, 4, 1, spec.skinShade);
  }

  // Belt
  if (spec.belt) {
    px(ctx, 0, 9, 8, 2, spec.belt);
    px(ctx, 3, 9, 2, 2, spec.accent2);
  }

  return c.toDataURL();
}

function drawBodyBack(spec: SkinVisualSpec, seed: number): string {
  const { c, ctx } = makeCanvas(8, 12);
  px(ctx, 0, 0, 8, 12, spec.shirtShade);
  addNoise(ctx, 8, 12, seed + 6, 0.08);
  px(ctx, 2, 2, 4, 4, spec.accent);
  px(ctx, 3, 3, 2, 2, spec.shirt);
  if (spec.scarfColor) px(ctx, 0, 0, 8, 2, spec.scarfColor);
  if (spec.belt) px(ctx, 0, 9, 8, 2, spec.belt);
  return c.toDataURL();
}

function drawLimb(
  topColor: string,
  midColor: string,
  bottomColor: string,
  accent: string,
  seed: number,
  isArm: boolean
): string {
  const { c, ctx } = makeCanvas(4, 12);
  px(ctx, 0, 0, 4, 12, topColor);
  addNoise(ctx, 4, 12, seed, 0.07);
  if (isArm) {
    px(ctx, 0, 0, 4, 3, accent);
    px(ctx, 0, 8, 4, 1, midColor);
    px(ctx, 0, 9, 4, 3, bottomColor);
  } else {
    px(ctx, 0, 4, 4, 2, midColor);
    px(ctx, 0, 8, 4, 1, accent);
    px(ctx, 0, 9, 4, 3, bottomColor);
  }
  return c.toDataURL();
}

function drawSolid(color: string, seed: number): string {
  const { c, ctx } = makeCanvas(4, 4);
  px(ctx, 0, 0, 4, 4, color);
  addNoise(ctx, 4, 4, seed, 0.06);
  return c.toDataURL();
}

function drawCape(spec: SkinVisualSpec, seed: number): string {
  const { c, ctx } = makeCanvas(8, 12);
  const col = spec.capeColor ?? spec.accent;
  px(ctx, 0, 0, 8, 12, col);
  addNoise(ctx, 8, 12, seed + 9, 0.08);
  px(ctx, 0, 10, 8, 2, spec.accent);
  px(ctx, 3, 3, 2, 4, spec.accent2);
  px(ctx, 2, 4, 4, 2, spec.accent2);
  return c.toDataURL();
}

export function getSkinTextures(slug: string): SkinTextures {
  const existing = cache.get(slug);
  if (existing) return existing;

  const spec = getSkinVisual(slug);
  const seed = hashSlug(slug);
  const headFront = drawHeadFront(spec, seed);

  const textures: SkinTextures = {
    headFront,
    headBack: drawHeadBack(spec, seed),
    headSide: drawHeadSide(spec, seed),
    headTop: drawHeadTop(spec, seed),
    headBottom: drawSolid(spec.skinShade, seed + 11),
    bodyFront: drawBodyFront(spec, seed),
    bodyBack: drawBodyBack(spec, seed),
    bodySide: drawSolid(spec.shirtShade, seed + 12),
    bodyTop: drawSolid(spec.shirt, seed + 13),
    armFront: drawLimb(
      spec.shirt,
      spec.accent2,
      spec.gloves ?? spec.skin,
      spec.shirtShade,
      seed + 14,
      true
    ),
    armSide: drawLimb(
      spec.shirtShade,
      spec.accent,
      spec.gloves ?? spec.skinShade,
      spec.accent,
      seed + 15,
      true
    ),
    armTop: drawSolid(spec.accent, seed + 16),
    legFront: drawLimb(
      spec.pants,
      shade(spec.pants, 1.2),
      spec.boots,
      spec.accent,
      seed + 17,
      false
    ),
    legSide: drawLimb(
      shade(spec.pants, 0.85),
      spec.pants,
      shade(spec.boots, 0.9),
      spec.accent,
      seed + 18,
      false
    ),
    legTop: drawSolid(spec.pants, seed + 19),
    cape: drawCape(spec, seed),
    avatar: headFront,
  };

  cache.set(slug, textures);
  return textures;
}
