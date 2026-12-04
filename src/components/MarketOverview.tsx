import NumberFlow from '@number-flow/react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import type { DashboardData, MonthlyData } from '../types/moto';
import { SpotlightCard } from './SpotlightCard';

interface Props {
  data: DashboardData;
  monthly: MonthlyData | null;
}

export function MarketOverview({ data, monthly }: Props) {
  const { market } = data;
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const rows = (monthly?.series || []).filter(
    (r) => r && r.month && Number.isFinite(r.prod) && Number.isFinite(r.sales),
  );
  const maxVal = Math.ceil(
    (rows.reduce((m, r) => Math.max(m, r.prod, r.sales), 1) || 1) * 1.18,
  );
  const W = 760;
  const H = 225;
  const padL = 36;
  const padR = 10;
  const padT = 22;
  const padB = 26;
  const iw = W - padL - padR;
  const ih = H - padT - padB;
  const step = rows.length ? iw / rows.length : 1;
  const barW = Math.min(20, step * 0.3);
  const y = (v: number) => padT + ih - (v / maxVal) * ih;

  const gridTicks: number[] = [];
  const tickStep = Math.max(2, Math.ceil(maxVal / 5));
  for (let g = 0; g <= maxVal; g += tickStep) gridTicks.push(g);

  const sumSales = rows.reduce((a, r) => a + r.sales, 0);
  const last = rows[rows.length - 1];
  const peak = rows.length ? [...rows].sort((a, b) => b.sales - a.sales)[0] : null;
  const annual2025 = parseFloat(String(market.items[0]?.value || '').replace(/[^\d.]/g, ''));
  const ratio = annual2025 > 0 ? (sumSales / annual2025) * 100 : null;
  const hovered = hoverIdx != null ? rows[hoverIdx] : null;

  return (
    <section className="sec" id="market">
      <div className="wrap">
        <div className="sec-head">
          <h2>市场大盘 · {market.year} 年</h2>
          <div className="desc">权威行业口径，用于理解品牌格局与增长周期</div>
        </div>

        <div className="market-grid">
          {market.items.map((it, idx) => {
            const numVal = parseFloat(it.value) || 0;
            const dec = it.value.includes('.') ? (it.value.split('.')[1]?.length || 1) : 0;
            return (
              <motion.div
                key={it.label}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: idx * 0.06, ease: [0.22, 1, 0.36, 1] }}
              >
                <SpotlightCard className="panel mcard" tilt>
                  <div className="m-label">{it.label}</div>
                  <div className="m-val num">
                    <NumberFlow
                      value={mounted ? numVal : 0}
                      format={dec > 0 ? { minimumFractionDigits: dec, maximumFractionDigits: dec } : undefined}
                    />
                    <small>{it.unit}</small>
                    {it.delta && <span className="m-delta">{it.delta}</span>}
                  </div>
                  <div className="m-note">{it.note}</div>
                </SpotlightCard>
              </motion.div>
            );
          })}
        </div>

        <div className="leaders-grid">
          {[
            { title: '250cc 以上销量前五企业', list: market.leaders250, note: '' },
            {
              title: '500cc 以上销量前五企业',
              list: market.leaders500,
              note: `来源：${market.leadersSource}；${market.source}`,
            },
          ].map((panel, pIdx) => (
            <motion.div
              key={panel.title}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.38, delay: 0.16 + pIdx * 0.08, ease: [0.22, 1, 0.36, 1] }}
            >
              <SpotlightCard className="panel leaders">
                <h3>{panel.title}</h3>
                {panel.list.map((name, i) => (
                  <motion.div
                    key={name}
                    className="lead-row"
                    whileHover={{ x: 4 }}
                    transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                  >
                    <span className="lead-rank num">{i + 1}</span>
                    <span>{name}</span>
                  </motion.div>
                ))}
                {panel.note && <div className="src-note">{panel.note}</div>}
              </SpotlightCard>
            </motion.div>
          ))}
        </div>

        {rows.length > 0 && last && peak && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
          >
            <SpotlightCard className="panel trend border-beam">
              <div className="trend-head">
                <div>
                  <h3>250cc+ 月度产销趋势</h3>
                  <div className="cs">
                    {monthly?.scope} · {rows[0].month} — {last.month}（{rows.length} 个月）
                  </div>
                </div>
                <div className="trend-kpis">
                  <div className="tk">
                    <b className="num">
                      <NumberFlow value={mounted ? sumSales : 0} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} />
                    </b>
                    <span>累计销量 万辆</span>
                  </div>
                  <div className="tk">
                    <b className="num">
                      <NumberFlow value={mounted ? last.sales : 0} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} />
                    </b>
                    <span>
                      {parseInt(last.month.slice(5), 10)} 月销量 · 同比{' '}
                      <span className={last.yoySales >= 0 ? 'pos' : 'neg'}>
                        {last.yoySales > 0 ? '+' : ''}
                        {last.yoySales.toFixed(2)}%
                      </span>
                    </span>
                  </div>
                  <div className="tk">
                    <b className="num">{parseInt(peak.month.slice(5), 10)} 月</b>
                    <span>峰值 {peak.sales.toFixed(2)} 万辆</span>
                  </div>
                  {ratio != null && (
                    <div className="tk">
                      <b className="num">
                        <NumberFlow value={mounted ? ratio : 0} format={{ minimumFractionDigits: 1, maximumFractionDigits: 1 }} />%
                      </b>
                      <span>达 {market.year} 全年</span>
                    </div>
                  )}
                </div>
              </div>

              <div
                style={{
                  minHeight: 26,
                  fontSize: 12,
                  color: 'var(--muted)',
                  marginBottom: 4,
                  display: 'flex',
                  gap: 14,
                  flexWrap: 'wrap',
                  alignItems: 'center',
                }}
              >
                {hovered ? (
                  <div className="glass-pill">
                    <span className="dm-pill good">
                      {hovered.month.slice(0, 4)} 年 {parseInt(hovered.month.slice(5), 10)} 月
                    </span>
                    <span>
                      产量 <b className="num" style={{ color: 'var(--ink)' }}>{hovered.prod.toFixed(2)}</b> 万辆（同比{' '}
                      <span className={hovered.yoyProd >= 0 ? 'pos' : 'neg'}>
                        {hovered.yoyProd > 0 ? '+' : ''}
                        {hovered.yoyProd.toFixed(2)}%
                      </span>
                      ）
                    </span>
                    <span>
                      销量 <b className="num" style={{ color: 'var(--ink)' }}>{hovered.sales.toFixed(2)}</b> 万辆（同比{' '}
                      <span className={hovered.yoySales >= 0 ? 'pos' : 'neg'}>
                        {hovered.yoySales > 0 ? '+' : ''}
                        {hovered.yoySales.toFixed(2)}%
                      </span>
                      ）
                    </span>
                  </div>
                ) : (
                  <span style={{ color: 'var(--faint)' }}>悬停或点击液态玻璃柱体查看单月产销与同比</span>
                )}
              </div>

              <svg
                viewBox={`0 0 ${W} ${H}`}
                className="svg-chart"
                role="img"
                aria-label={`${rows[0].month} 至 ${last.month} 250cc+ 月度产销趋势`}
                onMouseLeave={() => setHoverIdx(null)}
              >
                <defs>
                  <linearGradient id="glassProd" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#93c5fd" stopOpacity="0.95" />
                    <stop offset="35%" stopColor="#4d9fff" stopOpacity="0.72" />
                    <stop offset="100%" stopColor="#1e40af" stopOpacity="0.45" />
                  </linearGradient>
                  <linearGradient id="glassSales" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#ffb224" stopOpacity="0.98" />
                    <stop offset="35%" stopColor="#ff4a1f" stopOpacity="0.82" />
                    <stop offset="100%" stopColor="#9a1b00" stopOpacity="0.52" />
                  </linearGradient>
                  <linearGradient id="glassShine" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#ffffff" stopOpacity="0.55" />
                    <stop offset="55%" stopColor="#ffffff" stopOpacity="0.08" />
                    <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                  </linearGradient>
                  <filter id="glassGlow" x="-20%" y="-20%" width="140%" height="140%">
                    <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#ff4a1f" floodOpacity="0.28" />
                  </filter>
                </defs>
                {gridTicks.map((g) => (
                  <g key={g}>
                    <line
                      x1={padL}
                      x2={W - padR}
                      y1={y(g)}
                      y2={y(g)}
                      stroke="var(--line2)"
                      strokeDasharray="3 4"
                      opacity={0.55}
                    />
                    <text x={padL - 7} y={y(g) + 3} textAnchor="end" fill="var(--faint)" fontSize={10}>
                      {g}
                    </text>
                  </g>
                ))}

                {rows.map((r, i) => {
                  const cx = padL + step * (i + 0.5);
                  const xg = cx - barW - 2;
                  const xs = cx + 2;
                  const isHover = hoverIdx === i;
                  const hProd = Math.max(1, (r.prod / maxVal) * ih);
                  const hSales = Math.max(1, (r.sales / maxVal) * ih);
                  const baseY = padT + ih;
                  return (
                    <g
                      key={r.month}
                      onMouseEnter={() => setHoverIdx(i)}
                      onClick={() => setHoverIdx(i)}
                      style={{ cursor: 'pointer' }}
                    >
                      <rect
                        x={cx - step / 2}
                        y={padT}
                        width={step}
                        height={ih}
                        fill={isHover ? 'var(--surface2)' : 'transparent'}
                        opacity={isHover ? 0.65 : 0}
                      />
                      <motion.rect
                        x={xg}
                        width={barW}
                        fill="url(#glassProd)"
                        stroke="rgba(255,255,255,0.45)"
                        strokeWidth={0.8}
                        fillOpacity={isHover ? 1 : 0.88}
                        rx={5}
                        initial={{ y: baseY, height: 0 }}
                        animate={{ y: y(r.prod), height: hProd }}
                        transition={{ type: 'spring', bounce: 0, duration: 0.5, delay: 0.06 + i * 0.035 }}
                      />
                      <motion.rect
                        x={xg + 2}
                        width={Math.max(2, barW * 0.32)}
                        fill="url(#glassShine)"
                        rx={3}
                        initial={{ y: baseY, height: 0 }}
                        animate={{ y: y(r.prod) + 2, height: Math.max(0, hProd - 4) }}
                        transition={{ type: 'spring', bounce: 0, duration: 0.5, delay: 0.06 + i * 0.035 }}
                        style={{ pointerEvents: 'none' }}
                      />
                      <motion.rect
                        x={xs}
                        width={barW}
                        fill="url(#glassSales)"
                        stroke="rgba(255,255,255,0.52)"
                        strokeWidth={0.8}
                        filter={isHover ? 'url(#glassGlow)' : undefined}
                        fillOpacity={isHover ? 1 : 0.92}
                        rx={5}
                        initial={{ y: baseY, height: 0 }}
                        animate={{ y: y(r.sales), height: hSales }}
                        transition={{ type: 'spring', bounce: 0, duration: 0.5, delay: 0.1 + i * 0.035 }}
                      />
                      <motion.rect
                        x={xs + 2}
                        width={Math.max(2, barW * 0.32)}
                        fill="url(#glassShine)"
                        rx={3}
                        initial={{ y: baseY, height: 0 }}
                        animate={{ y: y(r.sales) + 2, height: Math.max(0, hSales - 4) }}
                        transition={{ type: 'spring', bounce: 0, duration: 0.5, delay: 0.1 + i * 0.035 }}
                        style={{ pointerEvents: 'none' }}
                      />
                      {(i === rows.length - 1 || isHover) && (
                        <text x={cx} y={y(Math.max(r.prod, r.sales)) - 5} textAnchor="middle" fill="var(--ink)" fontSize={10.5} fontWeight={700}>
                          {r.sales.toFixed(2)}
                        </text>
                      )}
                      <text x={cx} y={H - 8} textAnchor="middle" fill={isHover ? 'var(--ink)' : 'var(--faint)'} fontWeight={isHover ? 700 : 400} fontSize={10}>
                        {parseInt(r.month.slice(5), 10)}月
                      </text>
                    </g>
                  );
                })}

                <line x1={padL} x2={W - padR} y1={padT + ih} y2={padT + ih} stroke="var(--faint)" />
                <line x1={padL} x2={padL} y1={padT} y2={padT + ih} stroke="var(--faint)" />
              </svg>

              <div className="legend-row">
                <span>
                  <i style={{ background: 'var(--jv)' }} />
                  产量
                </span>
                <span>
                  <i style={{ background: 'var(--dom)' }} />
                  销量
                </span>
                <span style={{ color: 'var(--faint)' }}>
                  单位：万辆 · 来源：中国摩托车商会（抓取于 {monthly?.lastFetched}）
                </span>
              </div>
            </SpotlightCard>
          </motion.div>
        )}
      </div>
    </section>
  );
}
