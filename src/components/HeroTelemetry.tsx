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
}

export function HeroTelemetry({ data, specs, onSwitchTab }: Props) {
  const { stats, market, meta } = data;
  const specCount = specs?.models ? Object.keys(specs.models).length : 0;
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const sales250 = parseFloat(market.items[0]?.value || '0') || 0;
  const sales500 = parseFloat(market.items[1]?.value || '0') || 0;

  const kpis = [
    { label: '收录品牌', val: mounted ? stats.brandCount : 0, unit: '个', note: '国产 / 合资台系 / 进口大贸', hot: false, dec: 0 },
    { label: '在售型号', val: mounted ? stats.modelCount : 0, unit: '款', note: `另有 ${stats.parallelModelCount} 款平行进口`, hot: false, dec: 0 },
    {
      label: '250cc+ 销量',
      val: mounted ? sales250 : 0,
      unit: market.items[0]?.unit || '',
      note: `${market.year} 全年 · 同比 ${market.items[0]?.delta || ''}`,
      hot: true,
      dec: 2,
    },
    {
      label: '500cc+ 销量',
      val: mounted ? sales500 : 0,
      unit: market.items[1]?.unit || '',
      note: `增长最快 · 同比 ${market.items[1]?.delta || ''}`,
      hot: true,
      dec: 2,
    },
  ];

  return (
    <section className="hero" id="top">
      <div className="hero-glow" aria-hidden="true" />
      <div className="wrap hero-in">
        <motion.div
          className="hero-copy"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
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
              whileHover={{ y: -2, scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              className="btn btn-primary"
              href="#explorer"
            >
              开始选车 <ArrowRight size={16} />
            </motion.a>
            <motion.button
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              type="button"
              className="btn btn-ghost"
              onClick={() => onSwitchTab('insights')}
            >
              <BarChart3 size={15} /> 市场洞察
            </motion.button>
            <motion.button
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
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
              <b>{specCount}</b> 款完整参数
            </span>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
        >
          <SpotlightCard className="telemetry" tilt>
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
                    <NumberFlow
                      value={k.val}
                      format={k.dec > 0 ? { minimumFractionDigits: k.dec, maximumFractionDigits: k.dec } : undefined}
                    />
                    <small>{k.unit}</small>
                  </div>
                  <div className="k-note">{k.note}</div>
                </div>
              ))}
            </div>
          </SpotlightCard>
        </motion.div>
      </div>
    </section>
  );
}
