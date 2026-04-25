import path from 'path';
import crypto from 'crypto';
import protobuf from 'protobufjs';
import { buildRTF, hexToRgb } from './rtf';
import type {
  PresentationState,
  SlideState,
  SlideElement,
  TextElement,
  ImageElement,
  VideoElement,
} from './types';

// Proto files live one directory above the slide-builder project root.
const PROTO_DIR = path.resolve(process.cwd(), '..', 'ProPresenter7-Proto-master', 'Proto 19beta');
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
