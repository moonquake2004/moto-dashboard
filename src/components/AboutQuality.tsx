import type { DashboardData, FilterState, SpecsData, VisitorStats } from '../types/moto';

interface AboutQualityProps {
  data: DashboardData;
  specs: SpecsData | null;
  visitorStats: VisitorStats | null;
  onInspectUnpriced: (patch: Partial<FilterState>, msg: string) => void;
}

export function AboutQuality({ data, specs, visitorStats, onInspectUnpriced }: AboutQualityProps) {
  const allModels = data.brands.flatMap((b) => b.models);
  const noPrice = allModels.filter((m) => !m.price).length;
  const noSource = allModels.filter((m) => !m.source).length;
  const uncCount = data.brands.reduce((acc, b) => acc + b.uncertain.length, 0);
  const specCount = specs?.models ? Object.keys(specs.models).length : 0;
  const emptyBrands = data.brands.filter((b) => b.modelCount === 0).map((b) => b.name);
  const missingLogos = data.brands.filter((b) => !b.logo.file).map((b) => b.name);

  return (
    <section className="sec" id="about" style={{ paddingBottom: 48 }}>
      <div className="wrap">
        <div className="sec-head">
          <h2>数据口径与质量体检</h2>
          <div className="desc">数据截至 {data.meta.updated} · 宁可透明呈现缺口，也不估算占位</div>
        </div>

        <div className="foot-grid">
          <div className="panel fbox">
            <h3>收录原则</h3>
            <ul style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 12.5, color: 'var(--muted)', lineHeight: 1.85 }}>
              {data.meta.principles.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
            <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 10 }}>
              <b>数据来源：</b>
              {data.meta.sources.join('；')}
            </p>
          </div>

          <div className="panel fbox">
            <h3>完整性说明</h3>
            <p style={{ fontSize: 12.5, color: 'var(--muted)', lineHeight: 1.75 }}>
              共收录 {data.stats.brandCount} 个品牌、{data.stats.modelCount} 款官方在售 ≥250cc 车型（另{' '}
              {data.stats.parallelModelCount} 款平行进口单列）。{data.stats.logoCount} 个品牌已本地化官方 Logo。
            </p>
            <p style={{ fontSize: 12, color: 'var(--muted)' }}>
              <b>无官方 Logo（标准字兜底）：</b>
              {missingLogos.join('、') || '无'}
            </p>
            <p style={{ fontSize: 12, color: 'var(--muted)' }}>
              <b>当前无 ≥250cc 在售品牌：</b>
              {emptyBrands.length ? `${emptyBrands.join('、')}（共 ${emptyBrands.length} 个）` : '无'}
            </p>
          </div>
        </div>

        <div className="panel fbox" style={{ marginTop: 12 }}>
          <h3>数据质量体检</h3>
          <div className="q-grid" style={{ marginTop: 10 }}>
            <div className="q-item warn">
              <div className="qv num">{noPrice}</div>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>未公布指导价</div>
              <button
                type="button"
                className="link-btn"
                style={{ marginTop: 6 }}
                onClick={() => onInspectUnpriced({ price: 'none', view: 'models' }, '已筛出未公布指导价的车型')}
              >
                点此查看这 {noPrice} 款 →
              </button>
            </div>
            <div className="q-item warn">
              <div className="qv num">{uncCount}</div>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>存疑条目（未入正式库）</div>
            </div>
            <div className="q-item">
              <div className="qv num">{(((allModels.length - noSource) / Math.max(allModels.length, 1)) * 100).toFixed(1)}%</div>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>来源链接覆盖率</div>
            </div>
            <div className="q-item">
              <div className="qv num">
                {specCount}/{allModels.length}
              </div>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>技术参数覆盖</div>
            </div>
            <div className="q-item warn">
              <div className="qv num">{data.advisories.length}</div>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>数据核查提示（来源/配置差异）</div>
            </div>
          </div>

          {data.advisories.length > 0 && (
            <details style={{ marginTop: 12 }}>
              <summary style={{ cursor: 'pointer', fontSize: 12, color: 'var(--muted)', fontWeight: 700 }}>
                展开查看 {data.advisories.length} 条自动化数据体检提示（HTTP 来源 / 排量标称差异 / 配置价差）
              </summary>
              <ul style={{ maxHeight: 220, overflowY: 'auto', fontSize: 11.5, color: 'var(--faint)', marginTop: 8, paddingLeft: 18 }}>
                {data.advisories.map((a, i) => (
                  <li key={i}>
                    <b>{a.brand} {a.model}</b> — {a.detail}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>

        <footer style={{ textAlign: 'center', marginTop: 28, fontSize: 12, color: 'var(--faint)', lineHeight: 1.9 }}>
          <div>
            MOTO GRID v2 · 基于 React + TypeScript 重构部署于 Google Cloud Run · 数据截至 {data.meta.updated}
          </div>
          {visitorStats && (
            <div className="num">
              实时统计：累计访问 {visitorStats.pv} · 24h 独立访客 {visitorStats.uv24} · 累计独立访客 {visitorStats.uv_all}
            </div>
          )}
        </footer>
      </div>
    </section>
  );
}
