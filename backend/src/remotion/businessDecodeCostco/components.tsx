/**
 * Business Decode — Video 03: Costco Documentary
 * Reusable React + TypeScript Remotion-compatible 2D Documentary Component Library.
 * Deterministic frame-based animation architecture (1920x1080 @ 30fps, 18,000 frames).
 */

import React from 'react';

export interface FrameMotionContext {
  frame: number;
  fps: number;
  width: number;
  height: number;
  durationInFrames: number;
}

export function clamp(value: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, value));
}

export function interpolateRange(
  frame: number,
  inputRange: [number, number],
  outputRange: [number, number]
): number {
  const [inMin, inMax] = inputRange;
  const [outMin, outMax] = outputRange;
  if (inMax === inMin) return outMax;
  const t = clamp((frame - inMin) / (inMax - inMin), 0, 1);
  return outMin + t * (outMax - outMin);
}

export function easeOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

export function easeOutBack(t: number, overshoot = 1.70158): number {
  const c = clamp(t, 0, 1) - 1;
  return 1 + (overshoot + 1) * Math.pow(c, 3) + overshoot * Math.pow(c, 2);
}

export const COSTCO_PALETTE = {
  costcoRed: '#E31837',
  costcoBlue: '#005DAA',
  navyInk: '#13243B',
  slateText: '#334155',
  creamPaper: '#FBF8F1',
  skyOffice: '#F4F8FB',
  mintFinance: '#F0FDF4',
  blueprintBg: '#EFF6FF',
  amberGold: '#F59E0B',
  emeraldGreen: '#10B981',
  coralAlert: '#EF4444',
  darkRevealBg: '#0B1526',
  stickyYellow: '#FEF08A',
  stickyMint: '#BBF7D0',
  stickyCoral: '#FECACA',
} as const;

export type CharacterRole =
  | 'shopper'
  | 'family'
  | 'cashier'
  | 'employee'
  | 'driver'
  | 'analyst'
  | 'founder'
  | 'manager';

export type CharacterPose = 'standing' | 'pointing' | 'walking' | 'presenting' | 'holding_card';

export interface CharacterRigProps {
  x: number;
  y: number;
  frame: number;
  role: CharacterRole;
  pose?: CharacterPose;
  scale?: number;
  flip?: boolean;
  speaking?: boolean;
  label?: string;
}

const ROLE_COLORS: Record<CharacterRole, { suit: string; accent: string; hair: string }> = {
  shopper: { suit: '#2563EB', accent: '#F59E0B', hair: '#1E293B' },
  family: { suit: '#0D9488', accent: '#F43F5E', hair: '#3B2F2F' },
  cashier: { suit: '#E31837', accent: '#FFFFFF', hair: '#1E293B' },
  employee: { suit: '#005DAA', accent: '#E31837', hair: '#334155' },
  driver: { suit: '#1D4ED8', accent: '#F59E0B', hair: '#0F172A' },
  analyst: { suit: '#13243B', accent: '#10B981', hair: '#1E293B' },
  founder: { suit: '#1E3A5F', accent: '#E31837', hair: '#475569' },
  manager: { suit: '#0F172A', accent: '#005DAA', hair: '#1E293B' },
};

export const CharacterRig: React.FC<CharacterRigProps> = ({
  x,
  y,
  frame,
  role,
  pose = 'standing',
  scale = 1,
  flip = false,
  speaking = false,
  label,
}) => {
  const colors = ROLE_COLORS[role];
  const breatheY = Math.sin(frame * 0.08) * 3;
  const blink = frame % 95 < 4 ? 0.12 : 1;
  const mouthScale = speaking ? 1 + Math.abs(Math.sin(frame * 0.45)) * 1.4 : 1;
  const rightArmAngle =
    pose === 'pointing'
      ? -68 + Math.sin(frame * 0.12) * 8
      : pose === 'holding_card'
        ? -48
        : pose === 'presenting'
          ? -54 + Math.sin(frame * 0.1) * 10
          : 14 + Math.sin(frame * 0.08) * 5;
  const walkSwing = pose === 'walking' ? Math.sin(frame * 0.25) * 14 : 0;
  const sx = flip ? -scale : scale;

  return (
    <g transform={`translate(${x}, ${y})`}>
      <g transform={`scale(${sx}, ${scale})`}>
        <ellipse cx="0" cy="4" rx="46" ry="9" fill="rgba(19,36,59,0.14)" />
        <g transform={`rotate(${walkSwing} -14 -110)`}>
          <path d="M-24 -112 L-21 -6 L-4 -6 L-2 -112 Z" fill="#1E293B" />
        </g>
        <g transform={`rotate(${-walkSwing} 14 -110)`}>
          <path d="M2 -112 L4 -6 L21 -6 L24 -112 Z" fill="#1E293B" />
        </g>
        <g transform={`translate(0, ${breatheY})`}>
          <g transform={`translate(-38, -202) rotate(${16 - walkSwing * 0.6})`}>
            <rect x="-10" y="0" width="20" height="78" rx="9" fill={colors.suit} />
            <circle cx="0" cy="82" r="10" fill="#F4C7A1" />
          </g>
          <path d="M-40 -210 C-42 -218, 42 -218, 40 -210 L32 -110 L-32 -110 Z" fill={colors.suit} />
          <polygon points="-14,-214 14,-214 0,-162" fill="#FFFFFF" />
          <polygon points="-5,-204 5,-204 7,-152 0,-140 -7,-152" fill={colors.accent} />
          <g transform={`translate(38, -202) rotate(${rightArmAngle})`}>
            <rect x="-10" y="0" width="20" height="78" rx="9" fill={colors.suit} />
            <circle cx="0" cy="82" r="10" fill="#F4C7A1" />
          </g>
          <rect x="-10" y="-238" width="20" height="28" rx="6" fill="#F4C7A1" />
          <ellipse cx="0" cy="-262" rx="28" ry="33" fill="#F4C7A1" />
          <path d="M-28 -266 C-30 -304, 30 -304, 28 -266 C18 -285, -16 -287, -28 -266 Z" fill={colors.hair} />
          <ellipse cx="-9" cy="-262" rx="3.2" ry={4.1 * blink} fill="#0F172A" />
          <ellipse cx="9" cy="-262" rx="3.2" ry={4.1 * blink} fill="#0F172A" />
          <ellipse cx="0" cy="-244" rx="7" ry={2.8 * mouthScale} fill="#8D5A44" />
        </g>
      </g>
      {label ? (
        <g transform="translate(0, 16)">
          <rect x="-82" y="0" width="164" height="28" rx="14" fill={COSTCO_PALETTE.navyInk} />
          <text x="0" y="19" textAnchor="middle" fontSize="14" fontWeight="800" fill="#FFFFFF">
            {label}
          </text>
        </g>
      ) : null}
    </g>
  );
};

export interface BrandLogoProps {
  brand: 'costco' | 'business_decode';
  x: number;
  y: number;
  scale?: number;
  darkBg?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ brand, x, y, scale = 1, darkBg = false }) => {
  if (brand === 'costco') {
    return (
      <g transform={`translate(${x}, ${y}) scale(${scale})`}>
        <rect
          x="-220"
          y="-78"
          width="440"
          height="156"
          rx="20"
          fill={darkBg ? '#FFFFFF' : '#FFFFFF'}
          stroke="#E2E8F0"
          strokeWidth="4"
        />
        <text
          x="0"
          y="-2"
          textAnchor="middle"
          fontFamily="'Arial Black', Impact, sans-serif"
          fontStyle="italic"
          fontWeight="900"
          fontSize="74"
          letterSpacing="3"
          fill={COSTCO_PALETTE.costcoRed}
        >
          COSTCO
        </text>
        <rect x="-175" y="14" width="350" height="6" rx="3" fill={COSTCO_PALETTE.costcoBlue} />
        <rect x="-175" y="25" width="350" height="4" rx="2" fill={COSTCO_PALETTE.costcoBlue} />
        <text
          x="0"
          y="58"
          textAnchor="middle"
          fontFamily="Arial, sans-serif"
          fontWeight="900"
          fontSize="26"
          letterSpacing="11"
          fill={COSTCO_PALETTE.costcoBlue}
        >
          WHOLESALE
        </text>
      </g>
    );
  }

  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      <rect x="-240" y="-56" width="480" height="112" rx="24" fill={COSTCO_PALETTE.navyInk} />
      <rect x="-220" y="-36" width="72" height="72" rx="16" fill={COSTCO_PALETTE.costcoRed} />
      <text x="-184" y="14" textAnchor="middle" fontFamily="Impact, sans-serif" fontSize="42" fill="#FFFFFF">
        BD
      </text>
      <text
        x="40"
        y="-2"
        textAnchor="middle"
        fontFamily="Arial, sans-serif"
        fontWeight="900"
        fontSize="36"
        letterSpacing="3"
        fill="#FFFFFF"
      >
        BUSINESS DECODE
      </text>
      <text
        x="40"
        y="28"
        textAnchor="middle"
        fontFamily="Arial, sans-serif"
        fontWeight="700"
        fontSize="16"
        letterSpacing="5"
        fill={COSTCO_PALETTE.amberGold}
      >
        HOW EMPIRES ACTUALLY WORK
      </text>
    </g>
  );
};

export interface MembershipCardProps {
  x: number;
  y: number;
  tier?: 'gold' | 'executive';
  scale?: number;
  rotation?: number;
}

export const MembershipCard: React.FC<MembershipCardProps> = ({
  x,
  y,
  tier = 'gold',
  scale = 1,
  rotation = 0,
}) => {
  const isExec = tier === 'executive';
  const fill = isExec ? '#0F172A' : '#FFFFFF';
  const stroke = isExec ? '#F59E0B' : '#005DAA';
  const textCol = isExec ? '#FFFFFF' : '#13243B';

  return (
    <g transform={`translate(${x}, ${y}) rotate(${rotation}) scale(${scale})`}>
      <rect x="-175" y="-108" width="350" height="216" rx="18" fill={fill} stroke={stroke} strokeWidth="5" />
      <rect x="-175" y="-108" width="350" height="46" rx="14" fill={isExec ? '#1E293B' : '#005DAA'} />
      <text
        x="-150"
        y="-78"
        fontFamily="'Arial Black', sans-serif"
        fontStyle="italic"
        fontSize="26"
        fill={isExec ? '#F59E0B' : '#FFFFFF'}
      >
        COSTCO
      </text>
      <text x="150" y="-79" textAnchor="end" fontSize="14" fontWeight="800" fill="#E2E8F0">
        {isExec ? 'EXECUTIVE · $130/YR' : 'GOLD STAR · $65/YR'}
      </text>
      <rect x="-150" y="-42" width="76" height="92" rx="10" fill="#CBD5E1" />
      <circle cx="-112" cy="-12" r="18" fill="#64748B" />
      <path d="M-136 38 C-132 14, -92 14, -88 38 Z" fill="#475569" />
      <text x="-56" y="-14" fontSize="20" fontWeight="900" fill={textCol}>
        ANNUAL MEMBER
      </text>
      <text x="-56" y="14" fontSize="15" fontWeight="700" fill={isExec ? '#94A3B8' : '#475569'}>
        ID: 0011-890-2024
      </text>
      <rect x="-56" y="34" width="196" height="24" rx="4" fill={isExec ? '#F59E0B' : '#E31837'} />
      <text x="42" y="51" textAnchor="middle" fontSize="13" fontWeight="900" fill="#FFFFFF">
        VALID FOR WAREHOUSE ENTRY
      </text>
    </g>
  );
};

export interface StickyNoteProps {
  x: number;
  y: number;
  title: string;
  body: string;
  color?: 'yellow' | 'mint' | 'coral';
  rotation?: number;
}

export const StickyNote: React.FC<StickyNoteProps> = ({
  x,
  y,
  title,
  body,
  color = 'yellow',
  rotation = -3,
}) => {
  const bg =
    color === 'mint'
      ? COSTCO_PALETTE.stickyMint
      : color === 'coral'
        ? COSTCO_PALETTE.stickyCoral
        : COSTCO_PALETTE.stickyYellow;

  return (
    <g transform={`translate(${x}, ${y}) rotate(${rotation})`}>
      <rect x="-125" y="-82" width="250" height="164" rx="8" fill={bg} stroke="rgba(15,23,42,0.16)" strokeWidth="2" />
      <circle cx="0" cy="-64" r="9" fill={COSTCO_PALETTE.costcoRed} />
      <text x="0" y="-22" textAnchor="middle" fontSize="18" fontWeight="900" fill={COSTCO_PALETTE.navyInk}>
        {title}
      </text>
      <text x="0" y="14" textAnchor="middle" fontSize="15" fontWeight="600" fill={COSTCO_PALETTE.slateText}>
        {body}
      </text>
    </g>
  );
};

export interface WaterfallItem {
  label: string;
  amountBillions: number;
  type: 'start' | 'minus' | 'subtotal' | 'final';
}

export const FinancialWaterfall: React.FC<{
  items: WaterfallItem[];
  frame: number;
  sourceNote: string;
}> = ({ items, frame, sourceNote }) => {
  const maxVal = 260;
  return (
    <g transform="translate(180, 210)">
      <rect x="0" y="0" width="1560" height="580" rx="22" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="3" />
      {items.map((item, idx) => {
        const progress = easeOutCubic((frame - idx * 10) / 24);
        const h = Math.max(22, (Math.abs(item.amountBillions) / maxVal) * 380) * progress;
        const bx = 70 + idx * 210;
        const fill =
          item.type === 'minus'
            ? COSTCO_PALETTE.costcoRed
            : item.type === 'final'
              ? COSTCO_PALETTE.emeraldGreen
              : COSTCO_PALETTE.costcoBlue;
        return (
          <g key={item.label} transform={`translate(${bx}, 450)`}>
            <rect x="0" y={-h} width="136" height={h} rx="10" fill={fill} />
            <text x="68" y={-h - 14} textAnchor="middle" fontSize="22" fontWeight="900" fill={COSTCO_PALETTE.navyInk}>
              {item.type === 'minus' ? '-' : ''}${Math.abs(item.amountBillions).toFixed(2)}B
            </text>
            <text x="68" y="34" textAnchor="middle" fontSize="16" fontWeight="800" fill={COSTCO_PALETTE.slateText}>
              {item.label}
            </text>
          </g>
        );
      })}
      <text x="780" y="550" textAnchor="middle" fontSize="16" fontWeight="700" fill="#64748B">
        {sourceNote}
      </text>
    </g>
  );
};

export const CostcoFlywheel: React.FC<{
  nodes: string[];
  activeIndex: number;
  frame: number;
}> = ({ nodes, activeIndex, frame }) => {
  const angle = (frame * 0.35) % 360;
  return (
    <g transform="translate(960, 520)">
      <circle cx="0" cy="0" r="295" fill="none" stroke="#CBD5E1" strokeWidth="14" />
      <g transform={`rotate(${angle})`}>
        <circle
          cx="0"
          cy="0"
          r="295"
          fill="none"
          stroke={COSTCO_PALETTE.costcoBlue}
          strokeWidth="10"
          strokeDasharray="92 48"
        />
      </g>
      <circle cx="0" cy="0" r="115" fill={COSTCO_PALETTE.navyInk} />
      <text x="0" y="-8" textAnchor="middle" fontSize="26" fontWeight="900" fill="#FFFFFF">
        COSTCO
      </text>
      <text x="0" y="24" textAnchor="middle" fontSize="18" fontWeight="800" fill={COSTCO_PALETTE.amberGold}>
        FLYWHEEL
      </text>
      {nodes.map((node, i) => {
        const rad = ((i * 360) / nodes.length - 90) * (Math.PI / 180);
        const nx = Math.cos(rad) * 295;
        const ny = Math.sin(rad) * 295;
        const isActive = i === activeIndex;
        return (
          <g key={node} transform={`translate(${nx}, ${ny})`}>
            <rect
              x="-108"
              y="-30"
              width="216"
              height="60"
              rx="16"
              fill={isActive ? COSTCO_PALETTE.costcoRed : '#FFFFFF'}
              stroke={isActive ? '#FFFFFF' : COSTCO_PALETTE.costcoBlue}
              strokeWidth="4"
            />
            <text
              x="0"
              y="6"
              textAnchor="middle"
              fontSize="15"
              fontWeight="900"
              fill={isActive ? '#FFFFFF' : COSTCO_PALETTE.navyInk}
            >
              {node}
            </text>
          </g>
        );
      })}
    </g>
  );
};

export const AnimatedCaption: React.FC<{ text: string; highlight?: string }> = ({ text, highlight }) => (
  <g transform="translate(960, 1005)">
    <rect x="-660" y="-44" width="1320" height="72" rx="18" fill="rgba(19,36,59,0.92)" />
    <text x="0" y="2" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="29" fontWeight="800" fill="#FFFFFF">
      {highlight ? text.replace(highlight, highlight.toUpperCase()) : text}
    </text>
  </g>
);
