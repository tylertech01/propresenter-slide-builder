import path from 'path';
import crypto from 'crypto';
import { execSync } from 'child_process';
import { writeFile, unlink } from 'fs/promises';
import os from 'os';
import protobuf from 'protobufjs';
import JSZip from 'jszip';
import { buildRTF, hexToRgb } from './rtf';
import type {
  PresentationState,
  SlideState,
  SlideElement,
  TextElement,
  ImageElement,
  VideoElement,
} from './types';

const PROTO_DIR = path.resolve(process.cwd(), '.claude', 'worktrees', 'vigilant-ishizaka-209c0a', 'proto');
const NULL_UUID = '00000000-0000-0000-0000-000000000000';

const uid = () => ({ string: crypto.randomUUID() });

// Normalized 0–1 rectangle path — required on every element for ProPresenter
// to compute hit areas and render outlines correctly.
function rectPath() {
  const corner = (x: number, y: number) => {
    const pt: Record<string, number> = {};
    if (x) pt.x = x;
    if (y) pt.y = y;
    return { point: pt, q0: pt, q1: pt };
  };
  return {
    closed: true,
    points: [corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1)],
    shape: { type: 1 }, // TYPE_RECTANGLE
  };
}

// ROOT_SHOW (10) resolves relative to the workspace root (where the .pro file lives).
// After ProPresenter imports a .proBundle it copies media to [workspace]\Media\Import\[uuid].ext
// and the local path "Media/Import/[uuid].ext" correctly references that location.
const ROOT_SHOW = 10;

function buildProtoUrl(src: string, mediaUUID?: string, ext?: string) {
  if (src.startsWith('http://') || src.startsWith('https://')) {
    return { platform: 3, absoluteString: src }; // WEB
  }
  if (mediaUUID && ext) {
    // Bundled media: use ROOT_SHOW so ProPresenter finds it after import
    return {
      platform: 2, // WIN32
      local: { root: ROOT_SHOW, path: `Media/Import/${mediaUUID}.${ext}` },
    };
  }
  // User typed an absolute local path directly
  return { platform: 2, absoluteString: src }; // WIN32
}

/** If src is an uploaded /media/ URL, return the original filename; else undefined. */
function uploadedFilename(src: string): string | undefined {
  if (src.startsWith('/media/')) return src.slice('/media/'.length);
  return undefined;
}

/** Extract the file extension (without dot) from a filename. */
function fileExt(filename: string): string {
  return filename.includes('.') ? filename.split('.').pop()! : 'bin';
}

function buildTextProtoElement(el: TextElement) {
  const { r, g, b } = hexToRgb(el.color);
  const alignMap: Record<string, number> = { left: 0, right: 1, center: 2 };

  return {
    info: 3, // IS_TEMPLATE_ELEMENT | IS_TEXT_ELEMENT
    element: {
      uuid: uid(),
      bounds: {
        origin: { x: el.x, y: el.y },
        size: { width: el.width, height: el.height },
      },
      opacity: 1.0,
      path: rectPath(),
      text: {
        rtfData: buildRTF(
          el.content,
          el.fontName,
          el.fontSize,
          el.color,
          el.alignment,
          el.bold,
          el.italic,
        ),
        verticalAlignment: 1, // VERTICAL_ALIGNMENT_MIDDLE
        attributes: {
          font: {
            name: el.fontName,
            size: el.fontSize,
            bold: el.bold,
            italic: el.italic,
            family: el.fontName,
          },
          textSolidFill: { red: r / 255, green: g / 255, blue: b / 255, alpha: 1 },
          paragraphStyle: {
            alignment: alignMap[el.alignment] ?? 2,
            lineHeightMultiple: 1,
            textList: {},
          },
          strokeColor: { red: 1, green: 1, blue: 1, alpha: 1 },
        },
        margins: {},
        isSuperscriptStandardized: true,
        chordPro: { color: { alpha: 1 } },
      },
      textLineMask: {},
    },
  };
}

function buildImageProtoElement(el: ImageElement, mediaRegistry: Map<string, MediaEntry>) {
  const entry = mediaRegistry.get(el.src);
  return {
    info: 1, // IS_TEMPLATE_ELEMENT
    element: {
      uuid: uid(),
      bounds: {
        origin: { x: el.x, y: el.y },
        size: { width: el.width, height: el.height },
      },
      opacity: 1.0,
      path: rectPath(),
      fill: {
        enable: true,
        media: {
          uuid: uid(),
          url: buildProtoUrl(el.src, entry?.uuid, entry?.ext),
          image: {
            drawing: { scaleBehavior: 1 }, // SCALE_BEHAVIOR_FILL
          },
        },
      },
    },
  };
}

function buildVideoProtoElement(el: VideoElement, mediaRegistry: Map<string, MediaEntry>) {
  const entry = mediaRegistry.get(el.src);
  return {
    info: 1,
    element: {
      uuid: uid(),
      bounds: {
        origin: { x: el.x, y: el.y },
        size: { width: el.width, height: el.height },
      },
      opacity: 1.0,
      path: rectPath(),
      fill: {
        enable: true,
        media: {
          uuid: uid(),
          url: buildProtoUrl(el.src, entry?.uuid, entry?.ext),
          video: {
            drawing: { scaleBehavior: 1 },
            transport: { playbackBehavior: 1 }, // PLAYBACK_BEHAVIOR_LOOP
            video: {},
          },
        },
      },
    },
  };
}

function buildProtoElement(el: SlideElement, mediaRegistry: Map<string, MediaEntry>) {
  switch (el.type) {
    case 'text':  return buildTextProtoElement(el);
    case 'image': return buildImageProtoElement(el, mediaRegistry);
    case 'video': return buildVideoProtoElement(el, mediaRegistry);
  }
}

function buildProtoCue(
  slide: SlideState,
  cueUUID: string,
  canvasWidth: number,
  canvasHeight: number,
  mediaRegistry: Map<string, MediaEntry>,
) {
  const { r, g, b } = hexToRgb(slide.backgroundColor);

  const presentationSlide = {
    baseSlide: {
      uuid: uid(),
      size: { width: canvasWidth, height: canvasHeight },
      drawsBackgroundColor: true,
      backgroundColor: { red: r / 255, green: g / 255, blue: b / 255, alpha: 1 },
      elements: slide.elements.map(el => buildProtoElement(el, mediaRegistry)),
    },
  };

  return {
    uuid: { string: cueUUID },
    completionTargetUuid: { string: NULL_UUID },
    completionActionType: 1, // COMPLETION_ACTION_TYPE_LAST
    completionActionUuid: { string: NULL_UUID },
    triggerTime: {},
    actions: [
      {
        uuid: uid(),
        isEnabled: true,
        type: 11, // ACTION_TYPE_PRESENTATION_SLIDE
        slide: { presentation: presentationSlide },
      },
    ],
    isEnabled: true,
  };
}

// MediaEntry: one uploaded file → one UUID-named slot in the bundle
interface MediaEntry {
  uuid: string;   // the UUID that becomes the filename in Media/[uuid].ext
  ext: string;    // file extension without dot
  diskPath: string;
}

export interface MediaFile {
  zipPath: string;    // path inside ZIP, e.g. "Media/abc123.jpg"
  diskPath: string;   // absolute path on this server's disk
}

export async function buildProBundle(presentation: PresentationState): Promise<{
  binary: Buffer;
  mediaFiles: MediaFile[];
}> {
  const root = await protobuf.load(path.join(PROTO_DIR, 'presentation.proto'));
  const Presentation = root.lookupType('rv.data.Presentation');

  const { name, canvasWidth, canvasHeight, slides } = presentation;
  const groupUUID = crypto.randomUUID();
  const cueUUIDs = slides.map(() => crypto.randomUUID());

  // Build a registry: src → { uuid, ext, diskPath }
  // Each unique uploaded src gets a stable UUID that becomes its filename in the bundle.
  const mediaRegistry = new Map<string, MediaEntry>();
  for (const slide of slides) {
    for (const el of slide.elements) {
      if ((el.type === 'image' || el.type === 'video') && !mediaRegistry.has(el.src)) {
        const originalFilename = uploadedFilename(el.src);
        if (originalFilename) {
          mediaRegistry.set(el.src, {
            uuid: crypto.randomUUID(),
            ext: fileExt(originalFilename),
            diskPath: path.join(process.cwd(), 'public', 'media', originalFilename),
          });
        }
      }
    }
  }

  // Build the list of files to put in the ZIP: Media/[uuid].[ext]
  const mediaFiles: MediaFile[] = Array.from(mediaRegistry.values()).map(entry => ({
    zipPath: `Media/${entry.uuid}.${entry.ext}`,
    diskPath: entry.diskPath,
  }));

  const msg = {
    applicationInfo: {
      platform: 2,    // PLATFORM_WINDOWS
      application: 1, // APPLICATION_PROPRESENTER
      applicationVersion: { majorVersion: 19, patchVersion: 1 },
    },
    uuid: uid(),
    name: name || 'Untitled Presentation',
    background: { color: { alpha: 1 } },
    selectedArrangement: uid(),
    cueGroups: [
      {
        group: {
          uuid: { string: groupUUID },
          name: 'Group',
        },
        cueIdentifiers: cueUUIDs.map((u) => ({ string: u })),
      },
    ],
    cues: slides.map((slide, i) =>
      buildProtoCue(slide, cueUUIDs[i], canvasWidth, canvasHeight, mediaRegistry),
    ),
    ccli: {},
    timeline: { duration: 300 },
  };

  const bytes = Presentation.encode(Presentation.create(msg)).finish();
  return { binary: Buffer.from(bytes), mediaFiles };
}

// ── Theme-aware export ───────────────────────────────────────────────────────

function isUUIDObj(v: unknown): boolean {
  return (
    typeof v === 'object' &&
    v !== null &&
    typeof (v as Record<string, unknown>).string === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      (v as Record<string, unknown>).string as string,
    )
  );
}

function deepCloneWithFreshUUIDs(obj: unknown): unknown {
  if (obj === null || obj === undefined) return obj;
  if (obj instanceof Uint8Array) return new Uint8Array(obj);
  if (Buffer.isBuffer(obj)) return Buffer.from(obj as Buffer);
  if (typeof obj !== 'object') return obj;
  if (isUUIDObj(obj)) return uid();
  if (Array.isArray(obj)) return obj.map(deepCloneWithFreshUUIDs);
  const result: Record<string, unknown> = {};
  for (const key of Object.keys(obj as object)) {
    result[key] = deepCloneWithFreshUUIDs((obj as Record<string, unknown>)[key]);
  }
  return result;
}

function buildThemeRTF(templateRtfData: Uint8Array, newText: string): Buffer {
  const marker = '\\CocoaLigature0 ';
  const rtfStr = Buffer.from(templateRtfData).toString('binary');
  const idx = rtfStr.indexOf(marker);

  const escaped = newText
    .replace(/\\/g, '\\\\')
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}')
    .replace(/\n/g, '\\par\n');

  if (idx === -1) {
    const lastBrace = rtfStr.lastIndexOf('}');
    if (lastBrace !== -1) {
      return Buffer.from(rtfStr.slice(0, lastBrace) + escaped + '}', 'binary');
    }
    return Buffer.from(rtfStr + escaped, 'binary');
  }

  const header = rtfStr.slice(0, idx + marker.length);
  return Buffer.from(header + escaped + '}', 'binary');
}

interface ThemeAsset {
  filename: string;  // original basename (e.g. "SLIDE_BLANK2.png")
  workspacePath: string; // absolute disk path written into [workspace]/Media/Assets/
}

function pathToFileURL(absPath: string): string {
  // Encode each path segment but leave slashes intact
  return 'file://' + absPath.split('/').map(seg => encodeURIComponent(seg)).join('/');
}

function replaceMediaURL(obj: unknown, assetByFilename: Map<string, ThemeAsset>): void {
  if (!obj || typeof obj !== 'object') return;
  if (Array.isArray(obj)) {
    obj.forEach(item => replaceMediaURL(item, assetByFilename));
    return;
  }
  const o = obj as Record<string, unknown>;

  // Walk every key. If the value looks like a URL proto object (has absoluteString
  // pointing to /UserWorkspaces/, or has a local.path), try to replace it.
  // This handles both `url` and `manufactureUrl` (and any other URL-typed field)
  // without hard-coding field names.
  for (const key of Object.keys(o)) {
    const val = o[key];
    if (!val || typeof val !== 'object' || Array.isArray(val)) continue;
    const maybe = val as Record<string, unknown>;

    let filename = '';
    if (typeof maybe.absoluteString === 'string' && maybe.absoluteString.includes('UserWorkspaces')) {
      filename = path.basename(decodeURIComponent(maybe.absoluteString.replace(/^file:\/\//, '')));
    } else if (maybe.local && typeof maybe.local === 'object') {
      const local = maybe.local as Record<string, unknown>;
      if (typeof local.path === 'string') filename = path.basename(local.path as string);
    }

    const asset = filename ? assetByFilename.get(filename) : undefined;
    if (asset) {
      o[key] = {
        platform: 1, // PLATFORM_MACOS
        absoluteString: pathToFileURL(asset.workspacePath),
        local: { root: ROOT_SHOW, path: `Media/Assets/${asset.filename}` },
      };
    } else {
      replaceMediaURL(val, assetByFilename);
    }
  }
}

function buildThemeCue(
  templateElements: unknown[],
  cueUUID: string,
  canvasWidth: number,
  canvasHeight: number,
  newText: string | null,
  assetByFilename: Map<string, ThemeAsset>,
): unknown {
  const elements = templateElements.map(el => {
    const raw = el as Record<string, unknown>;
    const info = typeof raw.info === 'number' ? raw.info : 0;
    const isText = (info & 2) !== 0;
    const cloned = deepCloneWithFreshUUIDs(el) as Record<string, unknown>;

    if (isText && newText !== null) {
      const element = cloned.element as Record<string, unknown> | undefined;
      const text = element?.text as Record<string, unknown> | undefined;
      if (text?.rtfData instanceof Uint8Array) {
        text.rtfData = buildThemeRTF(text.rtfData, newText);
      }
    }

    // Replace theme absolute URLs with bundled ROOT_SHOW paths
    replaceMediaURL(cloned, assetByFilename);

    return cloned;
  });

  return {
    uuid: { string: cueUUID },
    completionTargetUuid: { string: NULL_UUID },
    completionActionType: 1,
    completionActionUuid: { string: NULL_UUID },
    triggerTime: {},
    actions: [
      {
        uuid: uid(),
        isEnabled: true,
        type: 11,
        slide: {
          presentation: {
            baseSlide: {
              uuid: uid(),
              size: { width: canvasWidth, height: canvasHeight },
              elements,
            },
          },
        },
      },
    ],
    isEnabled: true,
  };
}

function extractWorkspaceRoot(absoluteString: string): string | null {
  // "file:///Users/user/.../UserWorkspaces/NW Kids Wexford/Themes/..."
  const decoded = decodeURIComponent(absoluteString.replace(/^file:\/\//, ''));
  const marker = '/UserWorkspaces/';
  const idx = decoded.indexOf(marker);
  if (idx === -1) return null;
  const afterMarker = decoded.slice(idx + marker.length);
  const slash = afterMarker.indexOf('/');
  if (slash === -1) return null;
  return decoded.slice(0, idx + marker.length + slash); // ".../UserWorkspaces/NW Kids Wexford"
}

function findFirstAbsoluteString(obj: unknown, depth = 0): string | null {
  if (!obj || typeof obj !== 'object' || depth > 15) return null;
  const o = obj as Record<string, unknown>;
  if (typeof o.absoluteString === 'string' && o.absoluteString.includes('/UserWorkspaces/')) {
    return o.absoluteString;
  }
  for (const key of Object.keys(o)) {
    const found = findFirstAbsoluteString(o[key], depth + 1);
    if (found) return found;
  }
  return null;
}

export async function buildProBundleWithTheme(
  presentation: PresentationState,
  themeZipBytes: Buffer,
): Promise<{ binary: Buffer; mediaFiles: MediaFile[] }> {
  const root = await protobuf.load([
    path.join(PROTO_DIR, 'presentation.proto'),
    path.join(PROTO_DIR, 'template.proto'),
  ]);
  const Presentation = root.lookupType('rv.data.Presentation');
  const TemplateDocument = root.lookupType('rv.data.Template.Document');

  // Write the .protheme to a temp file — JSZip rejects ZIP64, system unzip handles it
  const tmpProtheme = path.join(os.tmpdir(), `protheme-${Date.now()}-${crypto.randomUUID()}.zip`);
  let themeBinary: Buffer;
  let listing: string;

  try {
    await writeFile(tmpProtheme, themeZipBytes);

    try {
      listing = execSync(`unzip -Z1 "${tmpProtheme}"`, { encoding: 'utf8' });
    } catch (err: unknown) {
      listing = (err as { stdout?: string }).stdout ?? '';
    }
    const allEntries = listing.split('\n').map(l => l.trim()).filter(Boolean);

    const themeEntryName = allEntries.find(l => l === 'Theme' || l.endsWith('/Theme'));
    if (!themeEntryName) throw new Error('No Theme binary found in .protheme');
    try {
      themeBinary = execSync(`unzip -p "${tmpProtheme}" "${themeEntryName}"`);
    } catch (err: unknown) {
      const e = err as { stdout?: Buffer };
      if (e.stdout && e.stdout.length > 0) themeBinary = e.stdout;
      else throw err;
    }
  } finally {
    unlink(tmpProtheme).catch(() => {});
  }

  const themeMsg = TemplateDocument.decode(themeBinary!) as unknown as {
    slides: Array<{ baseSlide: { elements: unknown[] } }>;
  };

  if (!themeMsg.slides || themeMsg.slides.length < 2) {
    throw new Error('Theme must have at least 2 slides (logo + content)');
  }

  // Find the ProPresenter workspace root from the theme's own URLs
  const firstAbsURL = findFirstAbsoluteString(themeMsg);
  const workspaceRoot = firstAbsURL ? extractWorkspaceRoot(firstAbsURL) : null;
  if (!workspaceRoot) {
    throw new Error('Could not determine ProPresenter workspace root from theme URLs');
  }
  const mediaAssetsDir = path.join(workspaceRoot, 'Media', 'Assets');

  // Re-open the protheme to extract image assets into the workspace Media/Assets folder.
  // This mirrors exactly what ProPresenter does when you add media to a presentation.
  const tmpProtheme2 = path.join(os.tmpdir(), `protheme-${Date.now()}-${crypto.randomUUID()}.zip`);
  const assetByFilename = new Map<string, ThemeAsset>();

  try {
    await writeFile(tmpProtheme2, themeZipBytes);

    const allEntries = listing.split('\n').map(l => l.trim()).filter(Boolean);
    const imageEntries = allEntries.filter(l => /\.(png|jpg|jpeg|gif|tiff|bmp)$/i.test(l));

    for (const entry of imageEntries) {
      const filename = path.basename(entry);
      const workspacePath = path.join(mediaAssetsDir, filename);

      let data: Buffer;
      try {
        data = execSync(`unzip -p "${tmpProtheme2}" "${entry}"`, { maxBuffer: 64 * 1024 * 1024 });
      } catch (err: unknown) {
        const e = err as { stdout?: Buffer };
        if (e.stdout && e.stdout.length > 0) data = e.stdout;
        else continue;
      }

      await writeFile(workspacePath, data);
      assetByFilename.set(filename, { filename, workspacePath });
    }
  } finally {
    unlink(tmpProtheme2).catch(() => {});
  }

  const logoElements = themeMsg.slides[0].baseSlide.elements ?? [];
  const contentElements = themeMsg.slides[1].baseSlide.elements ?? [];

  const { name, canvasWidth, canvasHeight, slides } = presentation;
  const groupUUID = crypto.randomUUID();
  const allCueUUIDs = [
    crypto.randomUUID(),
    ...slides.map(() => crypto.randomUUID()),
  ];

  const cues: unknown[] = [];
  cues.push(buildThemeCue(logoElements, allCueUUIDs[0], canvasWidth, canvasHeight, null, assetByFilename));
  for (let i = 0; i < slides.length; i++) {
    const textEl = slides[i].elements.find(e => e.type === 'text') as TextElement | undefined;
    const text = textEl?.content ?? '';
    cues.push(buildThemeCue(contentElements, allCueUUIDs[i + 1], canvasWidth, canvasHeight, text, assetByFilename));
  }

  const msg = {
    applicationInfo: {
      platform: 2,
      application: 1,
      applicationVersion: { majorVersion: 19, patchVersion: 1 },
    },
    uuid: uid(),
    name: name || 'Untitled Presentation',
    background: { color: { alpha: 1 } },
    selectedArrangement: uid(),
    cueGroups: [
      {
        group: { uuid: { string: groupUUID }, name: 'Group' },
        cueIdentifiers: allCueUUIDs.map(u => ({ string: u })),
      },
    ],
    cues,
    ccli: {},
    timeline: { duration: 300 },
  };

  const bytes = Presentation.encode(Presentation.create(msg)).finish();
  // Images are now in the ProPresenter workspace — no need to bundle them
  return { binary: Buffer.from(bytes), mediaFiles: [] };
}
