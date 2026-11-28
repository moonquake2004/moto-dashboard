import { Moon, Star, Sun } from 'lucide-react';

interface Props {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  favCount: number;
  activeSec: string;
  onJumpFav: () => void;
}

const NAV_ITEMS = [
  { id: 'market', label: '市场大盘' },
  { id: 'charts', label: '车型分布' },
  { id: 'rank', label: '结构洞察' },
  { id: 'budget', label: '预算横评' },
  { id: 'garage', label: '品牌车库' },
  { id: 'explorer', label: '型号浏览器' },
  { id: 'about', label: '数据质量' },
];

export function Navbar({ theme, onToggleTheme, favCount, activeSec, onJumpFav }: Props) {
  return (
    <header className="nav">
      <div className="nav-in">
        <a href="#top" className="brandmark">
          <span className="flag" />
          MOTO GRID <small>250CC+ v2</small>
        </a>
        <nav className="nav-links" aria-label="主导航">
          {NAV_ITEMS.map((item) => (
            <a key={item.id} href={`#${item.id}`} className={activeSec === item.id ? 'on' : ''}>
              {item.label}
            </a>
          ))}
        </nav>
        <div className="nav-act">
          <button
            className="icon-btn"
            type="button"
            onClick={onJumpFav}
            title="查看收藏的品牌"
            aria-label={`查看收藏的品牌，当前 ${favCount} 个`}
          >
            <Star size={16} fill={favCount > 0 ? 'currentColor' : 'none'} />
            {favCount > 0 && <span className="badge-dot">{favCount}</span>}
          </button>
          <button
            className="icon-btn"
            type="button"
            onClick={onToggleTheme}
            title="切换深浅色主题"
            aria-label={theme === 'dark' ? '切换到浅色主题' : '切换到深色主题'}
          >
            {theme === 'dark' ? <Moon size={16} /> : <Sun size={16} />}
          </button>
        </div>
      </div>
    </header>
  );
}
