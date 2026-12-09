import { ArrowRight, BarChart3, Gauge } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import type { DashboardData, SpecsData } from '../types/moto';
import { CATS } from '../utils/filters';
import { AnimatedNumber } from './AnimatedNumber';
import { LiquidGlassCard } from './LiquidGlassCard';
import type { WorkspaceTab } from './Navbar';

interface Props {
  data: DashboardData;
  specs: SpecsData | null;
  onSwitchTab: (tab: WorkspaceTab) => void;
  onOpenBrand: (brandId: string) => void;
}

const TOP3_MAKERS = [
  { rank: 1, name: '春风动力', brandId: 'cfmoto', share: '22.8%', tag: '内销领跑' },
  { rank: 2, name: '钱江摩托', brandId: 'qjmotor', share: '15.5%', tag: '全系矩阵' },
  { rank: 3, name: '隆鑫无极', brandId: 'voge', share: '12.2%', tag: '高性价比' },
];

const HERO_SPRING = { type: 'spring' as const, stiffness: 280, damping: 20 };

function RadialGauge({
  progress,
  ringText,
  hot = false,
  size = 62,
}: {
  progress: number;
  ringText: string;
  hot?: boolean;
  size?: number;
}) {
  const stroke = 4.5;
  const r = (size - stroke) / 2;
  const c = size / 2;
  const clamped = Math.max(0.06, Math.min(1, progress));

  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle
          cx={c}
          cy={c}
          r={r}
          fill="none"
          stroke="var(--line2)"
          strokeWidth={stroke}
          opacity={0.4}
        />
        <motion.circle
          cx={c}
          cy={c}
          r={r}
          fill="none"
          stroke={hot ? 'var(--accent)' : 'var(--blue)'}
          strokeWidth={stroke}
          strokeLinecap="round"
          transform={`rotate(-90 ${c} ${c})`}
          initial={{ pathLength: 0 }}
          animate={{ pathLength: clamped }}
          transition={{ type: 'spring', stiffness: 160, damping: 24, delay: 0.12 }}
        />
      </svg>
      <span
        className="num"
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 11,
          fontWeight: 800,
          color: hot ? 'var(--accent)' : 'var(--ink)',
        }}
      >
        {ringText}
      </span>
    </div>
  );
}

export function HeroTelemetry({ data, specs, onSwitchTab, onOpenBrand }: Props) {
  const { stats, market, meta, brands } = data;
  const specCount = specs?.models ? Object.keys(specs.models).length : 0;
  const [mounted, setMounted] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [stackHovered, setStackHovered] = useState(false);
  const [hoveredCardIdx, setHoveredCardIdx] = useState<number | null>(null);

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    const mq = window.matchMedia('(max-width: 640px)');
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => {
      cancelAnimationFrame(id);
      mq.removeEventListener?.('change', sync);
    };
  }, []);

  const sales250 = parseFloat(market.items[0]?.value || '0') || 0;
  const sales500 = parseFloat(market.items[1]?.value || '0') || 0;
  const growth500 = parseFloat(String(market.items[1]?.delta || '107.56').replace(/[^\d.]/g, '')) || 0;

  const tierSummary = useMemo(() => {
    const dom = brands.filter((b) => b.category === CATS[0]).length;
    const jv = brands.filter((b) => b.category === CATS[1]).length;
    const imp = brands.filter((b) => b.category === CATS[2]).length;
    return { dom, jv, imp };
  }, [brands]);

  // Tachometer arc geometry (240deg sweep from -210deg to +30deg)
  const CX = 95;
  const CY = 96;
  const R = 68;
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
  const [nx, ny] = polar(needleDeg, R - 13);
  const [tx, ty] = polar(needleDeg + 180, 10);

  const kpis = [
    {
      label: '收录品牌',
      val: mounted ? stats.brandCount : 0,
      unit: '个',
      hot: false,
      dec: 0,
      progress: Math.min(1, stats.brandCount / 50),
      ringText: `${tierSummary.dom}自主`,
      sub: `自主 ${tierSummary.dom} · 合资 ${tierSummary.jv} · 进口 ${tierSummary.imp}`,
    },
    {
      label: '在售型号',
      val: mounted ? stats.modelCount : 0,
      unit: '款',
      hot: false,
      dec: 0,
      progress: stats.modelCountAll > 0 ? stats.modelCount / stats.modelCountAll : 0.88,
      ringText: `${Math.round((stats.modelCount / Math.max(stats.modelCountAll, 1)) * 100)}%`,
      sub: `含平行进口总计 ${stats.modelCountAll} 款`,
    },
    {
      label: '250cc+ 销量',
      val: mounted ? sales250 : 0,
      unit: '万辆',
      hot: true,
      dec: 2,
      progress: 0.78,
      ringText: market.items[0]?.delta || '+25.9%',
      sub: `${market.items[0]?.note || '全年'} · 行业大盘内销`,
    },
    {
      label: '500cc+ 增速',
      val: mounted ? growth500 : 0,
      unit: '%',
      hot: true,
      dec: 2,
      progress: 0.92,
      ringText: market.items[1]?.delta || '+107%',
      sub: `${sales500} 万辆 · ${market.items[1]?.note || '大排量领涨赛道'}`,
    },
  ];

  return (
    <section className="hero" id="top">
      <div className="hero-grid-bg studio-grain" aria-hidden="true">
        <div className="hero-grid-plane" />
      </div>
      <div className="hero-glow" aria-hidden="true" />

      <div className="wrap">
        <motion.div
          className="hero-copy"
          style={{ maxWidth: 860 }}
          initial={{ opacity: 0, scale: 0.985 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={HERO_SPRING}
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
              whileHover={{ y: -1, scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 360, damping: 24 }}
              className="btn btn-primary"
              href="#explorer"
            >
              开始选车 <ArrowRight size={16} />
            </motion.a>
            <motion.button
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 360, damping: 24 }}
              type="button"
              className="btn btn-ghost"
              onClick={() => onSwitchTab('insights')}
            >
              <BarChart3 size={15} /> 市场洞察
            </motion.button>
            <motion.button
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 360, damping: 24 }}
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

        {/* Asymmetric 12-Col Hero Command Stage */}
        <div className="hero-stage">
          <LiquidGlassCard
            tilt
            delay={0.05}
            className="hero-stage-left studio-surface-warm"
            specularColor="rgba(255, 74, 31, 0.15)"
          >
            <div className="hero-stage-left-inner aviation-grid">
              <div className="t-head" style={{ padding: 0, borderBottom: 'none' }}>
                <span className="t-title">REV TELEMETRY · {market.year}</span>
                <span className="live">
                  <span
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: '50%',
                      background: 'var(--mint)',
                      display: 'inline-block',
                    }}
                  />
                  实时遥测
                </span>
              </div>

              <div className="hero-odometer-row">
                <div>
                  <div style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 700, marginBottom: 4 }}>
                    参数库已收录车型
                  </div>
                  <div className="hero-odometer-num">
                    <AnimatedNumber value={mounted ? specCount : 0} />
                    <span style={{ fontSize: '0.42em', color: 'var(--muted)', marginLeft: 8, fontWeight: 700 }}>
                      / {stats.modelCountAll} 款
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--faint)', marginTop: 6 }}>
                    参数覆盖率 {Math.round(coverageRatio * 100)}% · 30 项官方与实测指标
                  </div>
                </div>

                {/* SVG Tachometer Gauge with verified needle & readout */}
                <svg
                  viewBox="0 0 190 164"
                  style={{ width: 184, flex: 'none', display: 'block' }}
                  role="img"
                  aria-label="参数覆盖转速仪表盘"
                >
                  <defs>
                    <linearGradient id="tachoGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#4d9fff" />
                      <stop offset="55%" stopColor="#ffb224" />
                      <stop offset="100%" stopColor="#ff4a1f" />
                    </linearGradient>
                  </defs>

                  <path
                    d={arcPath(START_DEG, START_DEG + SWEEP_DEG, R)}
                    fill="none"
                    stroke="var(--surface2)"
                    strokeWidth={11}
                    strokeLinecap="round"
                  />

                  <motion.path
                    d={arcPath(START_DEG, START_DEG + SWEEP_DEG, R)}
                    fill="none"
                    stroke="url(#tachoGrad)"
                    strokeWidth={11}
                    strokeLinecap="round"
                    initial={{ pathLength: 0.05 }}
                    animate={{ pathLength: mounted ? coverageRatio * 0.88 : 0.05 }}
                    transition={{ type: 'spring', stiffness: 120, damping: 22 }}
                  />

                  {Array.from({ length: 13 }).map((_, idx) => {
                    const deg = START_DEG + (SWEEP_DEG / 12) * idx;
                    const [x1, y1] = polar(deg, R - 12);
                    const [x2, y2] = polar(deg, R - 18);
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

                  <line
                    x1={tx}
                    y1={ty}
                    x2={nx}
                    y2={ny}
                    stroke="var(--accent)"
                    strokeWidth={3}
                    strokeLinecap="round"
                  />
                  <circle cx={CX} cy={CY} r={6} fill="var(--ink)" stroke="var(--accent)" strokeWidth={2.5} />
                  <text x={CX} y={CY + 34} textAnchor="middle" fill="var(--ink)" fontSize={16} fontWeight={850} className="num">
                    {Math.round(coverageRatio * 100)}%
                  </text>
                  <text x={CX} y={CY + 48} textAnchor="middle" fill="var(--faint)" fontSize={9.5}>
                    参数库覆盖
                  </text>
                </svg>
              </div>

              {/* Compact Telemetry Breakdown Strip */}
              <div className="hero-telemetry-strip">
                <div className="hero-telemetry-cell">
                  <div className="ht-k">{CATS[0]}</div>
                  <div className="ht-v num">{tierSummary.dom} 品牌</div>
                </div>
                <div className="hero-telemetry-cell">
                  <div className="ht-k">{CATS[1]}</div>
                  <div className="ht-v num">{tierSummary.jv} 品牌</div>
                </div>
                <div className="hero-telemetry-cell">
                  <div className="ht-k">{CATS[2]}</div>
                  <div className="ht-v num">{tierSummary.imp} 品牌</div>
                </div>
              </div>

              {/* Interactive Fanned Card Stack in Stitched Leather Pocket */}
              <div
                className="fanned-stack-wrap tactile-leather-pocket"
                onMouseEnter={() => setStackHovered(true)}
                onMouseLeave={() => {
                  setStackHovered(false);
                  setHoveredCardIdx(null);
                }}
              >
                <div className="fanned-stack-head">
                  <span>{market.year} 大排量内销 TOP3 厂商（CR3 50.5%）</span>
                  <span>悬停展开 · 点击直达品牌</span>
                </div>

                <div className="fanned-stack-cards">
                  {TOP3_MAKERS.map((m, idx) => {
                    const offsetFromCenter = idx - 1; // -1, 0, 1
                    const restX = offsetFromCenter * (isMobile ? 58 : 116);
                    const restRotate = offsetFromCenter * (isMobile ? 4.5 : 5.5);
                    const fanX = offsetFromCenter * (isMobile ? 76 : 158);
                    const fanRotate = offsetFromCenter * (isMobile ? 2 : 3);
                    const isActive = hoveredCardIdx === idx;

                    return (
                      <motion.button
                        key={m.brandId}
                        type="button"
                        className="fanned-card tactile-paper-ticket"
                        onClick={() => onOpenBrand(m.brandId)}
                        onMouseEnter={() => setHoveredCardIdx(idx)}
                        onMouseLeave={() => setHoveredCardIdx(null)}
                        initial={false}
                        animate={{
                          x: stackHovered ? fanX : restX,
                          y: isActive ? -12 : stackHovered ? -4 : Math.abs(offsetFromCenter) * 4,
                          rotate: isActive ? 0 : stackHovered ? fanRotate : restRotate,
                          scale: isActive ? 1.05 : 1,
                          zIndex: isActive ? 20 : 10 - idx,
                        }}
                        whileTap={{ scale: 0.97 }}
                        transition={{ type: 'spring', stiffness: 300, damping: 24 }}
                      >
                        <div className="fanned-card-rank">
                          #{m.rank} · {m.tag}
                        </div>
                        <div className="fanned-card-name">{m.name}</div>
                        <div className="tactile-paper-ticket-divider" style={{ margin: '7px 0' }} />
                        <div className="fanned-card-share num">{m.share}</div>
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            </div>
          </LiquidGlassCard>

          {/* Right 5 Cols: 2x2 Concentric Telemetry Matrix with SVG Radial Gauges */}
          <div className="hero-stage-right">
            {kpis.map((k, idx) => (
              <LiquidGlassCard
                key={k.label}
                tilt
                delay={0.08 + idx * 0.04}
                className={`gauge-tile ${k.hot ? 'hot' : ''}`}
                specularColor={k.hot ? 'rgba(255, 74, 31, 0.16)' : 'rgba(77, 159, 255, 0.14)'}
              >
                <div className="gauge-tile-inner">
                  <div className="gauge-tile-top">
                    <span className="gauge-tile-label">{k.label}</span>
                    <RadialGauge progress={mounted ? k.progress : 0} ringText={k.ringText} hot={k.hot} />
                  </div>
                  <div>
                    <div className="gauge-tile-val num">
                      <AnimatedNumber value={k.val} decimals={k.dec} />
                      <small style={{ fontSize: 12, marginLeft: 4, color: 'var(--muted)', fontWeight: 600 }}>
                        {k.unit}
                      </small>
                    </div>
                    <div className="gauge-tile-sub" style={{ marginTop: 6 }}>
                      {k.sub}
                    </div>
                  </div>
                </div>
              </LiquidGlassCard>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
