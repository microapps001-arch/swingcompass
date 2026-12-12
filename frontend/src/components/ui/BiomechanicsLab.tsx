import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { IOS_SPRING } from './motion';
import type { BiomechanicsDetail, SwingMetrics, ViewMode } from '../../types/telemetry';

interface BiomechanicsLabProps {
  metrics: SwingMetrics;
  viewMode: ViewMode;
  videoProgress: number; // 0..1 synced with video player
}

function buildFallbackDetail(m: SwingMetrics): BiomechanicsDetail {
  const spineAddr = Number(Math.max(18, m.spineTiltDeg - 2.4).toFixed(1));
  const spineTop = Number((m.spineTiltDeg + 1.8).toFixed(1));
  const spineImp = Number(m.spineTiltDeg.toFixed(1));
  const headDrop = m.headDropCm;
  const hipSway = m.hipSwayCm;

  const headCurve: number[] = [];
  const pelvisCurve: number[] = [];
  for (let i = 0; i < 24; i++) {
    const t = i / 23;
    // Smooth curve peaking near top (0.45) and impact (0.72)
    const hVal = -headDrop * Math.sin(Math.min(1, t * 1.25) * Math.PI) * 0.85;
    const pVal =
      t < 0.48
        ? -hipSway * 0.45 * Math.sin((t / 0.48) * Math.PI * 0.5)
        : hipSway * 0.65 * Math.sin(((t - 0.48) / 0.52) * Math.PI * 0.7);
    headCurve.push(Number(hVal.toFixed(1)));
    pelvisCurve.push(Number(pVal.toFixed(1)));
  }

  return {
    phases: [
      {
        phase: 'Address',
        spineDeg: spineAddr,
        leadKneeDeg: 156.0,
        trailKneeDeg: 158.0,
        headRiseCm: 0.0,
        pelvisShiftCm: 0.0,
      },
      {
        phase: 'Top',
        spineDeg: spineTop,
        leadKneeDeg: 141.0,
        trailKneeDeg: 162.0,
        headRiseCm: Number((-headDrop * 0.45).toFixed(1)),
        pelvisShiftCm: Number((-hipSway * 0.45).toFixed(1)),
      },
      {
        phase: 'Impact',
        spineDeg: spineImp,
        leadKneeDeg: 152.0,
        trailKneeDeg: 148.0,
        headRiseCm: Number((-headDrop * 0.8).toFixed(1)),
        pelvisShiftCm: Number((hipSway * 0.55).toFixed(1)),
      },
    ],
    curves: {
      headRiseCm: headCurve,
      pelvisShiftCm: pelvisCurve,
      topNorm: 0.45,
      impactNorm: 0.72,
    },
  };
}

interface MiniCurveProps {
  title: string;
  unit: string;
  values: number[];
  color: string;
  gradientId: string;
  topNorm: number;
  impactNorm: number;
  playheadNorm: number;
}

const MiniCurveChart: React.FC<MiniCurveProps> = ({
  title,
  unit,
  values,
  color,
  gradientId,
  topNorm,
  impactNorm,
  playheadNorm,
}) => {
  const w = 280;
  const h = 68;
  const padY = 8;

  const { linePath, areaPath, zeroY, currentVal } = useMemo(() => {
    const pts = values.length >= 2 ? values : [0, 0];
    const minV = Math.min(-2.5, ...pts);
    const maxV = Math.max(2.5, ...pts);
    const span = Math.max(1e-3, maxV - minV);

    const toY = (v: number) => padY + (1 - (v - minV) / span) * (h - padY * 2);
    const coords = pts.map((v, idx) => {
      const x = (idx / (pts.length - 1)) * w;
      const y = toY(v);
      return [x, y] as const;
    });

    const lp = coords
      .map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`)
      .join(' ');
    const ap = `${lp} L ${w} ${h} L 0 ${h} Z`;
    const zy = toY(0);

    const idx = Math.min(pts.length - 1, Math.max(0, Math.round(playheadNorm * (pts.length - 1))));
    return { linePath: lp, areaPath: ap, zeroY: zy, currentVal: pts[idx] };
  }, [values, playheadNorm]);

  const topX = Math.max(4, Math.min(w - 4, topNorm * w));
  const impX = Math.max(4, Math.min(w - 4, impactNorm * w));
  const playX = Math.max(2, Math.min(w - 2, playheadNorm * w));

  return (
    <div className="rounded-lg bg-[#0B120E] border border-white/10 p-2.5 flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-[11px] font-label">
        <span className="text-on-surface-muted">{title}</span>
        <span className="tabular-nums font-semibold" style={{ color }}>
          {currentVal > 0 ? `+${currentVal.toFixed(1)}` : currentVal.toFixed(1)} {unit}
        </span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-16 overflow-visible">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.28" />
            <stop offset="100%" stopColor={color} stopOpacity="0.0" />
          </linearGradient>
        </defs>
        {/* Zero baseline */}
        <line
          x1="0"
          y1={zeroY}
          x2={w}
          y2={zeroY}
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="1"
          strokeDasharray="3 3"
        />
        {/* Phase markers */}
        <line x1={topX} y1="0" x2={topX} y2={h} stroke="rgba(16,185,129,0.35)" strokeWidth="1" />
        <line x1={impX} y1="0" x2={impX} y2={h} stroke="rgba(245,158,11,0.45)" strokeWidth="1" />
        <text x={topX + 2} y="9" fill="rgba(16,185,129,0.75)" fontSize="7" fontFamily="monospace">
          TOP
        </text>
        <text x={impX + 2} y="9" fill="rgba(245,158,11,0.85)" fontSize="7" fontFamily="monospace">
          IMP
        </text>

        <path d={areaPath} fill={`url(#${gradientId})`} />
        <path d={linePath} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />

        {/* Live video playhead */}
        <line
          x1={playX}
          y1="0"
          x2={playX}
          y2={h}
          stroke="#F5F7F6"
          strokeWidth="1.4"
          strokeOpacity="0.85"
        />
      </svg>
    </div>
  );
};

export const BiomechanicsLab: React.FC<BiomechanicsLabProps> = ({
  metrics,
  viewMode,
  videoProgress,
}) => {
  const [expanded, setExpanded] = useState(true);
  const detail = useMemo(
    () => metrics.biomechanicsDetail ?? buildFallbackDetail(metrics),
    [metrics]
  );

  const addr = detail.phases[0];
  const top = detail.phases[1];
  const imp = detail.phases[2];

  const rows = [
    {
      label: 'Spine Tilt',
      a: `${addr.spineDeg.toFixed(1)}°`,
      t: `${top.spineDeg.toFixed(1)}°`,
      i: `${imp.spineDeg.toFixed(1)}°`,
    },
    {
      label: 'Lead Knee',
      a: `${addr.leadKneeDeg.toFixed(0)}°`,
      t: `${top.leadKneeDeg.toFixed(0)}°`,
      i: `${imp.leadKneeDeg.toFixed(0)}°`,
    },
    {
      label: 'Trail Knee',
      a: `${addr.trailKneeDeg.toFixed(0)}°`,
      t: `${top.trailKneeDeg.toFixed(0)}°`,
      i: `${imp.trailKneeDeg.toFixed(0)}°`,
    },
    {
      label: 'Head Rise',
      a: `${addr.headRiseCm.toFixed(1)}cm`,
      t: `${top.headRiseCm > 0 ? '+' : ''}${top.headRiseCm.toFixed(1)}cm`,
      i: `${imp.headRiseCm > 0 ? '+' : ''}${imp.headRiseCm.toFixed(1)}cm`,
    },
    {
      label: viewMode === 'rear' ? 'Pelvis Shift' : 'Hip Shift',
      a: `${addr.pelvisShiftCm.toFixed(1)}cm`,
      t: `${top.pelvisShiftCm > 0 ? '+' : ''}${top.pelvisShiftCm.toFixed(1)}cm`,
      i: `${imp.pelvisShiftCm > 0 ? '+' : ''}${imp.pelvisShiftCm.toFixed(1)}cm`,
    },
  ];

  return (
    <article className="rounded-xl bg-surface-container/90 backdrop-blur-md border border-white/10 p-gutter-lg flex flex-col gap-gutter-sm card-3d">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full min-h-[44px] flex items-center justify-between gap-gutter-md text-left tactile-press"
      >
        <div className="flex items-center gap-gutter-sm">
          <span className="w-2.5 h-2.5 rounded-full bg-[#22D3EE] shrink-0" aria-hidden="true" />
          <span className="font-title text-title-md text-on-surface">
            Kinematics Curves &amp; Phases
          </span>
          <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10 font-label text-[10px] text-[#22D3EE] uppercase tracking-wider">
            Sync
          </span>
        </div>
        <span
          className={`material-symbols-outlined text-on-surface-muted transition-transform duration-150 ${
            expanded ? 'rotate-180' : ''
          }`}
          style={{ fontSize: '20px' }}
        >
          expand_more
        </span>
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={IOS_SPRING}
            className="overflow-hidden flex flex-col gap-gutter-md pt-1"
          >
            {/* 2 Synced Time-Series Curves */}
            <div className="grid grid-cols-1 gap-gutter-sm">
              <MiniCurveChart
                title="Head Stability (Vertical)"
                unit="cm"
                values={detail.curves.headRiseCm}
                color="#A3E635"
                gradientId="head-curve-grad"
                topNorm={detail.curves.topNorm}
                impactNorm={detail.curves.impactNorm}
                playheadNorm={videoProgress}
              />
              <MiniCurveChart
                title={viewMode === 'rear' ? 'Pelvis Toward Ball' : 'Hip Lateral Shift'}
                unit="cm"
                values={detail.curves.pelvisShiftCm}
                color="#22D3EE"
                gradientId="pelvis-curve-grad"
                topNorm={detail.curves.topNorm}
                impactNorm={detail.curves.impactNorm}
                playheadNorm={videoProgress}
              />
            </div>

            {/* Address -> Top -> Impact Table */}
            <div className="rounded-lg bg-[#0B120E] border border-white/10 overflow-hidden">
              <div className="grid grid-cols-4 px-3 py-2 border-b border-white/10 font-label text-[10px] uppercase tracking-wider text-on-surface-muted">
                <span>Positions</span>
                <span className="text-right">Address</span>
                <span className="text-right text-emerald">Top</span>
                <span className="text-right text-amber">Impact</span>
              </div>
              <div className="divide-y divide-white/5">
                {rows.map((row) => (
                  <div
                    key={row.label}
                    className="grid grid-cols-4 px-3 py-2 text-[12px] font-body items-center tabular-nums"
                  >
                    <span className="text-on-surface-muted truncate pr-1">{row.label}</span>
                    <span className="text-right text-on-surface/80">{row.a}</span>
                    <span className="text-right text-on-surface font-medium">{row.t}</span>
                    <span className="text-right text-lime font-medium">{row.i}</span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </article>
  );
};
