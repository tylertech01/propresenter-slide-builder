import { NextRequest, NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';

export async function POST(req: NextRequest) {
  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: 'Invalid form data' }, { status: 400 });
  }

  const file = formData.get('file') as File | null;
  if (!file) return NextResponse.json({ error: 'No file in request' }, { status: 400 });

  const bytes = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);

  // Sanitize filename — keep extension, replace unsafe chars
  const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const mediaDir = path.join(process.cwd(), 'public', 'media');
  await mkdir(mediaDir, { recursive: true });

  const filepath = path.join(mediaDir, safe);
  await writeFile(filepath, buffer);

  return NextResponse.json({
    previewUrl: `/media/${safe}`,   // served by Next.js static handler
    windowsPath: filepath,          // absolute path on this machine
  });
}
