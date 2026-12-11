'use client';

import { useEffect, useRef, useState } from 'react';
import { playSound, type SoundPlayback } from '@/lib/sound-engine';
import { dwarfHornSound } from '@/lib/dwarf-horn';
import { SNOWMAN_HIT_EVENT } from '@/lib/seasonal-theme';

interface Surface {
  id: string;
  el: Element | null; // null = bottom of viewport
  x: number;
  y: number;
  width: number;
  radiusLeft: number;
  radiusRight: number;
  heights: Float32Array;
  baseHeights: Float32Array;
  maxHeight: number;
  seed: number;
}

interface SettlingFlake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  opacity: number;
  swayPhase: number;
  swaySpeed: number;
}

interface BrushedParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
}

const SAMPLE_STEP = 6; // px per heightmap sample

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

function createDriftProfile(
  bins: number,
  baseLevel: number,
  variance: number,
  seed: number,
  width = 0,
  radiusLeft = 0,
  radiusRight = 0
): Float32Array {
  const arr = new Float32Array(bins);
  const p1 = seed * Math.PI * 2;
  const p2 = seed * 13.7;
  const p3 = seed * 29.3;

  const leftStart = radiusLeft * 0.25;
  const leftFull = Math.max(leftStart + 10, radiusLeft + 10);
  const rightEnd = width - radiusRight * 0.25;
  const rightFull = Math.min(rightEnd - 10, width - radiusRight - 10);

  for (let i = 0; i < bins; i++) {
    const t = bins > 1 ? i / (bins - 1) : 0.5;
    // Smooth organic waves
    const wave =
      Math.sin(t * Math.PI * 2.5 + p1) * 0.45 +
      Math.sin(t * Math.PI * 6.0 + p2) * 0.3 +
      Math.sin(t * Math.PI * 11.0 + p3) * 0.15 +
      0.5;

    let edgeTaper = 1;
    if (width > 0 && (radiusLeft > 0 || radiusRight > 0)) {
      const localX = Math.min(width, i * SAMPLE_STEP);
      if (localX <= leftStart || localX >= rightEnd) {
        edgeTaper = 0;
      } else {
        const lFactor =
          localX < leftFull
            ? Math.sin(((localX - leftStart) / (leftFull - leftStart)) * (Math.PI / 2))
            : 1;
        const rFactor =
          localX > rightFull
            ? Math.sin(((rightEnd - localX) / (rightEnd - rightFull)) * (Math.PI / 2))
            : 1;
        edgeTaper = Math.min(lFactor, rFactor);
      }
    } else {
      edgeTaper =
        Math.sin(Math.min(1, t * 5) * (Math.PI / 2)) *
        Math.sin(Math.min(1, (1 - t) * 5) * (Math.PI / 2));
    }

    arr[i] = edgeTaper <= 0 ? 0 : Math.max(0.4, (baseLevel + wave * variance) * edgeTaper);
  }
  return arr;
}

function getSurfaceBaseY(s: Surface, localX: number): number {
  if (!s.el) return s.y;
  const x = Math.max(0, Math.min(s.width, localX));
  if (x < s.radiusLeft && s.radiusLeft > 0) {
    const dx = s.radiusLeft - x;
    return s.y + s.radiusLeft - Math.sqrt(Math.max(0, s.radiusLeft * s.radiusLeft - dx * dx));
  }
  if (x > s.width - s.radiusRight && s.radiusRight > 0) {
    const dx = x - (s.width - s.radiusRight);
    return s.y + s.radiusRight - Math.sqrt(Math.max(0, s.radiusRight * s.radiusRight - dx * dx));
  }
  return s.y;
}

function isCardElement(el: Element): boolean {
  const tag = el.tagName;
  if (
    tag === 'BUTTON' ||
    tag === 'INPUT' ||
    tag === 'SELECT' ||
    tag === 'TEXTAREA' ||
    tag === 'LABEL' ||
    tag === 'A' ||
    tag === 'IMG' ||
    tag === 'SVG'
  ) {
    return false;
  }

  // Skip skeleton loaders and hidden/invisible elements
  if (el.classList.contains('animate-pulse')) return false;
  if (el.hasAttribute('data-no-snow')) return false;

  const style = window.getComputedStyle(el);
  if (
    style.display === 'none' ||
    style.visibility === 'hidden' ||
    parseFloat(style.opacity) < 0.1
  ) {
    return false;
  }

  // Must have a visible surface (background color, background image, or border)
  const bg = style.backgroundColor;
  const hasBg = bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent';
  const hasBgImg = style.backgroundImage && style.backgroundImage !== 'none';
  const hasBorder = parseFloat(style.borderTopWidth) >= 1 && style.borderTopStyle !== 'dashed';

  if (!hasBg && !hasBgImg && !hasBorder) return false;
  if (style.borderTopStyle === 'dashed') return false;

  // Must have rounded corners (cards/panels) or explicit data-snow-cap
  const rTL = parseFloat(style.borderTopLeftRadius) || 0;
  const rTR = parseFloat(style.borderTopRightRadius) || 0;
  if (rTL < 6 && rTR < 6 && !el.hasAttribute('data-snow-cap')) return false;

  const rect = el.getBoundingClientRect();
  if (rect.width < 130 || rect.height < 65) return false;
  // Skip full-viewport wrappers
  if (rect.width >= window.innerWidth * 0.99 && rect.height >= window.innerHeight * 0.95) {
    return false;
  }

  return true;
}

export default function SnowAccumulation() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isPlowing, setIsPlowing] = useState(false);
  const plowRef = useRef<{ active: boolean; x: number; tick: number; hitSnowman: boolean }>({
    active: false,
    x: 0,
    tick: 0,
    hitSnowman: false,
  });
  const soundRef = useRef<SoundPlayback | null>(null);

  const handleStartPlow = () => {
    if (plowRef.current.active) return;
    plowRef.current = { active: true, x: 10, tick: 0, hitSnowman: false };
    setIsPlowing(true);
    playSound(dwarfHornSound.dataUri, { volume: 0.65 })
      .then((playback) => {
        soundRef.current = playback;
      })
      .catch(() => {
        // Ignore audio playback errors
      });
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = window.devicePixelRatio || 1;
    let rafId = 0;
    let destroyed = false;

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let prefersReducedMotion = reducedMotionQuery.matches;

    // Persist snow heightmaps per element (WeakMap) + bottom surface
    const elementHeights = new WeakMap<
      Element,
      { heights: Float32Array; baseHeights: Float32Array; seed: number; bins: number }
    >();
    let bottomSurface: Surface | null = null;
    let surfaces: Surface[] = [];
    let flakes: SettlingFlake[] = [];
    const brushedParticles: BrushedParticle[] = [];
    let lastPointerX: number | null = null;
    let lastPointerY: number | null = null;

    const plowImg = new Image();
    plowImg.src = '/seasonal/bulldozer.svg';

    const resizeCanvas = () => {
      const canvasRect = canvas.getBoundingClientRect();
      width = canvasRect.width || document.documentElement.clientWidth || window.innerWidth;
      height = canvasRect.height || document.documentElement.clientHeight || window.innerHeight;
      dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const buildBottomSurface = (): Surface => {
      const bins = Math.max(8, Math.ceil(width / SAMPLE_STEP) + 1);
      const isMobile = width < 768;
      const baseLevel = isMobile ? 4.5 : 7.5;
      const variance = isMobile ? 4.5 : 8.5;
      const maxHeight = isMobile ? 15 : 26;

      if (bottomSurface && bottomSurface.heights.length === bins) {
        bottomSurface.y = height;
        bottomSurface.width = width;
        bottomSurface.maxHeight = maxHeight;
        return bottomSurface;
      }

      const baseHeights = createDriftProfile(bins, baseLevel, variance, 0.37);
      const heights = new Float32Array(baseHeights);
      return {
        id: '__bottom__',
        el: null,
        x: 0,
        y: height,
        width,
        radiusLeft: 0,
        radiusRight: 0,
        heights,
        baseHeights,
        maxHeight,
        seed: 0.37,
      };
    };

    const scanSurfaces = () => {
      const nextSurfaces: Surface[] = [];
      const candidates = document.querySelectorAll(
        '[data-snow-cap], div[class*="rounded"], div[style*="border-radius"], section[class*="rounded"], nav[class*="rounded"], form[class*="rounded"]'
      );

      const matchedElements: { el: Element; rect: DOMRect; rL: number; rR: number }[] = [];

      candidates.forEach((el) => {
        if (!isCardElement(el)) return;
        const rect = el.getBoundingClientRect();
        if (rect.right < 10 || rect.left > width - 10) return;

        const style = window.getComputedStyle(el);
        const rL = Math.min(28, parseFloat(style.borderTopLeftRadius) || 12);
        const rR = Math.min(28, parseFloat(style.borderTopRightRadius) || 12);
        matchedElements.push({ el, rect, rL, rR });
      });

      // Deduplicate cards that share nearly the exact same top edge and overlap horizontally
      const filtered: typeof matchedElements = [];
      for (const item of matchedElements) {
        const duplicateIdx = filtered.findIndex(
          (existing) =>
            Math.abs(existing.rect.top - item.rect.top) < 10 &&
            Math.max(existing.rect.left, item.rect.left) <
              Math.min(existing.rect.right, item.rect.right) - 20
        );
        if (duplicateIdx === -1) {
          filtered.push(item);
        } else {
          // Prefer the outer (wider) container
          if (item.rect.width > filtered[duplicateIdx].rect.width) {
            filtered[duplicateIdx] = item;
          }
        }
      }

      for (const { el, rect, rL, rR } of filtered) {
        const cardWidth = rect.width;
        if (cardWidth < 80) continue;

        const bins = Math.max(6, Math.ceil(cardWidth / SAMPLE_STEP) + 1);
        let stored = elementHeights.get(el);

        if (!stored || stored.bins !== bins) {
          const seed = hashString(
            `${el.className?.toString().slice(0, 40) || ''}-${Math.round(rect.width)}`
          );
          const baseHeights = createDriftProfile(bins, 2.0, 2.8, seed, cardWidth, rL, rR);
          const heights = new Float32Array(baseHeights);
          stored = { heights, baseHeights, seed, bins };
          elementHeights.set(el, stored);
        }

        nextSurfaces.push({
          id: `card-${nextSurfaces.length}`,
          el,
          x: rect.left,
          y: rect.top,
          width: cardWidth,
          radiusLeft: rL,
          radiusRight: rR,
          heights: stored.heights,
          baseHeights: stored.baseHeights,
          maxHeight: 10,
          seed: stored.seed,
        });
      }

      bottomSurface = buildBottomSurface();
      nextSurfaces.push(bottomSurface);
      surfaces = nextSurfaces;
    };

    const updateCardPositions = () => {
      const canvasRect = canvas.getBoundingClientRect();
      const currentDpr = window.devicePixelRatio || 1;
      const cw = canvasRect.width || document.documentElement.clientWidth || window.innerWidth;
      const ch = canvasRect.height || document.documentElement.clientHeight || window.innerHeight;

      if (Math.abs(cw - width) > 0.5 || Math.abs(ch - height) > 0.5 || currentDpr !== dpr) {
        resizeCanvas();
        scanSurfaces();
        return;
      }

      let needsRescan = false;
      for (const s of surfaces) {
        if (!s.el) {
          s.y = height;
          s.width = width;
          continue;
        }
        const rect = s.el.getBoundingClientRect();
        s.x = rect.left - canvasRect.left;
        s.y = rect.top - canvasRect.top;
        if (Math.abs(rect.width - s.width) > 2) {
          needsRescan = true;
        }
      }

      if (needsRescan) {
        scanSurfaces();
      }
    };

    const spawnFlake = (randomY = false): SettlingFlake => ({
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -10 - Math.random() * 40,
      vx: 0.15 + Math.random() * 0.25,
      vy: 0.75 + Math.random() * 0.95,
      radius: 1.4 + Math.random() * 2.0,
      opacity: 0.55 + Math.random() * 0.4,
      swayPhase: Math.random() * Math.PI * 2,
      swaySpeed: 0.015 + Math.random() * 0.025,
    });

    const initFlakes = () => {
      const count = width < 768 ? 16 : 28;
      flakes = Array.from({ length: count }, () => spawnFlake(true));
    };

    const addSnowBump = (surface: Surface, hitX: number, amount: number) => {
      const localX = hitX - surface.x;
      const centerIdx = Math.round(localX / SAMPLE_STEP);
      const spread = 4;

      const leftStart = surface.radiusLeft * 0.25;
      const leftFull = Math.max(leftStart + 10, surface.radiusLeft + 10);
      const rightEnd = surface.width - surface.radiusRight * 0.25;
      const rightFull = Math.min(rightEnd - 10, surface.width - surface.radiusRight - 10);

      for (let offset = -spread; offset <= spread; offset++) {
        const idx = centerIdx + offset;
        if (idx < 0 || idx >= surface.heights.length) continue;

        let edgeFactor = 1;
        if (surface.el) {
          const lx = Math.min(surface.width, idx * SAMPLE_STEP);
          if (lx <= leftStart || lx >= rightEnd) {
            edgeFactor = 0;
          } else {
            const lFactor =
              lx < leftFull
                ? Math.sin(((lx - leftStart) / (leftFull - leftStart)) * (Math.PI / 2))
                : 1;
            const rFactor =
              lx > rightFull
                ? Math.sin(((rightEnd - lx) / (rightEnd - rightFull)) * (Math.PI / 2))
                : 1;
            edgeFactor = Math.min(lFactor, rFactor);
          }
        }

        if (edgeFactor <= 0) continue;
        const falloff = Math.exp(-(offset * offset) / 4.5);
        const nextVal = surface.heights[idx] + amount * falloff * edgeFactor;
        surface.heights[idx] = Math.min(surface.maxHeight * edgeFactor + 0.4, nextVal);
      }
    };

    const drawSurfaceSnow = (s: Surface) => {
      if (s.el && (s.y < 6 || s.y > height - 4)) return;

      const pts = s.heights;
      const len = pts.length;
      if (len < 2) return;

      ctx.save();
      ctx.beginPath();

      // Trace top crest with smooth quadratic curves
      for (let i = 0; i < len; i++) {
        const localX = Math.min(s.width, i * SAMPLE_STEP);
        const px = s.x + localX;
        const py = getSurfaceBaseY(s, localX) - pts[i];
        if (i === 0) {
          ctx.moveTo(px, py);
        } else {
          const prevLocalX = Math.min(s.width, (i - 1) * SAMPLE_STEP);
          const prevX = s.x + prevLocalX;
          const prevY = getSurfaceBaseY(s, prevLocalX) - pts[i - 1];
          const midX = (prevX + px) * 0.5;
          const midY = (prevY + py) * 0.5;
          ctx.quadraticCurveTo(prevX, prevY, midX, midY);
        }
      }

      const endX = s.x + s.width;
      const endBaseY = getSurfaceBaseY(s, s.width);
      ctx.lineTo(endX, endBaseY - pts[len - 1]);

      // Trace bottom edge back along the exact card curve (or flat viewport bottom)
      for (let i = len - 1; i >= 0; i--) {
        const localX = Math.min(s.width, i * SAMPLE_STEP);
        ctx.lineTo(s.x + localX, getSurfaceBaseY(s, localX) + 0.8);
      }
      ctx.closePath();

      // Soft vertical snow gradient
      const grad = ctx.createLinearGradient(0, s.y - s.maxHeight, 0, s.y + (s.el ? 6 : 1));
      if (s.el) {
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
        grad.addColorStop(0.6, 'rgba(235, 245, 255, 0.9)');
        grad.addColorStop(1, 'rgba(210, 230, 250, 0.78)');
      } else {
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
        grad.addColorStop(0.65, 'rgba(230, 242, 255, 0.82)');
        grad.addColorStop(1, 'rgba(200, 224, 248, 0.65)');
      }

      ctx.shadowColor = 'rgba(0, 12, 30, 0.32)';
      ctx.shadowBlur = s.el ? 4 : 8;
      ctx.shadowOffsetY = 1;
      ctx.fillStyle = grad;
      ctx.fill();

      // Crisp highlight along the top ridge where snow is present
      ctx.shadowColor = 'transparent';
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < len; i++) {
        if (pts[i] <= 0.15) {
          started = false;
          continue;
        }
        const localX = Math.min(s.width, i * SAMPLE_STEP);
        const px = s.x + localX;
        const py = getSurfaceBaseY(s, localX) - pts[i];
        if (!started) {
          ctx.moveTo(px, py);
          started = true;
        } else {
          const prevLocalX = Math.min(s.width, (i - 1) * SAMPLE_STEP);
          const prevX = s.x + prevLocalX;
          const prevY = getSurfaceBaseY(s, prevLocalX) - pts[i - 1];
          const midX = (prevX + px) * 0.5;
          const midY = (prevY + py) * 0.5;
          ctx.quadraticCurveTo(prevX, prevY, midX, midY);
        }
      }
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.restore();
    };

    const renderFrame = (advanceFlakes = true) => {
      updateCardPositions();
      ctx.clearRect(0, 0, width, height);

      // Draw stuck snow on cards and bottom of page
      for (const s of surfaces) {
        drawSurfaceSnow(s);
      }

      // Draw & update settling flakes
      if (!prefersReducedMotion) {
        for (let i = 0; i < flakes.length; i++) {
          const f = flakes[i];
          if (advanceFlakes) {
            const prevY = f.y;

            f.swayPhase += f.swaySpeed;
            f.x += f.vx + Math.sin(f.swayPhase) * 0.35;
            f.y += f.vy;

            if (f.x > width + 10) f.x = -10;
            if (f.x < -10) f.x = width + 10;

            // Check collision with card tops & bottom drift
            let landed = false;
            for (const s of surfaces) {
              if (s.el && (s.y < 6 || s.y > height - 4)) continue;
              if (f.x >= s.x + s.radiusLeft * 0.25 && f.x <= s.x + s.width - s.radiusRight * 0.25) {
                const localX = f.x - s.x;
                const bin = Math.min(
                  s.heights.length - 1,
                  Math.max(0, Math.round(localX / SAMPLE_STEP))
                );
                const surfaceTop = getSurfaceBaseY(s, localX) - s.heights[bin];
                if (prevY <= surfaceTop + 4 && f.y >= surfaceTop) {
                  addSnowBump(s, f.x, f.radius * 0.48);
                  landed = true;
                  break;
                }
              }
            }

            if (landed || f.y > height + 8) {
              flakes[i] = spawnFlake(false);
              continue;
            }
          }

          // Draw flake
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${f.opacity})`;
          ctx.fill();
        }

        // Draw & update brushed snow puff particles
        for (let i = brushedParticles.length - 1; i >= 0; i--) {
          const p = brushedParticles[i];
          if (advanceFlakes) {
            p.x += p.vx;
            p.y += p.vy;
            p.vx *= 0.96;
            p.vy += 0.065; // gentle gravity
            p.life += 1;
          }

          if (p.life >= p.maxLife) {
            brushedParticles.splice(i, 1);
            continue;
          }

          const alpha = (1 - p.life / p.maxLife) * 0.9;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius * (1 - (p.life / p.maxLife) * 0.35), 0, Math.PI * 2);
          ctx.fillStyle = `rgba(240, 248, 255, ${alpha})`;
          ctx.fill();
        }

        // Snowplow bulldozer driving across the bottom to clear snow
        if (plowRef.current.active) {
          const plowW = width < 768 ? 82 : 108;
          const plowH = Math.round(plowW * (355 / 564));
          const speed = width < 768 ? 3.2 : 4.6;

          if (advanceFlakes) {
            plowRef.current.x += speed;
            plowRef.current.tick += 1;

            if (bottomSurface) {
              const bladeX = plowRef.current.x + plowW * 0.93;

              // Detect impact with the snowman sitting on the bottom right
              const snowmanHitX = width - (width >= 1024 ? 135 : width >= 768 ? 115 : 80);
              if (!plowRef.current.hitSnowman && bladeX >= snowmanHitX) {
                plowRef.current.hitSnowman = true;
                window.dispatchEvent(new Event(SNOWMAN_HIT_EVENT));
                for (let k = 0; k < 18 && brushedParticles.length < 200; k++) {
                  brushedParticles.push({
                    x: snowmanHitX + (Math.random() - 0.5) * 24,
                    y: height - 20 - Math.random() * 40,
                    vx: 1.5 + Math.random() * 4.5,
                    vy: -2.0 - Math.random() * 4.0,
                    radius: 1.8 + Math.random() * 2.8,
                    life: 0,
                    maxLife: 32 + Math.random() * 20,
                  });
                }
              }

              const startIdx = Math.max(0, Math.floor((bladeX - 24) / SAMPLE_STEP));
              const endIdx = Math.min(
                bottomSurface.heights.length - 1,
                Math.ceil((bladeX + 8) / SAMPLE_STEP)
              );

              let cleared = 0;
              for (let idx = startIdx; idx <= endIdx; idx++) {
                const cur = bottomSurface.heights[idx];
                if (cur > 0.1) {
                  cleared += cur;
                  bottomSurface.heights[idx] = 0;
                }
              }

              // Kick up snow spray ahead of the blade
              if (cleared > 0.5 && brushedParticles.length < 180) {
                const sprayCount = Math.min(8, Math.max(2, Math.round(cleared * 0.25)));
                for (let k = 0; k < sprayCount; k++) {
                  brushedParticles.push({
                    x: bladeX + Math.random() * 10,
                    y: height - 4 - Math.random() * 14,
                    vx: 1.6 + Math.random() * 3.4,
                    vy: -1.0 - Math.random() * 2.4,
                    radius: 1.3 + Math.random() * 2.2,
                    life: 0,
                    maxLife: 24 + Math.random() * 20,
                  });
                }
              }
            }
          }

          if (plowImg.complete && plowImg.naturalWidth > 0) {
            const rumble = Math.sin(plowRef.current.tick * 0.45) * 1.1;
            ctx.save();
            ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
            ctx.shadowBlur = 10;
            ctx.shadowOffsetY = 3;
            ctx.drawImage(
              plowImg,
              plowRef.current.x,
              height - plowH + rumble,
              plowW,
              plowH
            );
            ctx.restore();
          }

          if (plowRef.current.x > width + 24) {
            plowRef.current.active = false;
            setIsPlowing(false);
          }
        }
      }
    };

    const loop = () => {
      if (destroyed) return;
      if (!document.hidden) {
        renderFrame();
      }
      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(loop);
      }
    };

    // Debounced rescan for DOM changes (route navigation, tabs, modals)
    let rescanTimer: ReturnType<typeof setTimeout> | null = null;
    const scheduleRescan = (delay = 150) => {
      if (rescanTimer) clearTimeout(rescanTimer);
      rescanTimer = setTimeout(() => {
        if (!destroyed) {
          scanSurfaces();
          if (prefersReducedMotion) renderFrame();
        }
      }, delay);
    };

    const brushSnowAt = (px: number, py: number, vx: number, vy: number) => {
      const speed = Math.hypot(vx, vy);
      if (speed < 0.5) return;

      const brushStrength = Math.min(1, 0.35 + Math.abs(vx) * 0.045 + speed * 0.02);
      const spreadBins = 4; // ~24px radius

      for (const s of surfaces) {
        if (s.el && (s.y < 6 || s.y > height - 4)) continue;
        if (px < s.x - 14 || px > s.x + s.width + 14) continue;

        const localX = Math.max(0, Math.min(s.width, px - s.x));
        const baseY = getSurfaceBaseY(s, localX);

        // Hit zone: hovering over the snow ridge / top border of the card or bottom drift
        if (py < baseY - s.maxHeight - 16 || py > baseY + 14) continue;

        const centerIdx = Math.round(localX / SAMPLE_STEP);
        let removedTotal = 0;

        for (let offset = -spreadBins; offset <= spreadBins; offset++) {
          const idx = centerIdx + offset;
          if (idx < 0 || idx >= s.heights.length) continue;

          const current = s.heights[idx];
          if (current <= 0.05) continue;

          const falloff = Math.exp(-(offset * offset) / 5.0);
          const wipe = Math.min(current, current * brushStrength * falloff * 0.85 + 0.6 * falloff);
          s.heights[idx] = Math.max(0, current - wipe);
          removedTotal += wipe;
        }

        // Spawn natural snow puff particles scattering in the swipe direction
        if (removedTotal > 0.6 && brushedParticles.length < 150) {
          const puffCount = Math.min(6, Math.max(2, Math.round(removedTotal * 0.45)));
          const dirX = Math.max(-5, Math.min(5, vx * 0.22));
          const dirY = Math.max(-3.2, Math.min(0.5, vy * 0.12 - 0.8));

          for (let p = 0; p < puffCount; p++) {
            brushedParticles.push({
              x: px + (Math.random() - 0.5) * 18,
              y: baseY - Math.random() * Math.min(8, s.maxHeight),
              vx: dirX + (Math.random() - 0.5) * 2.2,
              vy: dirY - Math.random() * 1.4,
              radius: 1.1 + Math.random() * 2.0,
              life: 0,
              maxLife: 24 + Math.random() * 22,
            });
          }
        }
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      const px = e.clientX;
      const py = e.clientY;
      if (lastPointerX !== null && lastPointerY !== null) {
        const vx = px - lastPointerX;
        const vy = py - lastPointerY;
        brushSnowAt(px, py, vx, vy);
      }
      lastPointerX = px;
      lastPointerY = py;
    };

    const handleScroll = () => {
      renderFrame(false);
    };

    const handleResize = () => {
      resizeCanvas();
      scanSurfaces();
      if (prefersReducedMotion) renderFrame();
    };

    const handleMotionChange = (e: MediaQueryListEvent) => {
      prefersReducedMotion = e.matches;
      cancelAnimationFrame(rafId);
      if (prefersReducedMotion) {
        renderFrame();
      } else {
        rafId = requestAnimationFrame(loop);
      }
    };

    // Initial setup
    resizeCanvas();
    initFlakes();
    // Wait briefly for initial client hydration/layout
    const initTimer = setTimeout(() => {
      if (destroyed) return;
      scanSurfaces();
      renderFrame();
      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(loop);
      }
    }, 120);

    const observer = new MutationObserver(() => {
      scheduleRescan(180);
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    const canvasResizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            handleResize();
          })
        : null;
    canvasResizeObserver?.observe(canvas);

    window.addEventListener('scroll', handleScroll, { capture: true, passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('resize', handleResize);
    reducedMotionQuery.addEventListener('change', handleMotionChange);

    return () => {
      destroyed = true;
      soundRef.current?.stop();
      clearTimeout(initTimer);
      if (rescanTimer) clearTimeout(rescanTimer);
      cancelAnimationFrame(rafId);
      observer.disconnect();
      canvasResizeObserver?.disconnect();
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('resize', handleResize);
      reducedMotionQuery.removeEventListener('change', handleMotionChange);
    };
  }, []);

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 w-full h-full pointer-events-none"
        style={{
          position: 'fixed',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          zIndex: 9998,
        }}
      />
      {!isPlowing && (
        <button
          type="button"
          onClick={handleStartPlow}
          title="Clear bottom snow"
          aria-label="Clear bottom snow"
          className="fixed bottom-14 md:bottom-0 left-2 sm:left-4 w-20 sm:w-24 md:w-[108px] cursor-pointer hover:scale-105 active:scale-95 transition-all duration-200 select-none drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)] focus:outline-none"
          style={{ zIndex: 9998 }}
        >
          <img
            src="/seasonal/bulldozer.svg"
            alt="Snowplow"
            draggable={false}
            className="w-full h-auto block"
          />
        </button>
      )}
    </>
  );
}
