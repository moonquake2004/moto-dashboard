import { ArrowRight, BarChart3, Gauge } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { DashboardData, SpecsData } from '../types/moto';
import type { WorkspaceTab } from './Navbar';

interface Props {
  data: DashboardData;
  specs: SpecsData | null;
  onSwitchTab: (tab: WorkspaceTab) => void;
}

function useCountUp(target: number, durationMs = 700, decimals = 0): string {
  const [val, setVal] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setVal(target * eased);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs]);
  return decimals > 0 ? val.toFixed(decimals) : String(Math.round(val));
}

export function HeroTelemetry({ data, specs, onSwitchTab }: Props) {
  const { stats, market, meta } = data;
  const specCount = specs?.models ? Object.keys(specs.models).length : 0;

  const animBrands = useCountUp(stats.brandCount, 650);
  const animModels = useCountUp(stats.modelCount, 750);
  const sales250 = parseFloat(market.items[0]?.value || '0') || 0;
  const sales500 = parseFloat(market.items[1]?.value || '0') || 0;
  const anim250 = useCountUp(sales250, 850, 2);
  const anim500 = useCountUp(sales500, 900, 2);

  const kpis = [
    { label: '收录品牌', val: animBrands, unit: '个', note: '国产 / 合资台系 / 进口大贸', hot: false },
    { label: '在售型号', val: animModels, unit: '款', note: `另有 ${stats.parallelModelCount} 款平行进口`, hot: false },
    {
      label: '250cc+ 销量',
      val: anim250,
      unit: market.items[0]?.unit || '',
      note: `${market.year} 全年 · 同比 ${market.items[0]?.delta || ''}`,
      hot: true,
    },
    {
      label: '500cc+ 销量',
      val: anim500,
      unit: market.items[1]?.unit || '',
      note: `增长最快 · 同比 ${market.items[1]?.delta || ''}`,
      hot: true,
    },
  ];

  return (
    <section className="hero" id="top">
      <div className="hero-glow" aria-hidden="true" />
      <div className="wrap hero-in">
        <div className="hero-copy">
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
            <a className="btn btn-primary" href="#explorer">
              开始选车 <ArrowRight size={16} />
            </a>
            <button type="button" className="btn btn-ghost" onClick={() => onSwitchTab('insights')}>
              <BarChart3 size={15} /> 市场洞察
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => onSwitchTab('garage')}>
              预算与车库
            </button>
          </div>
          <div className="hero-meta">
            <span className="pill">
              数据更新 <b>{meta.updated}</b>
            </span>
            <span className="pill">
              <b>{stats.brandCount}</b> 品牌 · <b>{stats.modelCount}</b> 款在售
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
          <div className="rpm-strip" aria-hidden="true">
            <div className="rpm-sweep" />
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
