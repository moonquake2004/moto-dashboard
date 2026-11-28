import { ExternalLink, X } from 'lucide-react';
import { useEffect } from 'react';
import type { Brand, SpecsData } from '../types/moto';
import { CAT_COLOR } from '../utils/filters';
import { specOf } from '../utils/specs';

interface BrandDrawerProps {
  brand: Brand | null;
  specs: SpecsData | null;
  isFav: boolean;
  onToggleFav: (id: string) => void;
  onClose: () => void;
  onOpenModel: (brandId: string, modelIndex: number) => void;
}

export function BrandDrawer({
  brand,
  specs,
  isFav,
  onToggleFav,
  onClose,
  onOpenModel,
}: BrandDrawerProps) {
  useEffect(() => {
    if (!brand) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [brand, onClose]);

  if (!brand) return null;

  const prices = brand.models.map((m) => m.priceMin).filter((x): x is number => x != null);
  const ccs = brand.models.map((m) => m.cc).filter((x): x is number => x != null);
  const priceTxt = prices.length
    ? Math.min(...prices) === Math.max(...prices)
      ? `${(Math.min(...prices) / 10000).toFixed(2)} 万`
      : `${(Math.min(...prices) / 10000).toFixed(2)}–${(Math.max(...prices) / 10000).toFixed(2)} 万`
    : '—';
  const ccTxt = ccs.length ? `${Math.min(...ccs)}–${Math.max(...ccs)} cc` : '—';

  return (
    <>
      <div className="scrim" onClick={onClose} aria-hidden="true" />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={brand.name}>
        <div className="d-head">
          <button type="button" className="icon-btn d-close" onClick={onClose} aria-label="关闭品牌详情">
            <X size={16} />
          </button>
          <div style={{ display: 'flex', gap: 13, alignItems: 'center', paddingRight: 42 }}>
            <div className={`b-logo ${brand.logoDark ? 'dark' : ''}`} style={{ width: 70, height: 54 }}>
              {brand.logo.file ? (
                <img src={`${import.meta.env.BASE_URL}${brand.logo.file}`} alt={`${brand.name} Logo`} />
              ) : (
                <span className="g-fb">{brand.nameEn || brand.name}</span>
              )}
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: 19 }}>
                {brand.name}{' '}
                <span style={{ fontSize: 12, color: 'var(--faint)', fontWeight: 700 }}>{brand.nameEn}</span>
              </h3>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>{brand.company || '—'}</div>
            </div>
          </div>

          <div className="b-tags" style={{ marginTop: 12 }}>
            <span className="tag" style={{ color: CAT_COLOR[brand.category] }}>
              {brand.category}
            </span>
            {brand.subCategory && brand.subCategory !== brand.category && (
              <span className="tag">{brand.subCategory}</span>
            )}
            {brand.marketStatus === 'parallel' && <span className="tag">平行进口 · 未计入统计</span>}
            {brand.logo.note && <span className="tag" title={brand.logo.note}>Logo 说明 ⓘ</span>}
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
            {brand.website && (
              <a
                href={brand.website}
                target="_blank"
                rel="noopener noreferrer"
                className="mini-btn"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--blue)' }}
              >
                品牌官网 <ExternalLink size={12} />
              </a>
            )}
            <button
              type="button"
              className={`mini-btn ${isFav ? 'on' : ''}`}
              onClick={() => onToggleFav(brand.id)}
            >
              {isFav ? '★ 已收藏' : '☆ 收藏品牌'}
            </button>
          </div>
        </div>

        <div className="d-stats">
          <div className="d-stat">
            <b className="num">{brand.modelCount}</b>
            <span>在售型号</span>
          </div>
          <div className="d-stat">
            <b className="num">{ccTxt}</b>
            <span>排量区间</span>
          </div>
          <div className="d-stat">
            <b className="num">{priceTxt}</b>
            <span>指导价区间</span>
          </div>
          <div className="d-stat">
            <b className="num">{brand.uncertain.length}</b>
            <span>存疑未纳入</span>
          </div>
        </div>

        <div className="d-body">
          <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--faint)', letterSpacing: '0.1em', marginBottom: 10 }}>
            型号清单 · {brand.modelCount}
          </div>
          {brand.models.length === 0 ? (
            <div style={{ fontSize: 12.5, color: 'var(--muted)', padding: 12, borderRadius: 10, background: 'var(--surface)' }}>
              {brand.note || '该品牌当前在中国市场暂无符合口径的 ≥250cc 在售型号。'}
            </div>
          ) : (
            brand.models.map((m, i) => {
              const sp = specOf(specs, brand.name, m.name);
              return (
                <div
                  key={m.name}
                  className="d-model"
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenModel(brand.id, i)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenModel(brand.id, i);
                    }
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'baseline' }}>
                    <b style={{ fontSize: 13.5 }}>
                      {String(i + 1).padStart(2, '0')} · {m.name}
                    </b>
                    <span className={`t-price num ${m.price ? '' : 'na'}`}>{m.price || '—'}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 5, fontSize: 11.5, color: 'var(--muted)' }}>
                    <span className="tag">{m.type}</span>
                    <span className="num">{m.cc ? `${m.cc} cc` : '排量未标注'}</span>
                    {sp?.kw && <span className="num">{sp.kw} kW</span>}
                    <span style={{ marginLeft: 'auto', color: sp ? 'var(--accent)' : 'var(--faint)', fontSize: 11 }}>
                      {sp ? '查看参数 →' : '参数待补'}
                    </span>
                  </div>
                  {m.note && (
                    <div style={{ marginTop: 6, fontSize: 11, color: 'var(--muted)', borderLeft: '2px solid var(--amber)', paddingLeft: 8 }}>
                      {m.note}
                    </div>
                  )}
                </div>
              );
            })
          )}

          {brand.note && brand.models.length > 0 && (
            <details style={{ marginTop: 14, background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 10, padding: '10px 12px' }}>
              <summary style={{ cursor: 'pointer', fontSize: 12, fontWeight: 700, color: 'var(--muted)' }}>
                数据依据 · 调研备注
              </summary>
              <div style={{ marginTop: 8, fontSize: 12, color: 'var(--muted)', lineHeight: 1.7 }}>{brand.note}</div>
            </details>
          )}

          {brand.uncertain.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--faint)', letterSpacing: '0.1em', marginBottom: 8 }}>
                存疑条目 · 未纳入正式清单（{brand.uncertain.length}）
              </div>
              {brand.uncertain.map((u, idx) =>
                typeof u === 'string' ? (
                  <div key={idx} style={{ fontSize: 12, color: 'var(--amber)', padding: '8px 10px', background: 'var(--surface)', borderRadius: 8, marginBottom: 6 }}>
                    {u}
                  </div>
                ) : (
                  <details
                    key={idx}
                    style={{ marginBottom: 6, background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 9, padding: '8px 11px' }}
                  >
                    <summary style={{ cursor: 'pointer', fontSize: 12, fontWeight: 700 }}>
                      {u.name} {u.cc ? `· ${u.cc}cc` : ''}
                    </summary>
                    <div style={{ marginTop: 6, fontSize: 11.5, color: 'var(--muted)', lineHeight: 1.6 }}>
                      {u.type && <span className="tag" style={{ marginRight: 6 }}>{u.type}</span>}
                      {u.price && <span>参考价：{u.price}</span>}
                      {u.reason && <div style={{ color: 'var(--amber)', marginTop: 4 }}>{u.reason}</div>}
                    </div>
                  </details>
                ),
              )}
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
