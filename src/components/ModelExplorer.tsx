import { useAutoAnimate } from '@formkit/auto-animate/react';
import { Download, Filter, Heart, RotateCcw, Search, Sparkles } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import type { Brand, CompareRef, DashboardData, FilterState, MotoModel, SpecQuickFilter, SpecsData } from '../types/moto';
import {
  CAT_COLOR,
  DEFAULT_FILTERS,
  PRICE_RANGES,
  RANGE_BY_KEY,
  SCENARIO_PRESETS,
  buildRecoverySuggestions,
  cmpNullLast,
  computeFilteredItems,
  exportFilteredCsv,
  inPrice,
  modelFavKey,
} from '../utils/filters';
import { SPEC_QUICK_FILTERS, powerToWeight, specOf } from '../utils/specs';
import { AnimatedNumber } from './AnimatedNumber';
import { SpotlightCard } from './SpotlightCard';

interface ModelExplorerProps {
  data: DashboardData;
  specs: SpecsData | null;
  filters: FilterState;
  favs: string[];
  favModels: string[];
  cmp: CompareRef[];
  brandById: Record<string, Brand>;
  onChangeFilters: (patch: Partial<FilterState>) => void;
  onResetFilters: () => void;
  onToggleFav: (brandId: string) => void;
  onToggleFavModel: (brandId: string, modelName: string) => void;
  onToggleCmp: (brandId: string, modelIndex: number) => void;
  onOpenBrand: (brandId: string) => void;
  onOpenModel: (brandId: string, modelIndex: number) => void;
  onToast: (msg: string) => void;
}

function HighlightText({ text, toks }: { text: string; toks: string[] }) {
  if (!toks.length) return <>{text}</>;
  const low = text.toLowerCase();
  const hits: [number, number][] = [];
  for (const q of toks) {
    let pos = 0;
    let idx: number;
    while ((idx = low.indexOf(q, pos)) >= 0) {
      hits.push([idx, idx + q.length]);
      pos = idx + q.length;
    }
  }
  if (!hits.length) return <>{text}</>;
  hits.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const merged: [number, number][] = [hits[0]];
  for (let i = 1; i < hits.length; i++) {
    const cur = merged[merged.length - 1];
    if (hits[i][0] <= cur[1]) cur[1] = Math.max(cur[1], hits[i][1]);
    else merged.push(hits[i]);
  }
  const nodes: React.ReactNode[] = [];
  let cursor = 0;
  merged.forEach(([start, end], i) => {
    if (start > cursor) nodes.push(text.slice(cursor, start));
    nodes.push(<mark key={i}>{text.slice(start, end)}</mark>);
    cursor = end;
  });
  if (cursor < text.length) nodes.push(text.slice(cursor));
  return <>{nodes}</>;
}

export function ModelExplorer({
  data,
  specs,
  filters,
  favs,
  favModels,
  cmp,
  brandById,
  onChangeFilters,
  onResetFilters,
  onToggleFav,
  onToggleFavModel,
  onToggleCmp,
  onOpenBrand,
  onOpenModel,
  onToast,
}: ModelExplorerProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [brandsListRef] = useAutoAnimate<HTMLDivElement>({ duration: 220 });
  const [tableBodyRef] = useAutoAnimate<HTMLTableSectionElement>({ duration: 180 });

  const { toks, items, shownModels } = useMemo(
    () => computeFilteredItems(data.brands, filters, favs, specs, favModels),
    [data.brands, filters, favs, specs, favModels],
  );

  // Fix Bug #1: Dynamic price-band counts respecting officialOnly!
  const priceCounts = useMemo(() => {
    const baseModels: MotoModel[] = [];
    for (const b of data.brands) {
      if (filters.officialOnly && b.marketStatus === 'parallel') continue;
      for (const m of b.models) baseModels.push(m);
    }
    const counts: Record<string, number> = { '': baseModels.length };
    for (const r of PRICE_RANGES) {
      counts[r.k] = baseModels.filter((m) => inPrice(m, r)).length;
    }
    return counts;
  }, [data.brands, filters.officialOnly]);

  const sortedBrands = useMemo(() => {
    const arr = [...items];
    if (filters.sort === 'count') arr.sort((a, b) => b.models.length - a.models.length);
    else if (filters.sort === 'name') arr.sort((a, b) => a.b.name.localeCompare(b.b.name, 'zh'));
    else if (filters.sort === 'price-asc' || filters.sort === 'price-desc') {
      const dir = filters.sort === 'price-asc' ? 1 : -1;
      const minP = (x: { models: MotoModel[] }) => {
        const vals = x.models.map((m) => m.priceMin).filter((n): n is number => n != null);
        return vals.length ? Math.min(...vals) : null;
      };
      arr.sort((a, b) => cmpNullLast(minP(a), minP(b), dir));
    } else if (filters.sort === 'cc-asc' || filters.sort === 'cc-desc') {
      const dir = filters.sort === 'cc-asc' ? 1 : -1;
      const maxC = (x: { models: MotoModel[] }) => {
        const vals = x.models.map((m) => m.cc).filter((n): n is number => n != null);
        return vals.length ? Math.max(...vals) : null;
      };
      arr.sort((a, b) => cmpNullLast(maxC(a), maxC(b), dir));
    } else if (filters.sort === 'kw-desc') {
      const maxKw = (x: { b: Brand; models: MotoModel[] }) => {
        const vals = x.models
          .map((m) => specOf(specs, x.b.name, m.name)?.kw)
          .filter((n): n is number => typeof n === 'number');
        return vals.length ? Math.max(...vals) : null;
      };
      arr.sort((a, b) => cmpNullLast(maxKw(a), maxKw(b), -1));
    }
    return arr;
  }, [items, filters.sort, specs]);

  const modelRows = useMemo(() => {
    const rows: { b: Brand; m: MotoModel; mi: number; kw: number | null; pw: number | null }[] = [];
    for (const x of items) {
      for (const m of x.models) {
        const sp = specOf(specs, x.b.name, m.name);
        rows.push({
          b: x.b,
          m,
          mi: x.b.models.indexOf(m),
          kw: typeof sp?.kw === 'number' ? sp.kw : null,
          pw: powerToWeight(sp),
        });
      }
    }
    if (filters.sort === 'price-asc') rows.sort((a, b) => cmpNullLast(a.m.priceMin, b.m.priceMin, 1));
    else if (filters.sort === 'price-desc') rows.sort((a, b) => cmpNullLast(a.m.priceMin, b.m.priceMin, -1));
    else if (filters.sort === 'cc-asc') rows.sort((a, b) => cmpNullLast(a.m.cc, b.m.cc, 1));
    else if (filters.sort === 'cc-desc') rows.sort((a, b) => cmpNullLast(a.m.cc, b.m.cc, -1));
    else if (filters.sort === 'kw-desc') rows.sort((a, b) => cmpNullLast(a.kw, b.kw, -1));
    else if (filters.sort === 'pw-desc') rows.sort((a, b) => cmpNullLast(a.pw, b.pw, -1));
    else if (filters.sort === 'name') rows.sort((a, b) => a.m.name.localeCompare(b.m.name, 'zh'));
    else if (filters.sort === 'count') {
      const cnt: Record<string, number> = {};
      items.forEach((x) => {
        cnt[x.b.id] = x.models.length;
      });
      rows.sort((a, b) => (cnt[b.b.id] || 0) - (cnt[a.b.id] || 0));
    }
    return rows;
  }, [items, filters.sort, specs]);

  const recovery = useMemo(
    () =>
      items.length === 0
        ? buildRecoverySuggestions(data.brands, filters, favs, specs, brandById, favModels)
        : [],
    [items.length, data.brands, filters, favs, specs, brandById, favModels],
  );

  const activeCount =
    (filters.bucket ? 1 : 0) +
    (filters.type ? 1 : 0) +
    (filters.price ? 1 : 0) +
    (filters.cat !== '全部' ? 1 : 0) +
    (filters.brandId ? 1 : 0) +
    (filters.officialOnly ? 1 : 0) +
    filters.specFlags.length;

  const toggleSpecFlag = (flag: SpecQuickFilter) => {
    const exists = filters.specFlags.includes(flag);
    const next = exists
      ? filters.specFlags.filter((x) => x !== flag)
      : [...filters.specFlags, flag];
    onChangeFilters({ specFlags: next, view: 'models' });
  };

  const cmpHas = (bid: string, mi: number) =>
    cmp.some((c) => c.brandId === bid && c.modelIndex === mi);

  return (
    <section className="sec" id="explorer">
      <div className="wrap">
        <div className="sec-head">
          <h2>型号浏览器</h2>
          <div className="desc">多词搜索 · 价格/排量/类别/电控配置多维筛选 · 功率排序 · 导出含参数的 CSV</div>
        </div>

        <div className="explorer-bar">
          <div className="f-row">
            <div className="search">
              <Search size={15} className="ico" />
              <input
                type="search"
                value={filters.q}
                onChange={(e) => onChangeFilters({ q: e.target.value })}
                placeholder="搜索品牌 / 型号 / 备注，空格分隔多词，如「春风 450」"
                aria-label="搜索品牌或型号"
              />
            </div>

            <div className={`f-controls explorer-collapsible ${mobileOpen ? 'open' : ''}`}>
              <select
                value={filters.bucket}
                onChange={(e) => onChangeFilters({ bucket: e.target.value })}
                aria-label="排量段筛选"
              >
                <option value="">全部排量段</option>
                {Object.entries(data.stats.byBucket)
                  .filter(([, n]) => n > 0)
                  .map(([k, n]) => (
                    <option key={k} value={k}>
                      {k}（{n}）
                    </option>
                  ))}
              </select>

              <select
                value={filters.type}
                onChange={(e) => onChangeFilters({ type: e.target.value })}
                aria-label="车型类别筛选"
              >
                <option value="">全部车型类别</option>
                {Object.entries(data.stats.byType)
                  .sort((a, b) => b[1] - a[1])
                  .map(([k, n]) => (
                    <option key={k} value={k}>
                      {k}（{n}）
                    </option>
                  ))}
              </select>

              <select
                value={filters.sort}
                onChange={(e) => onChangeFilters({ sort: e.target.value as FilterState['sort'] })}
                aria-label="排序方式"
              >
                <option value="default">排序 · 品牌顺序</option>
                <option value="count">型号数 多→少</option>
                <option value="price-asc">价格 低→高</option>
                <option value="price-desc">价格 高→低</option>
                <option value="cc-asc">排量 小→大</option>
                <option value="cc-desc">排量 大→小</option>
                <option value="kw-desc">功率 大→小</option>
                <option value="pw-desc">推重比 高→低</option>
                <option value="name">名称 A→Z</option>
              </select>

              <div className="view-toggle" role="group" aria-label="视图切换">
                {(
                  [
                    ['brands', '品牌'],
                    ['models', '型号表'],
                  ] as const
                ).map(([v, label]) => {
                  const active = filters.view === v;
                  return (
                    <button
                      key={v}
                      type="button"
                      className={active ? 'on' : ''}
                      style={{ position: 'relative', zIndex: 1 }}
                      onClick={() => onChangeFilters({ view: v })}
                    >
                      {active && (
                        <motion.span
                          layoutId="explorer-view-pill"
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
            </div>
          </div>

          <button
            type="button"
            className="mobile-filter-toggle"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Filter size={14} /> 筛选条件
            </span>
            <span style={{ color: 'var(--muted)', fontSize: 12 }}>
              {activeCount ? `${activeCount} 项生效` : '全部'}
            </span>
          </button>

          <div className={`explorer-collapsible ${mobileOpen ? 'open' : ''}`}>
            {/* New: Scenario Presets */}
            <div className="chips-row" style={{ marginTop: 10 }}>
              <span className="ch-lbl" style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                <Sparkles size={12} /> 场景快选
              </span>
              {SCENARIO_PRESETS.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  className="chip-tab"
                  title={sc.desc}
                  onClick={() => {
                    onChangeFilters(sc.patch);
                    onToast(`已应用场景「${sc.label}」：${sc.desc}`);
                  }}
                >
                  {sc.label}
                </button>
              ))}
              <button
                type="button"
                className={`chip-tab ${filters.favModelsOnly ? 'on cat-fav' : ''}`}
                onClick={() => onChangeFilters({ favModelsOnly: !filters.favModelsOnly, view: 'models' })}
                title="只看收藏的单款车型"
              >
                ♥ 收藏车型 {favModels.length}
              </button>
            </div>

            {/* Dynamic Price Bands */}
            <div className="chips-row" style={{ marginTop: 10 }}>
              <span className="ch-lbl">价格</span>
              <button
                type="button"
                className={`chip-tab ${filters.price === '' ? 'on' : ''}`}
                style={{ position: 'relative', zIndex: 1 }}
                onClick={() => onChangeFilters({ price: '' })}
              >
                {filters.price === '' && (
                  <motion.span
                    layoutId="explorer-price-pill"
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
                全部 <span className="cnt num">{priceCounts['']}</span>
              </button>
              {PRICE_RANGES.map((r) => {
                const active = filters.price === r.k;
                return (
                  <button
                    key={r.k}
                    type="button"
                    className={`chip-tab ${active ? 'on' : ''}`}
                    style={{ position: 'relative', zIndex: 1 }}
                    onClick={() => onChangeFilters({ price: active ? '' : r.k })}
                  >
                    {active && (
                      <motion.span
                        layoutId="explorer-price-pill"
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
                    {r.label} <span className="cnt num">{priceCounts[r.k]}</span>
                  </button>
                );
              })}
            </div>

            {/* Brand Category + Official Only */}
            <div className="chips-row" style={{ marginTop: 8 }}>
              <span className="ch-lbl">圈层</span>
              {[
                { k: '全部', cls: '', n: data.stats.brandCount },
                { k: '国产自主', cls: 'cat-dom', n: data.stats.byCategory['国产自主'] || 0 },
                { k: '合资及台系', cls: 'cat-jv', n: data.stats.byCategory['合资及台系'] || 0 },
                { k: '进口大贸', cls: 'cat-imp', n: data.stats.byCategory['进口大贸'] || 0 },
                { k: '收藏', cls: 'cat-fav', n: favs.length },
              ].map((c) => (
                <button
                  key={c.k}
                  type="button"
                  className={`chip-tab ${c.cls} ${filters.cat === c.k ? 'on' : ''}`}
                  onClick={() => onChangeFilters({ cat: c.k })}
                >
                  {c.k === '收藏' ? `★ 收藏 ${c.n}` : `${c.k} ${c.n}`}
                </button>
              ))}
              <button
                type="button"
                className={`chip-tab ${filters.officialOnly ? 'on' : ''}`}
                onClick={() => onChangeFilters({ officialOnly: !filters.officialOnly })}
                title="隐藏平行进口品牌（仅保留 404 款官方在售统计口径）"
              >
                {filters.officialOnly ? '✓ 仅官方大贸' : '含平行进口'}
              </button>
            </div>

            {/* New: Spec Quick Filters */}
            <div className="chips-row" style={{ marginTop: 8 }}>
              <span className="ch-lbl">配置直筛</span>
              {SPEC_QUICK_FILTERS.map((sf) => {
                const on = filters.specFlags.includes(sf.key);
                return (
                  <button
                    key={sf.key}
                    type="button"
                    className={`chip-tab ${on ? 'on spec-on' : ''}`}
                    title={sf.tip}
                    onClick={() => toggleSpecFlag(sf.key)}
                  >
                    {sf.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="f-foot">
            <div className="result-line" role="status" aria-live="polite">
              显示 <b className="num"><AnimatedNumber value={items.length} /></b> 个品牌 · <b className="num"><AnimatedNumber value={shownModels} /></b> 个型号
              {!filters.officialOnly && data.stats.parallelModelCount > 0 && (
                <span style={{ color: 'var(--faint)' }}>
                  {' '}（含 {data.stats.parallelModelCount} 款平行进口）
                </span>
              )}
            </div>

            <div className="active-tags">
              {filters.q.trim() && (
                <span className="a-tag">
                  搜索：{filters.q.trim()}
                  <button type="button" onClick={() => onChangeFilters({ q: '' })}>✕</button>
                </span>
              )}
              {filters.brandId && (
                <span className="a-tag">
                  品牌：{brandById[filters.brandId]?.name || filters.brandId}
                  <button type="button" onClick={() => onChangeFilters({ brandId: '' })}>✕</button>
                </span>
              )}
              {filters.cat !== '全部' && (
                <span className="a-tag">
                  {filters.cat}
                  <button type="button" onClick={() => onChangeFilters({ cat: '全部' })}>✕</button>
                </span>
              )}
              {filters.bucket && (
                <span className="a-tag">
                  {filters.bucket}
                  <button type="button" onClick={() => onChangeFilters({ bucket: '' })}>✕</button>
                </span>
              )}
              {filters.type && (
                <span className="a-tag">
                  {filters.type}
                  <button type="button" onClick={() => onChangeFilters({ type: '' })}>✕</button>
                </span>
              )}
              {filters.price && (
                <span className="a-tag">
                  {RANGE_BY_KEY[filters.price]?.label}
                  <button type="button" onClick={() => onChangeFilters({ price: '' })}>✕</button>
                </span>
              )}
              {filters.specFlags.map((sf) => (
                <span key={sf} className="a-tag">
                  {SPEC_QUICK_FILTERS.find((x) => x.key === sf)?.label}
                  <button type="button" onClick={() => toggleSpecFlag(sf)}>✕</button>
                </span>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <button
                type="button"
                className="link-btn"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                onClick={() => {
                  const n = exportFilteredCsv(items, filters, specs);
                  onToast(`已导出 ${n} 个型号（含动力/座高/重量参数）的 CSV`);
                }}
              >
                <Download size={13} /> 导出 CSV
              </button>
              <button
                type="button"
                className="link-btn"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                onClick={onResetFilters}
              >
                <RotateCcw size={13} /> 重置筛选
              </button>
            </div>
          </div>
        </div>

        {/* Empty State with Complete Recovery Suggestions (Bug #6 Fixed) */}
        {items.length === 0 ? (
          <div className="panel empty">
            <div style={{ fontSize: 28, marginBottom: 6 }}>⌕</div>
            <b style={{ color: 'var(--ink)' }}>没有符合当前组合条件的车型</b>
            <div style={{ fontSize: 12, marginTop: 6 }}>点击下方任意一条即可放宽条件：</div>
            <div className="sug">
              {recovery.map((sug) => (
                <button
                  key={sug.key}
                  type="button"
                  className="mini-btn"
                  onClick={() => onChangeFilters(sug.patch)}
                >
                  {sug.label} → {sug.brands} 品牌 · {sug.models} 款
                </button>
              ))}
              <button type="button" className="mini-btn on" onClick={() => onChangeFilters(DEFAULT_FILTERS)}>
                重置全部筛选
              </button>
            </div>
          </div>
        ) : filters.view === 'brands' ? (
          <div ref={brandsListRef} className="brand-list">
            {sortedBrands.map(({ b, models }) => {
              const faved = favs.includes(b.id);
              return (
                <SpotlightCard
                  key={b.id}
                  tilt
                  className="b-card"
                  style={{ ['--cat-c' as string]: CAT_COLOR[b.category] || 'var(--accent)' }}
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenBrand(b.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenBrand(b.id);
                    }
                  }}
                >
                  <button
                    type="button"
                    className={`fav-btn ${faved ? 'on' : ''}`}
                    aria-pressed={faved}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFav(b.id);
                    }}
                  >
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.span
                        key={faved ? 'star-on' : 'star-off'}
                        initial={{ opacity: 0, scale: 0.75, filter: 'blur(2px)' }}
                        animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                        exit={{ opacity: 0, scale: 0.75, filter: 'blur(2px)' }}
                        transition={{ type: 'spring', stiffness: 400, damping: 26 }}
                        style={{ display: 'inline-block' }}
                      >
                        {faved ? '★' : '☆'}
                      </motion.span>
                    </AnimatePresence>
                  </button>
                  <div className={`b-logo ${b.logoDark ? 'dark' : ''}`}>
                    {b.logo.file ? (
                      <img src={`${import.meta.env.BASE_URL}${b.logo.file}`} alt={`${b.name} Logo`} loading="lazy" />
                    ) : (
                      <span className="g-fb">{b.nameEn || b.name}</span>
                    )}
                  </div>
                  <div className="b-info">
                    <div className="b-name">
                      <strong>
                        <HighlightText text={b.name} toks={toks} />
                      </strong>
                      <span className="en">{b.nameEn}</span>
                    </div>
                    <div className="b-company">{b.company || '—'}</div>
                    <div className="b-tags">
                      <span className="tag">{b.subCategory || b.category}</span>
                      {b.marketStatus === 'parallel' && <span className="tag">平行进口</span>}
                      {b.uncertain.length > 0 && <span className="tag">{b.uncertain.length} 条存疑</span>}
                    </div>
                  </div>
                  <div className="b-count">
                    <b className="num">{models.length}</b>
                    <span>/ {b.modelCount} 款</span>
                  </div>
                </SpotlightCard>
              );
            })}
          </div>
        ) : (
          <div className="table-scroll">
            <table className="models">
              <thead>
                <tr>
                  <th style={{ width: 42 }}>对比</th>
                  <th>品牌</th>
                  <th>型号（点看参数）</th>
                  <th>排量</th>
                  <th>功率</th>
                  <th>座高 / 整备</th>
                  <th>类别</th>
                  <th>官方指导价</th>
                  <th>来源</th>
                </tr>
              </thead>
              <tbody ref={tableBodyRef}>
                {modelRows.map(({ b, m, mi, kw }) => {
                  const sp = specOf(specs, b.name, m.name);
                  const inCmp = cmpHas(b.id, mi);
                  const isFavModel = favModels.includes(modelFavKey(b.id, m.name));
                  return (
                    <tr key={`${b.id}-${mi}`}>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <button
                          type="button"
                          className={`cmp-box ${inCmp ? 'on' : ''}`}
                          aria-pressed={inCmp}
                          title={inCmp ? '移出对比' : '加入对比'}
                          onClick={() => onToggleCmp(b.id, mi)}
                        >
                          {inCmp ? '✓' : '+'}
                        </button>
                        <button
                          type="button"
                          className={`fav-btn ${isFavModel ? 'on' : ''}`}
                          style={{ marginLeft: 4, verticalAlign: 'middle' }}
                          title={isFavModel ? '取消收藏车型' : '收藏车型'}
                          onClick={() => onToggleFavModel(b.id, m.name)}
                        >
                          <Heart size={13} fill={isFavModel ? 'currentColor' : 'none'} />
                        </button>
                      </td>
                      <td>
                        <button type="button" className="t-brand" onClick={() => onOpenBrand(b.id)}>
                          <span className="dot" style={{ background: CAT_COLOR[b.category] || 'var(--accent)' }} />
                          {b.name}
                        </button>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="t-name-btn"
                          onClick={() => onOpenModel(b.id, mi)}
                        >
                          <HighlightText text={m.name} toks={toks} />
                        </button>
                      </td>
                      <td className="num" style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                        {m.cc != null ? `${m.cc} cc` : '—'}
                      </td>
                      <td className="num" style={{ color: 'var(--muted)', whiteSpace: 'nowrap' }}>
                        {kw != null ? `${kw} kW` : '—'}
                      </td>
                      <td className="num" style={{ color: 'var(--muted)', whiteSpace: 'nowrap', fontSize: 11.5 }}>
                        {sp?.seat ? `${sp.seat}mm` : '—'} / {sp?.weight ? `${sp.weight}kg` : '—'}
                      </td>
                      <td>{m.type}</td>
                      <td className={`t-price num ${m.price ? '' : 'na'}`}>{m.price || '—'}</td>
                      <td>
                        {m.source ? (
                          <a href={m.source} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--faint)' }}>
                            ↗
                          </a>
                        ) : (
                          '·'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
