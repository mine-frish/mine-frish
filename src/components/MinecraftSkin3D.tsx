"use client";

import React, { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { getSkinVisual } from "@/lib/skin-catalog";
import { getSkinTextures } from "@/lib/skin-textures";
import { cn } from "@/lib/utils";

const emptySubscribe = () => () => {};
function useIsClient() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

interface VoxelBoxProps {
  w: number;
  h: number;
  d: number;
  front: string;
  back: string;
  left: string;
  right: string;
  top: string;
  bottom: string;
  className?: string;
  style?: React.CSSProperties;
}

function VoxelBox({
  w,
  h,
  d,
  front,
  back,
  left,
  right,
  top,
  bottom,
  className,
  style,
}: VoxelBoxProps) {
  const faceBase: React.CSSProperties = {
    position: "absolute",
    backgroundSize: "100% 100%",
    backgroundRepeat: "no-repeat",
    imageRendering: "pixelated",
    backfaceVisibility: "hidden",
  };

  return (
    <div
      className={className}
      style={{
        position: "absolute",
        width: w,
        height: h,
        transformStyle: "preserve-3d",
        ...style,
      }}
    >
      {/* Front */}
      <div
        style={{
          ...faceBase,
          width: w,
          height: h,
          backgroundImage: `url(${front})`,
          transform: `translateZ(${d / 2}px)`,
        }}
      />
      {/* Back */}
      <div
        style={{
          ...faceBase,
          width: w,
          height: h,
          backgroundImage: `url(${back})`,
          filter: "brightness(0.76)",
          transform: `rotateY(180deg) translateZ(${d / 2}px)`,
        }}
      />
      {/* Right */}
      <div
        style={{
          ...faceBase,
          width: d,
          height: h,
          left: (w - d) / 2,
          backgroundImage: `url(${right})`,
          filter: "brightness(0.86)",
          transform: `rotateY(90deg) translateZ(${w / 2}px)`,
        }}
      />
      {/* Left */}
      <div
        style={{
          ...faceBase,
          width: d,
          height: h,
          left: (w - d) / 2,
          backgroundImage: `url(${left})`,
          filter: "brightness(0.8)",
          transform: `rotateY(-90deg) translateZ(${w / 2}px)`,
        }}
      />
      {/* Top */}
      <div
        style={{
          ...faceBase,
          width: w,
          height: d,
          top: (h - d) / 2,
          backgroundImage: `url(${top})`,
          filter: "brightness(1.12)",
          transform: `rotateX(90deg) translateZ(${h / 2}px)`,
        }}
      />
      {/* Bottom */}
      <div
        style={{
          ...faceBase,
          width: w,
          height: d,
          top: (h - d) / 2,
          backgroundImage: `url(${bottom})`,
          filter: "brightness(0.58)",
          transform: `rotateX(-90deg) translateZ(${h / 2}px)`,
        }}
      />
    </div>
  );
}

interface MinecraftSkin3DProps {
  slug: string;
  /** Scale multiplier: 1 = ~128px tall (unit=4px) */
  scale?: number;
  interactive?: boolean;
  spin?: "none" | "sway" | "turntable";
  animate?: boolean;
  showPedestal?: boolean;
  glowColor?: string;
  className?: string;
  initialYaw?: number;
  initialPitch?: number;
}

export function MinecraftSkin3D({
  slug,
  scale = 1,
  interactive = false,
  spin = "sway",
  animate = true,
  showPedestal = false,
  glowColor,
  className,
  initialYaw = -22,
  initialPitch = -10,
}: MinecraftSkin3DProps) {
  const isClient = useIsClient();
  const textures = useMemo(
    () => (isClient ? getSkinTextures(slug) : null),
    [isClient, slug]
  );
  const [rot, setRot] = useState({ x: initialPitch, y: initialYaw });
  const draggingRef = useRef(false);
  const lastPosRef = useRef({ x: 0, y: 0 });
  const [userDragged, setUserDragged] = useState(false);

  const spec = getSkinVisual(slug);
  const aura = glowColor ?? spec.auraColor;

  // Minecraft proportions in voxel units:
  // Head: 8x8x8, Body: 8x12x4, Arm: 4x12x4, Leg: 4x12x4. Total height = 32 units.
  const u = 4 * scale;
  const head = 8 * u;
  const bodyW = 8 * u;
  const bodyH = 12 * u;
  const bodyD = 4 * u;
  const limbW = 4 * u;
  const limbH = 12 * u;
  const limbD = 4 * u;
  const totalH = 32 * u;
  const totalW = 16 * u;

  const containerW = Math.round(totalW * 1.45);
  const containerH = Math.round(totalH * 1.25);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!interactive) return;
    draggingRef.current = true;
    setUserDragged(true);
    lastPosRef.current = { x: e.clientX, y: e.clientY };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!interactive || !draggingRef.current) return;
    const dx = e.clientX - lastPosRef.current.x;
    const dy = e.clientY - lastPosRef.current.y;
    lastPosRef.current = { x: e.clientX, y: e.clientY };
    setRot((prev) => ({
      x: Math.max(-42, Math.min(28, prev.x - dy * 0.45)),
      y: prev.y + dx * 0.75,
    }));
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  const useCssSpin = !userDragged && spin !== "none";
  const spinClass =
    useCssSpin && spin === "turntable"
      ? "mc-spin"
      : useCssSpin && spin === "sway"
      ? "mc-sway"
      : "";

  return (
    <div
      className={cn(
        "relative flex items-center justify-center select-none",
        interactive && "cursor-grab active:cursor-grabbing touch-none",
        className
      )}
      style={{
        width: containerW,
        height: containerH,
        perspective: `${Math.round(520 * scale)}px`,
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      {/* Pedestal glow */}
      {showPedestal && (
        <div
          className="pointer-events-none absolute rounded-full blur-xl animate-pulse-glow"
          style={{
            width: Math.round(totalW * 1.25),
            height: Math.round(totalW * 0.42),
            bottom: Math.round(containerH * 0.04),
            background: `radial-gradient(ellipse at center, ${aura}88 0%, transparent 72%)`,
          }}
        />
      )}
      {showPedestal && (
        <div
          className="pointer-events-none absolute rounded-full border"
          style={{
            width: Math.round(totalW * 1.05),
            height: Math.round(totalW * 0.28),
            bottom: Math.round(containerH * 0.08),
            borderColor: `${aura}55`,
            background: `radial-gradient(ellipse at center, ${aura}25 0%, rgba(8,14,26,0.4) 75%)`,
          }}
        />
      )}

      {textures ? (
        <div
          className={cn(spinClass)}
          style={{
            position: "relative",
            width: totalW,
            height: totalH,
            transformStyle: "preserve-3d",
            transform: useCssSpin
              ? undefined
              : `rotateX(${rot.x}deg) rotateY(${rot.y}deg)`,
          }}
        >
          {/* Floating Halo accessory */}
          {spec.hatStyle === "halo" && (
            <div
              style={{
                position: "absolute",
                left: (totalW - head * 1.15) / 2,
                top: -head * 0.34,
                width: head * 1.15,
                height: head * 1.15,
                borderRadius: "50%",
                border: `${Math.max(2, Math.round(u * 0.55))}px solid ${spec.hatColor}`,
                boxShadow: `0 0 14px ${spec.hatColor}`,
                transform: "rotateX(82deg)",
              }}
            />
          )}

          {/* 3D Fox Ears */}
          {spec.hatStyle === "fox" && (
            <>
              <div
                style={{
                  position: "absolute",
                  left: (totalW - head) / 2 + u * 0.4,
                  top: -u * 2.2,
                  width: u * 2,
                  height: u * 2.4,
                  background: spec.hatColor,
                  border: `${Math.max(1, u * 0.25)}px solid ${spec.hatAccent}`,
                  transform: `translateZ(${u}px)`,
                }}
              />
              <div
                style={{
                  position: "absolute",
                  left: (totalW + head) / 2 - u * 2.4,
                  top: -u * 2.2,
                  width: u * 2,
                  height: u * 2.4,
                  background: spec.hatColor,
                  border: `${Math.max(1, u * 0.25)}px solid ${spec.hatAccent}`,
                  transform: `translateZ(${u}px)`,
                }}
              />
            </>
          )}

          {/* 3D Crown top spikes / Witch peak */}
          {spec.hatStyle === "witch" && (
            <div
              style={{
                position: "absolute",
                left: (totalW - head * 1.25) / 2,
                top: -u * 0.4,
                width: head * 1.25,
                height: head * 1.25,
                background: spec.hatColor,
                border: `${Math.max(1, u * 0.3)}px solid ${spec.hatAccent}`,
                transform: `rotateX(90deg) translateZ(${u * 0.2}px)`,
              }}
            />
          )}

          {/* Head */}
          <VoxelBox
            w={head}
            h={head}
            d={head}
            front={textures.headFront}
            back={textures.headBack}
            left={textures.headSide}
            right={textures.headSide}
            top={textures.headTop}
            bottom={textures.headBottom}
            style={{
              left: (totalW - head) / 2,
              top: 0,
            }}
          />

          {/* Body */}
          <VoxelBox
            w={bodyW}
            h={bodyH}
            d={bodyD}
            front={textures.bodyFront}
            back={textures.bodyBack}
            left={textures.bodySide}
            right={textures.bodySide}
            top={textures.bodyTop}
            bottom={textures.bodyTop}
            style={{
              left: (totalW - bodyW) / 2,
              top: head,
            }}
          />

          {/* Cape */}
          {spec.capeColor && (
            <div
              className={animate ? "mc-cape" : undefined}
              style={{
                position: "absolute",
                left: (totalW - bodyW * 0.96) / 2,
                top: head + u * 0.6,
                width: bodyW * 0.96,
                height: bodyH * 1.38,
                backgroundImage: `url(${textures.cape})`,
                backgroundSize: "100% 100%",
                imageRendering: "pixelated",
                transformOrigin: "top center",
                transform: `translateZ(${-bodyD / 2 - u * 0.45}px) rotateX(12deg)`,
                boxShadow: "0 4px 10px rgba(0,0,0,0.35)",
              }}
            />
          )}

          {/* Right Arm (viewer's left) */}
          <div
            className={animate ? "mc-arm-r" : undefined}
            style={{
              position: "absolute",
              left: 0,
              top: head,
              width: limbW,
              height: limbH,
              transformOrigin: `${limbW / 2}px ${u * 2}px`,
              transformStyle: "preserve-3d",
            }}
          >
            <VoxelBox
              w={limbW}
              h={limbH}
              d={limbD}
              front={textures.armFront}
              back={textures.armFront}
              left={textures.armSide}
              right={textures.armSide}
              top={textures.armTop}
              bottom={textures.armTop}
            />
          </div>

          {/* Left Arm (viewer's right) */}
          <div
            className={animate ? "mc-arm-l" : undefined}
            style={{
              position: "absolute",
              left: totalW - limbW,
              top: head,
              width: limbW,
              height: limbH,
              transformOrigin: `${limbW / 2}px ${u * 2}px`,
              transformStyle: "preserve-3d",
            }}
          >
            <VoxelBox
              w={limbW}
              h={limbH}
              d={limbD}
              front={textures.armFront}
              back={textures.armFront}
              left={textures.armSide}
              right={textures.armSide}
              top={textures.armTop}
              bottom={textures.armTop}
            />
          </div>

          {/* Right Leg (viewer's left) */}
          <div
            className={animate ? "mc-leg-r" : undefined}
            style={{
              position: "absolute",
              left: (totalW - bodyW) / 2,
              top: head + bodyH,
              width: limbW,
              height: limbH,
              transformOrigin: `${limbW / 2}px 0px`,
              transformStyle: "preserve-3d",
            }}
          >
            <VoxelBox
              w={limbW}
              h={limbH}
              d={limbD}
              front={textures.legFront}
              back={textures.legFront}
              left={textures.legSide}
              right={textures.legSide}
              top={textures.legTop}
              bottom={textures.legTop}
            />
          </div>

          {/* Left Leg (viewer's right) */}
          <div
            className={animate ? "mc-leg-l" : undefined}
            style={{
              position: "absolute",
              left: (totalW - bodyW) / 2 + limbW,
              top: head + bodyH,
              width: limbW,
              height: limbH,
              transformOrigin: `${limbW / 2}px 0px`,
              transformStyle: "preserve-3d",
            }}
          >
            <VoxelBox
              w={limbW}
              h={limbH}
              d={limbD}
              front={textures.legFront}
              back={textures.legFront}
              left={textures.legSide}
              right={textures.legSide}
              top={textures.legTop}
              bottom={textures.legTop}
            />
          </div>
        </div>
      ) : (
        <div
          className="rounded-lg animate-pulse"
          style={{
            width: Math.round(totalW * 0.65),
            height: Math.round(totalH * 0.85),
            background: `linear-gradient(180deg, ${spec.shirt}66, ${spec.pants}66)`,
          }}
        />
      )}
    </div>
  );
}

/** Ultra-fast crisp Minecraft pixel-art portrait head for cards, tickers & avatars */
export function MinecraftAvatar({
  slug,
  size = 36,
  className,
  isometric = false,
}: {
  slug: string;
  size?: number;
  className?: string;
  isometric?: boolean;
}) {
  const isClient = useIsClient();
  const src = useMemo(
    () => (isClient ? getSkinTextures(slug).avatar : null),
    [isClient, slug]
  );
  const spec = getSkinVisual(slug);

  if (isometric) {
    return (
      <div
        className={cn("relative shrink-0", className)}
        style={{
          width: size,
          height: size,
          perspective: size * 4,
        }}
      >
        <div
          style={{
            width: size * 0.72,
            height: size * 0.72,
            margin: `${size * 0.14}px auto`,
            transformStyle: "preserve-3d",
            transform: "rotateX(-16deg) rotateY(-26deg)",
            borderRadius: 3,
            overflow: "hidden",
            boxShadow: `0 4px 12px ${spec.auraColor}55`,
          }}
        >
          {src ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={src}
              alt={slug}
              className="w-full h-full pixelated block"
              draggable={false}
            />
          ) : (
            <div className="w-full h-full" style={{ background: spec.shirt }} />
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative shrink-0 overflow-hidden rounded-md border border-white/15 shadow-inner",
        className
      )}
      style={{
        width: size,
        height: size,
        backgroundColor: spec.shirt,
      }}
    >
      {src && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={slug}
          className="w-full h-full pixelated block"
          draggable={false}
        />
      )}
    </div>
  );
}
