import type { Alignment } from './types';

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const c = hex.replace('#', '').padEnd(6, '0');
  return {
    r: parseInt(c.slice(0, 2), 16),
    g: parseInt(c.slice(2, 4), 16),
    b: parseInt(c.slice(4, 6), 16),
  };
}

function escapeRtf(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}')
    .replace(/\n/g, '\\par\n');
}

/**
 * Builds a minimal but valid RTF document matching the format ProPresenter writes.
 * Both rtf_data AND attributes must be populated for text to render correctly.
 */
export function buildRTF(
  text: string,
  fontName: string,
  fontSizePt: number,
  colorHex: string,
  alignment: Alignment,
  bold: boolean,
  italic: boolean,
): Buffer {
  const halfPts = Math.round(fontSizePt * 2);
  const { r, g, b } = hexToRgb(colorHex);
  const qcmd = alignment === 'center' ? '\\qc' : alignment === 'right' ? '\\qr' : '\\ql';
  const bcmd = bold ? '\\b' : '';
  const icmd = italic ? '\\i' : '';

  const rtf =
    `{\\rtf0\\ansi\\ansicpg1252` +
    `{\\fonttbl\\f0\\fnil ${fontName};}` +
    `{\\colortbl;\\red${r}\\green${g}\\blue${b};\\red0\\green0\\blue0;}` +
    `\\f0\\fs${halfPts}${bcmd}${icmd}\\cf1${qcmd} ${escapeRtf(text)}` +
    `}`;

  return Buffer.from(rtf, 'binary');
}
