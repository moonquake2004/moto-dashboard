import { Search, Sparkles, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Brand, DashboardData, SpecsData } from '../types/moto';
import { specOf } from '../utils/specs';

export type DesignStyle = 'blueprint' | 'soft' | 'clean';

interface CommandPaletteProps {
  open: boolean;
  data: DashboardData;
  specs: SpecsData | null;
  onClose: () => void;
  onOpenBrand: (brandId: string) => void;
  onOpenModel: (brandId: string, modelIndex: number) => void;
  onJumpSection: (sectionId: string) => void;
  onSetStyle: (style: DesignStyle) => void;
}

interface PaletteEntry {
  key: string;
  kind: 'action' | 'brand' | 'model';
  title: string;
  subtitle: string;
  badge: string;
  onSelect: () => void;
}

export function CommandPalette({
  open,
  data,
  specs,
  onClose,
  onOpenBrand,
  onOpenModel,
  onJumpSection,
  onSetStyle,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const q = query.trim().toLowerCase();
    const out: PaletteEntry[] = [];

    if (!q) {
      out.push(
        {
          key: 'act-wizard',
          kind: 'action',
          title: '打开智能选车向导',
          subtitle: '按预算、身高、用途 4 步生成 Top 3 推荐',
          badge: '工作台',
          onSelect: () => onJumpSection('studio'),
        },
        {
          key: 'act-blueprint',
          kind: 'action',
          title: '切换 Blueprint 工程蓝图皮肤',
          subtitle: '工程蓝图网格 + 等宽遥测风格',
          badge: '风格',
          onSelect: () => onSetStyle('blueprint'),
        },
        {
          key: 'act-soft',
          kind: 'action',
          title: '切换 Soft 柔和卡片皮肤',
          subtitle: '圆角层次与柔和阴影',
          badge: '风格',
          onSelect: () => onSetStyle('soft'),
        },
        {
          key: 'act-clean',
          kind: 'action',
          title: '切换 Clean 极简线条皮肤',
          subtitle: '低干扰极简阅读视图',
          badge: '风格',
          onSelect: () => onSetStyle('clean'),
        },
      );
      for (const b of data.brands.slice(0, 6)) {
        out.push({
          key: `b-${b.id}`,
          kind: 'brand',
          title: `${b.name} ${b.nameEn || ''}`.trim(),
          subtitle: `${b.category} · ${b.modelCount} 款在售`,
          badge: '品牌',
          onSelect: () => onOpenBrand(b.id),
        });
      }
      return out;
    }

    const toks = q.split(/\s+/).filter(Boolean);

    for (const b of data.brands) {
      const hay = `${b.name} ${b.nameEn} ${b.company} ${b.category}`.toLowerCase();
      if (toks.every((t) => hay.includes(t))) {
        out.push({
          key: `b-${b.id}`,
          kind: 'brand',
          title: `${b.name} ${b.nameEn || ''}`.trim(),
          subtitle: `${b.category} · ${b.modelCount} 款在售`,
          badge: '品牌',
          onSelect: () => onOpenBrand(b.id),
        });
      }
      if (out.length >= 6) break;
    }

    for (const b of data.brands) {
      b.models.forEach((m, idx) => {
        if (out.length >= 26) return;
        const s = specOf(specs, b.name, m.name);
        const specHay = s
          ? `${s.cyl || ''} ${s.drive || ''} ${s.brkF || ''} ${s.suspF || ''} ${s.dash || ''} ${s.cruise || ''} ${s.qs || ''} ${s.seat || ''}`
          : '';
        const hay = `${b.name} ${b.nameEn} ${m.name} ${m.type} ${m.cc || ''} ${specHay}`.toLowerCase();
        if (toks.every((t) => hay.includes(t))) {
          out.push({
            key: `m-${b.id}-${idx}`,
            kind: 'model',
            title: `${b.name} ${m.name}`,
            subtitle: `${m.cc ? `${m.cc}cc` : '—'} · ${m.type} · ${m.price || '价格未公布'}${s?.cyl ? ` · ${s.cyl}` : ''}`,
            badge: s?.kw ? `${s.kw} kW` : '车型',
            onSelect: () => onOpenModel(b.id, idx),
          });
        }
      });
      if (out.length >= 26) break;
    }

    return out;
  }, [query, data.brands, specs, onOpenBrand, onOpenModel, onJumpSection, onSetStyle]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((i) => Math.min(i + 1, Math.max(0, entries.length - 1)));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((i) => Math.max(i - 1, 0));
      } else if (e.key === 'Enter' && entries[activeIdx]) {
        e.preventDefault();
        entries[activeIdx].onSelect();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, entries, activeIdx, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="modal-wrap" role="dialog" aria-modal="true" aria-label="全局快捷指令面板">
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
            className="cmdk-box"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 38 }}
          >
        <div className="cmdk-input-row">
          <Search size={17} style={{ color: 'var(--accent)', flex: 'none' }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜品牌 / 车型 / 参数词（如：四缸、轴传动、皮带、Brembo、760）"
            aria-label="全局搜索"
          />
          <button type="button" className="mini-btn" onClick={onClose} aria-label="关闭">
            <X size={14} />
          </button>
        </div>

        <div className="cmdk-list">
          {entries.length === 0 ? (
            <div style={{ padding: '28px 14px', textAlign: 'center', color: 'var(--muted)', fontSize: 13 }}>
              未找到匹配「{query}」的品牌、车型或技术参数。
            </div>
          ) : (
            entries.map((entry, idx) => (
              <button
                key={entry.key}
                type="button"
                className={`cmdk-item ${idx === activeIdx ? 'active' : ''}`}
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={() => {
                  entry.onSelect();
                  onClose();
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                    {entry.kind === 'action' && <Sparkles size={13} style={{ color: 'var(--accent)' }} />}
                    <span>{entry.title}</span>
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {entry.subtitle}
                  </div>
                </div>
                <span className="dm-pill">{entry.badge}</span>
              </button>
            ))
          )}
        </div>

        <div style={{ padding: '8px 14px', borderTop: '1px solid var(--line)', fontSize: 11, color: 'var(--faint)', display: 'flex', justifyContent: 'space-between' }}>
          <span>↑↓ 切换 · Enter 打开 · Esc 关闭</span>
          <span>支持跨 30 项参数全文检索</span>
        </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
