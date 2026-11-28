import { ArrowRight } from 'lucide-react';
import type { DashboardData, SpecsData } from '../types/moto';

interface Props {
  data: DashboardData;
  specs: SpecsData | null;
}

export function HeroTelemetry({ data, specs }: Props) {
  const { stats, market, meta } = data;
  const specCount = specs?.models ? Object.keys(specs.models).length : 0;

  const kpis = [
    { label: '收录品牌', val: String(stats.brandCount), unit: '个', note: '国产 / 合资台系 / 进口大贸', hot: false },
    { label: '在售型号', val: String(stats.modelCount), unit: '款', note: `另有 ${stats.parallelModelCount} 款平行进口单列`, hot: false },
    {
      label: '250cc+ 销量',
      val: market.items[0]?.value || '—',
      unit: market.items[0]?.unit || '',
      note: `${market.year} 全年 · 同比 ${market.items[0]?.delta || ''}`,
      hot: true,
    },
    {
      label: '500cc+ 销量',
      val: market.items[1]?.value || '—',
      unit: market.items[1]?.unit || '',
      note: `增长最快 · 同比 ${market.items[1]?.delta || ''}`,
      hot: true,
    },
  ];

  return (
    <section className="hero" id="top">
      <div className="wrap hero-in">
        <div>
          <span className="eyebrow">China Moto Market · 250cc+ Telemetry</span>
          <h1>
            国内 <em>250cc+</em> 摩托车
            <br />
            品牌与参数全景看板
          </h1>
          <p className="sub">
            {meta.scope} · 覆盖 {specCount}/{stats.modelCountAll} 款实测/官方 30 项技术参数，支持参数快筛与 4 车可视化对比
          </p>
          <div className="hero-cta">
            <a className="btn btn-primary" href="#explorer">
              进入型号浏览器 <ArrowRight size={16} />
            </a>
            <a className="btn btn-ghost" href="#budget">
              预算横评
            </a>
            <a className="btn btn-ghost" href="#garage">
              品牌车库
            </a>
          </div>
          <div className="hero-meta">
            <span className="pill">
              数据更新 <b>{meta.updated}</b>
            </span>
            <span className="pill">
              <b>{stats.brandCount}</b> 个品牌
            </span>
            <span className="pill">
              <b>{stats.modelCount}</b> 款在售型号
            </span>
            <span className="pill">
              <b>{specCount}</b> 款完整参数
            </span>
          </div>
        </div>

        <div className="telemetry">
          <div className="t-head">
            <span className="t-title">MARKET TELEMETRY · {market.year}</span>
            <span className="live">
              <i />
              官方口径
            </span>
          </div>
          <div className="kpi-grid">
            {kpis.map((k) => (
              <div key={k.label} className={`kpi${k.hot ? ' hot' : ''}`}>
                <div className="k-label">{k.label}</div>
                <div className="k-val num">
                  {k.val}
                  <small>{k.unit}</small>
                </div>
                <div className="k-note">{k.note}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
