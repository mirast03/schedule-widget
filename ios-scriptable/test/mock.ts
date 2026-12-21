// A small stand-in for the Scriptable API, so the widget script can run in Node.
// It records what the script draws as a tree that tests can inspect or render as HTML.

export interface Node {
  kind: 'widget' | 'stack' | 'text' | 'date' | 'image' | 'spacer'
  props: Record<string, unknown>
  children: Node[]
  value?: string | Date
}

export interface Env {
  files: Map<string, string>
  alerts: { title: string; message: string; actions: string[] }[]
  /** Index the next presentSheet/presentAlert returns. */
  answers: number[]
  widget?: Node
  presented?: { family: string; widget: Node }
  opened?: string
  clipboard: string | null
  completed: boolean
}

class Base {
  node: Node
  constructor(kind: Node['kind'], value?: string | Date) {
    this.node = { kind, props: {}, children: [], value }
    return new Proxy(this, {
      set: (t, k, v) => {
        t.node.props[String(k)] = v
        return true
      },
      get: (t, k) => {
        if (k in t) return (t as unknown as Record<string | symbol, unknown>)[k]
        return t.node.props[String(k)]
      },
    })
  }
}

class Container extends Base {
  private add<T extends Base>(child: T): T {
    this.node.children.push(child.node)
    return child
  }
  addText(v: string) { return this.add(new WText('text', v)) }
  addDate(d: Date) { return this.add(new WText('date', d)) }
  addImage() { return this.add(new Leaf('image')) }
  addStack() { return this.add(new Stack('stack')) }
  addSpacer(length?: number) {
    const s = this.add(new Leaf('spacer'))
    s.node.props.length = length
    return s
  }
  setPadding(...p: number[]) { this.node.props.padding = p }
}
class Stack extends Container {
  layoutHorizontally() { this.node.props.layout = 'h' }
  layoutVertically() { this.node.props.layout = 'v' }
  topAlignContent() { this.node.props.align = 'top' }
  centerAlignContent() { this.node.props.align = 'center' }
  bottomAlignContent() { this.node.props.align = 'bottom' }
}
class WText extends Base {
  leftAlignText() { this.node.props.align = 'left' }
  rightAlignText() { this.node.props.align = 'right' }
  applyTimerStyle() { this.node.props.style = 'timer' }
  applyTimeStyle() { this.node.props.style = 'time' }
}
class Leaf extends Base {}

export function install(env: Env, run: { inWidget?: string; query?: Record<string, string> } = {}) {
  const g = globalThis as Record<string, unknown>
  g.Color = class { hex: string; alpha: number; constructor(hex: string, alpha = 1) { this.hex = hex; this.alpha = alpha } }
  const font = (weight: string, mono = false) => (size: number) => ({ size, weight, mono })
  g.Font = {
    systemFont: font('400'), mediumSystemFont: font('500'), semiboldSystemFont: font('600'), boldSystemFont: font('700'),
    regularMonospacedSystemFont: font('400', true), mediumMonospacedSystemFont: font('500', true), boldMonospacedSystemFont: font('700', true),
  }
  g.Size = class { width: number; height: number; constructor(w: number, h: number) { this.width = w; this.height = h } }
  g.LinearGradient = class { colors = []; locations = [] }
  g.SFSymbol = { named: (name: string) => ({ image: { symbol: name }, applyFont() {} }) }
  g.ListWidget = class extends Container {
    constructor() { super('widget') }
    async presentSmall() { env.presented = { family: 'small', widget: this.node } }
    async presentMedium() { env.presented = { family: 'medium', widget: this.node } }
    async presentLarge() { env.presented = { family: 'large', widget: this.node } }
  }
  g.Alert = class {
    title = ''
    message = ''
    actions: string[] = []
    addAction(t: string) { this.actions.push(t) }
    addCancelAction(t: string) { this.actions.push(t) }
    async presentAlert() { env.alerts.push(this); return env.answers.shift() ?? 0 }
    async presentSheet() { env.alerts.push(this); return env.answers.shift() ?? -1 }
  }
  g.FileManager = {
    local: () => ({
      documentsDirectory: () => '/docs',
      joinPath: (a: string, b: string) => `${a}/${b}`,
      fileExists: (p: string) => env.files.has(p),
      readString: (p: string) => env.files.get(p)!,
      writeString: (p: string, t: string) => void env.files.set(p, t),
    }),
  }
  g.Pasteboard = { paste: () => env.clipboard }
  g.Safari = { open: (u: string) => void (env.opened = u) }
  g.Script = { setWidget: (w: { node: Node }) => void (env.widget = w.node), complete: () => void (env.completed = true) }
  g.config = { runsInWidget: !!run.inWidget, runsInApp: !run.inWidget, widgetFamily: run.inWidget }
  g.args = { queryParameters: run.query ?? {}, widgetParameter: null }
}

export const newEnv = (): Env => ({ files: new Map(), alerts: [], answers: [], clipboard: null, completed: false })

/** All text in the tree, in order (dates as ISO strings). */
export function texts(n: Node): string[] {
  const own = n.value instanceof Date ? [`[timer ${n.value.toISOString()}]`] : n.value !== undefined ? [n.value] : []
  return [...own, ...n.children.flatMap(texts)]
}

// ---------- rough HTML preview ----------

type C = { hex: string; alpha: number }
const css = (c?: C) => (c ? `color-mix(in srgb, ${c.hex} ${Math.round(c.alpha * 100)}%, transparent)` : 'transparent')

export function toHTML(n: Node, width: number, height: number, now: Date): string {
  const inner = (x: Node): string => {
    const p = x.props as Record<string, any>
    if (x.kind === 'spacer') return p.length === undefined ? '<div style="flex:1"></div>' : `<div style="flex:0 0 ${p.length}px"></div>`
    if (x.kind === 'image') return `<span style="opacity:${p.imageOpacity ?? 1};font-size:12px">⚙</span>`
    if (x.kind === 'text' || x.kind === 'date') {
      let v = x.value as string
      if (x.value instanceof Date) {
        const s = Math.max(0, Math.round(((x.value as Date).getTime() - now.getTime()) / 1000))
        v = s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
      }
      const f = p.font ?? { size: 13, weight: '400' }
      const clamp = p.lineLimit ? `display:-webkit-box;-webkit-line-clamp:${p.lineLimit};-webkit-box-orient:vertical;overflow:hidden;` : ''
      return `<div style="font-size:${f.size}px;font-weight:${f.weight};${f.mono ? 'font-family:ui-monospace,Menlo;' : ''}color:${css(p.textColor)};opacity:${p.textOpacity ?? 1};text-align:${p.align ?? 'left'};white-space:nowrap;text-overflow:ellipsis;min-width:0;${clamp}">${v}</div>`
    }
    const vertical = x.kind === 'widget' || p.layout === 'v'
    const pad = p.padding ? (p.padding as number[]).map((v) => `${v}px`).join(' ') : x.kind === 'widget' ? '16px' : '0'
    const size = p.size ? `${p.size.width ? `width:${p.size.width}px;flex:none;` : ''}${p.size.height ? `height:${p.size.height}px;` : ''}` : ''
    const align = p.align === 'center' ? 'center' : p.align === 'bottom' ? 'flex-end' : 'flex-start'
    const bg = x.kind === 'widget' ? 'linear-gradient(#1E2129,#14161C)' : css(p.backgroundColor)
    return `<div style="display:flex;flex-direction:${vertical ? 'column' : 'row'};${vertical ? '' : `align-items:${align};`}gap:${p.spacing ?? 0}px;padding:${pad};background:${bg};border-radius:${p.cornerRadius ?? 0}px;${size}min-width:0;overflow:hidden;">${x.children.map(inner).join('')}</div>`
  }
  return `<div style="width:${width}px;height:${height}px;border-radius:22px;overflow:hidden;display:flex;flex-direction:column;font-family:-apple-system,system-ui;color:#fff">${inner(n).replace('display:flex', 'display:flex;flex:1')}</div>`
}
