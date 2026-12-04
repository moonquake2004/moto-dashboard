import { Moon, Search, Star, Sun } from 'lucide-react';
import { motion } from 'motion/react';
import type { DesignStyle } from './CommandPalette';

export type WorkspaceTab = 'discover' | 'insights' | 'garage' | 'quality';

interface Props {
  theme: 'dark' | 'light';
  styleSkin: DesignStyle;
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onToggleTheme: () => void;
  onChangeStyle: (s: DesignStyle) => void;
  onOpenCmdk: () => void;
  favCount: number;
  onJumpFav: () => void;
}

const TABS: { id: WorkspaceTab; label: string }[] = [
  { id: 'discover', label: '选车大厅' },
  { id: 'insights', label: '市场洞察' },
  { id: 'garage', label: '预算与车库' },
  { id: 'quality', label: '数据质量' },
];

export function Navbar({
  theme,
  styleSkin,
  activeTab,
  onSelectTab,
  onToggleTheme,
  onChangeStyle,
  onOpenCmdk,
  favCount,
  onJumpFav,
}: Props) {
  return (
    <header className="nav">
      <div className="nav-in">
        <button
          type="button"
          className="brandmark"
          style={{ border: 'none', background: 'transparent', color: 'inherit', padding: 0 }}
          onClick={() => {
            onSelectTab('discover');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        >
          <span className="flag" />
          MOTO GRID <small>250CC+</small>
        </button>

        <nav className="nav-links" role="tablist" aria-label="主工作区切换">
          {TABS.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`nav-tab-btn ${active ? 'on' : ''}`}
                onClick={() => {
                  onSelectTab(t.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                {active && (
                  <motion.span
                    layoutId="nav-tab-pill"
                    className="nav-tab-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  />
                )}
                {t.label}
              </button>
            );
          })}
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

          <div className="skin-switch" role="group" aria-label="界面风格切换">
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
