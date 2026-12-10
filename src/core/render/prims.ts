/**
 * PCB 图元分类与显隐标记(#prim-visibility)。
 *
 * 渲染器把节点挂进场景时用 `tagPrim` 打上图元类别;查看器按类别整体显示 /
 * 隐藏(右栏「图元显示」面板与宿主 API),隐藏的图元同时不可在画布上拾取。
 * 一个节点可以属于多个类别(封装内的焊盘 = 焊盘 + 元件,元件属性文本 = 文本 + 元件),
 * 其中任一类别被隐藏,节点即隐藏。
 */
export type PrimKind =
  | 'component' | 'pad' | 'track' | 'via' | 'text' | 'pour'
  | 'graphic' | 'dimension' | 'image' | 'region' | 'teardrop' | 'other';

/** 面板按钮与 API 列表的固定顺序:常用图元在前,生僻类型殿后 */
export const PRIM_KINDS: PrimKind[] = [
  'component', 'pad', 'track', 'via', 'text', 'pour',
  'graphic', 'dimension', 'image', 'region', 'teardrop', 'other',
];

/** 记录类型 → 图元类别 */
const TYPE_KIND: Record<string, PrimKind> = {
  COMPONENT: 'component',
  PAD: 'pad',
  VIA: 'via',
  LINE: 'track',
  ARC: 'track',
  STRING: 'text',
  TEXT: 'text',
  ATTR: 'text',
  POUR: 'pour',
  POURED: 'pour',
  FILL: 'pour', // 静态填充铜与铺铜同组同色,归为一类
  POLY: 'graphic',
  RECT: 'graphic',
  CIRCLE: 'graphic',
  ELLIPSE: 'graphic',
  CANVAS: 'graphic',
  DIMENSION: 'dimension',
  OBJ: 'image',
  IMAGE: 'image',
  REGION: 'region',
  TEARDROP: 'teardrop',
};

export function primKindOfType(type: string): PrimKind {
  return TYPE_KIND[type] ?? 'other';
}

/** 节点上的类别标记字段(不参与渲染,仅供显隐与拾取判定读取) */
const TAG = '__evPrim';

export function tagPrim(node: unknown, kinds: PrimKind | PrimKind[]): void {
  if (!node || typeof node !== 'object') return;
  const holder = node as Record<string, unknown>;
  const cur = holder[TAG];
  const next = new Set<PrimKind>(Array.isArray(cur) ? (cur as PrimKind[]) : cur ? [cur as PrimKind] : []);
  for (const k of Array.isArray(kinds) ? kinds : [kinds]) next.add(k);
  holder[TAG] = [...next];
}

export function primTagsOf(node: unknown): PrimKind[] {
  if (!node || typeof node !== 'object') return [];
  const v = (node as Record<string, unknown>)[TAG];
  return Array.isArray(v) ? (v as PrimKind[]) : v ? [v as PrimKind] : [];
}
