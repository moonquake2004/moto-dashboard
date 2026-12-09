import { Cpu, Ruler, Sparkles } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import type { CompareRef, DashboardData, SpecsData } from '../types/moto';
import {
  buildCylinderSummaries,
  buildDriveSpotlights,
  calcRiderFit,
  classifySeatFit,
  flattenOfficialModels,
  parseNum,
  runSelectionWizard,
  type FootingPref,
  type WizardAnswers,
} from '../utils/insights';
import { AnimatedNumber } from './AnimatedNumber';
import { LiquidGlassCard } from './LiquidGlassCard';
import { SpotlightCard } from './SpotlightCard';

interface SelectionStudioProps {
  data: DashboardData;
  specs: SpecsData | null;
  onOpenModel: (brandId: string, modelIndex: number) => void;
  onAddBatchCmp: (refs: CompareRef[]) => void;
}

type StudioTab = 'wizard' | 'fit' | 'hardware';

export function SelectionStudio({
  data,
  specs,
  onOpenModel,
  onAddBatchCmp,
}: SelectionStudioProps) {
  const [tab, setTab] = useState<StudioTab>('wizard');

  // Wizard state
  const [answers, setAnswers] = useState<WizardAnswers>({
    budget: '2-3',
    heightCm: 172,
    usage: 'any',
    mustHave: 'tcs',
  });

  // Rider fit state
  const [riderHeight, setRiderHeight] = useState(170);
  const [footing, setFooting] = useState<FootingPref>('flat');
  const [lightOnly, setLightOnly] = useState(false);

  // Hardware tab sub-selection
  const [hwTab, setHwTab] = useState<'cyl' | 'drive' | 'tech'>('cyl');

  const allOfficial = useMemo(() => flattenOfficialModels(data.brands, specs), [data.brands, specs]);

  const wizardResult = useMemo(
    () => runSelectionWizard(data.brands, specs, answers),
    [data.brands, specs, answers],
  );

  const riderFit = useMemo(() => calcRiderFit(riderHeight, footing), [riderHeight, footing]);

  const fitModels = useMemo(() => {
    const matched = allOfficial
      .map((item) => {
        const seat = parseNum(item.spec?.seat);
        const weight = parseNum(item.spec?.weight);
        const level = classifySeatFit(seat, riderFit);
        return { item, seat, weight, level };
      })
      .filter((x) => {
        if (x.level !== 'ideal' && x.level !== 'ok') return false;
        if (lightOnly && (x.weight == null || x.weight > 185)) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.level !== b.level) return a.level === 'ideal' ? -1 : 1;
        return (a.seat ?? 999) - (b.seat ?? 999);
      });
    return matched;
  }, [allOfficial, riderFit, lightOnly]);

  const cylinderSummaries = useMemo(() => buildCylinderSummaries(allOfficial), [allOfficial]);
  const driveSpotlights = useMemo(() => buildDriveSpotlights(allOfficial), [allOfficial]);

  return (
    <section className="sec" id="studio">
      <div className="wrap">
        <div className="sec-head">
          <h2>智能选车工作台</h2>
        </div>

        <LiquidGlassCard className="panel studio-shell aviation-grid" specularColor="rgba(255, 74, 31, 0.11)">
          <div className="studio-tabs" role="tablist" aria-label="选车工作台模块">
            {(
              [
                ['wizard', '分步选车向导', Sparkles],
                ['fit', '身高座高适配器', Ruler],
                ['hardware', '机械与电控专题', Cpu],
              ] as const
            ).map(([k, label, Icon]) => {
              const active = tab === k;
              return (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`chip-tab studio-tab-btn ${active ? 'on' : ''}`}
                  onClick={() => setTab(k)}
                >
                  {active && (
                    <motion.span
                      layoutId="studio-tab-pill"
                      className="studio-tab-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    />
                  )}
                  <Icon size={14} /> {label}
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            {tab === 'wizard' && (
              <motion.div
                key="wizard"
                initial={{ opacity: 0, scale: 0.985 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.985 }}
                transition={{ type: 'spring', stiffness: 380, damping: 32 }}
              >
            <div className="wizard-grid">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <div className="ch-lbl" style={{ marginBottom: 6 }}>1. 目标预算</div>
                  <div className="chips-row" style={{ marginTop: 0 }}>
                    {(
                      [
                        ['any', '不限'],
                        ['lt2', '2 万以内'],
                        ['2-3', '2–3 万'],
                        ['3-5', '3–5 万'],
                        ['gte5', '5 万以上'],
                      ] as [WizardAnswers['budget'], string][]
                    ).map(([k, label]) => (
                      <button
                        key={k}
                        type="button"
                        className={`chip-tab ${answers.budget === k ? 'on' : ''}`}
                        onClick={() => setAnswers((a) => ({ ...a, budget: k }))}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="ch-lbl" style={{ marginBottom: 6 }}>
                    2. 骑手身高：<b className="num" style={{ color: 'var(--ink)' }}>{answers.heightCm} cm</b>
                  </div>
                  <input
                    type="range"
                    min={155}
                    max={195}
                    value={answers.heightCm}
                    onChange={(e) => setAnswers((a) => ({ ...a, heightCm: Number(e.target.value) }))}
                    style={{ width: '100%', accentColor: 'var(--accent)' }}
                  />
                </div>

                <div>
                  <div className="ch-lbl" style={{ marginBottom: 6 }}>3. 主要骑行场景</div>
                  <div className="chips-row" style={{ marginTop: 0 }}>
                    {(
                      [
                        ['any', '综合均可'],
                        ['commute', '城市通勤'],
                        ['sport', '跑山玩乐'],
                        ['touring', '长途摩旅'],
                        ['cruiser', '复古巡航'],
                      ] as [WizardAnswers['usage'], string][]
                    ).map(([k, label]) => (
                      <button
                        key={k}
                        type="button"
                        className={`chip-tab ${answers.usage === k ? 'on' : ''}`}
                        onClick={() => setAnswers((a) => ({ ...a, usage: k }))}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="ch-lbl" style={{ marginBottom: 6 }}>4. 必选亮点</div>
                  <div className="chips-row" style={{ marginTop: 0 }}>
                    {(
                      [
                        ['none', '不限'],
                        ['tcs', '标配 TCS'],
                        ['qs', '快速换挡'],
                        ['cruise', '定速巡航'],
                        ['lowWeight', '轻量化 ≤185kg'],
                      ] as [WizardAnswers['mustHave'], string][]
                    ).map(([k, label]) => (
                      <button
                        key={k}
                        type="button"
                        className={`chip-tab ${answers.mustHave === k ? 'on' : ''}`}
                        onClick={() => setAnswers((a) => ({ ...a, mustHave: k }))}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span className="ch-lbl">筛选推理链路</span>
                  {wizardResult.recommendations.length >= 2 && (
                    <button
                      type="button"
                      className="link-btn"
                      onClick={() =>
                        onAddBatchCmp(
                          wizardResult.recommendations.map((r) => ({
                            brandId: r.item.brand.id,
                            modelIndex: r.item.modelIndex,
                          })),
                        )
                      }
                    >
                      一键对比这 {wizardResult.recommendations.length} 款
                    </button>
                  )}
                </div>

                <div className="trace-list">
                  {wizardResult.trace.map((step) => (
                    <div key={step.title} className="trace-step">
                      <div>
                        <b style={{ color: 'var(--ink)' }}>{step.title}</b>
                        <div style={{ color: 'var(--muted)', fontSize: 11.5 }}>{step.detail}</div>
                      </div>
                      <span className="dm-pill good num">
                        <AnimatedNumber value={step.remaining} /> 款
                      </span>
                    </div>
                  ))}
                </div>

                {wizardResult.recommendations.map((rec, idx) => (
                  <SpotlightCard
                    key={`${rec.item.brand.id}-${rec.item.modelIndex}`}
                    className={`rec-card${idx === 0 ? ' border-beam' : ''}`}
                    tilt
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}>
                      <button
                        type="button"
                        className="t-name-btn"
                        style={{ fontSize: 14.5 }}
                        onClick={() => onOpenModel(rec.item.brand.id, rec.item.modelIndex)}
                      >
                        TOP {idx + 1} · {rec.item.brand.name} {rec.item.model.name}
                      </button>
                      <span className="t-price num">{rec.item.model.price || '价格未公布'}</span>
                    </div>
                    <div className="chips-row" style={{ marginTop: 6 }}>
                      <span className="dm-pill">{rec.item.model.cc || '—'}cc</span>
                      <span className="dm-pill">{rec.item.model.type}</span>
                      {rec.reasons.map((r) => (
                        <span key={r} className="dm-pill good">
                          {r}
                        </span>
                      ))}
                    </div>
                  </SpotlightCard>
                ))}
              </div>
            </div>
              </motion.div>
          )}

          {/* TAB 2: Rider Fit & Seat Height Simulator */}
          {tab === 'fit' && (
            <motion.div
              key="fit"
              initial={{ opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.985 }}
              transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            >
            <div className="fit-grid">
              <div style={{ border: '1px solid var(--line)', borderRadius: 10, padding: 14, background: 'var(--bg2)' }}>
                <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 6 }}>
                  身高：<b className="num" style={{ color: 'var(--ink)', fontSize: 16 }}>{riderHeight} cm</b>
                </div>
                <input
                  type="range"
                  min={155}
                  max={195}
                  value={riderHeight}
                  onChange={(e) => setRiderHeight(Number(e.target.value))}
                  style={{ width: '100%', accentColor: 'var(--accent)', marginBottom: 10 }}
                />

                <div className="chips-row" style={{ marginTop: 4 }}>
                  <button
                    type="button"
                    className={`chip-tab ${footing === 'flat' ? 'on' : ''}`}
                    onClick={() => setFooting('flat')}
                  >
                    双脚全脚掌着地
                  </button>
                  <button
                    type="button"
                    className={`chip-tab ${footing === 'tiptoe' ? 'on' : ''}`}
                    onClick={() => setFooting('tiptoe')}
                  >
                    前脚掌可控
                  </button>
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 10, fontSize: 12, color: 'var(--muted)', cursor: 'pointer' }}>
                  <input type="checkbox" checked={lightOnly} onChange={(e) => setLightOnly(e.target.checked)} />
                  只看轻量化易扶车（≤185 kg）
                </label>

                {/* Blueprint Rider Fit Diagram */}
                <svg viewBox="0 0 220 120" style={{ width: '100%', marginTop: 12, display: 'block' }} role="img" aria-label="身高与座高适配示意图">
                  <line x1={16} y1={104} x2={204} y2={104} stroke="var(--faint)" strokeDasharray="3 3" />
                  <circle cx={68} cy={22} r={9} fill="none" stroke="var(--accent)" strokeWidth={2} />
                  <line x1={68} y1={31} x2={68} y2={66} stroke="var(--accent)" strokeWidth={2} />
                  <line x1={68} y1={66} x2={52} y2={footing === 'flat' ? 104 : 98} stroke="var(--mint)" strokeWidth={2.5} />
                  <line x1={68} y1={66} x2={84} y2={footing === 'flat' ? 104 : 98} stroke="var(--mint)" strokeWidth={2.5} />
                  <rect x={44} y={64} width={48} height={6} rx={3} fill="var(--blue)" />
                  <text x={110} y={44} fill="var(--muted)" fontSize={10}>推算内腿长 ≈ {riderFit.inseamMm} mm</text>
                  <text x={110} y={64} fill="var(--mint)" fontSize={11} fontWeight={700}>轻松座高 ≤ {riderFit.idealMaxSeatMm} mm</text>
                  <text x={110} y={84} fill="var(--amber)" fontSize={10}>可控上限 ≤ {riderFit.comfortableMaxSeatMm} mm</text>
                </svg>
              </div>

              <div>
                <div style={{ fontSize: 12.5, color: 'var(--muted)', marginBottom: 10 }}>
                  共匹配 <b className="num" style={{ color: 'var(--accent)' }}><AnimatedNumber value={fitModels.length} /></b> 款适合 {riderHeight}cm 骑手的在售车型（按座高由低到高，展示前 18 款）：
                </div>
                <div className="bd-table">
                  <table>
                    <thead>
                      <tr>
                        <th>品牌 · 型号</th>
                        <th>座高</th>
                        <th>整备质量</th>
                        <th>适配度</th>
                        <th>指导价</th>
                      </tr>
                    </thead>
                    <tbody>
                      {fitModels.slice(0, 18).map(({ item, seat, weight, level }) => (
                        <tr key={`${item.brand.id}-${item.modelIndex}`}>
                          <td>
                            <button
                              type="button"
                              className="t-name-btn"
                              onClick={() => onOpenModel(item.brand.id, item.modelIndex)}
                            >
                              {item.brand.name} {item.model.name}
                            </button>
                          </td>
                          <td className="num" style={{ fontWeight: 700 }}>{seat} mm</td>
                          <td className="num" style={{ color: 'var(--muted)' }}>
                            {weight != null ? `${weight} kg` : '—'}
                          </td>
                          <td>
                            <span className={`dm-pill ${level === 'ideal' ? 'good' : 'warn'}`}>
                              {level === 'ideal' ? '轻松着地' : '前脚掌可控'}
                            </span>
                          </td>
                          <td className="t-price num">{item.model.price || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
            </motion.div>
          )}

          {/* TAB 3: Mechanical & Electronics Atlas */}
          {tab === 'hardware' && (
            <motion.div
              key="hardware"
              initial={{ opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.985 }}
              transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            >
              <div className="chips-row" style={{ marginTop: 0, marginBottom: 14 }}>
                {(
                  [
                    ['cyl', '缸数入门门槛'],
                    ['drive', `皮带 / 轴传动大全（${driveSpotlights.belt.length + driveSpotlights.shaft.length}）`],
                    ['tech', `满配电控低价榜（${driveSpotlights.fullTech.length}）`],
                  ] as const
                ).map(([k, label]) => {
                  const active = hwTab === k;
                  return (
                    <button
                      key={k}
                      type="button"
                      className={`chip-tab ${active ? 'on' : ''}`}
                      style={{ position: 'relative', zIndex: 1 }}
                      onClick={() => setHwTab(k)}
                    >
                      {active && (
                        <motion.span
                          layoutId="studio-hw-pill"
                          style={{
                            position: 'absolute',
                            inset: 0,
                            borderRadius: 'inherit',
                            background: 'var(--accent)',
                            zIndex: -1,
                          }}
                          transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                        />
                      )}
                      {label}
                    </button>
                  );
                })}
              </div>

              {hwTab === 'cyl' && (
                <div className="hw-grid">
                  {cylinderSummaries.map((g) => (
                    <SpotlightCard key={g.label} tilt className="hw-card">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                        <b style={{ fontSize: 15 }}>{g.label}</b>
                        <span className="dm-pill num"><AnimatedNumber value={g.count} /> 款</span>
                      </div>
                      {g.cheapest ? (
                        <div style={{ marginTop: 8, fontSize: 12, color: 'var(--muted)' }}>
                          最低门槛：
                          <button
                            type="button"
                            className="t-name-btn"
                            style={{ display: 'block', marginTop: 3, color: 'var(--ink)' }}
                            onClick={() => onOpenModel(g.cheapest!.brand.id, g.cheapest!.modelIndex)}
                          >
                            {g.cheapest.brand.name} {g.cheapest.model.name}
                          </button>
                          <span className="t-price num">{g.cheapest.model.price}</span>
                        </div>
                      ) : (
                        <div style={{ marginTop: 8, fontSize: 12, color: 'var(--faint)' }}>暂无公开起售价</div>
                      )}
                    </SpotlightCard>
                  ))}
                </div>
              )}

              {hwTab === 'drive' && (
                <div className="rk-grid">
                  {[
                    { title: `轴传动车型（${driveSpotlights.shaft.length} 款 · 免维护长途）`, list: driveSpotlights.shaft },
                    { title: `皮带传动车型（${driveSpotlights.belt.length} 款 · 安静顺滑）`, list: driveSpotlights.belt },
                  ].map((grp) => (
                    <div key={grp.title} className="hw-card">
                      <h4 style={{ margin: '0 0 10px', fontSize: 13.5 }}>{grp.title}</h4>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {grp.list.slice(0, 12).map((x) => (
                          <div key={`${x.brand.id}-${x.modelIndex}`} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, borderBottom: '1px dashed var(--line)', paddingBottom: 5 }}>
                            <button
                              type="button"
                              className="t-name-btn"
                              onClick={() => onOpenModel(x.brand.id, x.modelIndex)}
                            >
                              {x.brand.name} {x.model.name}
                            </button>
                            <span className="t-price num">{x.model.price || '—'}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {hwTab === 'tech' && (
                <div>
                  <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 10 }}>
                    同时标配 / 支持「TCS + 快速换挡 + 定速巡航」的满配电控车型，按官方指导价从低到高排序：
                  </div>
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
                        </tr>
                      </thead>
                      <tbody>
                        {driveSpotlights.fullTech.slice(0, 15).map((x, idx) => (
                          <tr key={`${x.brand.id}-${x.modelIndex}`}>
                            <td className="num">{idx + 1}</td>
                            <td>
                              <button
                                type="button"
                                className="t-name-btn"
                                onClick={() => onOpenModel(x.brand.id, x.modelIndex)}
                              >
                                {x.brand.name} {x.model.name}
                              </button>
                            </td>
                            <td className="num">{x.model.cc || '—'} cc</td>
                            <td className="num">{x.spec?.kw ? `${x.spec.kw} kW` : '—'}</td>
                            <td>{x.model.type}</td>
                            <td className="t-price num">{x.model.price || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </motion.div>
          )}
          </AnimatePresence>
        </LiquidGlassCard>
      </div>
    </section>
  );
}
