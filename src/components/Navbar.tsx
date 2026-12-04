import { Moon, Search, Star, Sun } from 'lucide-react';
import type { DesignStyle } from './CommandPalette';

interface Props {
  theme: 'dark' | 'light';
  styleSkin: DesignStyle;
  onToggleTheme: () => void;
  onChangeStyle: (s: DesignStyle) => void;
  onOpenCmdk: () => void;
  favCount: number;
  activeSec: string;
  onJumpFav: () => void;
}

const NAV_ITEMS = [
  { id: 'studio', label: '选车工作台' },
  { id: 'market', label: '市场大盘' },
  { id: 'charts', label: '车型分布' },
  { id: 'rank', label: '结构洞察' },
  { id: 'budget', label: '预算横评' },
  { id: 'garage', label: '品牌车库' },
  { id: 'explorer', label: '型号浏览器' },
  { id: 'about', label: '数据质量' },
];

export function Navbar({
  theme,
  styleSkin,
  onToggleTheme,
  onChangeStyle,
  onOpenCmdk,
  favCount,
  activeSec,
  onJumpFav,
}: Props) {
  return (
    <header className="nav">
      <div className="nav-in">
        <a href="#top" className="brandmark">
          <span className="flag" />
          MOTO GRID <small>250CC+</small>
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
            type="button"
            className="cmdk-btn"
            onClick={onOpenCmdk}
            title="全局快捷搜索（Cmd+K / Ctrl+K）"
          >
            <Search size={14} />
            <span>快搜</span>
            <kbd>⌘K</kbd>
          </button>

          <div className="skin-switch" role="group" aria-label="designme 风格切换">
            {(['blueprint', 'soft', 'clean'] as DesignStyle[]).map((skin) => (
              <button
                key={skin}
                type="button"
                className={styleSkin === skin ? 'on' : ''}
                onClick={() => onChangeStyle(skin)}
              >
                {skin === 'blueprint' ? '蓝图' : skin === 'soft' ? '柔和' : '极简'}
              </button>
            ))}
          </div>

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
