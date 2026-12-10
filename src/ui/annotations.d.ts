import type { Shell, Theme, ChromeFlags, ExportImageOptions, ExportImageResult, PrimitiveInfo, LayerInfo } from './shell';
import type { PrimKind } from '../core/render/prims';
import type { Lang } from './i18n';

export type AnnotationGroup = 'schematic' | 'pcb';
export type AnnotationStatus = 'pending' | 'resolved';
export interface AnnotationUser { id: string; name: string }
export interface AnnotationDocument {
  id: string;
  nodeId: string;
  group: AnnotationGroup;
  title: string;
}
export type AnnotationShape =
  | { type: 'text'; geometry: { x: number; y: number } }
  | { type: 'rectangle' | 'circle'; geometry: { x: number; y: number; width: number; height: number } };
export interface AnnotationReply {
  id: string;
  text: string;
  creator: AnnotationUser;
  createdAt: string;
}
export type Annotation = AnnotationShape & {
  id: string;
  documentId: string;
  group: AnnotationGroup;
  text: string;
  status: AnnotationStatus;
  creator: AnnotationUser;
  createdAt: string;
  updatedAt: string;
  replies: AnnotationReply[];
};
export interface AnnotationSnapshot {
  schemaVersion: 1;
  projectId: string;
  revision: string;
  documents: AnnotationDocument[];
  annotations: Annotation[];
}
export interface AnnotationContext {
  projectId: string;
  revision: string;
  documents: AnnotationDocument[];
  currentDocument: AnnotationDocument | null;
}
export interface AnnotationChange {
  reason: 'create' | 'update' | 'delete' | 'reply' | 'import' | 'undo' | 'redo';
  sequence: number;
  data: AnnotationSnapshot;
}
export interface ExportedDocument { nodeId: string; title: string; docType: string }
export interface AnnotationApi {
  readonly version: '1.5.0';
  loadProject(files: FileList | File[], options?: {
    projectId?: string; revision?: string; user?: AnnotationUser;
    annotations?: AnnotationSnapshot | string;
    /** 只加载 / 显示这些文档类型(如 ['PCB']);文档树与图纸列表随之只剩匹配文档 */
    docTypes?: string[];
  }): Promise<AnnotationSnapshot>;
  getContext(): AnnotationContext;
  setUser(user: AnnotationUser): AnnotationUser;
  exportAnnotations(): AnnotationSnapshot;
  importAnnotations(data: AnnotationSnapshot | string): number;
  createAnnotation(input: AnnotationShape & { documentId?: string; text: string }): Annotation;
  updateAnnotation(id: string, patch: { text?: string; status?: AnnotationStatus }): Annotation;
  deleteAnnotation(id: string): void;
  addReply(id: string, content: string): AnnotationReply;
  focusAnnotation(id: string): Promise<void>;
  /** select + highlight components by designator (batch); opens a sibling sheet if needed.
   *  Resolves with the number of distinct matched designators. */
  selectByDesignators(designators: string[]): Promise<number>;
  /** clear the current canvas selection */
  clearSelection(): void;
  open(nodeId: string): Promise<AnnotationContext>;
  undo(): boolean;
  redo(): boolean;
  onChange(callback: (event: AnnotationChange) => void): () => void;
  setAnnotationsVisible(value: boolean): boolean;
  getAnnotationsVisible(): boolean;
  fit(): void;
  /** switch the viewer UI language (annotation copy follows) */
  setLang(lang: Lang): void;
  setTheme(theme: Theme): void;
  setChrome(flags: Partial<ChromeFlags>): void;
  /** render any loaded document offscreen as PNG/SVG without switching the open doc */
  exportImage(options?: ExportImageOptions): Promise<ExportImageResult>;
  /** every openable document (sheets, PCB, library symbols…) in tree order */
  listDocuments(): ExportedDocument[];
  /** primitive categories on the open document, common ones first (PCB family) */
  listPrimitives(): PrimitiveInfo[];
  /** show / hide a whole class of primitives; hidden primitives are unpickable.
   *  Throws on an unknown kind; kinds absent from the open document have no effect. */
  setPrimitiveVisible(kind: PrimKind | PrimKind[], visible: boolean): boolean;
  /** layers of the open document with their visibility */
  listLayers(): LayerInfo[];
  /** show / hide layers by id (ids from `listLayers()`); false = no such layer */
  setLayerVisible(id: string | string[], visible: boolean): boolean;
}
export interface AnnotationController { api: AnnotationApi; destroy(): void }
export function installAnnotations(shell: Shell): AnnotationController;
declare global {
  interface Window { easyedaViewer: AnnotationApi }
}
