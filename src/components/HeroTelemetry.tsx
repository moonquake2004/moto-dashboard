import NumberFlow from '@number-flow/react';
import { ArrowRight, BarChart3, Gauge } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import type { DashboardData, SpecsData } from '../types/moto';
import type { WorkspaceTab } from './Navbar';
import { SpotlightCard } from './SpotlightCard';

interface Props {
  data: DashboardData;
  specs: SpecsData | null;
  onSwitchTab: (tab: WorkspaceTab) => void;
  onOpenBrand: (brandId: string) => void;
}

const TOP3_MAKERS = [
  { rank: 1, name: '春风动力', brandId: 'cfmoto', share: '22.8%' },
  { rank: 2, name: '钱江摩托', brandId: 'qjmotor', share: '15.5%' },
  { rank: 3, name: '隆鑫无极', brandId: 'voge', share: '12.2%' },
];

export function HeroTelemetry({ data, specs, onSwitchTab, onOpenBrand }: Props) {
  const { stats, market, meta } = data;
  const specCount = specs?.models ? Object.keys(specs.models).length : 0;
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const sales250 = parseFloat(market.items[0]?.value || '0') || 0;
  const sales500 = parseFloat(market.items[1]?.value || '0') || 0;

  // Tachometer arc geometry (240deg sweep from -210deg to +30deg)
  const CX = 100;
  const CY = 104;
  const R = 74;
  const START_DEG = -210;
  const SWEEP_DEG = 240;
  const coverageRatio = stats.modelCountAll > 0 ? Math.min(1, specCount / stats.modelCountAll) : 0.95;

  const polar = (deg: number, radius: number) => {
    const rad = (deg * Math.PI) / 180;
    return [CX + Math.cos(rad) * radius, CY + Math.sin(rad) * radius];
  };

  const arcPath = (startDeg: number, endDeg: number, radius: number) => {
    const [sx, sy] = polar(startDeg, radius);
    const [ex, ey] = polar(endDeg, radius);
    const large = endDeg - startDeg > 180 ? 1 : 0;
    return `M ${sx.toFixed(1)} ${sy.toFixed(1)} A ${radius} ${radius} 0 ${large} 1 ${ex.toFixed(1)} ${ey.toFixed(1)}`;
  };

  const needleDeg = START_DEG + SWEEP_DEG * (mounted ? coverageRatio * 0.88 : 0.04);

  const kpis = [
    { label: '收录品牌', val: mounted ? stats.brandCount : 0, unit: '个', hot: false, dec: 0 },
    { label: '在售型号', val: mounted ? stats.modelCount : 0, unit: '款', hot: false, dec: 0 },
    { label: '250cc+ 销量', val: mounted ? sales250 : 0, unit: '万辆', hot: true, dec: 2 },
    { label: '500cc+ 增速', val: mounted ? 107.56 : 0, unit: '%', hot: true, dec: 2 },
  ];

  return (
    <section className="hero" id="top">
      {/* Animated 3D Perspective Grid */}
      <div className="hero-grid-bg" aria-hidden="true">
        <div className="hero-grid-plane" />
      </div>
      <div className="hero-glow" aria-hidden="true" />

      <div className="wrap hero-in">
        <motion.div
          className="hero-copy"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
        >
          <span className="eyebrow">
            <Gauge size={13} /> China Moto Market · 250cc+
          </span>
          <h1>
            国内 <em>250cc+</em> 摩托车
            <br />
            品牌与参数全景看板
          </h1>
          <p className="sub">
            覆盖 {specCount}/{stats.modelCountAll} 款 30 项官方与实测参数，支持身高座高适配、同价平替对比与 4 车六维横评。
          </p>
          <div className="hero-cta">
            <motion.a
              whileHover={{ y: -2, scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              className="btn btn-primary"
              href="#explorer"
            >
              开始选车 <ArrowRight size={16} />
            </motion.a>
            <motion.button
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.96 }}
              type="button"
              className="btn btn-ghost"
              onClick={() => onSwitchTab('insights')}
            >
              <BarChart3 size={15} /> 市场洞察
            </motion.button>
            <motion.button
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.96 }}
              type="button"
              className="btn btn-ghost"
              onClick={() => onSwitchTab('garage')}
            >
              预算与车库
            </motion.button>
          </div>
          <div className="hero-meta">
            <span className="pill">
              数据更新 <b>{meta.updated}</b>
            </span>
            <span className="pill">
              <b>{stats.brandCount}</b> 品牌 · <b>{stats.modelCount}</b> 款在售
            </span>
            <span className="pill">
              <b>{sales500}</b> 万辆 500cc+
            </span>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.55, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
        >
          <SpotlightCard className="tacho-panel border-beam" tilt>
            <div className="t-head">
              <span className="t-title">REV TELEMETRY · {market.year}</span>
              <span className="live">
                <i />
                实时遥测
              </span>
            </div>

            <div className="tacho-body">
              {/* Animated SVG Tachometer Gauge */}
              <svg viewBox="0 0 200 175" style={{ width: '100%', display: 'block' }} role="img" aria-label="参数覆盖转速仪表盘">
                <defs>
                  <linearGradient id="tachoGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#4d9fff" />
                    <stop offset="55%" stopColor="#ffb224" />
                    <stop offset="100%" stopColor="#ff4a1f" />
                  </linearGradient>
                </defs>

                {/* Base Track */}
                <path
                  d={arcPath(START_DEG, START_DEG + SWEEP_DEG, R)}
                  fill="none"
                  stroke="var(--surface2)"
                  strokeWidth={12}
                  strokeLinecap="round"
                />

                {/* Animated Sweeping Glow Arc */}
                <motion.path
                  d={arcPath(START_DEG, START_DEG + SWEEP_DEG, R)}
                  fill="none"
                  stroke="url(#tachoGrad)"
                  strokeWidth={12}
                  strokeLinecap="round"
                  initial={{ pathLength: 0.05 }}
                  animate={{ pathLength: mounted ? coverageRatio * 0.88 : 0.05 }}
                  transition={{ duration: 1.25, ease: [0.22, 1, 0.36, 1] }}
                />

                {/* Tick Marks */}
                {Array.from({ length: 13 }).map((_, idx) => {
                  const deg = START_DEG + (SWEEP_DEG / 12) * idx;
                  const [x1, y1] = polar(deg, R - 13);
                  const [x2, y2] = polar(deg, R - 19);
                  const isRedline = idx >= 10;
                  return (
                    <line
                      key={idx}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={isRedline ? 'var(--accent)' : 'var(--faint)'}
                      strokeWidth={isRedline ? 2 : 1.2}
                    />
                  );
                })}

                {/* Sweeping Tachometer Needle */}
                <motion.g
                  style={{ originX: `${CX}px`, originY: `${CY}px` }}
                  initial={{ rotate: START_DEG + 90 }}
                  animate={{ rotate: needleDeg + 90 }}
                  transition={{ type: 'spring', stiffness: 75, damping: 14 }}
                >
                  <line
                    x1={CX}
                    y1={CY + 10}
                    x2={CX}
                    y2={CY - R + 16}
                    stroke="var(--accent)"
                    strokeWidth={3}
                    strokeLinecap="round"
                  />
                </motion.g>
                <circle cx={CX} cy={CY} r={6} fill="var(--ink)" stroke="var(--accent)" strokeWidth={2.5} />

                {/* Center Digital Readout */}
                <text x={CX} y={CY + 34} textAnchor="middle" fill="var(--ink)" fontSize={22} fontWeight={850} className="num">
                  {specCount}
                </text>
                <text x={CX} y={CY + 50} textAnchor="middle" fill="var(--faint)" fontSize={10}>
                  参数库覆盖 ({Math.round(coverageRatio * 100)}%)
                </text>
              </svg>

              <div className="tacho-mini-grid">
                {kpis.map((k) => (
                  <div key={k.label} className={`tacho-stat${k.hot ? ' hot' : ''}`}>
                    <div className="k-label">{k.label}</div>
                    <div className="k-val num">
                      <NumberFlow
                        value={k.val}
                        format={k.dec > 0 ? { minimumFractionDigits: k.dec, maximumFractionDigits: k.dec } : undefined}
                      />
                      <small style={{ fontSize: 11, marginLeft: 2, color: 'var(--muted)' }}>{k.unit}</small>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 2025 大排量内销 TOP3 厂商（合计 CR3 50.5%） */}
            <div className="tacho-leaders">
              <div className="tl-head">
                <span>{market.year} 全年销量 TOP3 厂商（内销 CR3 50.5%）</span>
                <span style={{ color: 'var(--faint)' }}>点击看车型</span>
              </div>
              <div className="tl-list">
                {TOP3_MAKERS.map((m) => (
                  <button
                    key={m.brandId}
                    type="button"
                    className={`tl-item r${m.rank}`}
                    onClick={() => onOpenBrand(m.brandId)}
                  >
                    <span className="tl-rank num">#{m.rank}</span>
                    <span className="tl-name">{m.name}</span>
                    <span className="tl-share num">{m.share}</span>
                  </button>
                ))}
              </div>
            </div>
          </SpotlightCard>
        </motion.div>
      </div>
    </section>
  );
}
