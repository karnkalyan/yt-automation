import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';

/** Business Decode Editorial Palette (per business-documentary-animation/SKILL.md) */
export const PALETTE = {
  ink: '#182332',
  inkSoft: '#334155',
  paper: '#F5F1E8',
  paperWarm: '#EDE6D6',
  card: '#FFFFFF',
  teal: '#167D86',
  tealLight: '#D9EEF0',
  amber: '#F3B544',
  amberDark: '#C98A1A',
  coral: '#E86B56',
  green: '#1B9C73',
  muted: '#64748B',
  border: '#DCD3C0',
};

export interface SceneContract {
  id: string;
  startTime: number;
  endTime: number;
  duration: number;
  startFrame: number;
  durationInFrames: number;
  title: string;
  narration: string;
  subtitle: string;
  visualDescription: string;
  characterActions: string[];
  assets: string[];
  cameraMovement: string;
  soundEffects: string[];
  transitionOut: string;
  sources: string[];
}

export const CameraController: React.FC<{
  fromScale?: number;
  toScale?: number;
  fromX?: number;
  toX?: number;
  fromY?: number;
  toY?: number;
  children: React.ReactNode;
}> = ({ fromScale = 1, toScale = 1.045, fromX = 0, toX = 0, fromY = 0, toY = 0, children }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const scale = interpolate(frame, [0, durationInFrames], [fromScale, toScale], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const x = interpolate(frame, [0, durationInFrames], [fromX, toX], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const y = interpolate(frame, [0, durationInFrames], [fromY, toY], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <div style={{ width: '100%', height: '100%', transform: `translate(${x}px, ${y}px) scale(${scale})`, transformOrigin: 'center center' }}>
      {children}
    </div>
  );
};

export const DocumentaryScene: React.FC<{
  background?: string;
  chapterLabel: string;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}> = ({ background = PALETTE.paper, chapterLabel, title, children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const op = interpolate(frame, [0, 10], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const y = spring({ frame, fps, config: { damping: 16, stiffness: 120 } });
  return (
    <AbsoluteFill style={{ background, fontFamily: 'Poppins, Inter, sans-serif', color: PALETTE.ink, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', top: 44, left: 96, right: 96, display: 'flex', justifyContent: 'space-between', alignItems: 'center', opacity: op, transform: `translateY(${(1 - y) * -20}px)` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <span style={{ background: PALETTE.amber, color: PALETTE.ink, fontSize: 13, fontWeight: 800, padding: '6px 14px', borderRadius: 999, letterSpacing: '0.08em' }}>
            {chapterLabel}
          </span>
          <span style={{ fontSize: 28, fontWeight: 800, letterSpacing: '-0.02em' }}>{title}</span>
        </div>
        <span style={{ fontSize: 14, fontWeight: 700, color: PALETTE.muted, letterSpacing: '0.12em' }}>BUSINESS DECODE</span>
      </div>
      {children}
    </AbsoluteFill>
  );
};

export type CharacterRole = 'entrepreneur' | 'owner' | 'investor' | 'employee' | 'customer' | 'analyst';
export const AnimatedCharacter: React.FC<{
  role: CharacterRole;
  x?: number;
  y?: number;
  scale?: number;
  pointing?: boolean;
  talking?: boolean;
  label?: string;
}> = ({ role, x = 0, y = 0, scale = 1, pointing = false, talking = false, label }) => {
  const frame = useCurrentFrame();
  const colors: Record<CharacterRole, { suit: string; skin: string; accent: string }> = {
    entrepreneur: { suit: '#182332', skin: '#F0C29A', accent: '#E86B56' },
    owner: { suit: '#167D86', skin: '#E6B287', accent: '#F3B544' },
    investor: { suit: '#2E4057', skin: '#F2C9A5', accent: '#1B9C73' },
    employee: { suit: '#E86B56', skin: '#EAB68E', accent: '#F3B544' },
    customer: { suit: '#3B6E8C', skin: '#E5AE84', accent: '#FFFFFF' },
    analyst: { suit: '#4A5568', skin: '#F0C6A0', accent: '#167D86' },
  };
  const c = colors[role];
  const breathe = Math.sin(frame / 14) * 2.5;
  const blink = frame % 95 < 4 ? 0.15 : 1;
  const mouthH = talking ? 4 + Math.abs(Math.sin(frame * 0.45)) * 7 : 3;
  const armRot = pointing ? -42 + Math.sin(frame / 12) * 5 : Math.sin(frame / 18) * 6;
  return (
    <g transform={`translate(${x}, ${y + breathe}) scale(${scale})`}>
      <ellipse cx="0" cy="118" rx="34" ry="8" fill="rgba(24,35,50,0.16)" />
      <rect x="-22" y="54" width="16" height="58" rx="8" fill={PALETTE.ink} />
      <rect x="6" y="54" width="16" height="58" rx="8" fill={PALETTE.ink} />
      <rect x="-28" y="-12" width="56" height="72" rx="18" fill={c.suit} stroke={PALETTE.ink} strokeWidth="3.5" />
      <polygon points="-8,-12 8,-12 0,14" fill={c.accent} />
      <g transform={`translate(24, 4) rotate(${armRot})`}>
        <rect x="-6" y="-6" width="15" height="54" rx="7" fill={c.suit} stroke={PALETTE.ink} strokeWidth="3" />
        <circle cx="1.5" cy="50" r="8" fill={c.skin} stroke={PALETTE.ink} strokeWidth="2.5" />
      </g>
      <circle cx="0" cy="-42" r="28" fill={c.skin} stroke={PALETTE.ink} strokeWidth="3.5" />
      <path d="M-26 -46 C-26 -72, 26 -72, 26 -46 C18 -54, -18 -54, -26 -46 Z" fill={PALETTE.ink} />
      <ellipse cx="-9" cy="-42" rx="3.2" ry={3.8 * blink} fill={PALETTE.ink} />
      <ellipse cx="9" cy="-42" rx="3.2" ry={3.8 * blink} fill={PALETTE.ink} />
      <ellipse cx="0" cy="-26" rx="7" ry={mouthH / 2} fill={PALETTE.ink} />
      {label && (
        <text x="0" y="144" textAnchor="middle" fontSize="15" fontWeight="700" fill={PALETTE.ink}>{label}</text>
      )}
    </g>
  );
};

export const AnimatedCaption: React.FC<{ text: string; highlight?: string }> = ({ text, highlight }) => {
  const frame = useCurrentFrame();
  const op = interpolate(frame, [0, 8], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <div style={{ position: 'absolute', bottom: 38, left: 0, right: 0, display: 'flex', justifyContent: 'center', opacity: op }}>
      <div style={{ background: 'rgba(24,35,50,0.92)', color: '#FFFFFF', padding: '14px 32px', borderRadius: 14, maxWidth: 1380, fontSize: 26, fontWeight: 600, textAlign: 'center', lineHeight: 1.3, border: `2px solid ${PALETTE.amber}` }}>
        {highlight ? (
          <>
            {text.split(highlight)[0]}
            <span style={{ color: PALETTE.amber, fontWeight: 800 }}>{highlight}</span>
            {text.split(highlight).slice(1).join(highlight)}
          </>
        ) : (
          text
        )}
      </div>
    </div>
  );
};

export const MoneyFlow: React.FC<{ nodes: Array<{ label: string; sub: string; color: string }> }> = ({ nodes }) => {
  const frame = useCurrentFrame();
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 24 }}>
      {nodes.map((n, i) => (
        <React.Fragment key={n.label}>
          <div style={{ background: PALETTE.card, border: `3px solid ${PALETTE.ink}`, borderTop: `8px solid ${n.color}`, borderRadius: 18, padding: '24px 26px', minWidth: 210, textAlign: 'center', opacity: interpolate(frame, [i * 12, i * 12 + 12], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) }}>
            <div style={{ fontSize: 22, fontWeight: 800, color: PALETTE.ink }}>{n.label}</div>
            <div style={{ fontSize: 15, fontWeight: 600, color: PALETTE.muted, marginTop: 6 }}>{n.sub}</div>
          </div>
          {i < nodes.length - 1 && (
            <div style={{ fontSize: 32, fontWeight: 900, color: PALETTE.amberDark }}>→</div>
          )}
        </React.Fragment>
      ))}
    </div>
  );
};

export const RevenueChart: React.FC<{ bars: Array<{ label: string; value: number; display: string; color: string }> }> = ({ bars }) => {
  const frame = useCurrentFrame();
  const max = Math.max(...bars.map((b) => b.value), 1);
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 42, height: 340, paddingBottom: 10 }}>
      {bars.map((b, i) => {
        const pct = interpolate(frame, [i * 10, i * 10 + 36], [0, b.value / max], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
        return (
          <div key={b.label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
            <div style={{ fontSize: 24, fontWeight: 800, color: PALETTE.ink }}>{b.display}</div>
            <div style={{ width: 112, height: Math.max(8, pct * 250), background: b.color, borderRadius: '14px 14px 4px 4px', border: `3px solid ${PALETTE.ink}` }} />
            <div style={{ fontSize: 16, fontWeight: 700, color: PALETTE.inkSoft }}>{b.label}</div>
          </div>
        );
      })}
    </div>
  );
};

export const RestaurantEnvironment: React.FC<{ label?: string }> = ({ label = 'FRANCHISED STORE' }) => (
  <svg viewBox="0 0 380 260" width="380" height="260">
    <rect x="20" y="100" width="340" height="140" rx="14" fill="#FFFFFF" stroke={PALETTE.ink} strokeWidth="5" />
    <rect x="10" y="76" width="360" height="32" rx="10" fill={PALETTE.coral} stroke={PALETTE.ink} strokeWidth="5" />
    <path d="M130 76 C130 16, 185 16, 190 76 C195 16, 250 16, 250 76" fill="none" stroke={PALETTE.amber} strokeWidth="18" strokeLinecap="round" />
    <rect x="55" y="135" width="110" height="70" rx="8" fill={PALETTE.tealLight} stroke={PALETTE.ink} strokeWidth="4" />
    <rect x="215" y="135" width="110" height="70" rx="8" fill={PALETTE.tealLight} stroke={PALETTE.ink} strokeWidth="4" />
    <rect x="165" y="150" width="50" height="90" rx="6" fill={PALETTE.amber} stroke={PALETTE.ink} strokeWidth="4" />
    <text x="190" y="256" textAnchor="middle" fontSize="14" fontWeight="800" fill={PALETTE.ink}>{label}</text>
  </svg>
);

export const PropertyVisualization: React.FC = () => (
  <svg viewBox="0 0 360 220" width="360" height="220">
    <polygon points="180,28 330,108 180,188 30,108" fill={PALETTE.tealLight} stroke={PALETTE.ink} strokeWidth="5" />
    <polygon points="180,48 292,108 180,168 68,108" fill={PALETTE.amber} stroke={PALETTE.ink} strokeWidth="4" opacity="0.88" />
    <text x="180" y="114" textAnchor="middle" fontSize="18" fontWeight="800" fill={PALETTE.ink}>PRIME CORNER LOT</text>
  </svg>
);

export const AnimatedTimeline: React.FC<{ items: Array<{ year: string; label: string }> }> = ({ items }) => {
  const frame = useCurrentFrame();
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', padding: '0 40px', position: 'relative' }}>
      <div style={{ position: 'absolute', left: 80, right: 80, top: 24, height: 6, background: PALETTE.ink, borderRadius: 99 }} />
      {items.map((it, i) => (
        <div key={it.year} style={{ position: 'relative', zIndex: 2, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, opacity: interpolate(frame, [i * 15, i * 15 + 15], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) }}>
          <div style={{ width: 52, height: 52, borderRadius: '50%', background: PALETTE.amber, border: `4px solid ${PALETTE.ink}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: 13 }}>{it.year}</div>
          <div style={{ fontSize: 17, fontWeight: 700, color: PALETTE.ink, textAlign: 'center', maxWidth: 200 }}>{it.label}</div>
        </div>
      ))}
    </div>
  );
};

export const BusinessMap: React.FC<{ marketsLabel?: string }> = ({ marketsLabel = '100+ Global Markets' }) => (
  <div style={{ textAlign: 'center', fontSize: 22, fontWeight: 800, color: PALETTE.ink }}>{marketsLabel}</div>
);

export const SceneTransition: React.FC<{ children: React.ReactNode }> = ({ children }) => <>{children}</>;
export const SoundManager: React.FC = () => null;
