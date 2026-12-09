import { ExternalLink, Heart, Share2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo } from 'react';
import type { Brand, SpecsData } from '../types/moto';
import { estimateRangeKm, findPriceTwins } from '../utils/insights';
import { SPEC_GROUPS, specOf, specVal } from '../utils/specs';
import { AnimatedNumber } from './AnimatedNumber';
import { LiquidGlassCard } from './LiquidGlassCard';
import { SpotlightCard } from './SpotlightCard';

interface ModelSpecModalProps {
  brand: Brand | null;
  modelIndex: number | null;
  allBrands: Brand[];
  specs: SpecsData | null;
  inCompare: boolean;
  isFavModel: boolean;
  onToggleCmp: (brandId: string, modelIndex: number) => void;
  onToggleFavModel: (brandId: string, modelName: string) => void;
  onSelectModel: (brandId: string, modelIndex: number) => void;
  onToast: (msg: string) => void;
  onClose: () => void;
}

export function ModelSpecModal({
  brand,
  modelIndex,
  allBrands,
  specs,
  inCompare,
  isFavModel,
  onToggleCmp,
  onToggleFavModel,
  onSelectModel,
  onToast,
  onClose,
}: ModelSpecModalProps) {
  useEffect(() => {
    if (!brand || modelIndex == null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [brand, modelIndex, onClose]);

  const m = brand && modelIndex != null ? brand.models[modelIndex] : null;
  const s = brand && m ? specOf(specs, brand.name, m.name) : null;

  const twins = useMemo(() => {
    if (!brand || !m) return [];
    return findPriceTwins(allBrands, specs, brand, m, 4);
  }, [allBrands, specs, brand, m]);

  const range = m ? estimateRangeKm(typeof s?.tank === 'number' ? s.tank : null, m.cc) : null;

  return (
    <AnimatePresence>
      {brand && modelIndex != null && m && (
        <div className="modal-wrap" role="dialog" aria-modal="true" aria-label={`${brand.name} ${m.name} 技术参数`}>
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
            className="modal-box narrow"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 38 }}
          >
        <div className="cm-head">
          <h3 style={{ margin: 0, fontSize: 15.5 }}>
            {brand.name} · {m.name}
          </h3>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`mini-btn ${isFavModel ? 'on' : ''}`}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
              onClick={() => onToggleFavModel(brand.id, m.name)}
            >
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={isFavModel ? 'fav-on' : 'fav-off'}
                  initial={{ opacity: 0, filter: 'blur(2px)', scale: 0.92 }}
                  animate={{ opacity: 1, filter: 'blur(0px)', scale: 1 }}
                  exit={{ opacity: 0, filter: 'blur(2px)', scale: 0.92 }}
                  transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                >
                  <Heart size={13} fill={isFavModel ? 'currentColor' : 'none'} />
                  {isFavModel ? '已收藏' : '收藏'}
                </motion.span>
              </AnimatePresence>
            </button>
            <button
              type="button"
              className="mini-btn"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(window.location.href);
                  onToast(`已复制「${brand.name} ${m.name}」参数直链`);
                } catch {
                  onToast('请复制浏览器地址栏链接');
                }
              }}
            >
              <Share2 size={13} /> 分享直链
            </button>
            <button
              type="button"
              className={`mini-btn ${inCompare ? 'on' : ''}`}
              onClick={() => onToggleCmp(brand.id, modelIndex)}
            >
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={inCompare ? 'cmp-on' : 'cmp-off'}
                  initial={{ opacity: 0, filter: 'blur(2px)', scale: 0.92 }}
                  animate={{ opacity: 1, filter: 'blur(0px)', scale: 1 }}
                  exit={{ opacity: 0, filter: 'blur(2px)', scale: 0.92 }}
                  transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                  style={{ display: 'inline-block' }}
                >
                  {inCompare ? '✓ 已在对比栏' : '+ 加入对比'}
                </motion.span>
              </AnimatePresence>
            </button>
            <button type="button" className="mini-btn" onClick={onClose}>
              <X size={14} />
            </button>
          </div>
        </div>

        <div className="cm-specbar aviation-grid">
          <span>
            参数版本：<b>{s?.variant || '尚未收录'}</b>
          </span>
          <span>
            排量：<b className="num">{m.cc ? <><AnimatedNumber value={m.cc} /> cc</> : '—'}</b>
          </span>
          <span>
            指导价：<b className="num" style={{ color: 'var(--amber)' }}>{m.price || '未公布'}</b>
          </span>
          {range && (
            <span>
              参考续航：<b className="num" style={{ color: 'var(--mint)' }}>约 {range.minKm}–{range.maxKm} km</b>
            </span>
          )}
        </div>

        {/* Telemetry Summary Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
            gap: 10,
            padding: '12px 18px 4px',
          }}
        >
          <LiquidGlassCard tilt className="panel studio-surface-warm" specularColor="rgba(255, 74, 31, 0.14)">
            <div style={{ padding: '10px 12px' }}>
              <div style={{ fontSize: 11, color: 'var(--muted)' }}>实际排量</div>
              <div className="num" style={{ fontSize: 22, fontWeight: 900, marginTop: 2 }}>
                {m.cc ? <AnimatedNumber value={m.cc} /> : '—'}
                <small style={{ fontSize: 11, marginLeft: 3, color: 'var(--muted)' }}>cc</small>
              </div>
            </div>
          </LiquidGlassCard>
          <LiquidGlassCard tilt delay={0.03} className="panel" specularColor="rgba(77, 159, 255, 0.14)">
            <div style={{ padding: '10px 12px' }}>
              <div style={{ fontSize: 11, color: 'var(--muted)' }}>最大功率</div>
              <div className="num" style={{ fontSize: 22, fontWeight: 900, marginTop: 2, color: 'var(--accent)' }}>
                {typeof s?.kw === 'number' ? <AnimatedNumber value={s.kw} decimals={1} /> : '—'}
                <small style={{ fontSize: 11, marginLeft: 3, color: 'var(--muted)' }}>kW</small>
              </div>
            </div>
          </LiquidGlassCard>
          <LiquidGlassCard tilt delay={0.06} className="panel" specularColor="rgba(47, 214, 163, 0.14)">
            <div style={{ padding: '10px 12px' }}>
              <div style={{ fontSize: 11, color: 'var(--muted)' }}>座高</div>
              <div className="num" style={{ fontSize: 22, fontWeight: 900, marginTop: 2 }}>
                {typeof s?.seat === 'number' ? <AnimatedNumber value={s.seat} /> : '—'}
                <small style={{ fontSize: 11, marginLeft: 3, color: 'var(--muted)' }}>mm</small>
              </div>
            </div>
          </LiquidGlassCard>
          <LiquidGlassCard tilt delay={0.09} className="panel tactile-paper-ticket" specularColor="rgba(255, 178, 36, 0.14)">
            <div style={{ padding: '10px 12px' }}>
              <div style={{ fontSize: 11, color: 'var(--muted)' }}>整备质量</div>
              <div className="num" style={{ fontSize: 22, fontWeight: 900, marginTop: 2 }}>
                {typeof s?.weight === 'number' ? <AnimatedNumber value={s.weight} /> : '—'}
                <small style={{ fontSize: 11, marginLeft: 3, color: 'var(--muted)' }}>kg</small>
              </div>
            </div>
          </LiquidGlassCard>
        </div>

        {m.note && (
          <div style={{ margin: '12px 18px 0', padding: '8px 12px', fontSize: 12.5, background: 'color-mix(in srgb, var(--amber) 10%, transparent)', borderLeft: '3px solid var(--amber)', borderRadius: 4 }}>
            <b style={{ color: 'var(--amber)', marginRight: 8 }}>备注</b>
            {m.note}
          </div>
        )}

        <table className="cmp">
          <tbody>
            {s ? (
              SPEC_GROUPS.map((grp) => (
                <FragmentGroup key={grp.g} group={grp} spec={s} />
              ))
            ) : (
              <tr>
                <td className="rowh">收录状态</td>
                <td style={{ color: 'var(--faint)' }}>
                  该车型暂未收录详细技术参数，可点击下方官方来源链接核查。
                </td>
              </tr>
            )}
          </tbody>
        </table>

        {/* Price-Twin & Spec Inline Diff */}
        {twins.length > 0 && (
          <div className="diff-section">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}>
              <b style={{ fontSize: 13 }}>同价位竞品与平替（Inline Diff · ±18% 价格带）</b>
              <span style={{ fontSize: 11, color: 'var(--faint)' }}>绿色表示更有优势</span>
            </div>
            {twins.map((tw) => {
              const { item } = tw;
              return (
                <SpotlightCard key={`${item.brand.id}-${item.modelIndex}`} className="diff-row">
                  <div>
                    <button
                      type="button"
                      className="t-name-btn"
                      onClick={() => onSelectModel(item.brand.id, item.modelIndex)}
                    >
                      {item.brand.name} {item.model.name}
                    </button>
                    <span style={{ fontSize: 11.5, color: 'var(--muted)', marginLeft: 8 }}>
                      {item.model.type} · {item.model.price || '—'}
                    </span>
                    <div className="chips-row" style={{ marginTop: 5 }}>
                      {tw.priceDiff !== 0 && (
                        <span className={`dm-pill ${tw.priceDiff < 0 ? 'good' : 'warn'}`}>
                          {tw.priceDiff < 0 ? `便宜 ¥${Math.abs(tw.priceDiff)}` : `贵 ¥${tw.priceDiff}`}
                        </span>
                      )}
                      {tw.kwDiff != null && tw.kwDiff !== 0 && (
                        <span className={`dm-pill ${tw.kwDiff > 0 ? 'good' : 'bad'}`}>
                          功率 {tw.kwDiff > 0 ? `+${tw.kwDiff}` : tw.kwDiff} kW
                        </span>
                      )}
                      {tw.weightDiff != null && tw.weightDiff !== 0 && (
                        <span className={`dm-pill ${tw.weightDiff < 0 ? 'good' : 'warn'}`}>
                          车重 {tw.weightDiff > 0 ? `+${tw.weightDiff}` : tw.weightDiff} kg
                        </span>
                      )}
                      {tw.extraFeatures.map((f) => (
                        <span key={f} className="dm-pill good">
                          +{f}
                        </span>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="mini-btn"
                    onClick={() => onToggleCmp(item.brand.id, item.modelIndex)}
                  >
                    + 加入对比
                  </button>
                </SpotlightCard>
              );
            })}
          </div>
        )}

        <div style={{ padding: '12px 18px', fontSize: 12, color: 'var(--muted)', display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          {s?.src && (
            <a href={s.src} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--blue)' }}>
              {/58moto\.com/.test(s.src) ? '摩托范参数页' : '官网参数页'} <ExternalLink size={12} />
            </a>
          )}
          {m.source && (
            <a href={m.source} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--blue)' }}>
              核实来源 <ExternalLink size={12} />
            </a>
          )}
        </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

function FragmentGroup({
  group,
  spec,
}: {
  group: (typeof SPEC_GROUPS)[number];
  spec: NonNullable<ReturnType<typeof specOf>>;
}) {
  return (
    <>
      <tr className="grp">
        <td colSpan={2}>{group.g}</td>
      </tr>
      {group.rows.map((row) => {
        const v = specVal(spec, row);
        const subVal = row.sub ? spec[row.sub] : null;
        const txt =
          v == null
            ? '—'
            : typeof v === 'number'
              ? `${row.digits != null ? v.toFixed(row.digits) : v}${row.u ? ` ${row.u}` : ''}`
              : `${v}${row.u ? ` ${row.u}` : ''}`;
        return (
          <tr key={row.k}>
            <td className="rowh">{row.l}</td>
            <td style={{ color: v == null ? 'var(--faint)' : 'var(--ink)' }}>
              {txt}
              {subVal != null && (
                <span style={{ display: 'block', fontSize: 11, color: 'var(--faint)' }}>
                  {row.subPre}
                  {String(subVal)} rpm
                </span>
              )}
            </td>
          </tr>
        );
      })}
    </>
  );
}
