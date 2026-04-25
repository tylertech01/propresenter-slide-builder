'use client';

import { useState } from 'react';
import type { SlideState, SlideElement, TextElement, ImageElement, VideoElement, ElementType } from '@/lib/types';

interface Props {
  slide: SlideState | null;
  selectedElement: SlideElement | null;
  onUpdateSlide: (updates: Partial<SlideState>) => void;
  onUpdateElement: (updates: Partial<SlideElement>) => void;
  onAddElement: (type: ElementType) => void;
  onDeleteElement: () => void;
}

export default function PropertiesPanel({
  slide, selectedElement,
  onUpdateSlide, onUpdateElement,
  onAddElement, onDeleteElement,
}: Props) {
  return (
    <aside
      className="flex flex-col h-full overflow-y-auto"
      style={{ width: 260, background: '#161b27', borderLeft: '1px solid #1e2736' }}
    >
      {!slide ? (
        <div className="flex-1 flex items-center justify-center">
          <span style={{ fontSize: 12, color: '#475569' }}>No slide selected</span>
        </div>
      ) : selectedElement ? (
        <ElementPanel
          el={selectedElement}
          onUpdate={onUpdateElement}
          onDelete={onDeleteElement}
        />
      ) : (
        <SlidePanel
          slide={slide}
          onUpdate={onUpdateSlide}
          onAdd={onAddElement}
        />
      )}
    </aside>
  );
}

// ── Slide-level panel ─────────────────────────────────────────────────────────

function SlidePanel({
  slide, onUpdate, onAdd,
}: {
  slide: SlideState;
  onUpdate: (u: Partial<SlideState>) => void;
  onAdd: (t: ElementType) => void;
}) {
  return (
    <div className="flex flex-col gap-0">
      <SectionHeader>Slide</SectionHeader>
      <div className="px-3 py-3 flex flex-col gap-3">
        <Row label="Background">
          <input
            type="color"
            value={slide.backgroundColor}
            onChange={e => onUpdate({ backgroundColor: e.target.value })}
            style={{ width: 40, height: 28, borderRadius: 4, border: '1px solid #334155', cursor: 'pointer', background: 'none' }}
          />
          <input
            value={slide.backgroundColor}
            onChange={e => onUpdate({ backgroundColor: e.target.value })}
            maxLength={7}
            style={{ ...inputStyle, width: 90 }}
          />
        </Row>
      </div>

      <SectionHeader>Add Element</SectionHeader>
      <div className="px-3 py-3 flex flex-col gap-2">
        <AddBtn icon="T" label="Text" onClick={() => onAdd('text')} color="#3b82f6" />
        <AddBtn icon="🖼" label="Image" onClick={() => onAdd('image')} color="#10b981" />
        <AddBtn icon="▶" label="Video" onClick={() => onAdd('video')} color="#f59e0b" />
      </div>
    </div>
  );
}

function AddBtn({ icon, label, onClick, color }: { icon: string; label: string; onClick: () => void; color: string }) {
  return (
    <button
      onClick={onClick}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: '8px 12px',
        background: '#1e2736',
        border: `1px solid #2d3748`,
        borderRadius: 8,
        color: '#e2e8f0',
        cursor: 'pointer',
        fontSize: 13,
        transition: 'border-color 0.15s',
      }}
      onMouseEnter={e => (e.currentTarget.style.borderColor = color)}
      onMouseLeave={e => (e.currentTarget.style.borderColor = '#2d3748')}
    >
      <span style={{ fontSize: 16, color }}>{icon}</span>
      <span>Add {label}</span>
    </button>
  );
}

// ── Element-level panel ───────────────────────────────────────────────────────

function ElementPanel({
  el, onUpdate, onDelete,
}: {
  el: SlideElement;
  onUpdate: (u: Partial<SlideElement>) => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex flex-col gap-0">
      {/* Type + delete */}
      <SectionHeader>
        <span style={{ textTransform: 'capitalize' }}>{el.type} Element</span>
        <button
          onClick={onDelete}
          title="Delete element"
          style={{ marginLeft: 'auto', color: '#ef4444', fontSize: 13, cursor: 'pointer' }}
          className="hover:opacity-70"
        >Delete</button>
      </SectionHeader>

      {/* Position + size */}
      <div className="px-3 py-3 flex flex-col gap-2">
        <div className="grid grid-cols-2 gap-2">
          <NumField label="X" value={el.x}     onChange={v => onUpdate({ x: v } as any)} />
          <NumField label="Y" value={el.y}     onChange={v => onUpdate({ y: v } as any)} />
          <NumField label="W" value={el.width}  onChange={v => onUpdate({ width: v } as any)} />
          <NumField label="H" value={el.height} onChange={v => onUpdate({ height: v } as any)} />
        </div>
      </div>

      {el.type === 'text'  && <TextProps  el={el as TextElement}  onUpdate={onUpdate} />}
      {el.type === 'image' && <MediaProps el={el as ImageElement} onUpdate={onUpdate} accept="image" />}
      {el.type === 'video' && <MediaProps el={el as VideoElement} onUpdate={onUpdate} accept="video" />}
    </div>
  );
}

function TextProps({ el, onUpdate }: { el: TextElement; onUpdate: (u: Partial<SlideElement>) => void }) {
  return (
    <>
      <SectionHeader>Text</SectionHeader>
      <div className="px-3 py-3 flex flex-col gap-3">
        <label className="flex flex-col gap-1">
          <span style={labelStyle}>Content</span>
          <textarea
            value={el.content}
            onChange={e => onUpdate({ content: e.target.value } as any)}
            rows={3}
            style={{ ...inputStyle, resize: 'vertical', fontFamily: 'inherit' }}
          />
        </label>

        <Row label="Font">
          <input
            value={el.fontName}
            onChange={e => onUpdate({ fontName: e.target.value } as any)}
            placeholder="Arial"
            style={{ ...inputStyle, flex: 1 }}
          />
        </Row>

        <Row label="Size">
          <input
            type="number"
            value={el.fontSize}
            onChange={e => onUpdate({ fontSize: Number(e.target.value) } as any)}
            min={4}
            style={{ ...inputStyle, width: 70 }}
          />
          <span style={{ fontSize: 11, color: '#64748b' }}>pt</span>
        </Row>

        <Row label="Color">
          <input
            type="color"
            value={el.color}
            onChange={e => onUpdate({ color: e.target.value } as any)}
            style={{ width: 40, height: 28, borderRadius: 4, border: '1px solid #334155', cursor: 'pointer', background: 'none' }}
          />
          <input
            value={el.color}
            onChange={e => onUpdate({ color: e.target.value } as any)}
            maxLength={7}
            style={{ ...inputStyle, width: 90 }}
          />
        </Row>

        <Row label="Align">
          {(['left', 'center', 'right'] as const).map(a => (
            <button
              key={a}
              onClick={() => onUpdate({ alignment: a } as any)}
              style={{
                padding: '4px 10px',
                borderRadius: 5,
                border: '1px solid #334155',
                background: el.alignment === a ? '#3b82f6' : '#0f1117',
                color: el.alignment === a ? '#fff' : '#94a3b8',
                cursor: 'pointer',
                fontSize: 11,
              }}
            >
              {a === 'left' ? '⬤ L' : a === 'center' ? 'C' : 'R ⬤'}
            </button>
          ))}
        </Row>

        <Row label="Style">
          <StyleToggle active={el.bold}   onClick={() => onUpdate({ bold: !el.bold } as any)}   label="B" bold />
          <StyleToggle active={el.italic} onClick={() => onUpdate({ italic: !el.italic } as any)} label="I" italic />
        </Row>
      </div>
    </>
  );
}

function MediaProps({
  el, onUpdate, accept,
}: {
  el: ImageElement | VideoElement;
  onUpdate: (u: Partial<SlideElement>) => void;
  accept: 'image' | 'video';
}) {
  const [uploading, setUploading] = useState(false);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      if (!res.ok) { alert('Upload failed'); return; }
      const { previewUrl } = await res.json();
      onUpdate({ src: previewUrl } as any);
    } catch (err) {
      alert(`Upload error: ${err}`);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <>
      <SectionHeader>{accept === 'image' ? 'Image' : 'Video'} Source</SectionHeader>
      <div className="px-3 py-3 flex flex-col gap-2">
        {/* File upload */}
        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            padding: '8px 12px',
            background: uploading ? '#1e3a5f' : '#1e2736',
            border: '1px dashed #334155',
            borderRadius: 8,
            color: uploading ? '#60a5fa' : '#94a3b8',
            cursor: uploading ? 'not-allowed' : 'pointer',
            fontSize: 12,
          }}
        >
          <span>{uploading ? 'Uploading…' : `Choose ${accept === 'image' ? 'image' : 'video'} file`}</span>
          <input
            type="file"
            accept={`${accept}/*`}
            onChange={handleFileUpload}
            disabled={uploading}
            style={{ display: 'none' }}
          />
        </label>

        <span style={{ fontSize: 10, color: '#475569', textAlign: 'center' }}>or paste a URL / path below</span>

        <textarea
          value={el.src}
          onChange={e => onUpdate({ src: e.target.value } as any)}
          rows={3}
          placeholder={accept === 'image' ? 'https://… or C:\\path\\to\\image.jpg' : 'https://… or C:\\path\\to\\video.mp4'}
          style={{ ...inputStyle, resize: 'vertical', fontSize: 12 }}
        />

        {el.src.startsWith('/media/') && (
          <span style={{ fontSize: 10, color: '#22c55e', lineHeight: 1.4 }}>
            File saved locally — will be bundled as absolute path in export.
          </span>
        )}
      </div>
    </>
  );
}

// ── Shared primitives ─────────────────────────────────────────────────────────

function SectionHeader({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="flex items-center px-3 py-2"
      style={{ borderBottom: '1px solid #1e2736', borderTop: '1px solid #1e2736', background: '#131925' }}
    >
      <span style={{ fontSize: 11, fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        {children}
      </span>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span style={{ ...labelStyle, width: 44, flexShrink: 0 }}>{label}</span>
      <div className="flex items-center gap-2 flex-1">{children}</div>
    </div>
  );
}

function NumField({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="flex flex-col gap-1">
      <span style={labelStyle}>{label}</span>
      <input
        type="number"
        value={value}
        onChange={e => onChange(Number(e.target.value))}
        style={{ ...inputStyle, width: '100%' }}
      />
    </label>
  );
}

function StyleToggle({ active, onClick, label, bold, italic }: {
  active: boolean; onClick: () => void; label: string; bold?: boolean; italic?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        width: 32, height: 28, borderRadius: 5,
        border: '1px solid #334155',
        background: active ? '#3b82f6' : '#0f1117',
        color: active ? '#fff' : '#94a3b8',
        cursor: 'pointer',
        fontWeight: bold ? 'bold' : 'normal',
        fontStyle: italic ? 'italic' : 'normal',
        fontSize: 13,
      }}
    >{label}</button>
  );
}

const labelStyle: React.CSSProperties = { fontSize: 11, color: '#64748b' };

const inputStyle: React.CSSProperties = {
  background: '#0f1117',
  border: '1px solid #334155',
  borderRadius: 6,
  color: '#e2e8f0',
  padding: '5px 8px',
  fontSize: 12,
  outline: 'none',
};
