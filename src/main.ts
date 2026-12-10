/** Standalone page entry: create the viewer + postMessage bridge for embedding. */
import { createViewer, type EextViewer } from './embed';
import { VIEWER_VERSION } from './version';
import type { ChromeFlags, Theme } from './ui/shell';
import type { Lang } from './ui/i18n';

const host = document.getElementById('app');
if (!host) throw new Error('missing #app root');

/**
 * URL params (also used by the Go desktop shell):
 *   ?theme=light|dark          chrome theme, default light (canvas keeps document colors)
 *   ?lang=zh|en                UI language, default zh
 *   ?toolbar=0|left=0|right=0|status=0   hide individual panes
 *   ?logo=0|open=0             hide the brand logo+title / open-project buttons
 *   ?annotationToolbar=0|annotationPanel=0  hide the review buttons / review panel
 *   ?components=0              hide the component list under the document tree
 *   ?annotations=1             enable the review UI (toolbar group + right-panel tab; off by default)
 *   ?chrome=canvas             shortcut for toolbar/left/right/status/annotations all off
 */
function parseOptions(q: URLSearchParams): { theme: Theme; lang: Lang; chrome: Partial<ChromeFlags> } {
  const flag = (name: string): boolean | undefined => {
    const v = q.get(name);
    if (v == null) return undefined;
    return !(v === '0' || v.toLowerCase() === 'false' || v.toLowerCase() === 'off');
  };
  const theme: Theme = q.get('theme') === 'dark' ? 'dark' : 'light';
  const lang: Lang = q.get('lang') === 'en' ? 'en' : 'zh';
  const chrome: Partial<ChromeFlags> = {};
  if (q.get('chrome') === 'canvas') {
    chrome.toolbar = false; chrome.left = false; chrome.right = false; chrome.status = false;
    chrome.annotations = false;
  }
  for (const k of ['toolbar', 'left', 'right', 'status', 'annotations', 'logo', 'open', 'annotationToolbar', 'annotationPanel', 'components'] as const) {
    const v = flag(k);
    if (v !== undefined) chrome[k] = v;
  }
  return { theme, lang, chrome };
}

const params = new URLSearchParams(location.search);
const { theme, lang, chrome } = parseOptions(params);
// mirror theme on <html> so the page background matches before/around the shell
document.documentElement.dataset.theme = theme;
document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';

const viewer: EextViewer = createViewer(host, { theme, lang, chrome });
window.easyedaViewer = viewer.annotations;
window.dispatchEvent(new CustomEvent('easyeda-annotations-ready', {
  detail: { version: viewer.annotations.version }
}));

/** file↔base64 for host pages that cannot hand over File objects */
function b64ToBytes(s: string): Uint8Array {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

interface LoadMsg {
  source: 'easyeda-viewer';
  cmd: 'load';
  files: { name: string; dataBase64: string }[];
  /** 只加载这些文档类型(#doc-type-filter),如 ['PCB'] */
  docTypes?: string[];
}
interface OpenMsg {
  source: 'easyeda-viewer';
  cmd: 'open';
  /** 文档节点 id;也可改用 docType 打开该类型的第一个文档 */
  nodeId?: string;
  /** 文档类型(如 'PCB');没有 nodeId 时按类型查找 */
  docType?: string;
}
interface FitMsg {
  source: 'easyeda-viewer';
  cmd: 'fit';
}
interface ThemeMsg {
  source: 'easyeda-viewer';
  cmd: 'theme';
  theme: Theme;
}
interface ChromeMsg {
  source: 'easyeda-viewer';
  cmd: 'chrome';
  chrome: Partial<ChromeFlags>;
}
interface LangMsg {
  source: 'easyeda-viewer';
  cmd: 'lang';
  lang: Lang;
}
interface DocumentsMsg {
  source: 'easyeda-viewer';
  cmd: 'documents';
}
interface SelectMsg {
  source: 'easyeda-viewer';
  cmd: 'select';
  /** component designators to highlight; empty/omitted clears the selection */
  designators?: string[] | null;
  /** single-designator shorthand */
  designator?: string | null;
}
interface PrimitivesMsg {
  source: 'easyeda-viewer';
  cmd: 'primitives';
}
interface SetPrimitiveMsg {
  source: 'easyeda-viewer';
  cmd: 'setPrimitive';
  /** one kind or a list, e.g. 'pad' / ['track', 'via'] */
  kind: string | string[];
  visible: boolean;
}
interface LayersMsg {
  source: 'easyeda-viewer';
  cmd: 'layers';
}
interface SetLayerMsg {
  source: 'easyeda-viewer';
  cmd: 'setLayer';
  /** one layer id or a list (ids from the `layers` query) */
  id: string | string[];
  visible: boolean;
}
type HostMsg = LoadMsg | OpenMsg | FitMsg | ThemeMsg | ChromeMsg | LangMsg | SelectMsg
  | DocumentsMsg | PrimitivesMsg | SetPrimitiveMsg | LayersMsg | SetLayerMsg;

function post(event: string, payload: Record<string, unknown> = {}): void {
  window.parent?.postMessage({ source: 'easyeda-viewer', event, ...payload }, '*');
}

window.addEventListener('message', (e: MessageEvent) => {
  const msg = e.data as HostMsg;
  if (!msg || msg.source !== 'easyeda-viewer') return;
  try {
    if (msg.cmd === 'load') {
      const map = new Map<string, Uint8Array>();
      for (const f of msg.files ?? []) map.set(f.name.replace(/\\/g, '/'), b64ToBytes(f.dataBase64));
      viewer.loadMap(map, { docTypes: msg.docTypes });
      post('load-ok', { count: map.size });
    } else if (msg.cmd === 'open') {
      // open by nodeId, or by docType (first document of that type) so a
      // cross-origin host can say "只看 PCB" without knowing node ids
      let nodeId = msg.nodeId;
      if (!nodeId && msg.docType) {
        const want = String(msg.docType).trim().toUpperCase();
        nodeId = viewer.listDocuments().find((d) => String(d.docType).toUpperCase() === want)?.nodeId;
      }
      const ok = !!nodeId && viewer.open(nodeId);
      post('open-result', { nodeId: nodeId ?? null, docType: msg.docType ?? null, ok });
    } else if (msg.cmd === 'documents') {
      post('documents-result', { documents: viewer.listDocuments() });
    } else if (msg.cmd === 'fit') {
      viewer.fit();
    } else if (msg.cmd === 'select') {
      const raw = msg.designators ?? msg.designator;
      const list = (Array.isArray(raw) ? raw : typeof raw === 'string' ? [raw] : [])
        .filter((value): value is string => typeof value === 'string' && value.trim() !== '');
      if (!list.length) {
        viewer.clearSelection();
        post('select-result', { designators: [], matched: 0, ok: true });
      } else {
        void viewer.selectByDesignators(list).then((matched) =>
          post('select-result', { designators: list, matched, ok: matched > 0 }));
      }
    } else if (msg.cmd === 'theme') {
      viewer.setTheme(msg.theme === 'dark' ? 'dark' : 'light');
      document.documentElement.dataset.theme = msg.theme === 'dark' ? 'dark' : 'light';
    } else if (msg.cmd === 'primitives') {
      post('primitives-result', { primitives: viewer.listPrimitives() });
    } else if (msg.cmd === 'setPrimitive') {
      const ok = viewer.setPrimitiveVisible(msg.kind as never, !!msg.visible);
      post('set-primitive-result', { kind: msg.kind, visible: !!msg.visible, ok, primitives: viewer.listPrimitives() });
    } else if (msg.cmd === 'layers') {
      post('layers-result', { layers: viewer.listLayers() });
    } else if (msg.cmd === 'setLayer') {
      const ok = viewer.setLayerVisible(msg.id, !!msg.visible);
      post('set-layer-result', { id: msg.id, visible: !!msg.visible, ok, layers: viewer.listLayers() });
    } else if (msg.cmd === 'chrome') {
      viewer.setChrome(msg.chrome ?? {});
    } else if (msg.cmd === 'lang') {
      const l: Lang = msg.lang === 'en' ? 'en' : 'zh';
      viewer.setLang(l);
      document.documentElement.lang = l === 'en' ? 'en' : 'zh-CN';
    }
  } catch (err) {
    post('error', { message: err instanceof Error ? err.message : String(err) });
  }
});

post('ready', { version: VIEWER_VERSION });
