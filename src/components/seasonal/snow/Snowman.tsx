'use client';

import { useEffect, useRef, useState } from 'react';
import { SNOWMAN_HIT_EVENT } from '@/lib/seasonal-theme';

type SnowmanPhase = 'idle' | 'thrown' | 'hidden' | 'respawning';

export default function Snowman() {
  const [phase, setPhase] = useState<SnowmanPhase>('idle');
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    const clearTimers = () => {
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
    };

    const handleHit = () => {
      clearTimers();
      setPhase('thrown');

      const t1 = setTimeout(() => {
        setPhase('hidden');
      }, 900);

      const t2 = setTimeout(() => {
        setPhase('respawning');
      }, 3100);

      const t3 = setTimeout(() => {
        setPhase('idle');
      }, 3700);

      timersRef.current.push(t1, t2, t3);
    };

    window.addEventListener(SNOWMAN_HIT_EVENT, handleHit);
    return () => {
      clearTimers();
      window.removeEventListener(SNOWMAN_HIT_EVENT, handleHit);
    };
  }, []);

  if (phase === 'hidden') return null;

  const phaseClass =
    phase === 'thrown'
      ? 'snowman-thrown'
      : phase === 'respawning'
        ? 'snowman-respawn'
        : '';

  return (
    <div
      aria-hidden="true"
      className={`fixed bottom-14 md:bottom-0 right-1 sm:right-4 w-24 h-24 sm:w-32 sm:h-32 md:w-36 md:h-36 lg:w-40 lg:h-40 pointer-events-none select-none drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)] ${phaseClass}`}
      style={{ zIndex: 9998 }}
    >
      <style>{`
        @keyframes snowman-sway {
          0%, 100% { transform: rotate(-1.2deg); }
          50% { transform: rotate(1.4deg); }
        }
        @keyframes snowman-wave {
          0%, 55%, 100% { transform: rotate(0deg); }
          63% { transform: rotate(-13deg); }
          71% { transform: rotate(7deg); }
          79% { transform: rotate(-11deg); }
          87% { transform: rotate(4deg); }
        }
        @keyframes snowman-scarf {
          0%, 100% { transform: rotate(-1.5deg); }
          50% { transform: rotate(2.5deg); }
        }
        @keyframes snowman-blink {
          0%, 92%, 96%, 100% { transform: scaleY(1); }
          94% { transform: scaleY(0.1); }
        }
        @keyframes snowman-launch {
          0% {
            transform: translate(0, 0) rotate(0deg) scale(1);
            opacity: 1;
          }
          25% {
            transform: translate(70px, -170px) rotate(160deg) scale(1.02);
            opacity: 1;
          }
          100% {
            transform: translate(260px, -440px) rotate(540deg) scale(0.35);
            opacity: 0;
          }
        }
        @keyframes snowman-pop-in {
          0% {
            transform: translateY(44px) scale(0.35);
            opacity: 0;
          }
          65% {
            transform: translateY(-10px) scale(1.07);
            opacity: 1;
          }
          85% {
            transform: translateY(3px) scale(0.97);
            opacity: 1;
          }
          100% {
            transform: translateY(0) scale(1);
            opacity: 1;
          }
        }
        .snowman-thrown {
          animation: snowman-launch 0.88s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .snowman-respawn {
          animation: snowman-pop-in 0.55s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
        }
        .snowman-body-sway {
          transform-origin: 510px 920px;
          animation: snowman-sway 4.8s ease-in-out infinite;
        }
        .snowman-right-arm {
          transform-origin: 630px 530px;
          animation: snowman-wave 5.5s ease-in-out infinite;
        }
        .snowman-scarf-tail {
          transform-origin: 512px 435px;
          animation: snowman-scarf 3.6s ease-in-out infinite;
        }
        .snowman-eyes {
          transform-origin: 535px 310px;
          animation: snowman-blink 4.6s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .snowman-body-sway,
          .snowman-right-arm,
          .snowman-scarf-tail,
          .snowman-eyes,
          .snowman-thrown,
          .snowman-respawn {
            animation: none;
          }
        }
      `}</style>

      <svg
        viewBox="0 0 1024 1024"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full"
      >
        <defs>
          <radialGradient id="sm-snow" cx="0.36" cy="0.28" r="0.85">
            <stop offset="0" stopColor="#FFFFFF" />
            <stop offset="0.45" stopColor="#EEF0F3" />
            <stop offset="0.8" stopColor="#CFD3DA" />
            <stop offset="1" stopColor="#B3B8C2" />
          </radialGradient>
          <linearGradient id="sm-knit" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#EA6A55" />
            <stop offset="1" stopColor="#BC3C2E" />
          </linearGradient>
          <linearGradient id="sm-crown" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#6FC47F" />
            <stop offset="1" stopColor="#3A8F52" />
          </linearGradient>
          <radialGradient id="sm-pom" cx="0.35" cy="0.3" r="0.8">
            <stop offset="0" stopColor="#FFE9A6" />
            <stop offset="0.6" stopColor="#F3C85C" />
            <stop offset="1" stopColor="#D9A93A" />
          </radialGradient>
          <radialGradient id="sm-btn" cx="0.35" cy="0.3" r="0.85">
            <stop offset="0" stopColor="#FFE6A0" />
            <stop offset="0.6" stopColor="#F0C75E" />
            <stop offset="1" stopColor="#CFA140" />
          </radialGradient>
          <radialGradient id="sm-bead" cx="0.35" cy="0.3" r="0.8">
            <stop offset="0" stopColor="#5B5E64" />
            <stop offset="0.5" stopColor="#25272B" />
            <stop offset="1" stopColor="#0E0F11" />
          </radialGradient>
          <linearGradient id="sm-carrot" x1="0" y1="0" x2="1" y2="0.4">
            <stop offset="0" stopColor="#FDB05C" />
            <stop offset="1" stopColor="#E0732A" />
          </linearGradient>
          <linearGradient id="sm-twig" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#9C7A56" />
            <stop offset="1" stopColor="#5E4630" />
          </linearGradient>
          <linearGradient id="sm-shadeV" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.28" />
            <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity="0.30" />
          </linearGradient>
          <linearGradient id="sm-shadeEnds" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#000" stopOpacity="0.34" />
            <stop offset="0.22" stopColor="#000" stopOpacity="0" />
            <stop offset="0.78" stopColor="#000" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity="0.34" />
          </linearGradient>
          <linearGradient id="sm-shadeH" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0.2" />
            <stop offset="0.6" stopColor="#000" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity="0.24" />
          </linearGradient>
          <linearGradient id="sm-tailTop" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#000" stopOpacity="0.38" />
            <stop offset="1" stopColor="#000" stopOpacity="0" />
          </linearGradient>
          <filter id="sm-soft" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="18" />
          </filter>
          <filter id="sm-softSm" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="9" />
          </filter>
          <filter id="sm-grain" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="n" />
            <feColorMatrix
              in="n"
              type="matrix"
              values="0 0 0 0 0.45  0 0 0 0 0.43  0 0 0 0 0.4  0 0 0 0.9 -0.35"
              result="g"
            />
            <feComposite in="g" in2="SourceGraphic" operator="in" result="gi" />
            <feMerge>
              <feMergeNode in="SourceGraphic" />
              <feMergeNode in="gi" />
            </feMerge>
          </filter>
          <clipPath id="sm-clipBottom">
            <circle cx="500" cy="745" r="200" />
          </clipPath>
          <clipPath id="sm-clipMiddle">
            <circle cx="510" cy="500" r="140" />
          </clipPath>
          <clipPath id="sm-clipBand">
            <path d="M398 372 Q525 441.5 655 365 C680 375 680 415 648 425 Q525 508.5 404 430 C376 420 376 382 398 372 Z" />
          </clipPath>
          <clipPath id="sm-clipTail">
            <path d="M466 430 C464 520 470 600 462 664 L560 668 C566 600 560 520 556 430 Z" />
          </clipPath>
          <clipPath id="sm-clipArmHang">
            <rect x="-17" y="0" width="34" height="110" rx="4" />
          </clipPath>
          <clipPath id="sm-clipWrap">
            <rect x="-15" y="-26" width="30" height="52" rx="9" />
          </clipPath>
          <clipPath id="sm-clipCrown">
            <path d="M412 232 C405 130 470 92 520 92 C580 92 640 135 632 232 Z" />
          </clipPath>
        </defs>

        {/* Ground shadow */}
        <ellipse cx="520" cy="952" rx="260" ry="32" fill="#000" opacity="0.16" filter="url(#sm-soft)" />
        <ellipse cx="510" cy="946" rx="170" ry="16" fill="#000" opacity="0.18" filter="url(#sm-softSm)" />

        <g className="snowman-body-sway">
          {/* Bottom snowball */}
          <circle cx="500" cy="745" r="200" fill="url(#sm-snow)" filter="url(#sm-grain)" />
          <g clipPath="url(#sm-clipBottom)">
            <ellipse cx="510" cy="634" rx="112" ry="24" fill="#5E6470" opacity="0.30" filter="url(#sm-softSm)" />
          </g>

          {/* Left arm + hanging scarf */}
          <g stroke="url(#sm-twig)" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M400 548 C330 520 260 480 190 430" strokeWidth="13" />
            <path d="M296 492 C278 462 262 448 238 428" strokeWidth="8" />
            <path d="M226 466 C204 470 186 478 168 490" strokeWidth="7" />
          </g>

          {/* Right waving arm */}
          <g className="snowman-right-arm" stroke="url(#sm-twig)" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M630 530 C700 510 770 470 840 410" strokeWidth="13" />
            <path d="M760 462 C770 430 782 412 806 392" strokeWidth="8" />
            <path d="M796 440 C826 446 846 458 862 474" strokeWidth="7" />
          </g>

          {/* Scarf end hanging from left arm */}
          <g transform="translate(334 516) rotate(-5)">
            <ellipse cx="6" cy="60" rx="22" ry="48" fill="#000" opacity="0.12" filter="url(#sm-softSm)" />
            <g clipPath="url(#sm-clipArmHang)" filter="url(#sm-grain)">
              <rect x="-17" y="0" width="34" height="22" fill="#D9533F" />
              <rect x="-17" y="22" width="34" height="7" fill="#3A2D28" />
              <rect x="-17" y="29" width="34" height="22" fill="#46A55E" />
              <rect x="-17" y="51" width="34" height="7" fill="#3A2D28" />
              <rect x="-17" y="58" width="34" height="22" fill="#D9533F" />
              <rect x="-17" y="80" width="34" height="7" fill="#3A2D28" />
              <rect x="-17" y="87" width="34" height="22" fill="#46A55E" />
              <rect x="-17" y="109" width="34" height="7" fill="#3A2D28" />
              <rect x="-17" y="0" width="34" height="110" fill="url(#sm-shadeH)" />
            </g>
            <path d="M-13 108 C-13 118 -12 124 -13 132" stroke="#D9533F" strokeWidth="5.5" strokeLinecap="round" fill="none" />
            <path d="M-4 108 C-4 118 -3 124 -4 132" stroke="#46A55E" strokeWidth="5.5" strokeLinecap="round" fill="none" />
            <path d="M5 108 C5 118 6 124 5 132" stroke="#D9533F" strokeWidth="5.5" strokeLinecap="round" fill="none" />
            <path d="M14 108 C14 118 15 124 14 132" stroke="#46A55E" strokeWidth="5.5" strokeLinecap="round" fill="none" />
          </g>

          {/* Middle snowball */}
          <circle cx="510" cy="500" r="140" fill="url(#sm-snow)" filter="url(#sm-grain)" />
          <g clipPath="url(#sm-clipMiddle)">
            <ellipse cx="520" cy="388" rx="130" ry="30" fill="#5E6470" opacity="0.32" filter="url(#sm-softSm)" />
          </g>

          {/* Head */}
          <circle cx="530" cy="300" r="118" fill="url(#sm-snow)" filter="url(#sm-grain)" />

          {/* Scarf tail */}
          <g className="snowman-scarf-tail">
            <ellipse cx="520" cy="666" rx="64" ry="14" fill="#000" opacity="0.16" filter="url(#sm-softSm)" />
            <ellipse cx="572" cy="540" rx="14" ry="80" fill="#000" opacity="0.10" filter="url(#sm-softSm)" />
            <g clipPath="url(#sm-clipTail)" filter="url(#sm-grain)">
              <rect x="460" y="430" width="104" height="36" fill="#46A55E" />
              <rect x="460" y="466" width="104" height="9" fill="#3A2D28" />
              <rect x="460" y="475" width="104" height="36" fill="#D9533F" />
              <rect x="460" y="511" width="104" height="9" fill="#3A2D28" />
              <rect x="460" y="520" width="104" height="36" fill="#46A55E" />
              <rect x="460" y="556" width="104" height="9" fill="#3A2D28" />
              <rect x="460" y="565" width="104" height="36" fill="#D9533F" />
              <rect x="460" y="601" width="104" height="9" fill="#3A2D28" />
              <rect x="460" y="610" width="104" height="36" fill="#46A55E" />
              <rect x="460" y="646" width="104" height="9" fill="#3A2D28" />
              <rect x="460" y="655" width="104" height="36" fill="#D9533F" />
              <rect x="458" y="430" width="110" height="240" fill="url(#sm-shadeH)" />
              <rect x="458" y="440" width="110" height="50" fill="url(#sm-tailTop)" />
            </g>
            <path d="M488 480 C486 540 490 600 486 656" stroke="#fff" strokeWidth="3" opacity="0.2" fill="none" strokeLinecap="round" />
            <path d="M470 664 C469 676 471 684 470 694" stroke="#46A55E" strokeWidth="6" strokeLinecap="round" fill="none" />
            <path d="M484 664 C483 676 485 684 484 694" stroke="#D9533F" strokeWidth="6" strokeLinecap="round" fill="none" />
            <path d="M498 664 C497 676 499 684 498 694" stroke="#46A55E" strokeWidth="6" strokeLinecap="round" fill="none" />
            <path d="M512 664 C511 676 513 684 512 694" stroke="#D9533F" strokeWidth="6" strokeLinecap="round" fill="none" />
            <path d="M526 664 C525 676 527 684 526 694" stroke="#46A55E" strokeWidth="6" strokeLinecap="round" fill="none" />
            <path d="M540 664 C539 676 541 684 540 694" stroke="#D9533F" strokeWidth="6" strokeLinecap="round" fill="none" />
            <path d="M554 664 C553 676 555 684 554 694" stroke="#46A55E" strokeWidth="6" strokeLinecap="round" fill="none" />
          </g>

          {/* Scarf band */}
          <g>
            <path d="M410 440 Q525 520 640 436 L640 470 Q525 560 410 474 Z" fill="#000" opacity="0.18" filter="url(#sm-softSm)" />
            <g clipPath="url(#sm-clipBand)" filter="url(#sm-grain)">
              <polygon points="372.6,356.6 400.5,373.4 406.4,431.6 379.8,412.7" fill="#46A55E" />
              <polygon points="400.5,373.4 407.7,377.1 413.2,435.7 406.4,431.6" fill="#3A2D28" />
              <polygon points="407.7,377.1 435.7,389.4 439.9,449.7 413.2,435.7" fill="#D9533F" />
              <polygon points="435.7,389.4 442.8,391.9 446.7,452.6 439.9,449.7" fill="#3A2D28" />
              <polygon points="442.8,391.9 470.9,399.8 473.4,461.7 446.7,452.6" fill="#46A55E" />
              <polygon points="470.9,399.8 478.1,401.3 480.2,463.3 473.4,461.7" fill="#3A2D28" />
              <polygon points="478.1,401.3 506.2,404.7 507.0,467.4 480.2,463.3" fill="#D9533F" />
              <polygon points="506.2,404.7 513.4,405.0 513.8,467.9 507.0,467.4" fill="#3A2D28" />
              <polygon points="513.4,405.0 541.7,404.0 540.6,467.1 513.8,467.9" fill="#46A55E" />
              <polygon points="541.7,404.0 548.9,403.2 547.5,466.2 540.6,467.1" fill="#3A2D28" />
              <polygon points="548.9,403.2 577.3,397.8 574.4,460.5 547.5,466.2" fill="#D9533F" />
              <polygon points="577.3,397.8 584.5,395.8 581.2,458.4 574.4,460.5" fill="#3A2D28" />
              <polygon points="584.5,395.8 613.0,386.0 608.2,447.8 581.2,458.4" fill="#46A55E" />
              <polygon points="613.0,386.0 620.2,382.9 615.1,444.5 608.2,447.8" fill="#3A2D28" />
              <polygon points="620.2,382.9 648.8,368.6 642.1,428.9 615.1,444.5" fill="#D9533F" />
              <polygon points="648.8,368.6 656.0,364.4 649.0,424.3 642.1,428.9" fill="#3A2D28" />
              <polygon points="656.0,364.4 684.7,345.7 676.1,403.9 649.0,424.3" fill="#46A55E" />
              <rect x="360" y="340" width="340" height="230" fill="url(#sm-shadeV)" />
              <rect x="360" y="340" width="340" height="230" fill="url(#sm-shadeEnds)" />
            </g>
            <path d="M410 384 Q525 452 645 376" stroke="#fff" strokeWidth="3" opacity="0.28" fill="none" strokeLinecap="round" />
          </g>

          {/* Wrap on left arm */}
          <g transform="translate(332 508) rotate(29)">
            <g clipPath="url(#sm-clipWrap)" filter="url(#sm-grain)">
              <rect x="-15" y="-26" width="30" height="52" fill="#D9533F" />
              <rect x="-15" y="-26" width="10" height="52" fill="#D9533F" />
              <rect x="-5" y="-26" width="4" height="52" fill="#3A2D28" />
              <rect x="-1" y="-26" width="12" height="52" fill="#46A55E" />
              <rect x="11" y="-26" width="4" height="52" fill="#3A2D28" />
              <rect x="-15" y="-26" width="30" height="52" fill="url(#sm-shadeH)" />
            </g>
          </g>

          {/* Face */}
          <g>
            <g className="snowman-eyes">
              <ellipse cx="496" cy="312" rx="13" ry="15" fill="url(#sm-bead)" />
              <ellipse cx="574" cy="308" rx="13" ry="15" fill="url(#sm-bead)" />
              <ellipse cx="491" cy="306" rx="4" ry="5" fill="#fff" opacity="0.5" />
              <ellipse cx="569" cy="302" rx="4" ry="5" fill="#fff" opacity="0.5" />
            </g>
            <path d="M540 322 C580 318 625 320 670 324 C628 346 580 352 542 344 C532 336 532 328 540 322 Z" fill="url(#sm-carrot)" />
            <path d="M548 327 C582 325 620 327 652 328" stroke="#fff" strokeWidth="3" opacity="0.35" fill="none" strokeLinecap="round" />
            <path d="M560 336 C590 338 616 336 640 332" stroke="#B3561C" strokeWidth="2" opacity="0.5" fill="none" strokeLinecap="round" />
            <path d="M492 360 Q530 388 585 364" stroke="#3A3633" strokeWidth="5" strokeLinecap="round" fill="none" />
          </g>

          {/* Buttons */}
          <ellipse cx="598" cy="546" rx="22" ry="20" fill="#000" opacity="0.16" filter="url(#sm-softSm)" />
          <circle cx="594" cy="540" r="21" fill="url(#sm-btn)" />
          <circle cx="594" cy="540" r="15" fill="none" stroke="#fff" strokeWidth="2" opacity="0.4" />
          <circle cx="588" cy="540" r="3.6" fill="#6A4F1E" />
          <circle cx="600" cy="540" r="3.6" fill="#6A4F1E" />

          <ellipse cx="602" cy="612" rx="22" ry="20" fill="#000" opacity="0.16" filter="url(#sm-softSm)" />
          <circle cx="598" cy="606" r="21" fill="url(#sm-btn)" />
          <circle cx="598" cy="606" r="15" fill="none" stroke="#fff" strokeWidth="2" opacity="0.4" />
          <circle cx="592" cy="606" r="3.6" fill="#6A4F1E" />
          <circle cx="604" cy="606" r="3.6" fill="#6A4F1E" />

          <ellipse cx="590" cy="722" rx="22" ry="20" fill="#000" opacity="0.16" filter="url(#sm-softSm)" />
          <circle cx="586" cy="716" r="21" fill="url(#sm-btn)" />
          <circle cx="586" cy="716" r="15" fill="none" stroke="#fff" strokeWidth="2" opacity="0.4" />
          <circle cx="580" cy="716" r="3.6" fill="#6A4F1E" />
          <circle cx="592" cy="716" r="3.6" fill="#6A4F1E" />

          <ellipse cx="582" cy="832" rx="22" ry="20" fill="#000" opacity="0.16" filter="url(#sm-softSm)" />
          <circle cx="578" cy="826" r="21" fill="url(#sm-btn)" />
          <circle cx="578" cy="826" r="15" fill="none" stroke="#fff" strokeWidth="2" opacity="0.4" />
          <circle cx="572" cy="826" r="3.6" fill="#6A4F1E" />
          <circle cx="584" cy="826" r="3.6" fill="#6A4F1E" />

          {/* Beanie */}
          <g transform="rotate(-14 520 240)">
            <ellipse cx="524" cy="262" rx="125" ry="22" fill="#000" opacity="0.18" filter="url(#sm-softSm)" />
            <g clipPath="url(#sm-clipCrown)" filter="url(#sm-grain)">
              <path d="M412 232 C405 130 470 92 520 92 C580 92 640 135 632 232 Z" fill="url(#sm-crown)" />
              <path
                d="M380 154 L410 182 L440 154 L470 182 L500 154 L530 182 L560 154 L590 182 L620 154 L650 182"
                stroke="#F3C85C"
                strokeWidth="13"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              <path
                d="M380 202 L410 222 L440 202 L470 222 L500 202 L530 222 L560 202 L590 222 L620 202 L650 222"
                stroke="#F3C85C"
                strokeWidth="8"
                strokeLinejoin="round"
                strokeLinecap="round"
                opacity="0.95"
              />
              <rect x="400" y="80" width="250" height="160" fill="url(#sm-shadeH)" />
            </g>
            <g filter="url(#sm-grain)">
              <rect x="400" y="205" width="240" height="72" rx="30" fill="url(#sm-knit)" />
            </g>
            <path d="M424 208 C422 230 422 250 424 272" stroke="#8E2E22" strokeWidth="3" opacity="0.30" fill="none" strokeLinecap="round" />
            <path d="M444 208 C442 230 442 250 444 272" stroke="#8E2E22" strokeWidth="3" opacity="0.30" fill="none" strokeLinecap="round" />
            <path d="M464 208 C462 230 462 250 464 272" stroke="#8E2E22" strokeWidth="3" opacity="0.30" fill="none" strokeLinecap="round" />
            <path d="M484 208 C482 230 482 250 484 272" stroke="#8E2E22" strokeWidth="3" opacity="0.30" fill="none" strokeLinecap="round" />
            <path d="M504 208 C502 230 502 250 504 272" stroke="#8E2E22" strokeWidth="3" opacity="0.30" fill="none" strokeLinecap="round" />
            <path d="M524 208 C522 230 522 250 524 272" stroke="#8E2E22" strokeWidth="3" opacity="0.30" fill="none" strokeLinecap="round" />
            <path d="M544 208 C542 230 542 250 544 272" stroke="#8E2E22" strokeWidth="3" opacity="0.30" fill="none" strokeLinecap="round" />
            <path d="M564 208 C562 230 562 250 564 272" stroke="#8E2E22" strokeWidth="3" opacity="0.30" fill="none" strokeLinecap="round" />
            <path d="M584 208 C582 230 582 250 584 272" stroke="#8E2E22" strokeWidth="3" opacity="0.30" fill="none" strokeLinecap="round" />
            <path d="M604 208 C602 230 602 250 604 272" stroke="#8E2E22" strokeWidth="3" opacity="0.30" fill="none" strokeLinecap="round" />
            <path d="M624 208 C622 230 622 250 624 272" stroke="#8E2E22" strokeWidth="3" opacity="0.30" fill="none" strokeLinecap="round" />
            <path d="M424 222 C470 208 570 208 616 222" stroke="#fff" strokeWidth="4" opacity="0.3" fill="none" strokeLinecap="round" />
            <g filter="url(#sm-grain)">
              <circle cx="556.2" cy="80.1" r="6.7" fill="url(#sm-pom)" />
              <circle cx="556.2" cy="89.2" r="6.1" fill="url(#sm-pom)" />
              <circle cx="551.3" cy="98.2" r="6.5" fill="url(#sm-pom)" />
              <circle cx="546.9" cy="106.0" r="6.9" fill="url(#sm-pom)" />
              <circle cx="542.0" cy="110.4" r="7.3" fill="url(#sm-pom)" />
              <circle cx="532.1" cy="115.0" r="7.7" fill="url(#sm-pom)" />
              <circle cx="524.5" cy="117.5" r="7.3" fill="url(#sm-pom)" />
              <circle cx="514.2" cy="117.5" r="7.2" fill="url(#sm-pom)" />
              <circle cx="506.3" cy="113.2" r="7.7" fill="url(#sm-pom)" />
              <circle cx="498.9" cy="111.1" r="7.8" fill="url(#sm-pom)" />
              <circle cx="492.9" cy="105.8" r="6.8" fill="url(#sm-pom)" />
              <circle cx="488.1" cy="97.0" r="7.9" fill="url(#sm-pom)" />
              <circle cx="485.2" cy="87.6" r="6.3" fill="url(#sm-pom)" />
              <circle cx="482.2" cy="81.4" r="6.9" fill="url(#sm-pom)" />
              <circle cx="484.5" cy="70.5" r="7.0" fill="url(#sm-pom)" />
              <circle cx="486.9" cy="62.4" r="7.2" fill="url(#sm-pom)" />
              <circle cx="492.6" cy="56.7" r="7.4" fill="url(#sm-pom)" />
              <circle cx="500.3" cy="50.6" r="8.0" fill="url(#sm-pom)" />
              <circle cx="507.4" cy="44.4" r="7.7" fill="url(#sm-pom)" />
              <circle cx="516.9" cy="44.5" r="7.1" fill="url(#sm-pom)" />
              <circle cx="525.1" cy="42.4" r="7.7" fill="url(#sm-pom)" />
              <circle cx="533.3" cy="44.8" r="6.1" fill="url(#sm-pom)" />
              <circle cx="542.1" cy="51.0" r="6.2" fill="url(#sm-pom)" />
              <circle cx="548.6" cy="55.2" r="6.3" fill="url(#sm-pom)" />
              <circle cx="552.1" cy="63.6" r="7.7" fill="url(#sm-pom)" />
              <circle cx="554.6" cy="71.5" r="6.1" fill="url(#sm-pom)" />
              <circle cx="520" cy="80" r="38" fill="url(#sm-pom)" />
            </g>
            <ellipse cx="508" cy="66" rx="12" ry="8" fill="#fff" opacity="0.4" />
          </g>
        </g>
      </svg>
    </div>
  );
}
