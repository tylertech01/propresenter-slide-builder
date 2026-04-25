'use client';

import { useState } from 'react';

interface Props {
  name: string;
  canvasWidth: number;
  canvasHeight: number;
  onSave: (name: string, w: number, h: number) => void;
  onClose: () => void;
}

export default function SettingsModal({ name, canvasWidth, canvasHeight, onSave, onClose }: Props) {
  const [localName, setLocalName] = useState(name);
  const [w, setW] = useState(String(canvasWidth));
  const [h, setH] = useState(String(canvasHeight));

  const handleSave = () => {
    const pw = parseInt(w, 10);
    const ph = parseInt(h, 10);
    if (!pw || !ph || pw < 100 || ph < 100) return;
    onSave(localName.trim() || 'Untitled', pw, ph);
  };

  const presets = [
    { label: '1920×1080 (16:9)', w: 1920, h: 1080 },
    { label: '1280×720 (HD)',    w: 1280, h: 720  },
    { label: '3840×2160 (4K)',   w: 3840, h: 2160 },
    { label: '200×60 (Scoreboard)', w: 200, h: 60 },
  ];

  return (
    <div
      className="fixed inset-0 flex items-center justify-center z-50"
      style={{ background: 'rgba(0,0,0,0.6)' }}
      onClick={onClose}
    >
      <div
        className="rounded-xl p-6 flex flex-col gap-4"
        style={{ background: '#1e2736', border: '1px solid #2d3748', width: 400, minWidth: 320 }}
        onClick={e => e.stopPropagation()}
      >
        <h2 className="text-base font-semibold" style={{ color: '#e2e8f0' }}>Presentation Settings</h2>

        {/* Name */}
        <label className="flex flex-col gap-1">
          <span style={{ fontSize: 12, color: '#94a3b8' }}>Name</span>
          <input
            value={localName}
            onChange={e => setLocalName(e.target.value)}
            style={inputStyle}
          />
        </label>

        {/* Canvas size */}
        <div className="flex flex-col gap-1">
          <span style={{ fontSize: 12, color: '#94a3b8' }}>Canvas Size</span>
          <div className="flex gap-2 items-center">
            <input
              value={w}
              onChange={e => setW(e.target.value)}
              placeholder="Width"
              style={{ ...inputStyle, width: '45%' }}
            />
            <span style={{ color: '#64748b' }}>×</span>
            <input
              value={h}
              onChange={e => setH(e.target.value)}
              placeholder="Height"
              style={{ ...inputStyle, width: '45%' }}
            />
          </div>
          {/* Presets */}
          <div className="flex flex-wrap gap-2 mt-1">
            {presets.map(p => (
              <button
                key={p.label}
                onClick={() => { setW(String(p.w)); setH(String(p.h)); }}
                style={{
                  fontSize: 11,
                  padding: '3px 8px',
                  borderRadius: 4,
                  border: '1px solid #334155',
                  background: '#0f1117',
                  color: '#94a3b8',
                  cursor: 'pointer',
                }}
                className="hover:border-blue-500 hover:text-blue-300 transition-colors"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 mt-2">
          <button onClick={onClose} style={cancelBtnStyle} className="hover:opacity-80">Cancel</button>
          <button onClick={handleSave} style={saveBtnStyle} className="hover:opacity-90">Save</button>
        </div>
      </div>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  background: '#0f1117',
  border: '1px solid #334155',
  borderRadius: 6,
  color: '#e2e8f0',
  padding: '6px 10px',
  fontSize: 13,
  outline: 'none',
  width: '100%',
};

const cancelBtnStyle: React.CSSProperties = {
  padding: '6px 16px',
  borderRadius: 6,
  border: '1px solid #334155',
  background: 'transparent',
  color: '#94a3b8',
  cursor: 'pointer',
  fontSize: 13,
};

const saveBtnStyle: React.CSSProperties = {
  padding: '6px 16px',
  borderRadius: 6,
  border: 'none',
  background: '#3b82f6',
  color: '#fff',
  cursor: 'pointer',
  fontSize: 13,
  fontWeight: 600,
};
