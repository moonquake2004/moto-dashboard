import { useAutoAnimate } from '@formkit/auto-animate/react';
import { Award, Building2, Layers, Star } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import type { Brand, DashboardData } from '../types/moto';
import { CATS, CAT_COLOR } from '../utils/filters';
import { AnimatedNumber } from './AnimatedNumber';
import { LiquidGlassCard } from './LiquidGlassCard';
import { SpotlightCard } from './SpotlightCard';

interface BrandGarageProps {
  data: DashboardData;
  favs: string[];
  onToggleFav: (brandId: string) => void;
  onOpenBrand: (brandId: string) => void;
}

function azLetter(b: Brand): string {
  const c = (b.nameEn || '').toUpperCase().charAt(0);
  return /[A-Z]/.test(c) ? c : '#';
}

function GarageRadialGauge({ ratio, label }: { ratio: number; label: string }) {
  const size = 64;
  const stroke = 5;
  const r = (size - stroke) / 2;
  const c = size / 2;
  const clamped = Math.max(0.06, Math.min(1, ratio));

  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={c} cy={c} r={r} fill="none" stroke="var(--line2)" strokeWidth={stroke} opacity={0.4} />
        <motion.circle
          cx={c}
          cy={c}
          r={r}
          fill="none"
          stroke="var(--blue)"
          strokeWidth={stroke}
          strokeLinecap="round"
          transform={`rotate(-90 ${c} ${c})`}
          initial={{ pathLength: 0 }}
          animate={{ pathLength: clamped }}
          transition={{ type: 'spring', stiffness: 180, damping: 24 }}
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
          fontWeight: 850,
          color: 'var(--ink)',
        }}
      >
        {label}
      </span>
    </div>
  );
}

export function BrandGarage({ data, favs, onToggleFav, onOpenBrand }: BrandGarageProps) {
  const [az, setAz] = useState('');
  const [catFilter, setCatFilter] = useState<'全部' | '收藏' | string>('全部');
  const [gridRef] = useAutoAnimate<HTMLDivElement>({ duration: 220 });

  const azCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const b of data.brands) {
      const l = azLetter(b);
      counts[l] = (counts[l] || 0) + 1;
    }
    return counts;
  }, [data.brands]);

  const letters = useMemo(() => Object.keys(azCounts).sort(), [azCounts]);

  const visibleBrands = useMemo(() => {
    return data.brands.filter((b) => {
      if (az && azLetter(b) !== az) return false;
      if (catFilter === '收藏') return favs.includes(b.id);
      if (catFilter !== '全部') return b.category === catFilter;
      return true;
    });
  }, [data.brands, az, catFilter, favs]);

  const totalModelsShown = useMemo(
    () => visibleBrands.reduce((sum, b) => sum + b.modelCount, 0),
    [visibleBrands],
  );
  const activeBrandsCount = useMemo(
    () => visibleBrands.filter((b) => b.modelCount > 0).length,
    [visibleBrands],
  );
  const maxModelsInView = useMemo(
    () => Math.max(...visibleBrands.map((b) => b.modelCount), 1),
    [visibleBrands],
  );
  const fleetKing = useMemo(() => {
    if (!visibleBrands.length) return null;
    return [...visibleBrands].sort((a, b) => b.modelCount - a.modelCount)[0];
  }, [visibleBrands]);

  const catTabs = ['全部', ...CATS, '收藏'];

  return (
    <section className="sec" id="garage">
      <div className="wrap">
        <div className="sec-head">
          <h2>品牌车库</h2>
          <div className="desc">
            当前展示 <b className="num"><AnimatedNumber value={visibleBrands.length} /></b> / {data.stats.brandCount} 个品牌 · 点击卡片查看品牌全部车型与存疑核查 · ☆ 收藏到本地
          </div>
        </div>

        {/* 3-Card Telemetry Command Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
            gap: 14,
            marginBottom: 14,
          }}
        >
          <LiquidGlassCard tilt className="panel studio-surface-warm" specularColor="rgba(255, 74, 31, 0.16)">
            <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: '100%', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Building2 size={14} style={{ color: 'var(--accent)' }} /> 当前车库品牌
                </span>
                <span className="dm-pill good">{catFilter}</span>
              </div>
              <div className="num" style={{ fontSize: 36, fontWeight: 900, lineHeight: 1.05, color: 'var(--ink)' }}>
                <AnimatedNumber value={visibleBrands.length} />
                <span style={{ fontSize: 13, color: 'var(--muted)', marginLeft: 6, fontWeight: 700 }}>
                  个 · {totalModelsShown} 款在售
                </span>
              </div>
              <button
                type="button"
                className={`mini-btn ${catFilter === '收藏' ? 'on' : ''}`}
                style={{ alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                onClick={() => setCatFilter((prev) => (prev === '收藏' ? '全部' : '收藏'))}
              >
                <Star size={13} fill={catFilter === '收藏' ? 'currentColor' : 'none'} />
                {catFilter === '收藏' ? '显示全部品牌' : `只看已收藏 (${favs.length})`}
              </button>
            </div>
          </LiquidGlassCard>

          <LiquidGlassCard tilt delay={0.04} className="panel" specularColor="rgba(77, 159, 255, 0.15)">
            <div style={{ padding: '16px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '100%', gap: 14 }}>
              <div>
                <div style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Layers size={14} style={{ color: 'var(--blue)' }} /> 在售活跃品牌
                </div>
                <div className="num" style={{ fontSize: 32, fontWeight: 900, lineHeight: 1.1, marginTop: 8, color: 'var(--ink)' }}>
                  <AnimatedNumber value={activeBrandsCount} />
                  <span style={{ fontSize: 13, color: 'var(--muted)', marginLeft: 5, fontWeight: 700 }}>
                    / {visibleBrands.length} 个
                  </span>
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--faint)', marginTop: 6 }}>
                  已本地化官方 Logo {data.stats.logoCount} 个
                </div>
              </div>
              <GarageRadialGauge
                ratio={visibleBrands.length > 0 ? activeBrandsCount / visibleBrands.length : 0}
                label={`${visibleBrands.length > 0 ? Math.round((activeBrandsCount / visibleBrands.length) * 100) : 0}%`}
              />
            </div>
          </LiquidGlassCard>

          <LiquidGlassCard tilt delay={0.08} className="panel tactile-paper-ticket" specularColor="rgba(255, 178, 36, 0.16)">
            <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: '100%', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 11.5, fontWeight: 850, color: 'var(--accent)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Award size={13} /> 当前阵营车款王
                </span>
                {fleetKing && (
                  <span className="tag" style={{ color: CAT_COLOR[fleetKing.category] || 'var(--ink)' }}>
                    {fleetKing.category}
                  </span>
                )}
              </div>
              {fleetKing ? (
                <>
                  <button
                    type="button"
                    className="t-name-btn"
                    style={{ fontSize: 16, fontWeight: 850, textAlign: 'left', padding: 0 }}
                    onClick={() => onOpenBrand(fleetKing.id)}
                  >
                    {fleetKing.name} {fleetKing.nameEn ? `· ${fleetKing.nameEn}` : ''}
                  </button>
                  <div className="tactile-paper-ticket-divider" />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: 12.5 }}>
                    <span style={{ color: 'var(--muted)' }}>{fleetKing.company || '点击查看车型矩阵'}</span>
                    <span className="num" style={{ fontWeight: 850, color: 'var(--accent)' }}>
                      {fleetKing.modelCount} 款在售
                    </span>
                  </div>
                </>
              ) : (
                <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>当前筛选下暂无品牌</div>
              )}
            </div>
          </LiquidGlassCard>
        </div>

        <LiquidGlassCard className="panel bd-panel aviation-grid" specularColor="rgba(255, 74, 31, 0.1)">
          {/* Category Filter Pills */}
          <div className="chips-row" style={{ marginTop: 0, marginBottom: 10 }}>
            <span className="ch-lbl">品牌阵营</span>
            {catTabs.map((c) => {
              const active = catFilter === c;
              return (
                <button
                  key={c}
                  type="button"
                  className={`chip-tab ${active ? 'on' : ''}`}
                  style={{ position: 'relative', zIndex: 1 }}
                  onClick={() => setCatFilter(c)}
                >
                  {active && (
                    <motion.span
                      layoutId="garage-cat-pill"
                      style={{
                        position: 'absolute',
                        inset: 0,
                        borderRadius: 'inherit',
                        background: 'var(--accent)',
                        zIndex: -1,
                      }}
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    />
                  )}
                  {c === '收藏' ? `★ 收藏 (${favs.length})` : c}
                </button>
              );
            })}
          </div>

          {/* A-Z Filter Row */}
          <div className="az-row" role="group" aria-label="按英文名首字母筛选品牌">
            <span className="ch-lbl">按英文名</span>
            <button
              type="button"
              className={`az ${az === '' ? 'on' : ''}`}
              style={{ position: 'relative', zIndex: 1 }}
              onClick={() => setAz('')}
            >
              {az === '' && (
                <motion.span
                  layoutId="garage-az-pill"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    borderRadius: 'inherit',
                    background: 'var(--accent)',
                    zIndex: -1,
                  }}
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                />
              )}
              全部 {data.brands.length}
            </button>
            {letters.map((l) => {
              const active = az === l;
              return (
                <button
                  key={l}
                  type="button"
                  className={`az ${active ? 'on' : ''}`}
                  style={{ position: 'relative', zIndex: 1 }}
                  title={`${l} 开头的 ${azCounts[l]} 个品牌`}
                  onClick={() => setAz((prev) => (prev === l ? '' : l))}
                >
                  {active && (
                    <motion.span
                      layoutId="garage-az-pill"
                      style={{
                        position: 'absolute',
                        inset: 0,
                        borderRadius: 'inherit',
                        background: 'var(--accent)',
                        zIndex: -1,
                      }}
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    />
                  )}
                  {l}
                </button>
              );
            })}
          </div>

          <div ref={gridRef} className="garage-grid" style={{ marginTop: 14 }}>
            {visibleBrands.map((b) => {
              const faved = favs.includes(b.id);
              const barPct = b.modelCount > 0 ? Math.max(8, (b.modelCount / maxModelsInView) * 100) : 0;
              const catColor = CAT_COLOR[b.category] || 'var(--accent)';
              return (
                <SpotlightCard
                  key={b.id}
                  tilt
                  className="g-card"
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenBrand(b.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenBrand(b.id);
                    }
                  }}
                >
                  <button
                    type="button"
                    className={`fav-btn ${faved ? 'on' : ''}`}
                    aria-pressed={faved}
                    aria-label={faved ? `取消收藏 ${b.name}` : `收藏 ${b.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFav(b.id);
                    }}
                  >
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.span
                        key={faved ? 'star-on' : 'star-off'}
                        initial={{ opacity: 0, scale: 0.75, filter: 'blur(2px)' }}
                        animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                        exit={{ opacity: 0, scale: 0.75, filter: 'blur(2px)' }}
                        transition={{ type: 'spring', stiffness: 400, damping: 26 }}
                        style={{ display: 'inline-block' }}
                      >
                        {faved ? '★' : '☆'}
                      </motion.span>
                    </AnimatePresence>
                  </button>
                  <div className={`g-logo ${b.logoDark ? 'dark' : ''}`}>
                    {b.logo.file ? (
                      <img src={`${import.meta.env.BASE_URL}${b.logo.file}`} alt={`${b.name} Logo`} loading="lazy" />
                    ) : (
                      <span className="g-fb">{b.nameEn || b.name}</span>
                    )}
                  </div>
                  <div className="g-name">{b.name}</div>
                  <div className="g-meta">
                    <span className="dot" style={{ background: catColor }} />
                    <span className="num">{b.modelCount} 款在售</span>
                  </div>
                  <div
                    className="bar-track"
                    style={{ width: '100%', height: 4, marginTop: 8, background: 'var(--surface2)' }}
                    aria-hidden="true"
                  >
                    {barPct > 0 && (
                      <motion.span
                        style={{
                          width: `${barPct}%`,
                          backgroundColor: catColor,
                          display: 'block',
                          height: '100%',
                          borderRadius: 99,
                          transformOrigin: 'left center',
                        }}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{ type: 'spring', stiffness: 260, damping: 28 }}
                      />
                    )}
                  </div>
                </SpotlightCard>
              );
            })}
          </div>
        </LiquidGlassCard>
      </div>
    </section>
  );
}
