import { useMemo, useState } from 'react';
import type { Brand, CompareRef, DashboardData, MotoModel, SpecsData } from '../types/moto';
import { specOf } from '../utils/specs';

interface BudgetExplorerProps {
  data: DashboardData;
  specs: SpecsData | null;
  cmp: CompareRef[];
  onToggleCmp: (brandId: string, modelIndex: number) => void;
  onAddBatchCmp: (refs: CompareRef[]) => void;
  onOpenModel: (brandId: string, modelIndex: number) => void;
}

const PRESETS = [
  { lo: 0, hi: 1, label: '1 万以下' },
  { lo: 1, hi: 2, label: '1–2 万' },
  { lo: 2, hi: 3, label: '2–3 万' },
  { lo: 3, hi: 5, label: '3–5 万' },
  { lo: 5, hi: 8, label: '5–8 万' },
  { lo: 8, hi: 0, label: '8 万以上' },
];

export function BudgetExplorer({
  data,
  specs,
  cmp,
  onToggleCmp,
  onAddBatchCmp,
  onOpenModel,
}: BudgetExplorerProps) {
  const [minWan, setMinWan] = useState('2');
  const [maxWan, setMaxWan] = useState('3');
  const [expanded, setExpanded] = useState(false);

  const result = useMemo(() => {
    let lo = parseFloat(minWan);
    if (Number.isNaN(lo) || lo < 0) lo = 0;
    let hi = parseFloat(maxWan);
    if (Number.isNaN(hi) || hi <= 0) hi = 0;
    if (hi && hi < lo) [lo, hi] = [hi, lo];

    const items: { b: Brand; m: MotoModel; mi: number; pm: number }[] = [];
    for (const b of data.brands) {
      b.models.forEach((m, i) => {
        if (m.priceMin == null) return;
        const pm = m.priceMin / 10000;
        if (pm < lo) return;
        if (hi && pm > hi) return;
        items.push({ b, m, mi: i, pm });
      });
    }
    items.sort((a, b) => (b.m.cc || 0) - (a.m.cc || 0) || a.pm - b.pm);
    return { lo, hi, items };
  }, [data.brands, minWan, maxWan]);

  const cmpHas = (bid: string, mi: number) =>
    cmp.some((c) => c.brandId === bid && c.modelIndex === mi);

  const rangeTxt = `${result.hi ? `${result.lo}–${result.hi}` : `≥${result.lo}`} 万元`;
  const limit = expanded ? result.items.length : Math.min(20, result.items.length);
  const shown = result.items.slice(0, limit);
  const avgCc = result.items.length
    ? Math.round(result.items.reduce((a, x) => a + (x.m.cc || 0), 0) / result.items.length)
    : 0;

  return (
    <section className="sec" id="budget">
      <div className="wrap">
        <div className="sec-head">
          <h2>预算横评</h2>
          <div className="desc">输入预算区间，按排量从大到小列出全部在售车型，与全局对比栏实时联动</div>
        </div>

        <div className="panel bd-panel">
          <div className="bd-controls">
            <div className="bd-input">
              <label htmlFor="bdMin">预算下限（万元）</label>
              <input
                id="bdMin"
                type="number"
                min={0}
                max={100}
                step={0.1}
                value={minWan}
                onChange={(e) => setMinWan(e.target.value)}
              />
            </div>
            <div className="bd-input">
              <label htmlFor="bdMax">预算上限（0=不限）</label>
              <input
                id="bdMax"
                type="number"
                min={0}
                max={100}
                step={0.1}
                value={maxWan}
                onChange={(e) => setMaxWan(e.target.value)}
              />
            </div>
            <div className="chips-row">
              {PRESETS.map((p) => {
                const on = Number(minWan) === p.lo && Number(maxWan) === p.hi;
                return (
                  <button
                    key={p.label}
                    type="button"
                    className={`chip-tab ${on ? 'on' : ''}`}
                    onClick={() => {
                      setMinWan(String(p.lo));
                      setMaxWan(String(p.hi));
                      setExpanded(false);
                    }}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              className="link-btn"
              style={{ marginLeft: 'auto' }}
              onClick={() =>
                onAddBatchCmp(
                  result.items.slice(0, 3).map((x) => ({ brandId: x.b.id, modelIndex: x.mi })),
                )
              }
            >
              把前 3 款加入对比
            </button>
          </div>

          <div className="bd-summary">
            {result.items.length ? (
              <>
                预算 <b>{rangeTxt}</b> 内共 <b>{result.items.length}</b> 款在售，排量最大的是{' '}
                <b>
                  {result.items[0].b.name} {result.items[0].m.name}
                </b>
                （{result.items[0].m.cc || '—'}cc / {result.items[0].pm.toFixed(2)} 万），平均排量{' '}
                <b>{avgCc}cc</b>。
              </>
            ) : (
              <>预算 {rangeTxt} 内暂无在售车型，请调整上下限。</>
            )}
          </div>

          {shown.length > 0 && (
            <div className="bd-table">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>品牌 · 型号</th>
                    <th>排量</th>
                    <th>功率</th>
                    <th>类别</th>
                    <th>指导价</th>
                    <th>对比</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((x, idx) => {
                    const inCmp = cmpHas(x.b.id, x.mi);
                    const sp = specOf(specs, x.b.name, x.m.name);
                    return (
                      <tr key={`${x.b.id}-${x.mi}`} className={idx === 0 ? 'best' : ''}>
                        <td className="num">{idx + 1}</td>
                        <td>
                          {x.b.marketStatus === 'parallel' && <span className="tag" style={{ marginRight: 6 }}>平行进口</span>}
                          <button
                            type="button"
                            className="t-name-btn"
                            onClick={() => onOpenModel(x.b.id, x.mi)}
                          >
                            {x.b.name} {x.m.name}
                          </button>
                        </td>
                        <td className="num" style={{ fontWeight: 700 }}>
                          {x.m.cc ? `${x.m.cc} cc` : '—'}
                        </td>
                        <td className="num" style={{ color: 'var(--muted)' }}>
                          {sp?.kw ? `${sp.kw} kW` : '—'}
                        </td>
                        <td>{x.m.type}</td>
                        <td className="t-price num">{x.m.price || '—'}</td>
                        <td>
                          <button
                            type="button"
                            className={`mini-btn ${inCmp ? 'on' : ''}`}
                            onClick={() => onToggleCmp(x.b.id, x.mi)}
                          >
                            {inCmp ? '✓ 已加入' : '+ 对比'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {result.items.length > 20 && (
            <div style={{ textAlign: 'center', marginTop: 12 }}>
              <button
                type="button"
                className="mini-btn"
                onClick={() => setExpanded((v) => !v)}
              >
                {expanded ? '收起列表' : `展开剩余 ${result.items.length - limit} 款`}
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
