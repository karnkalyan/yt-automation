import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';

/** Business Decode Official Brand Palette */
export const BD_COLORS = {
  navy: '#0B1F3A',
  navyMid: '#143258',
  navyLight: '#1E4678',
  gold: '#F5B73B',
  goldDark: '#C98A1A',
  teal: '#14B8A6',
  tealDark: '#0D9488',
  white: '#F8FAFC',
  paper: '#EEF5FB',
  slate: '#334155',
  coral: '#E85D4A',
};

export interface DocumentarySceneDef {
  id: string;
  index: number;
  chapter: string;
  title: string;
  startTime: number;
  endTime: number;
  duration: number;
  startFrame: number;
  endFrame: number;
  durationInFrames: number;
  voiceStart: number;
  voiceEnd: number;
  narration: string;
  sfx: string[];
}

export const FacialExpression: React.FC<{ mood?: 'neutral' | 'happy' | 'focused' | 'surprised'; blink?: boolean; mouthOpen?: number }> = ({
  mood = 'neutral',
  blink = false,
  mouthOpen = 0,
}) => (
  <g>
    <ellipse cx="-9" cy="-254" rx="3.2" ry={blink ? 0.6 : mood === 'surprised' ? 5 : 4} fill="#1E293B" />
    <ellipse cx="9" cy="-254" rx="3.2" ry={blink ? 0.6 : mood === 'surprised' ? 5 : 4} fill="#1E293B" />
    {mouthOpen > 0.15 ? (
      <ellipse cx="0" cy="-237" rx="7" ry={Math.max(2, mouthOpen * 6)} fill="#6B2D25" />
    ) : (
      <path d={mood === 'happy' ? 'M-9 -238 Q0 -230 9 -238' : 'M-7 -237 L7 -237'} fill="none" stroke="#8D5A44" strokeWidth="2.8" strokeLinecap="round" />
    )}
  </g>
);

export const LipSyncController: React.FC<{ speaking?: boolean; children?: (mouthOpen: number) => React.ReactNode }> = ({ speaking = false, children }) => {
  const frame = useCurrentFrame();
  const mouthOpen = speaking ? 0.35 + Math.abs(Math.sin(frame * 0.42)) * 0.65 : 0;
  return <>{children ? children(mouthOpen) : null}</>;
};

export const CharacterRig: React.FC<{
  suitColor: string;
  tieColor: string;
  skinColor?: string;
  hairColor?: string;
  pointing?: boolean;
  walking?: boolean;
  speaking?: boolean;
  mood?: 'neutral' | 'happy' | 'focused' | 'surprised';
}> = ({ suitColor, tieColor, skinColor = '#F1C59E', hairColor = '#2A1F1B', pointing = false, walking = false, speaking = false, mood = 'happy' }) => {
  const frame = useCurrentFrame();
  const blink = frame % 88 < 4;
  const walkSwing = walking ? Math.sin(frame * 0.3) * 14 : 0;
  const armAngle = pointing ? -56 + Math.sin(frame / 12) * 5 : 10 - walkSwing;
  const breathe = Math.sin(frame / 16) * 2.5;
  return (
    <g>
      <path d={`M-26 -110 L${-24 + walkSwing} -6 L${-6 + walkSwing} -6 L-2 -110 Z`} fill="#0F172A" />
      <path d={`M2 -110 L${6 - walkSwing} -6 L${24 - walkSwing} -6 L26 -110 Z`} fill="#0F172A" />
      <g transform={`translate(0, ${breathe})`}>
        <g transform={`translate(-38,-198) rotate(${12 + walkSwing})`}>
          <rect x="-10" y="0" width="20" height="78" rx="9" fill={suitColor} />
          <circle cx="0" cy="82" r="10" fill={skinColor} />
        </g>
        <path d="M-40 -206 C-42 -214, 42 -214, 40 -206 L32 -106 L-32 -106 Z" fill={suitColor} />
        <polygon points="-14,-210 14,-210 0,-156" fill="#FFFFFF" />
        <polygon points="-5,-200 5,-200 7,-148 0,-138 -7,-148" fill={tieColor} />
        <g transform={`translate(38,-198) rotate(${armAngle})`}>
          <rect x="-10" y="0" width="20" height="78" rx="9" fill={suitColor} />
          <circle cx="0" cy="82" r="10" fill={skinColor} />
        </g>
        <rect x="-10" y="-232" width="20" height="26" rx="6" fill={skinColor} />
        <ellipse cx="0" cy="-254" rx="28" ry="33" fill={skinColor} />
        <path d="M-28 -256 C-30 -296, 30 -296, 28 -256 C18 -276, -16 -278, -28 -256 Z" fill={hairColor} />
        <LipSyncController speaking={speaking}>
          {(m) => <FacialExpression mood={mood} blink={blink} mouthOpen={m} />}
        </LipSyncController>
      </g>
    </g>
  );
};

export type BDCharacterRole = 'entrepreneur' | 'executive' | 'franchisee' | 'employee' | 'customer' | 'investor' | 'landlord' | 'analyst';
export const AnimatedCharacter: React.FC<{ role: BDCharacterRole; x?: number; y?: number; scale?: number; pointing?: boolean; walking?: boolean; speaking?: boolean }> = ({ role, x = 0, y = 0, scale = 1, ...rest }) => {
  const map: Record<BDCharacterRole, [string, string]> = {
    entrepreneur: ['#0B1F3A', '#F5B73B'],
    executive: ['#1E3A5F', '#E85D4A'],
    franchisee: ['#0D9488', '#F5B73B'],
    employee: ['#C0392B', '#F5B73B'],
    customer: ['#2B6CB0', '#FFFFFF'],
    investor: ['#143258', '#14B8A6'],
    landlord: ['#2C3E50', '#F5B73B'],
    analyst: ['#334155', '#14B8A6'],
  };
  const [suit, tie] = map[role];
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      <CharacterRig suitColor={suit} tieColor={tie} {...rest} />
    </g>
  );
};

export const CameraController: React.FC<{ fromScale?: number; toScale?: number; children: React.ReactNode }> = ({ fromScale = 1, toScale = 1.04, children }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const scale = interpolate(frame, [0, durationInFrames], [fromScale, toScale], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return <div style={{ width: '100%', height: '100%', transform: `scale(${scale})`, transformOrigin: 'center center' }}>{children}</div>;
};

export const ParallaxBackground: React.FC<{ children?: React.ReactNode; bg?: string }> = ({ children, bg = BD_COLORS.navy }) => (
  <AbsoluteFill style={{ background: bg }}>{children}</AbsoluteFill>
);

export const AnimatedCaption: React.FC<{ text: string }> = ({ text }) => (
  <div style={{ position: 'absolute', bottom: 36, left: 0, right: 0, display: 'flex', justifyContent: 'center' }}>
    <div style={{ background: 'rgba(11,31,58,0.92)', color: '#F8FAFC', borderLeft: `5px solid ${BD_COLORS.gold}`, padding: '13px 30px', fontSize: 25, fontWeight: 600, maxWidth: 1520, textAlign: 'center' }}>
      {text}
    </div>
  </div>
);

export const MoneyFlow: React.FC<{ steps: string[] }> = ({ steps }) => (
  <div style={{ display: 'flex', gap: 18, alignItems: 'center', justifyContent: 'center' }}>
    {steps.map((s, i) => (
      <React.Fragment key={s}>
        <div style={{ background: '#FFFFFF', color: BD_COLORS.navy, border: `3px solid ${BD_COLORS.navy}`, padding: '18px 24px', fontWeight: 800, fontSize: 20 }}>{s}</div>
        {i < steps.length - 1 && <span style={{ color: BD_COLORS.gold, fontSize: 32, fontWeight: 900 }}>→</span>}
      </React.Fragment>
    ))}
  </div>
);

export const RevenueChart: React.FC<{ data: Array<{ label: string; value: number; color?: string }> }> = ({ data }) => {
  const frame = useCurrentFrame();
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 36, height: 320 }}>
      {data.map((d, i) => (
        <div key={d.label} style={{ textAlign: 'center' }}>
          <div style={{ width: 92, height: interpolate(frame, [i * 8, i * 8 + 30], [0, (d.value / max) * 260], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }), background: d.color || BD_COLORS.teal, borderRadius: '8px 8px 0 0' }} />
          <div style={{ marginTop: 10, fontWeight: 700, fontSize: 16 }}>{d.label}</div>
        </div>
      ))}
    </div>
  );
};

export const BusinessModelDiagram: React.FC<{ nodes: string[] }> = ({ nodes }) => <MoneyFlow steps={nodes} />;
export const AnimatedTimeline: React.FC<{ items: Array<{ year: string; text: string }> }> = ({ items }) => (
  <div style={{ display: 'flex', justifyContent: 'space-around', width: '100%' }}>
    {items.map((it) => (
      <div key={it.year} style={{ textAlign: 'center' }}>
        <div style={{ background: BD_COLORS.gold, color: BD_COLORS.navy, padding: '8px 20px', fontWeight: 900 }}>{it.year}</div>
        <div style={{ marginTop: 8, fontWeight: 700 }}>{it.text}</div>
      </div>
    ))}
  </div>
);
export const WorldMap: React.FC = () => <div style={{ color: BD_COLORS.white, fontWeight: 700 }}>100+ Global Markets</div>;
export const RestaurantEnvironment: React.FC = () => null;
export const PropertyVisualization: React.FC = () => null;
export const SceneTransition: React.FC<{ children: React.ReactNode }> = ({ children }) => <>{children}</>;
export const AudioManager: React.FC<{ src?: string }> = ({ src }) => (src ? <Audio src={src} /> : null);
export const BrandIntro: React.FC = () => (
  <AbsoluteFill style={{ background: BD_COLORS.navy, justifyContent: 'center', alignItems: 'center', color: '#FFFFFF' }}>
    <div style={{ fontSize: 64, fontWeight: 900 }}>BUSINESS <span style={{ color: BD_COLORS.gold }}>DECODE</span></div>
  </AbsoluteFill>
);
export const BrandOutro: React.FC = () => <BrandIntro />;
export const DocumentaryScene: React.FC<{ chapter: string; title: string; subtitle: string; children?: React.ReactNode }> = ({ chapter, title, subtitle, children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 16 } });
  return (
    <AbsoluteFill style={{ background: BD_COLORS.paper, opacity: s }}>
      <div style={{ position: 'absolute', top: 32, left: 68, right: 68, display: 'flex', justifyContent: 'space-between' }}>
        <span style={{ background: BD_COLORS.navy, color: '#FFFFFF', padding: '6px 16px', fontWeight: 800, fontSize: 14 }}>{chapter}</span>
        <span style={{ color: BD_COLORS.navy, fontWeight: 700 }}>{title}</span>
      </div>
      {children}
      <AnimatedCaption text={subtitle} />
    </AbsoluteFill>
  );
};
export const DocumentaryComposition: React.FC<{ scenes: DocumentarySceneDef[]; audioSrc?: string }> = ({ scenes, audioSrc }) => (
  <AbsoluteFill>
    <AudioManager src={audioSrc} />
    {scenes.map((sc) => (
      <Sequence key={sc.id} from={sc.startFrame} durationInFrames={sc.durationInFrames}>
        <DocumentaryScene chapter={sc.chapter} title={sc.title} subtitle={sc.narration} />
      </Sequence>
    ))}
  </AbsoluteFill>
);
