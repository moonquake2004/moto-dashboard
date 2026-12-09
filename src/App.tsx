import { useAutoAnimate } from '@formkit/auto-animate/react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AboutQuality } from './components/AboutQuality';
import { BrandDrawer } from './components/BrandDrawer';
import { BrandGarage } from './components/BrandGarage';
import { BrandMarquee } from './components/BrandMarquee';
import { BudgetExplorer } from './components/BudgetExplorer';
import { CommandPalette, type DesignStyle } from './components/CommandPalette';
import { CompareModal } from './components/CompareModal';
import { DistributionCharts } from './components/DistributionCharts';
import { HeroTelemetry } from './components/HeroTelemetry';
import { MarketOverview } from './components/MarketOverview';
import { ModelExplorer } from './components/ModelExplorer';
import { ModelSpecModal } from './components/ModelSpecModal';
import { Navbar, type WorkspaceTab } from './components/Navbar';
import { SelectionStudio } from './components/SelectionStudio';
import { StructuralInsights } from './components/StructuralInsights';
import type { Brand, CompareRef, DashboardData, FilterState, MonthlyData, SpecsData, VisitorStats } from './types/moto';
import { DEFAULT_FILTERS, modelFavKey, parseInitialUrlState, syncUrlState } from './utils/filters';

export function App() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [specs, setSpecs] = useState<SpecsData | null>(null);
  const [monthly, setMonthly] = useState<MonthlyData | null>(null);
  const [visitorStats, setVisitorStats] = useState<VisitorStats | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem('moto-theme');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore
    }
    return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  });

  const [favs, setFavs] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('moto-favs');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [favModels, setFavModels] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('moto-fav-models');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [styleSkin, setStyleSkin] = useState<DesignStyle>(() => {
    try {
      const saved = localStorage.getItem('moto-style');
      if (saved === 'blueprint' || saved === 'soft' || saved === 'clean') return saved;
    } catch {
      // ignore
    }
    return 'blueprint';
  });

  const [cmdkOpen, setCmdkOpen] = useState(false);

  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [cmp, setCmp] = useState<CompareRef[]>([]);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('discover');
  const [drawerBrandId, setDrawerBrandId] = useState<string | null>(null);
  const [specModalRef, setSpecModalRef] = useState<CompareRef | null>(null);
  const [cmpOpen, setCmpOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);
  const [cmpChipsRef] = useAutoAnimate<HTMLDivElement>({ duration: 180 });

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(null), 2100);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('moto-theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.style = styleSkin;
    try {
      localStorage.setItem('moto-style', styleSkin);
    } catch {
      // ignore
    }
  }, [styleSkin]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdkOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    document.body.classList.toggle('cmp-on', cmp.length > 0);
  }, [cmp.length]);

  // Fetch static JSON data + report visit to backend
  useEffect(() => {
    let cancelled = false;
    const base = import.meta.env.BASE_URL || '/';
    Promise.all([
      fetch(`${base}data/dashboard.json`).then((r) => {
        if (!r.ok) throw new Error(`dashboard.json HTTP ${r.status}`);
        return r.json() as Promise<DashboardData>;
      }),
      fetch(`${base}data/specs.json`).then((r) => (r.ok ? (r.json() as Promise<SpecsData>) : null)),
      fetch(`${base}data/monthly.json`).then((r) => (r.ok ? (r.json() as Promise<MonthlyData>) : null)),
    ])
      .then(([d, s, m]) => {
        if (cancelled) return;
        setData(d);
        setSpecs(s);
        setMonthly(m);
        const initial = parseInitialUrlState(d);
        setFilters(initial.filters);
        setCmp(initial.cmp);
        if (initial.drawerBrandId) setDrawerBrandId(initial.drawerBrandId);
        if (initial.modelRef) setSpecModalRef(initial.modelRef);
        if (initial.cmp.length >= 2) setCmpOpen(true);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(String(err));
      });

    // Optional live stats from Cloud Run Express backend
    fetch('/api/visit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: window.location.pathname }),
    })
      .then(() => fetch('/api/stats'))
      .then((r) => (r.ok ? (r.json() as Promise<VisitorStats>) : null))
      .then((st) => {
        if (!cancelled && st) setVisitorStats(st);
      })
      .catch(() => {
        // Backend optional in dev/static preview
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Sync URL query params
  useEffect(() => {
    if (!data) return;
    syncUrlState(filters, cmp, drawerBrandId, specModalRef);
  }, [data, filters, cmp, drawerBrandId, specModalRef]);

  const brandById = useMemo<Record<string, Brand>>(() => {
    const map: Record<string, Brand> = {};
    data?.brands.forEach((b) => {
      map[b.id] = b;
    });
    return map;
  }, [data]);

  const toggleFav = useCallback(
    (id: string) => {
      setFavs((prev) => {
        const exists = prev.includes(id);
        const next = exists ? prev.filter((x) => x !== id) : [...prev, id];
        try {
          localStorage.setItem('moto-favs', JSON.stringify(next));
        } catch {
          // ignore
        }
        const name = brandById[id]?.name || id;
        showToast(exists ? `已取消收藏「${name}」` : `已收藏「${name}」`);
        return next;
      });
    },
    [brandById, showToast],
  );

  const toggleFavModel = useCallback(
    (brandId: string, modelName: string) => {
      const key = modelFavKey(brandId, modelName);
      setFavModels((prev) => {
        const exists = prev.includes(key);
        const next = exists ? prev.filter((x) => x !== key) : [...prev, key];
        try {
          localStorage.setItem('moto-fav-models', JSON.stringify(next));
        } catch {
          // ignore
        }
        const bname = brandById[brandId]?.name || brandId;
        showToast(exists ? `已取消收藏「${bname} ${modelName}」` : `已收藏车型「${bname} ${modelName}」`);
        return next;
      });
    },
    [brandById, showToast],
  );

  const toggleCmp = useCallback(
    (brandId: string, modelIndex: number) => {
      setCmp((prev) => {
        const exists = prev.some((c) => c.brandId === brandId && c.modelIndex === modelIndex);
        if (exists) {
          return prev.filter((c) => !(c.brandId === brandId && c.modelIndex === modelIndex));
        }
        if (prev.length >= 4) {
          showToast('一次最多对比 4 款车型');
          return prev;
        }
        const next = [...prev, { brandId, modelIndex }];
        if (next.length === 1) showToast('已加入对比，再选一款即可开启横评');
        return next;
      });
    },
    [showToast],
  );

  const addBatchCmp = useCallback(
    (refs: CompareRef[]) => {
      setCmp((prev) => {
        const next = [...prev];
        let added = 0;
        for (const r of refs) {
          if (next.length >= 4) break;
          if (!next.some((c) => c.brandId === r.brandId && c.modelIndex === r.modelIndex)) {
            next.push(r);
            added++;
          }
        }
        showToast(added ? `已批量加入 ${added} 款车型到对比栏` : '对比栏已满（最多 4 款）或车型已在其中');
        return next;
      });
    },
    [showToast],
  );

  const applyAndJump = useCallback(
    (patch: Partial<FilterState>, msg: string) => {
      setFilters((prev) => ({ ...prev, ...patch }));
      setActiveTab('discover');
      setTimeout(() => {
        document.getElementById('explorer')?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
      showToast(msg);
    },
    [showToast],
  );

  if (loadError) {
    return (
      <div style={{ maxWidth: 640, margin: '80px auto', padding: 24, border: '1px solid var(--red)', borderRadius: 12 }}>
        <h3>数据加载失败</h3>
        <p style={{ color: 'var(--muted)' }}>{loadError}</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', color: 'var(--muted)' }}>
        正在加载 250cc+ 摩托车全景数据…
      </div>
    );
  }

  const drawerBrand = drawerBrandId ? brandById[drawerBrandId] ?? null : null;
  const specBrand = specModalRef ? brandById[specModalRef.brandId] ?? null : null;

  return (
    <MotionConfig reducedMotion="user">
      <Navbar
        theme={theme}
        styleSkin={styleSkin}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onChangeStyle={(s) => {
          setStyleSkin(s);
          showToast(`已切换为 ${s === 'blueprint' ? '蓝图' : s === 'soft' ? '柔和' : '极简'} 风格`);
        }}
        onOpenCmdk={() => setCmdkOpen(true)}
        favCount={favs.length}
        onJumpFav={() => applyAndJump({ cat: '收藏' }, '已切换到收藏的品牌')}
      />

      {/* Focused Workspace Views with Motion transitions */}
      <AnimatePresence mode="wait">
        <motion.main
          key={activeTab}
          initial={{ opacity: 0, scale: 0.985 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.985 }}
          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
          style={{ paddingTop: activeTab === 'discover' ? 0 : 'calc(var(--nav-h) + 12px)' }}
        >
        {activeTab === 'discover' && (
          <>
            <HeroTelemetry data={data} specs={specs} onSwitchTab={setActiveTab} onOpenBrand={setDrawerBrandId} />
            <BrandMarquee brands={data.brands} onOpenBrand={setDrawerBrandId} />
            <SelectionStudio
              data={data}
              specs={specs}
              onOpenModel={(brandId, modelIndex) => setSpecModalRef({ brandId, modelIndex })}
              onAddBatchCmp={addBatchCmp}
            />
            <ModelExplorer
              data={data}
              specs={specs}
              filters={filters}
              favs={favs}
              favModels={favModels}
              cmp={cmp}
              brandById={brandById}
              onChangeFilters={(patch) => setFilters((prev) => ({ ...prev, ...patch }))}
              onResetFilters={() => {
                setFilters(DEFAULT_FILTERS);
                showToast('已重置全部筛选');
              }}
              onToggleFav={toggleFav}
              onToggleFavModel={toggleFavModel}
              onToggleCmp={toggleCmp}
              onOpenBrand={setDrawerBrandId}
              onOpenModel={(brandId, modelIndex) => setSpecModalRef({ brandId, modelIndex })}
              onToast={showToast}
            />
          </>
        )}

        {activeTab === 'insights' && (
          <>
            <MarketOverview data={data} monthly={monthly} />
            <DistributionCharts data={data} activeType={filters.type} onApplyFilter={applyAndJump} />
            <StructuralInsights
              data={data}
              specs={specs}
              onApplyFilter={applyAndJump}
              onOpenBrand={setDrawerBrandId}
              onOpenModel={(brandId, modelIndex) => setSpecModalRef({ brandId, modelIndex })}
            />
          </>
        )}

        {activeTab === 'garage' && (
          <>
            <BudgetExplorer
              data={data}
              specs={specs}
              cmp={cmp}
              onToggleCmp={toggleCmp}
              onAddBatchCmp={addBatchCmp}
              onOpenModel={(brandId, modelIndex) => setSpecModalRef({ brandId, modelIndex })}
            />
            <BrandGarage
              data={data}
              favs={favs}
              onToggleFav={toggleFav}
              onOpenBrand={setDrawerBrandId}
            />
          </>
        )}

        {activeTab === 'quality' && (
          <AboutQuality
            data={data}
            specs={specs}
            visitorStats={visitorStats}
            onInspectUnpriced={applyAndJump}
          />
        )}
        </motion.main>
      </AnimatePresence>

      {/* Floating Compare Bar */}
      <AnimatePresence>
        {cmp.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 24, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: 24, x: '-50%' }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            className="cmp-bar"
            role="region"
            aria-label="待对比车型"
          >
            <span className="ch-lbl">对比 ({cmp.length}/4)</span>
            <div ref={cmpChipsRef} style={{ display: 'flex', gap: 6, flexWrap: 'wrap', flex: 1 }}>
              {cmp.map((c) => {
                const b = brandById[c.brandId];
                const m = b?.models[c.modelIndex];
                if (!b || !m) return null;
                return (
                  <span key={`${c.brandId}-${c.modelIndex}`} className="cmp-chip">
                    <span>
                      {b.name} {m.name}
                    </span>
                    <button
                      type="button"
                      aria-label={`移出 ${m.name}`}
                      onClick={() => toggleCmp(c.brandId, c.modelIndex)}
                    >
                      ✕
                    </button>
                  </span>
                );
              })}
            </div>
            <button
              type="button"
              className="btn btn-primary"
              style={{ height: 34, padding: '0 14px', fontSize: 12.5 }}
              disabled={cmp.length < 2}
              onClick={() => setCmpOpen(true)}
            >
              {cmp.length < 2 ? '再选 1 款' : `开始对比 (${cmp.length})`}
            </button>
            <button
              type="button"
              className="mini-btn"
              onClick={() => setCmp([])}
              aria-label="清空对比"
            >
              ✕
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <BrandDrawer
        brand={drawerBrand}
        specs={specs}
        isFav={drawerBrand ? favs.includes(drawerBrand.id) : false}
        onToggleFav={toggleFav}
        onClose={() => setDrawerBrandId(null)}
        onOpenModel={(brandId, modelIndex) => setSpecModalRef({ brandId, modelIndex })}
      />

      <ModelSpecModal
        brand={specBrand}
        modelIndex={specModalRef?.modelIndex ?? null}
        allBrands={data.brands}
        specs={specs}
        inCompare={
          specModalRef
            ? cmp.some((c) => c.brandId === specModalRef.brandId && c.modelIndex === specModalRef.modelIndex)
            : false
        }
        isFavModel={
          specBrand && specModalRef != null && specBrand.models[specModalRef.modelIndex]
            ? favModels.includes(modelFavKey(specBrand.id, specBrand.models[specModalRef.modelIndex].name))
            : false
        }
        onToggleCmp={toggleCmp}
        onToggleFavModel={toggleFavModel}
        onSelectModel={(brandId, modelIndex) => setSpecModalRef({ brandId, modelIndex })}
        onToast={showToast}
        onClose={() => setSpecModalRef(null)}
      />

      <CommandPalette
        open={cmdkOpen}
        data={data}
        specs={specs}
        onClose={() => setCmdkOpen(false)}
        onOpenBrand={setDrawerBrandId}
        onOpenModel={(brandId, modelIndex) => setSpecModalRef({ brandId, modelIndex })}
        onJumpSection={(id) => {
          if (id === 'studio' || id === 'explorer') setActiveTab('discover');
          else if (id === 'market' || id === 'charts' || id === 'rank') setActiveTab('insights');
          else if (id === 'budget' || id === 'garage') setActiveTab('garage');
          else if (id === 'about') setActiveTab('quality');
          setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }), 60);
        }}
        onSetStyle={(s) => {
          setStyleSkin(s);
          showToast(`已切换为 ${s === 'blueprint' ? 'Blueprint 蓝图' : s === 'soft' ? 'Soft 柔和' : 'Clean 极简'} 风格`);
        }}
      />

      <CompareModal
        open={cmpOpen}
        cmp={cmp}
        brandById={brandById}
        specs={specs}
        onRemove={(bid, mi) => {
          toggleCmp(bid, mi);
          if (cmp.length <= 2) setCmpOpen(false);
        }}
        onClose={() => setCmpOpen(false)}
        onToast={showToast}
      />

      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, x: '-50%' }}
            animate={{ opacity: 1, scale: 1, x: '-50%' }}
            exit={{ opacity: 0, scale: 0.95, x: '-50%' }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            className="toast"
            role="status"
          >
            {toastMsg}
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
