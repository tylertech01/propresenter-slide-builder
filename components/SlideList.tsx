'use client';

import type { SlideState } from '@/lib/types';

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

const THUMB_W = 180;

export default function SlideList({
  slides, selectedId, canvasWidth, canvasHeight,
  onSelect, onAdd, onDuplicate, onDelete,
}: Props) {
  const thumbH = Math.round(THUMB_W * (canvasHeight / canvasWidth));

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
      <div className="flex-1 overflow-y-auto py-2 px-2 flex flex-col gap-2">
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
              }}
            >
              {/* Mini preview */}
              <div
                style={{
                  width: '100%',
                  height: thumbH * (196 / THUMB_W),
                  background: slide.backgroundColor,
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                {/* Element type badges */}
                <div className="absolute bottom-1 right-1 flex gap-1">
                  {slide.elements.some(e => e.type === 'text') && (
                    <span style={{ fontSize: 9, background: '#3b82f680', color: '#fff', borderRadius: 3, padding: '1px 4px' }}>T</span>
                  )}
                  {slide.elements.some(e => e.type === 'image') && (
                    <span style={{ fontSize: 9, background: '#10b98180', color: '#fff', borderRadius: 3, padding: '1px 4px' }}>IMG</span>
                  )}
                  {slide.elements.some(e => e.type === 'video') && (
                    <span style={{ fontSize: 9, background: '#f59e0b80', color: '#fff', borderRadius: 3, padding: '1px 4px' }}>VID</span>
                  )}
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
