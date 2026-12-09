import { Share2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect } from 'react';
import type { Brand, CompareRef, SpecsData } from '../types/moto';
import { bandOf } from '../utils/filters';
import { RADAR_AXES, computeRadarScores, estimateRangeKm } from '../utils/insights';
import { SPEC_GROUPS, specOf, specVal } from '../utils/specs';

interface CompareModalProps {
  open: boolean;
  cmp: CompareRef[];
  brandById: Record<string, Brand>;
  specs: SpecsData | null;
  onRemove: (brandId: string, modelIndex: number) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

const BAR_COLORS = ['#ff4a1f', '#4d9fff', '#2fd6a3', '#b78cff'];

export function CompareModal({
  open,
  cmp,
  brandById,
  specs,
  onRemove,
  onClose,
  onToast,
}: CompareModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const items = open
    ? cmp
        .map((c) => {
          const b = brandById[c.brandId];
          const m = b?.models[c.modelIndex];
          return b && m ? { b, m, mi: c.modelIndex, s: specOf(specs, b.name, m.name) } : null;
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
    : [];

  const canShow = open && items.length >= 2;

  const prices = items.map((x) => x.m.priceMin).filter((n): n is number => n != null);
  const minP = prices.length ? Math.min(...prices) : null;
  const ccs = items.map((x) => x.m.cc).filter((n): n is number => n != null);
  const maxC = ccs.length ? Math.max(...ccs) : null;

  const radarScores = computeRadarScores(items.map((x) => ({ model: x.m, spec: x.s })));

  // Radar SVG geometry
  const CX = 130;
  const CY = 120;
  const R = 84;
  const angleFor = (idx: number) => (-Math.PI / 2) + (idx * 2 * Math.PI) / RADAR_AXES.length;
  const pointFor = (idx: number, ratio: number) => {
    const a = angleFor(idx);
    return `${(CX + Math.cos(a) * R * ratio).toFixed(1)},${(CY + Math.sin(a) * R * ratio).toFixed(1)}`;
  };

  const visualMetrics: { label: string; unit: string; values: (number | null)[] }[] = [
    { label: '最大功率', unit: 'kW', values: items.map((x) => (typeof x.s?.kw === 'number' ? x.s.kw : null)) },
    { label: '最大扭矩', unit: 'N·m', values: items.map((x) => (typeof x.s?.nm === 'number' ? x.s.nm : null)) },
    {
      label: '推重比',
      unit: 'kW/100kg',
      values: items.map((x) =>
        x.s?.kw && x.s?.weight ? Number(((x.s.kw / x.s.weight) * 100).toFixed(2)) : null,
      ),
    },
    {
      label: '起售价',
      unit: '万元',
      values: items.map((x) => (x.m.priceMin != null ? Number((x.m.priceMin / 10000).toFixed(2)) : null)),
    },
  ];

  const shareCompare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      onToast('已复制当前对比链接，可直接分享给车友');
    } catch {
      onToast('请直接复制浏览器地址栏链接');
    }
  };

  return (
    <AnimatePresence>
      {canShow && (
        <div className="modal-wrap" role="dialog" aria-modal="true" aria-label="多车参数对比">
          <motion.div
            className="scrim"
            onClick={onClose}
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
          />
          <motion.div
            className="modal-box"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 38 }}
          >
        <div className="cm-head">
          <h3 style={{ margin: 0, fontSize: 15.5 }}>车型六维横评（{items.length} 款）</h3>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="mini-btn"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
              onClick={shareCompare}
            >
              <Share2 size={13} /> 复制对比链接
            </button>
            <button type="button" className="mini-btn" onClick={onClose}>
              <X size={14} /> 关闭
            </button>
          </div>
        </div>

        {/* Hexagonal Radar Chart + Bar Metrics */}
        <div className="radar-wrap">
          <div>
            <svg viewBox="0 0 260 240" style={{ width: '100%', display: 'block' }} role="img" aria-label="六维能力雷达图">
              {[0.33, 0.66, 1].map((ring) => (
                <polygon
                  key={ring}
                  points={RADAR_AXES.map((_, idx) => pointFor(idx, ring)).join(' ')}
                  fill="none"
                  stroke="var(--line2)"
                  strokeDasharray={ring < 1 ? '2 3' : undefined}
                />
              ))}
              {RADAR_AXES.map((axis, idx) => {
                const a = angleFor(idx);
                const x2 = CX + Math.cos(a) * R;
                const y2 = CY + Math.sin(a) * R;
                const lx = CX + Math.cos(a) * (R + 22);
                const ly = CY + Math.sin(a) * (R + 16);
                return (
                  <g key={axis.key}>
                    <line x1={CX} y1={CY} x2={x2} y2={y2} stroke="var(--line)" />
                    <text x={lx} y={ly + 3} textAnchor="middle" fill="var(--muted)" fontSize={10}>
                      {axis.label}
                    </text>
                  </g>
                );
              })}
              {radarScores.map((scores, idx) => (
                <polygon
                  key={idx}
                  points={scores.map((sc, ax) => pointFor(ax, Math.max(0.15, sc / 100))).join(' ')}
                  fill={BAR_COLORS[idx % BAR_COLORS.length]}
                  fillOpacity={0.18}
                  stroke={BAR_COLORS[idx % BAR_COLORS.length]}
                  strokeWidth={2}
                />
              ))}
            </svg>
          </div>

          <div className="vis-cmp" style={{ padding: 0, border: 'none', background: 'transparent' }}>
            {visualMetrics.map((metric) => {
              const nums = metric.values.filter((v): v is number => v != null);
              const max = Math.max(...nums, 1);
              return (
                <div key={metric.label} className="vis-card">
                  <h4>
                    {metric.label}（{metric.unit}）
                  </h4>
                  {items.map((it, idx) => {
                    const val = metric.values[idx];
                    const pct = val != null ? Math.max(6, (val / max) * 100) : 0;
                    return (
                      <div key={`${it.b.id}-${it.mi}`} className="vis-row">
                        <div className="vis-row-top">
                          <span>{it.m.name}</span>
                          <b className="num">{val != null ? val : '—'}</b>
                        </div>
                        <div className="vis-track">
                          <div className="vis-fill" style={{ width: `${pct}%`, background: BAR_COLORS[idx % BAR_COLORS.length] }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>

        <table className="cmp">
          <thead>
            <tr>
              <th className="rowh">车型</th>
              {items.map((x, idx) => (
                <th key={`${x.b.id}-${x.mi}`}>
                  <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: BAR_COLORS[idx % BAR_COLORS.length], marginRight: 6 }} />
                  <span style={{ fontSize: 14, fontWeight: 800 }}>{x.m.name}</span>
                  <div style={{ fontSize: 11, color: 'var(--faint)', marginTop: 2 }}>
                    {x.b.name} · {x.m.type} ·{' '}
                    <button
                      type="button"
                      className="link-btn"
                      onClick={() => onRemove(x.b.id, x.mi)}
                    >
                      移出
                    </button>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="rowh">官方指导价</td>
              {items.map((x) => {
                const isBest =
                  minP != null &&
                  x.m.priceMin === minP &&
                  items.filter((y) => y.m.priceMin === minP).length === 1;
                return (
                  <td key={`${x.b.id}-${x.mi}`} className={isBest ? 'best' : ''}>
                    <span className="t-price num">{x.m.price || '未公布'}</span>
                    {isBest && <span className="best-tag">最低价</span>}
                  </td>
                );
              })}
            </tr>
            <tr>
              <td className="rowh">排量</td>
              {items.map((x) => {
                const isBest =
                  maxC != null &&
                  x.m.cc === maxC &&
                  items.filter((y) => y.m.cc === maxC).length === 1;
                return (
                  <td key={`${x.b.id}-${x.mi}`} className={isBest ? 'best' : ''}>
                    <span className="num">{x.m.cc ? `${x.m.cc} cc` : '—'}</span>
                    {isBest && <span className="best-tag">最大</span>}
                  </td>
                );
              })}
            </tr>
            <tr>
              <td className="rowh">参考续航</td>
              {items.map((x) => {
                const rg = estimateRangeKm(typeof x.s?.tank === 'number' ? x.s.tank : null, x.m.cc);
                return (
                  <td key={`${x.b.id}-${x.mi}`} className="num" style={{ color: rg ? 'var(--mint)' : 'var(--faint)' }}>
                    {rg ? `约 ${rg.minKm}–${rg.maxKm} km` : '—'}
                  </td>
                );
              })}
            </tr>
            <tr>
              <td className="rowh">价格档位</td>
              {items.map((x) => (
                <td key={`${x.b.id}-${x.mi}`}>{bandOf(x.m)}</td>
              ))}
            </tr>

            {SPEC_GROUPS.map((grp) => (
              <CompareSpecGroup key={grp.g} group={grp} items={items} />
            ))}
          </tbody>
        </table>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

function CompareSpecGroup({
  group,
  items,
}: {
  group: (typeof SPEC_GROUPS)[number];
  items: { b: Brand; mi: number; s: ReturnType<typeof specOf> }[];
}) {
  return (
    <>
      <tr className="grp">
        <td colSpan={items.length + 1}>{group.g}</td>
      </tr>
      {group.rows.map((row) => {
        const vals = items.map((x) => specVal(x.s, row));
        const nums = vals.filter((v): v is number => typeof v === 'number');
        let bestVal: number | null = null;
        if (nums.length > 1 && row.best) {
          const cand = row.best === 'max' ? Math.max(...nums) : Math.min(...nums);
          if (nums.filter((n) => n === cand).length === 1) bestVal = cand;
        }
        return (
          <tr key={row.k}>
            <td className="rowh">{row.l}</td>
            {items.map((x, idx) => {
              const v = vals[idx];
              const isBest = bestVal != null && typeof v === 'number' && v === bestVal;
              const txt =
                v == null
                  ? '—'
                  : typeof v === 'number'
                    ? `${row.digits != null ? v.toFixed(row.digits) : v}${row.u ? ` ${row.u}` : ''}`
                    : `${v}${row.u ? ` ${row.u}` : ''}`;
              return (
                <td key={`${x.b.id}-${x.mi}`} className={isBest ? 'best' : ''} style={{ color: v == null ? 'var(--faint)' : undefined }}>
                  {txt}
                  {isBest && <span className="best-tag">最优</span>}
                </td>
              );
            })}
          </tr>
        );
      })}
    </>
  );
}
