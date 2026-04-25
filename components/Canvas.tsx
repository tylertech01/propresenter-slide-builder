'use client';

import { useRef, useEffect, useCallback } from 'react';
import type { SlideState, SlideElement } from '@/lib/types';

interface Props {
  slide: SlideState;
  canvasWidth: number;
  canvasHeight: number;
  selectedElementId: string | null;
  onSelectElement: (id: string | null) => void;
  onUpdateElement: (id: string, updates: Partial<SlideElement>) => void;
}

// Fixed display width — canvas scales to fill this.
const DISPLAY_W = 800;

interface DragState {
  elementId: string;
  startX: number;   // screen px
  startY: number;
  origX: number;    // canvas px
  origY: number;
  scale: number;
}

export default function Canvas({
  slide, canvasWidth, canvasHeight,
  selectedElementId, onSelectElement, onUpdateElement,
}: Props) {
  const scale = DISPLAY_W / canvasWidth;
  const displayH = Math.round(canvasHeight * scale);

  const dragRef = useRef<DragState | null>(null);

  // Use stable callbacks via ref to avoid stale-closure issues with
  // window event listeners added during mousedown.
  const onUpdateRef = useRef(onUpdateElement);
  useEffect(() => { onUpdateRef.current = onUpdateElement; }, [onUpdateElement]);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = (e.clientX - d.startX) / d.scale;
    const dy = (e.clientY - d.startY) / d.scale;
    onUpdateRef.current(d.elementId, {
      x: Math.round(d.origX + dx),
      y: Math.round(d.origY + dy),
    });
  }, []);

  const handleMouseUp = useCallback(() => {
    dragRef.current = null;
    window.removeEventListener('mousemove', handleMouseMove);
    window.removeEventListener('mouseup', handleMouseUp);
  }, [handleMouseMove]);

  const startDrag = (e: React.MouseEvent, el: SlideElement) => {
    e.stopPropagation();
    onSelectElement(el.id);
    dragRef.current = {
      elementId: el.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: el.x,
      origY: el.y,
      scale,
    };
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  // Clean up listeners on unmount.
  useEffect(() => () => {
    window.removeEventListener('mousemove', handleMouseMove);
    window.removeEventListener('mouseup', handleMouseUp);
  }, [handleMouseMove, handleMouseUp]);

  return (
    <div className="flex flex-col items-center justify-center flex-1 overflow-auto" style={{ padding: 32 }}>
      <div
        style={{
          position: 'relative',
          width: DISPLAY_W,
          height: displayH,
          background: slide.backgroundColor,
          boxShadow: '0 4px 32px rgba(0,0,0,0.6)',
          borderRadius: 4,
          overflow: 'hidden',
          cursor: 'default',
          flexShrink: 0,
        }}
        onClick={() => onSelectElement(null)}
      >
        {slide.elements.map(el => (
          <ElementView
            key={el.id}
            el={el}
            scale={scale}
            selected={el.id === selectedElementId}
            onMouseDown={e => startDrag(e, el)}
          />
        ))}

        {/* Empty state hint */}
        {slide.elements.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span style={{ color: 'rgba(255,255,255,0.15)', fontSize: 13 }}>
              Add elements from the panel →
            </span>
          </div>
        )}
      </div>

      {/* Size label */}
      <div style={{ marginTop: 10, fontSize: 11, color: '#475569' }}>
        {canvasWidth} × {canvasHeight} px
      </div>
    </div>
  );
}

// ── Per-element renderer ──────────────────────────────────────────────────────

interface ElemProps {
  el: SlideElement;
  scale: number;
  selected: boolean;
  onMouseDown: (e: React.MouseEvent) => void;
}

function ElementView({ el, scale, selected, onMouseDown }: ElemProps) {
  const style: React.CSSProperties = {
    position: 'absolute',
    left:   el.x * scale,
    top:    el.y * scale,
    width:  el.width * scale,
    height: el.height * scale,
    cursor: 'move',
    outline: selected ? '2px solid #3b82f6' : '1px solid transparent',
    outlineOffset: selected ? 1 : 0,
    boxSizing: 'border-box',
    userSelect: 'none',
  };

  if (el.type === 'text') {
    const alignMap = { left: 'flex-start', center: 'center', right: 'flex-end' } as const;
    return (
      <div style={style} onMouseDown={onMouseDown} onClick={e => e.stopPropagation()}>
        <div style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: alignMap[el.alignment],
          padding: '4px 6px',
          overflow: 'hidden',
        }}>
          <span style={{
            color: el.color,
            fontSize: el.fontSize * scale,
            fontFamily: el.fontName,
            fontWeight: el.bold ? 'bold' : 'normal',
            fontStyle: el.italic ? 'italic' : 'normal',
            textAlign: el.alignment,
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
            lineHeight: 1.2,
          }}>
            {el.content || <i style={{ opacity: 0.4 }}>Empty text</i>}
          </span>
        </div>
      </div>
    );
  }

  if (el.type === 'image') {
    const isPreviewable = el.src.startsWith('http') || el.src.startsWith('/');
    return (
      <div style={{ ...style, background: '#1e2736' }} onMouseDown={onMouseDown} onClick={e => e.stopPropagation()}>
        {isPreviewable
          ? <img src={el.src} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} draggable={false} />
          : <Placeholder label="IMG" detail={el.src.split(/[\\/]/).pop() ?? ''} />
        }
      </div>
    );
  }

  if (el.type === 'video') {
    const isPreviewable = el.src.startsWith('http') || el.src.startsWith('/');
    return (
      <div style={{ ...style, background: '#0f1117' }} onMouseDown={onMouseDown} onClick={e => e.stopPropagation()}>
        {isPreviewable
          ? <video src={el.src} muted loop autoPlay style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          : <Placeholder label="VID" detail={el.src.split(/[\\/]/).pop() ?? ''} />
        }
      </div>
    );
  }

  return null;
}

function Placeholder({ label, detail }: { label: string; detail: string }) {
  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
      <span style={{ fontSize: 20, color: '#334155' }}>{label === 'VID' ? '▶' : '🖼'}</span>
      <span style={{ fontSize: 10, color: '#475569', maxWidth: '90%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{detail || 'Local file'}</span>
    </div>
  );
}
