import { NextRequest, NextResponse } from 'next/server';
import JSZip from 'jszip';

function extractYellowSlides(xml: string): string[] {
  const slides: string[] = [];

  // Match every <w:p>...</w:p> paragraph block
  const paraRegex = /<w:p[ >][\s\S]*?<\/w:p>/g;
  let paraMatch: RegExpExecArray | null;

  while ((paraMatch = paraRegex.exec(xml)) !== null) {
    const para = paraMatch[0];
    if (!para.includes('w:val="yellow"')) continue;

    // Collect text only from yellow-highlighted runs within this paragraph
    const runRegex = /<w:r[ >][\s\S]*?<\/w:r>/g;
    let runMatch: RegExpExecArray | null;
    let text = '';

    while ((runMatch = runRegex.exec(para)) !== null) {
      const run = runMatch[0];

      // Check rPr for yellow highlight
      const rprMatch = /<w:rPr>([\s\S]*?)<\/w:rPr>/.exec(run);
      if (!rprMatch || !rprMatch[1].includes('w:val="yellow"')) continue;

      // <w:br/> inside a run = line break
      if (/<w:br\s*\/>/.test(run)) text += '\n';

      // Grab all <w:t> text nodes in this run
      const tRegex = /<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g;
      let tMatch: RegExpExecArray | null;
      while ((tMatch = tRegex.exec(run)) !== null) {
        text += tMatch[1];
      }
    }

    const normalized = text
      .replace(/ /g, ' ') // non-breaking spaces
      .replace(/[ \t]+/g, ' ') // collapse runs of spaces
      .trim();

    if (normalized) slides.push(normalized);
  }

  return slides;
}

export async function POST(req: NextRequest) {
  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: 'Expected multipart/form-data' }, { status: 400 });
  }

  const file = formData.get('file') as File | null;
  if (!file) {
    return NextResponse.json({ error: 'No file provided' }, { status: 400 });
  }

  if (!file.name.toLowerCase().endsWith('.docx')) {
    return NextResponse.json({ error: 'File must be a .docx document' }, { status: 400 });
  }

  let zip: JSZip;
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    zip = await JSZip.loadAsync(buffer);
  } catch {
    return NextResponse.json({ error: 'Could not read the file — is it a valid .docx?' }, { status: 400 });
  }

  const docEntry = zip.file('word/document.xml');
  if (!docEntry) {
    return NextResponse.json({ error: 'word/document.xml not found — is it a valid .docx?' }, { status: 400 });
  }

  const xml = await docEntry.async('string');
  const slides = extractYellowSlides(xml);

  if (slides.length === 0) {
    return NextResponse.json(
      { error: 'No yellow-highlighted text found in the document.' },
      { status: 422 },
    );
  }

  return NextResponse.json({ slides });
}
