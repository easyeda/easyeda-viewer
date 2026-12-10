/**
 * Embeddable API (PRD §4.6):
 *
 *   import { createViewer } from 'easyeda-viewer';
 *   const v = createViewer(document.getElementById('box'));
 *   v.loadFiles(files);            // File[] from your own picker
 *   v.loadMap(new Map([['a.esch2', bytes]]));
 *   v.open('nodeId');
 *   v.destroy();
 */
import { Shell, type Theme, type ChromeFlags, type ExportImageOptions, type ExportImageResult, type PrimitiveInfo, type LayerInfo, type LoadOptions } from './ui/shell';
import type { PrimKind } from './core/render/prims';
import type { Lang } from './ui/i18n';
import type { ProjectModel, TreeNode } from './core/types';
import type { RenderObject } from './core/render/layers';
import type { AnnotationApi } from './ui/annotations';

export interface CreateViewerOptions {
  /** start with these files immediately (drag-drop UI stays active as well) */
  files?: File[];
  /** UI chrome theme, default 'light'. Canvas always keeps document colors. */
  theme?: Theme;
  /** show/hide toolbar & side panels, e.g. {toolbar:false,left:false,right:false} for a pure canvas;
   *  `annotations:true` enables the annotation toolbar group and right-panel tab
   *  (off by default; the data API is always available) */
  chrome?: Partial<ChromeFlags>;
  /** UI language, default 'zh' */
  lang?: Lang;
  /** 只加载 / 显示这些文档类型(#doc-type-filter),如 ['PCB'];
   *  文档树、listDocuments() 与批注图纸列表都只保留匹配文档 */
  docTypes?: string[];
  onSelect?(obj: RenderObject | null): void;
  onLoaded?(model: ProjectModel): void;
  onError?(err: Error): void;
}

export interface EextViewer {
  /** Annotation data API. DM owns persistence. */
  readonly annotations: AnnotationApi;
  /** load File[] (eprj3 folder contents, .epro2 file, or single doc files);
   *  options.docTypes overrides the createViewer-level filter for this load */
  loadFiles(files: File[], options?: LoadOptions): Promise<void>;
  /** load an already-read path→bytes map (options as loadFiles) */
  loadMap(map: Map<string, Uint8Array>, options?: LoadOptions): Promise<void>;
  /** open a document by tree-node id (see onLoaded model.openables) */
  open(nodeId: string): boolean;
  /** select + highlight components by designator (batch; opens a sheet page if needed).
   *  Resolves with the number of distinct matched designators. */
  selectByDesignators(designators: string[]): Promise<number>;
  /** clear the current canvas selection */
  clearSelection(): void;
  fit(): void;
  /** switch chrome theme at runtime (canvas keeps document colors) */
  setTheme(theme: Theme): void;
  /** switch UI language at runtime (rebuilds all labels) */
  setLang(lang: Lang): void;
  /** show/hide toolbar & side panels at runtime */
  setChrome(flags: Partial<ChromeFlags>): void;
  getModel(): ProjectModel | null;
  /** render a loaded document offscreen as PNG/SVG (no need to open it on screen) */
  exportImage(options?: ExportImageOptions): Promise<ExportImageResult>;
  /** every openable document (sheets, PCB, library symbols…) in tree order */
  listDocuments(): { nodeId: string; title: string; docType: string }[];
  /** primitive categories on the open document, common ones first (PCB family) */
  listPrimitives(): PrimitiveInfo[];
  /** show / hide a whole class of primitives ('pad', 'track', 'via', 'component' …);
   *  hidden primitives can no longer be picked on the canvas */
  setPrimitiveVisible(kind: PrimKind | PrimKind[], visible: boolean): boolean;
  /** layers of the open document with their visibility */
  listLayers(): LayerInfo[];
  /** show / hide layers by id (ids from `listLayers()`) */
  setLayerVisible(id: string | string[], visible: boolean): boolean;
  destroy(): void;
}

export function createViewer(host: HTMLElement, opts: CreateViewerOptions = {}): EextViewer {
  const shell = new Shell(host, {
    theme: opts.theme,
    chrome: opts.chrome,
    lang: opts.lang,
    docTypes: opts.docTypes,
    onSelect: opts.onSelect,
    onLoaded: opts.onLoaded,
    onError: opts.onError,
  });
  if (opts.files?.length) void shell.loadFiles(opts.files);
  return {
    annotations: shell.annotations.api,
    loadFiles: (files, options) => shell.loadFiles(files, options),
    loadMap: (map, options) => shell.loadMap(map, options),
    open: (nodeId) => shell.openNodeId(nodeId),
    selectByDesignators: (designators) => shell.selectByDesignators(designators),
    clearSelection: () => shell.clearSelection(),
    fit: () => shell.fitCurrent(),
    setTheme: (theme) => shell.setTheme(theme),
    setLang: (lang) => shell.setLang(lang),
    setChrome: (flags) => shell.setChrome(flags),
    getModel: () => shell.getModel(),
    exportImage: (options) => shell.exportImage(options),
    listDocuments: () => shell.listDocuments(),
    listPrimitives: () => shell.listPrimitives(),
    setPrimitiveVisible: (kind, visible) => shell.setPrimitiveVisible(kind, visible),
    listLayers: () => shell.listLayers(),
    setLayerVisible: (id, visible) => shell.setLayerVisible(id, visible),
    destroy: () => shell.destroy(),
  };
}

export type { ProjectModel, TreeNode, RenderObject, Theme, ChromeFlags, Lang, ExportImageOptions, ExportImageResult, PrimitiveInfo, LayerInfo, PrimKind, LoadOptions };
export type { AnnotationApi, Annotation, AnnotationSnapshot } from './ui/annotations';
