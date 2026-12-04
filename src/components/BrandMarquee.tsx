import type { Brand } from '../types/moto';

interface BrandMarqueeProps {
  brands: Brand[];
  onOpenBrand: (brandId: string) => void;
}

export function BrandMarquee({ brands, onOpenBrand }: BrandMarqueeProps) {
  const withLogos = brands.filter((b) => b.logo.file && b.modelCount > 0);
  if (!withLogos.length) return null;

  const renderTrack = (prefix: string) =>
    withLogos.map((b) => (
      <button
        key={`${prefix}-${b.id}`}
        type="button"
        className="mq-item"
        onClick={() => onOpenBrand(b.id)}
        title={`${b.name} · ${b.modelCount} 款在售`}
      >
        <span className={`mq-logo ${b.logoDark ? 'dark' : ''}`}>
          <img src={`${import.meta.env.BASE_URL}${b.logo.file}`} alt={b.name} loading="lazy" />
        </span>
        <span className="mq-text">
          <b>{b.name}</b>
          <small className="num">{b.modelCount}款</small>
        </span>
      </button>
    ));

  return (
    <div className="mq-shell" aria-label="在售品牌滚动展示">
      <div className="mq-fade left" aria-hidden="true" />
      <div className="mq-fade right" aria-hidden="true" />
      <div className="mq-track">
        <div className="mq-group">{renderTrack('a')}</div>
        <div className="mq-group" aria-hidden="true">
          {renderTrack('b')}
        </div>
      </div>
    </div>
  );
}
