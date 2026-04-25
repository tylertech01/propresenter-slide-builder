export type ElementType = 'text' | 'image' | 'video';
export type Alignment = 'left' | 'center' | 'right';

export interface BaseElement {
  id: string;
  type: ElementType;
  x: number;      // canvas pixels
  y: number;
  width: number;
  height: number;
}

export interface TextElement extends BaseElement {
  type: 'text';
  content: string;
  fontName: string;
  fontSize: number;   // points in canvas space
  color: string;      // hex e.g. '#ffffff'
  alignment: Alignment;
  bold: boolean;
  italic: boolean;
}

export interface ImageElement extends BaseElement {
  type: 'image';
  src: string;   // HTTP URL or absolute local path
}

export interface VideoElement extends BaseElement {
  type: 'video';
  src: string;
}

export type SlideElement = TextElement | ImageElement | VideoElement;

export interface SlideState {
  id: string;
  backgroundColor: string;   // hex
  elements: SlideElement[];
}

export interface PresentationState {
  name: string;
  canvasWidth: number;
  canvasHeight: number;
  slides: SlideState[];
}
