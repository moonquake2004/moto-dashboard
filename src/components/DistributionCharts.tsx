import { motion } from 'motion/react';
import type { DashboardData, FilterState } from '../types/moto';
import { BUCKETS, BUCKET_COLOR, CATS, CAT_COLOR, TYPE_COLOR } from '../utils/filters';
import { AnimatedNumber } from './AnimatedNumber';
import { SpotlightCard } from './SpotlightCard';

interface Props {
  data: DashboardData;
  activeType: string;
  onApplyFilter: (patch: Partial<FilterState>, msg: string) => void;
}

export function DistributionCharts({ data, activeType, onApplyFilter }: Props) {
  const { stats } = data;
  const typesOrdered = Object.keys(stats.byType).sort(
    (a, b) => (stats.byType[b] || 0) - (stats.byType[a] || 0),
  );

  const renderBars = (
    keys: string[],
    source: Record<string, number>,
    colorFn: (k: string, idx: number) => string,
    onClick: (k: string) => void,
  ) => {
    const valid = keys.filter((k) => source[k] != null);
    const max = Math.max(...valid.map((k) => source[k] || 0), 1);
    return (
      <div className="chart-bars">
        {valid.map((k, idx) => {
          const val = source[k] || 0;
          return (
            <motion.button
              key={k}
              type="button"
              className="bar-row"
              title={`点击筛选 ${k}`}
              whileHover={{ x: 4 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => onClick(k)}
            >
              <span className="bl">{k}</span>
              <span className="bar-track">
                <motion.span
                  className="bar-fill"
                  style={{
                    width: `${Math.max(4, (val / max) * 100)}%`,
                    backgroundColor: colorFn(k, idx),
                    ['--bar-c' as string]: colorFn(k, idx),
                  }}
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 28, delay: 0.04 + idx * 0.03 }}
                />
              </span>
              <span className="bv num">
                <AnimatedNumber value={val} />
              </span>
            </motion.button>
          );
        })}
      </div>
    );
  };

  return (
    <section className="sec" id="charts">
      <div className="wrap">
        <div className="sec-head">
          <h2>收录车型分布</h2>
          <div className="desc">
            基于 <b className="num">{stats.modelCount}</b> 款官方在售型号统计 · 点击任意条形直接筛选
          </div>
        </div>

        <div className="charts-grid">
          <motion.div
            initial={{ opacity: 0, scale: 0.985 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 340, damping: 30, delay: 0.04 }}
          >
            <SpotlightCard className="panel chart-card">
              <h3>排量段分布</h3>
              <div className="cs">按官方实际排量（cc）分段</div>
              {renderBars(
                [...BUCKETS],
                stats.byBucket,
                (_k, idx) => BUCKET_COLOR[idx] || 'var(--accent)',
                (k) => onApplyFilter({ bucket: k, officialOnly: true, view: 'models' }, `已按排量段「${k}」筛选`),
              )}
            </SpotlightCard>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.985 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 340, damping: 30, delay: 0.09 }}
          >
            <SpotlightCard className="panel chart-card">
              <h3>车型类别分布</h3>
              <div className="cs">巡航 / 街车 / 拉力 ADV / 仿赛 / 踏板等</div>
              {renderBars(
                typesOrdered,
                stats.byType,
                (k) => TYPE_COLOR[k] || 'var(--accent)',
                (k) => onApplyFilter({ type: k, officialOnly: true, view: 'models' }, `已按类别「${k}」筛选`),
              )}
            </SpotlightCard>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.985 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 340, damping: 30, delay: 0.14 }}
          >
            <SpotlightCard className="panel chart-card">
              <h3>品牌圈层分布</h3>
              <div className="cs">各圈层收录的在售型号数量</div>
              {renderBars(
                [...CATS],
                stats.byCategoryModels,
                (k) => CAT_COLOR[k] || 'var(--accent)',
                (k) => onApplyFilter({ cat: k, officialOnly: true }, `已按圈层「${k}」筛选`),
              )}
            </SpotlightCard>
          </motion.div>
        </div>

        <SpotlightCard className="panel tn-wrap">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
            <h3 style={{ margin: 0, fontSize: 13.5 }}>按车身类别直达</h3>
            <span className="cs">点一下直接筛到型号浏览器，再点取消</span>
          </div>
          <div className="tn-grid">
            {typesOrdered.map((t, idx) => {
              const on = activeType === t;
              return (
                <motion.button
                  key={t}
                  type="button"
                  className={`tn ${on ? 'on' : ''}`}
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.25, delay: idx * 0.025 }}
                  whileHover={{ y: -3, scale: 1.03 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() =>
                    onApplyFilter(
                      { type: on ? '' : t, officialOnly: true, view: 'models' },
                      on ? '已取消类别筛选' : `已按类别「${t}」筛选`,
                    )
                  }
                >
                  <span className="ic" style={{ background: TYPE_COLOR[t] || 'var(--accent)' }}>
                    {t.slice(0, 1)}
                  </span>
                  <span>
                    <span className="tt">{t}</span>
                    <span className="tc num">{stats.byType[t]} 款</span>
                  </span>
                </motion.button>
              );
            })}
          </div>
        </SpotlightCard>
      </div>
    </section>
  );
}
