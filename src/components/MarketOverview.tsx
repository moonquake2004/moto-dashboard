import { useState } from 'react';
import type { DashboardData, MonthlyData } from '../types/moto';

interface Props {
  data: DashboardData;
  monthly: MonthlyData | null;
}

export function MarketOverview({ data, monthly }: Props) {
  const { market } = data;
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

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
          {market.items.map((it) => (
            <div key={it.label} className="panel mcard">
              <div className="m-label">{it.label}</div>
              <div className="m-val num">
                {it.value}
                <small>{it.unit}</small>
                {it.delta && <span className="m-delta">{it.delta}</span>}
              </div>
              <div className="m-note">{it.note}</div>
            </div>
          ))}
        </div>

        <div className="leaders-grid">
          <div className="panel leaders">
            <h3>250cc 以上销量前五企业</h3>
            {market.leaders250.map((name, i) => (
              <div key={name} className="lead-row">
                <span className="lead-rank num">{i + 1}</span>
                <span>{name}</span>
              </div>
            ))}
          </div>
          <div className="panel leaders">
            <h3>500cc 以上销量前五企业</h3>
            {market.leaders500.map((name, i) => (
              <div key={name} className="lead-row">
                <span className="lead-rank num">{i + 1}</span>
                <span>{name}</span>
              </div>
            ))}
            <div className="src-note">
              来源：{market.leadersSource}；{market.source}
            </div>
          </div>
        </div>

        {rows.length > 0 && last && peak && (
          <div className="panel trend">
            <div className="trend-head">
              <div>
                <h3>250cc+ 月度产销趋势</h3>
                <div className="cs">
                  {monthly?.scope} · {rows[0].month} — {last.month}（{rows.length} 个月）
                </div>
              </div>
              <div className="trend-kpis">
                <div className="tk">
                  <b className="num">{sumSales.toFixed(2)}</b>
                  <span>累计销量 万辆</span>
                </div>
                <div className="tk">
                  <b className="num">{last.sales.toFixed(2)}</b>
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
                    <b className="num">{ratio.toFixed(1)}%</b>
                    <span>达 {market.year} 全年</span>
                  </div>
                )}
              </div>
            </div>

            {/* Dynamic hover info bar (Fixes Bug #7: dynamic year parsing from r.month!) */}
            <div
              style={{
                minHeight: 24,
                fontSize: 12,
                color: 'var(--muted)',
                marginBottom: 4,
                display: 'flex',
                gap: 14,
                flexWrap: 'wrap',
              }}
            >
              {hovered ? (
                <>
                  <b style={{ color: 'var(--ink)' }}>
                    {hovered.month.slice(0, 4)} 年 {parseInt(hovered.month.slice(5), 10)} 月
                  </b>
                  <span>产量 {hovered.prod.toFixed(2)} 万辆（同比 {hovered.yoyProd > 0 ? '+' : ''}{hovered.yoyProd.toFixed(2)}%）</span>
                  <span>销量 {hovered.sales.toFixed(2)} 万辆（同比 {hovered.yoySales > 0 ? '+' : ''}{hovered.yoySales.toFixed(2)}%）</span>
                </>
              ) : (
                <span style={{ color: 'var(--faint)' }}>悬停或点击柱状图查看单月产销与同比数据</span>
              )}
            </div>

            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="svg-chart"
              role="img"
              aria-label={`${rows[0].month} 至 ${last.month} 250cc+ 月度产销趋势`}
              onMouseLeave={() => setHoverIdx(null)}
            >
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
                      opacity={isHover ? 0.55 : 0}
                    />
                    <rect
                      x={xg}
                      y={y(r.prod)}
                      width={barW}
                      height={Math.max(1, (r.prod / maxVal) * ih)}
                      fill="var(--jv)"
                      fillOpacity={isHover ? 0.95 : 0.72}
                      rx={2}
                    />
                    <rect
                      x={xs}
                      y={y(r.sales)}
                      width={barW}
                      height={Math.max(1, (r.sales / maxVal) * ih)}
                      fill="var(--dom)"
                      fillOpacity={isHover ? 1 : 0.88}
                      rx={2}
                    />
                    {(i === rows.length - 1 || isHover) && (
                      <text x={cx} y={y(Math.max(r.prod, r.sales)) - 5} textAnchor="middle" fill="var(--ink)" fontSize={10.5} fontWeight={700}>
                        {r.sales.toFixed(2)}
                      </text>
                    )}
                    <text x={cx} y={H - 8} textAnchor="middle" fill="var(--faint)" fontSize={10}>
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
          </div>
        )}
      </div>
    </section>
  );
}
