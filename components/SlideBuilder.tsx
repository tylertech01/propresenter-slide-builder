'use client';

import { useState, useCallback, useRef } from 'react';
import type { PresentationState, SlideState, SlideElement, ElementType, TextElement } from '@/lib/types';
import SlideList from './SlideList';
import Canvas from './Canvas';
import PropertiesPanel from './PropertiesPanel';
import SettingsModal from './SettingsModal';

function uid() {
  return crypto.randomUUID();
}

function defaultSlide(): SlideState {
  return {
    id: uid(),
    backgroundColor: '#000000',
    elements: [],
  };
}

function defaultPresentation(): PresentationState {
  return {
    name: 'Untitled Presentation',
    canvasWidth: 1920,
    canvasHeight: 1080,
    slides: [defaultSlide()],
  };
}

function defaultElement(type: ElementType, canvasWidth: number, canvasHeight: number): SlideElement {
  const id = uid();
  const base = { id, x: 50, y: 50, width: 400, height: 200 };
  if (type === 'text') {
    return {
      ...base,
      type: 'text',
      content: 'Text',
      fontName: 'Arial',
      fontSize: 48,
      color: '#ffffff',
      alignment: 'center',
      bold: false,
      italic: false,
    };
  }
  if (type === 'image') {
    return { ...base, type: 'image', src: '' };
  }
  return { ...base, type: 'video', src: '' };
}

export default function SlideBuilder() {
  // Use a ref to capture the single initial presentation so both useState calls
  // share the same UUIDs — calling defaultPresentation() twice gives different IDs.
  const initRef = useRef<PresentationState | null>(null);
  if (!initRef.current) initRef.current = defaultPresentation();

  const [presentation, setPresentation] = useState<PresentationState>(() => initRef.current!);
  const [selectedSlideId, setSelectedSlideId] = useState<string | null>(
    () => initRef.current!.slides[0]?.id ?? null
  );
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [themeFile, setThemeFile] = useState<File | null>(null);
  const docxInputRef = useRef<HTMLInputElement>(null);
  const themeInputRef = useRef<HTMLInputElement>(null);

  const selectedSlide = presentation.slides.find(s => s.id === selectedSlideId) ?? null;
  const selectedElement = selectedSlide?.elements.find(e => e.id === selectedElementId) ?? null;

  // ── Slide handlers ────────────────────────────────────────────────────────

  const addSlide = useCallback(() => {
    const slide = defaultSlide();
    setPresentation(p => ({ ...p, slides: [...p.slides, slide] }));
    setSelectedSlideId(slide.id);
    setSelectedElementId(null);
  }, []);

  const deleteSlide = useCallback((id: string) => {
    setPresentation(p => {
      if (p.slides.length === 1) return p;
      const slides = p.slides.filter(s => s.id !== id);
      return { ...p, slides };
    });
    setSelectedSlideId(prev => {
      if (prev !== id) return prev;
      const slides = presentation.slides.filter(s => s.id !== id);
      return slides[0]?.id ?? null;
    });
    setSelectedElementId(null);
  }, [presentation.slides]);

  const duplicateSlide = useCallback((id: string) => {
    setPresentation(p => {
      const idx = p.slides.findIndex(s => s.id === id);
      if (idx === -1) return p;
      const copy: SlideState = {
        ...p.slides[idx],
        id: uid(),
        elements: p.slides[idx].elements.map(e => ({ ...e, id: uid() })),
      };
      const slides = [...p.slides];
      slides.splice(idx + 1, 0, copy);
      setSelectedSlideId(copy.id);
      setSelectedElementId(null);
      return { ...p, slides };
    });
  }, []);

  const updateSlide = useCallback((updates: Partial<SlideState>) => {
    setPresentation(p => ({
      ...p,
      slides: p.slides.map(s => s.id === selectedSlideId ? { ...s, ...updates } : s),
    }));
  }, [selectedSlideId]);

  // ── Element handlers ──────────────────────────────────────────────────────

  const addElement = useCallback((type: ElementType) => {
    const el = defaultElement(type, presentation.canvasWidth, presentation.canvasHeight);
    setPresentation(p => ({
      ...p,
      slides: p.slides.map(s =>
        s.id === selectedSlideId ? { ...s, elements: [...s.elements, el] } : s
      ),
    }));
    setSelectedElementId(el.id);
  }, [selectedSlideId, presentation.canvasWidth, presentation.canvasHeight]);

  const deleteElement = useCallback(() => {
    setPresentation(p => ({
      ...p,
      slides: p.slides.map(s =>
        s.id === selectedSlideId
          ? { ...s, elements: s.elements.filter(e => e.id !== selectedElementId) }
          : s
      ),
    }));
    setSelectedElementId(null);
  }, [selectedSlideId, selectedElementId]);

  const updateElement = useCallback((updates: Partial<SlideElement>) => {
    setPresentation(p => ({
      ...p,
      slides: p.slides.map(s =>
        s.id === selectedSlideId
          ? { ...s, elements: s.elements.map(e => e.id === selectedElementId ? { ...e, ...updates } as SlideElement : e) }
          : s
      ),
    }));
  }, [selectedSlideId, selectedElementId]);

  const updateElementById = useCallback((id: string, updates: Partial<SlideElement>) => {
    setPresentation(p => ({
      ...p,
      slides: p.slides.map(s =>
        s.id === selectedSlideId
          ? { ...s, elements: s.elements.map(e => e.id === id ? { ...e, ...updates } as SlideElement : e) }
          : s
      ),
    }));
  }, [selectedSlideId]);

  const selectSlide = useCallback((id: string) => {
    setSelectedSlideId(id);
    setSelectedElementId(null);
  }, []);

  // ── Settings ──────────────────────────────────────────────────────────────

  const saveSettings = useCallback((name: string, w: number, h: number) => {
    setPresentation(p => ({ ...p, name, canvasWidth: w, canvasHeight: h }));
    setShowSettings(false);
  }, []);

  // ── Import from Word ──────────────────────────────────────────────────────

  const handleDocxImport = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // Reset input so re-uploading the same file triggers onChange again
    e.target.value = '';

    setImporting(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/import-docx', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        alert(`Import failed: ${data.error}`);
        return;
      }

      const texts: string[] = data.slides;
      const { canvasWidth, canvasHeight } = presentation;
      const padX = Math.round(canvasWidth * 0.05);
      const padY = Math.round(canvasHeight * 0.1);

      const newSlides: SlideState[] = texts.map(text => {
        const el: TextElement = {
          id: crypto.randomUUID(),
          type: 'text',
          x: padX,
          y: padY,
          width: canvasWidth - padX * 2,
          height: canvasHeight - padY * 2,
          content: text,
          fontName: 'Arial',
          fontSize: 72,
          color: '#ffffff',
          alignment: 'center',
          bold: false,
          italic: false,
        };
        return { id: crypto.randomUUID(), backgroundColor: '#000000', elements: [el] };
      });

      const name = file.name.replace(/\.docx$/i, '');
      setPresentation(p => ({ ...p, name, slides: newSlides }));
      setSelectedSlideId(newSlides[0]?.id ?? null);
      setSelectedElementId(null);
    } catch (err) {
      alert(`Import error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setImporting(false);
    }
  }, [presentation]);

  // ── Export ────────────────────────────────────────────────────────────────

  const handleExport = useCallback(async () => {
    setExporting(true);
    try {
      let res: Response;
      if (themeFile) {
        const fd = new FormData();
        fd.append('presentation', JSON.stringify(presentation));
        fd.append('theme', themeFile);
        res = await fetch('/api/export', { method: 'POST', body: fd });
      } else {
        res = await fetch('/api/export', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(presentation),
        });
      }
      if (!res.ok) {
        const { error } = await res.json();
        alert(`Export failed: ${error}`);
        return;
      }
      const blob = await res.blob();
      const disposition = res.headers.get('content-disposition') ?? '';
      const isBundle = disposition.includes('.proBundle');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = isBundle ? `${presentation.name}.proBundle` : `${presentation.name}.pro`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert(`Export error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setExporting(false);
    }
  }, [presentation, themeFile]);

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col h-screen overflow-hidden" style={{ background: '#0f1117' }}>
      {/* Top header */}
      <header
        className="flex items-center gap-3 px-4 flex-shrink-0"
        style={{ height: 48, background: '#161b27', borderBottom: '1px solid #1e2736' }}
      >
        {/* App icon */}
        <div style={{ width: 28, height: 28, borderRadius: 6, background: '#3b82f6', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <span style={{ fontSize: 14, color: '#fff', fontWeight: 700 }}>P</span>
        </div>

        {/* Editable name */}
        <input
          value={presentation.name}
          onChange={e => setPresentation(p => ({ ...p, name: e.target.value }))}
          style={{
            background: 'transparent',
            border: 'none',
            color: '#e2e8f0',
            fontSize: 14,
            fontWeight: 600,
            outline: 'none',
            minWidth: 0,
            flex: 1,
            maxWidth: 320,
          }}
          onFocus={e => e.target.select()}
        />

        {/* Canvas size badge */}
        <span style={{ fontSize: 11, color: '#475569', flexShrink: 0 }}>
          {presentation.canvasWidth}×{presentation.canvasHeight}
        </span>

        <div style={{ flex: 1 }} />

        {/* Hidden docx file input */}
        <input
          ref={docxInputRef}
          type="file"
          accept=".docx"
          style={{ display: 'none' }}
          onChange={handleDocxImport}
        />

        {/* Hidden theme file input */}
        <input
          ref={themeInputRef}
          type="file"
          accept=".protheme"
          style={{ display: 'none' }}
          onChange={e => {
            const f = e.target.files?.[0] ?? null;
            setThemeFile(f);
            e.target.value = '';
          }}
        />

        {/* Import from Word */}
        <button
          onClick={() => docxInputRef.current?.click()}
          disabled={importing}
          style={{
            padding: '6px 14px',
            borderRadius: 6,
            border: '1px solid #2d3748',
            background: 'transparent',
            color: importing ? '#475569' : '#94a3b8',
            cursor: importing ? 'not-allowed' : 'pointer',
            fontSize: 13,
            fontWeight: 500,
          }}
          className="hover:border-slate-500 hover:text-slate-200 transition-colors"
        >
          {importing ? 'Importing…' : 'Import .docx'}
        </button>

        {/* Theme picker */}
        <button
          onClick={() => themeInputRef.current?.click()}
          title={themeFile ? `Theme: ${themeFile.name}` : 'Select a .protheme file to apply on export'}
          style={{
            padding: '6px 14px',
            borderRadius: 6,
            border: themeFile ? '1px solid #3b82f6' : '1px solid #2d3748',
            background: themeFile ? '#1e3a5f' : 'transparent',
            color: themeFile ? '#93c5fd' : '#94a3b8',
            cursor: 'pointer',
            fontSize: 13,
            fontWeight: 500,
            maxWidth: 160,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
          className="hover:border-slate-500 hover:text-slate-200 transition-colors"
        >
          {themeFile ? `Theme: ${themeFile.name.replace(/\.protheme$/i, '')}` : 'Apply Theme…'}
        </button>

        {/* Clear theme */}
        {themeFile && (
          <button
            onClick={() => setThemeFile(null)}
            title="Remove theme"
            style={{
              width: 24, height: 24,
              borderRadius: 4,
              background: 'transparent',
              border: 'none',
              color: '#64748b',
              cursor: 'pointer',
              fontSize: 14,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              marginLeft: -8,
            }}
            className="hover:text-red-400 transition-colors"
          >✕</button>
        )}

        {/* Settings gear */}
        <button
          onClick={() => setShowSettings(true)}
          title="Presentation settings"
          style={{
            width: 32, height: 32, borderRadius: 6,
            background: 'transparent',
            border: '1px solid #2d3748',
            color: '#64748b',
            cursor: 'pointer',
            fontSize: 16,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
          className="hover:border-slate-500 hover:text-slate-300 transition-colors"
        >⚙</button>

        {/* Export */}
        <button
          onClick={handleExport}
          disabled={exporting}
          style={{
            padding: '6px 16px',
            borderRadius: 6,
            border: 'none',
            background: exporting ? '#1d4ed8' : '#3b82f6',
            color: '#fff',
            cursor: exporting ? 'not-allowed' : 'pointer',
            fontSize: 13,
            fontWeight: 600,
            opacity: exporting ? 0.7 : 1,
          }}
        >
          {exporting ? 'Exporting…' : 'Export .pro'}
        </button>
      </header>

      {/* Three-panel body */}
      <div className="flex flex-1 overflow-hidden">
        <SlideList
          slides={presentation.slides}
          selectedId={selectedSlideId}
          canvasWidth={presentation.canvasWidth}
          canvasHeight={presentation.canvasHeight}
          onSelect={selectSlide}
          onAdd={addSlide}
          onDuplicate={duplicateSlide}
          onDelete={deleteSlide}
        />

        {selectedSlide ? (
          <Canvas
            slide={selectedSlide}
            canvasWidth={presentation.canvasWidth}
            canvasHeight={presentation.canvasHeight}
            selectedElementId={selectedElementId}
            onSelectElement={setSelectedElementId}
            onUpdateElement={updateElementById}
          />
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <span style={{ color: '#334155', fontSize: 13 }}>Select a slide</span>
          </div>
        )}

        <PropertiesPanel
          slide={selectedSlide}
          selectedElement={selectedElement}
          onUpdateSlide={updateSlide}
          onUpdateElement={updateElement}
          onAddElement={addElement}
          onDeleteElement={deleteElement}
        />
      </div>

      {showSettings && (
        <SettingsModal
          name={presentation.name}
          canvasWidth={presentation.canvasWidth}
          canvasHeight={presentation.canvasHeight}
          onSave={saveSettings}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
