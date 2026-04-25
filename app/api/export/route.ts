import { NextRequest, NextResponse } from 'next/server';
import { readFile } from 'fs/promises';
import JSZip from 'jszip';
import { buildProBundle } from '@/lib/pro-builder';
import type { PresentationState } from '@/lib/types';

export async function POST(req: NextRequest) {
  let presentation: PresentationState;
  try {
    presentation = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!presentation?.slides?.length) {
    return NextResponse.json({ error: 'Presentation must have at least one slide' }, { status: 400 });
  }

  try {
    const { binary, mediaFiles } = await buildProBundle(presentation);
    const safeName = presentation.name || 'presentation';

    if (mediaFiles.length === 0) {
      // No media — return a raw .pro binary
      const filename = encodeURIComponent(`${safeName}.pro`);
      return new NextResponse(new Uint8Array(binary), {
        status: 200,
        headers: {
          'Content-Type': 'application/octet-stream',
          'Content-Disposition': `attachment; filename*=UTF-8''${filename}`,
          'Content-Length': String(binary.length),
        },
      });
    }

    // Has media — build a .proBundle (ZIP) matching ProPresenter's format:
    //   [name].pro       ← binary protobuf at the root
    //   Media/[uuid].ext ← each media file named by UUID
    //   PDF/             ← empty directory (ProPresenter always includes this)
    const zip = new JSZip();
    zip.file(`${safeName}.pro`, binary);
    zip.folder('PDF'); // empty, required by ProPresenter

    for (const mf of mediaFiles) {
      try {
        const data = await readFile(mf.diskPath);
        zip.file(mf.zipPath, data); // e.g. "Media/uuid.jpg"
      } catch {
        console.warn(`[export] could not read media file: ${mf.diskPath}`);
      }
    }

    const zipBytes = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
    const bundleFilename = encodeURIComponent(`${safeName}.proBundle`);

    return new NextResponse(new Uint8Array(zipBytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': `attachment; filename*=UTF-8''${bundleFilename}`,
        'Content-Length': String(zipBytes.length),
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[export]', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
