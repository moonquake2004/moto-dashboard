import { useAutoAnimate } from '@formkit/auto-animate/react';
import { useMemo, useState } from 'react';
import type { Brand, DashboardData } from '../types/moto';
import { CAT_COLOR } from '../utils/filters';
import { SpotlightCard } from './SpotlightCard';

interface BrandGarageProps {
  data: DashboardData;
  favs: string[];
  onToggleFav: (brandId: string) => void;
  onOpenBrand: (brandId: string) => void;
}

function azLetter(b: Brand): string {
  const c = (b.nameEn || '').toUpperCase().charAt(0);
  return /[A-Z]/.test(c) ? c : '#';
}

export function BrandGarage({ data, favs, onToggleFav, onOpenBrand }: BrandGarageProps) {
  const [az, setAz] = useState('');
  const [gridRef] = useAutoAnimate<HTMLDivElement>({ duration: 220 });

  const azCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const b of data.brands) {
      const l = azLetter(b);
      counts[l] = (counts[l] || 0) + 1;
    }
    return counts;
  }, [data.brands]);

  const letters = useMemo(() => Object.keys(azCounts).sort(), [azCounts]);
  const visibleBrands = useMemo(
    () => data.brands.filter((b) => !az || azLetter(b) === az),
    [data.brands, az],
  );

  return (
    <section className="sec" id="garage">
      <div className="wrap">
        <div className="sec-head">
          <h2>品牌车库</h2>
          <div className="desc">
            {data.stats.brandCount} 个品牌 · 点击卡片查看品牌全部车型与存疑核查 · ☆ 收藏到本地
          </div>
        </div>

        <div className="az-row" role="group" aria-label="按英文名首字母筛选品牌">
          <span className="ch-lbl">按英文名</span>
          <button
            type="button"
            className={`az ${az === '' ? 'on' : ''}`}
            onClick={() => setAz('')}
          >
            全部 {data.brands.length}
          </button>
          {letters.map((l) => (
            <button
              key={l}
              type="button"
              className={`az ${az === l ? 'on' : ''}`}
              title={`${l} 开头的 ${azCounts[l]} 个品牌`}
              onClick={() => setAz((prev) => (prev === l ? '' : l))}
            >
              {l}
            </button>
          ))}
        </div>

        <div ref={gridRef} className="garage-grid">
          {visibleBrands.map((b) => {
            const faved = favs.includes(b.id);
            return (
              <SpotlightCard
                key={b.id}
                tilt
                className="g-card"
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
                  aria-label={faved ? `取消收藏 ${b.name}` : `收藏 ${b.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFav(b.id);
                  }}
                >
                  {faved ? '★' : '☆'}
                </button>
                <div className={`g-logo ${b.logoDark ? 'dark' : ''}`}>
                  {b.logo.file ? (
                    <img src={`${import.meta.env.BASE_URL}${b.logo.file}`} alt={`${b.name} Logo`} loading="lazy" />
                  ) : (
                    <span className="g-fb">{b.nameEn || b.name}</span>
                  )}
                </div>
                <div className="g-name">{b.name}</div>
                <div className="g-meta">
                  <span className="dot" style={{ background: CAT_COLOR[b.category] || 'var(--accent)' }} />
                  <span className="num">{b.modelCount} 款在售</span>
                </div>
              </SpotlightCard>
            );
          })}
        </div>
      </div>
    </section>
  );
}
