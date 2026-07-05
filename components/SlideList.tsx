'use client';

import type { SlideState, TextElement } from '@/lib/types';

interface Props {
  slides: SlideState[];
  selectedId: string | null;
  canvasWidth: number;
  canvasHeight: number;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
}

// Inner content width of the aside: 220px - 16px padding - 4px border = 200px
const THUMB_W = 200;

export default function SlideList({
  slides, selectedId, canvasWidth, canvasHeight,
  onSelect, onAdd, onDuplicate, onDelete,
}: Props) {
  const thumbH = Math.round(THUMB_W * (canvasHeight / canvasWidth));
  const scale = THUMB_W / canvasWidth;

  return (
    <aside className="flex flex-col h-full" style={{ width: 220, background: '#161b27', borderRight: '1px solid #1e2736' }}>
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2" style={{ borderBottom: '1px solid #1e2736' }}>
        <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#64748b' }}>Slides</span>
        <button
          onClick={onAdd}
          title="Add slide"
          style={{ color: '#3b82f6', fontSize: 20, lineHeight: 1, padding: '0 2px' }}
          className="hover:opacity-70 transition-opacity"
        >＋</button>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto min-h-0 py-2 px-2 flex flex-col gap-2">
        {slides.map((slide, i) => {
          const selected = slide.id === selectedId;
          return (
            <div
              key={slide.id}
              onClick={() => onSelect(slide.id)}
              style={{
                border: selected ? '2px solid #3b82f6' : '2px solid transparent',
                borderRadius: 6,
                cursor: 'pointer',
                background: '#1e2736',
                overflow: 'hidden',
                flexShrink: 0,
              }}
            >
              {/* Mini preview — render at full canvas size then scale down */}
              <div style={{ width: THUMB_W, height: thumbH, position: 'relative', overflow: 'hidden', flexShrink: 0 }}>
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: canvasWidth,
                    height: canvasHeight,
                    background: slide.backgroundColor,
                    transform: `scale(${scale})`,
                    transformOrigin: 'top left',
                  }}
                >
                  {slide.elements.map(el => {
                    if (el.type === 'text') {
                      const t = el as TextElement;
                      return (
                        <div
                          key={el.id}
                          style={{
                            position: 'absolute',
                            left: t.x,
                            top: t.y,
                            width: t.width,
                            height: t.height,
                            color: t.color,
                            fontSize: t.fontSize,
                            fontFamily: t.fontName,
                            fontWeight: t.bold ? 'bold' : 'normal',
                            fontStyle: t.italic ? 'italic' : 'normal',
                            textAlign: t.alignment,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: t.alignment === 'center' ? 'center' : t.alignment === 'right' ? 'flex-end' : 'flex-start',
                            lineHeight: 1.2,
                            wordBreak: 'break-word',
                            overflow: 'hidden',
                            pointerEvents: 'none',
                          }}
                        >
                          {t.content}
                        </div>
                      );
                    }
                    if (el.type === 'image' || el.type === 'video') {
                      return (
                        <div
                          key={el.id}
                          style={{
                            position: 'absolute',
                            left: el.x,
                            top: el.y,
                            width: el.width,
                            height: el.height,
                            background: el.type === 'image' ? '#10b98140' : '#f59e0b40',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: 96,
                            color: '#ffffff60',
                            pointerEvents: 'none',
                          }}
                        >
                          {el.type === 'image' ? '🖼' : '▶'}
                        </div>
                      );
                    }
                    return null;
                  })}
                </div>
              </div>

              {/* Footer row */}
              <div className="flex items-center justify-between px-2 py-1">
                <span style={{ fontSize: 11, color: '#94a3b8' }}>Slide {i + 1}</span>
                <div className="flex gap-1">
                  <button
                    onClick={e => { e.stopPropagation(); onDuplicate(slide.id); }}
                    title="Duplicate"
                    style={{ fontSize: 11, color: '#64748b', padding: '0 2px' }}
                    className="hover:text-blue-400 transition-colors"
                  >⧉</button>
                  <button
                    onClick={e => { e.stopPropagation(); onDelete(slide.id); }}
                    title="Delete"
                    style={{ fontSize: 11, color: '#64748b', padding: '0 2px' }}
                    className="hover:text-red-400 transition-colors"
                  >✕</button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
