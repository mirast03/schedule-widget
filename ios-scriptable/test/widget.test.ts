/// <reference types="node" />
// Runs the iPhone widget script against a stand-in for the Scriptable API (./mock.ts).
import { writeFileSync } from 'node:fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import example from '../../schema/example.json'
import { encodeCode, parseSchedule } from '../../editor/src/core/code'
import { install, newEnv, texts, toHTML, type Env, type Node } from './mock'

const FILE = '/docs/schedule-widget.json'
const FAMILIES = ['small', 'medium', 'large', 'extraLarge', 'accessoryRectangular', 'accessoryInline', 'accessoryCircular'] as const
const local = (s: string) => {
  const [d, t] = s.split('T')
  const [y, mo, da] = d.split('-').map(Number)
  const [h, mi] = t.split(':').map(Number)
  return new Date(y, mo - 1, da, h, mi)
}

let env: Env
async function load(run: Parameters<typeof install>[1] = {}) {
  env = newEnv()
  install(env, run)
  vi.resetModules()
  return import('../src/main')
}

const schedule = parseSchedule(example)
const ru = { ...schedule, lang: 'ru' as const }

describe('drawing', () => {
  beforeEach(() => vi.useRealTimers())

  it('draws every widget size in every situation without errors', async () => {
    const m = await load()
    const moments = ['2027-01-11T08:30', '2027-01-11T09:20', '2027-01-11T09:55', '2027-01-11T12:00', '2027-01-09T12:00', '2027-01-16T11:30']
    for (const family of FAMILIES) {
      for (const s of [schedule, ru, { ...schedule, lang: 'kk' as const }]) {
        for (const at of moments) {
          const w = m.buildWidget(s, family, local(at)) as unknown as { node: Node }
          expect(texts(w.node).length, `${family} ${at}`).toBeGreaterThan(0)
        }
      }
      expect(texts((m.buildWidget(undefined, family, local('2027-01-11T09:20')) as unknown as { node: Node }).node).length).toBeGreaterThan(0)
    }
  })

  it('shows the current class with a live countdown to its end', async () => {
    const m = await load()
    const w = m.buildWidget(schedule, 'large', local('2027-01-11T09:20')) as unknown as { node: Node; refreshAfterDate: Date }
    const t = texts(w.node)
    expect(t).toContain('NOW')
    expect(t).toContain('Calculus')
    expect(t).toContain('A-204')
    expect(t).toContain(`[timer ${local('2027-01-11T09:50').toISOString()}]`)
    expect(t).toContain('Next: Calculus · A-204')
    expect(w.refreshAfterDate).toEqual(local('2027-01-11T09:50'))
  })

  it('says when the day is done and asks for a refresh at midnight', async () => {
    const m = await load()
    const w = m.buildWidget(schedule, 'medium', local('2027-01-11T12:00')) as unknown as { node: Node; refreshAfterDate: Date }
    expect(texts(w.node)).toContain('Done for today 🎉')
    expect(texts(w.node)).toContain('Next: tomorrow, 10:00')
    expect(w.refreshAfterDate).toEqual(local('2027-01-12T00:00'))
  })

  it('uses the schedule language', async () => {
    const m = await load()
    const t = texts((m.buildWidget(ru, 'small', local('2027-01-11T08:30')) as unknown as { node: Node }).node)
    expect(t).toContain('ПЕРВАЯ ПАРА')
    expect(t).toContain('до начала')
  })

  it('links the arrows and the gear to the editor, with the schedule in the link', async () => {
    const m = await load()
    const urlsOf = (family: 'small' | 'medium' | 'large', s = schedule) => {
      const w = m.buildWidget(s, family, local('2027-01-11T09:20')) as unknown as { node: Node }
      const urls: string[] = []
      const walk = (n: Node) => {
        if (n.props.url) urls.push(String(n.props.url))
        n.children.forEach(walk)
      }
      walk(w.node)
      return urls
    }
    const code = `code=${encodeURIComponent(encodeCode(schedule))}`
    const base = 'https://mirast03.github.io/schedule-widget/'
    for (const family of ['medium', 'large'] as const) {
      const urls = urlsOf(family)
      expect(urls).toContain(`${base}?${code}`) // the whole widget
      expect(urls).toContain(`${base}?day=2027-01-10&${code}`) // ‹
      expect(urls).toContain(`${base}?day=2027-01-12&${code}`) // ›
      expect(urls).toContain(`${base}?${code}#/settings`) // ⚙
    }
    // Small widgets have one tap target only.
    expect(urlsOf('small')).toEqual([`${base}?${code}`])
    // The link's code opens the same schedule in the editor.
    const { decodeInput } = await import('../../editor/src/core/code')
    expect(decodeInput(urlsOf('large')[1]).lessons).toEqual(schedule.lessons)
    // An empty widget opens the settings, without arrows.
    const empty = { ...schedule, subjects: [], lessons: [] }
    expect(urlsOf('medium', empty)).toEqual([`${base}#/settings`, `${base}#/settings`])
  })

  it('writes previews when PREVIEW_DIR is set', async () => {
    const dir = process.env.PREVIEW_DIR
    if (!dir) return
    const m = await load()
    const sizes = { small: [158, 158], medium: [338, 158], large: [338, 354] } as const
    const cases = [
      ['2027-01-11T09:20', schedule],
      ['2027-01-11T08:30', ru],
      ['2027-01-11T12:00', { ...schedule, lang: 'kk' as const }],
      ['2027-01-14T11:40', schedule],
    ] as const
    let html = '<body style="background:#777;display:flex;flex-wrap:wrap;gap:16px;padding:16px;margin:0">'
    for (const [at, s] of cases) {
      for (const [family, [w, h]] of Object.entries(sizes)) {
        const widget = m.buildWidget(s, family as 'small', local(at)) as unknown as { node: Node }
        html += `<figure style="margin:0"><figcaption style="font:11px system-ui;color:#fff">${family} ${at} ${s.lang}</figcaption>${toHTML(widget.node, w, h, local(at))}</figure>`
      }
    }
    writeFileSync(`${dir}/iphone-preview.html`, html)
  })
})

describe('running in the app', () => {
  it('saves a schedule sent by the editor link', async () => {
    const m = await load({ query: { code: encodeCode(schedule) } })
    env.answers = [0]
    await m.run()
    expect(JSON.parse(env.files.get(FILE)!).lessons).toHaveLength(13)
    expect(env.alerts[0].title).toBe('Schedule updated')
    expect(env.alerts[0].message).toContain('13')
    expect(env.presented?.family).toBe('medium')
    expect(env.completed).toBe(true)
  })

  it('answers in the language of the imported schedule', async () => {
    const m = await load({ query: { code: encodeCode(ru) } })
    await m.run()
    expect(env.alerts[0].title).toBe('Расписание обновлено')
  })

  it('reports a broken code and keeps the old schedule', async () => {
    const m = await load({ query: { code: 'SW1.@@@' } })
    env.files.set(FILE, JSON.stringify(schedule))
    await m.run()
    expect(env.alerts[0].title).toBe('Could not load the schedule')
    expect(env.alerts[0].message).toContain('damaged')
    expect(JSON.parse(env.files.get(FILE)!).lessons).toHaveLength(13)
  })

  it('imports from the clipboard via the menu', async () => {
    const m = await load()
    env.clipboard = encodeCode(schedule)
    env.answers = [0, 0]
    await m.run()
    expect(env.alerts[0].actions[0]).toBe('Paste schedule from clipboard')
    expect(env.files.has(FILE)).toBe(true)
  })

  it('explains an empty clipboard', async () => {
    const m = await load()
    env.answers = [0, 0]
    await m.run()
    expect(env.alerts[1].message).toContain('clipboard is empty')
  })

  it('opens the editor from the menu', async () => {
    const m = await load()
    env.answers = [4]
    await m.run()
    expect(env.opened).toBe('https://mirast03.github.io/schedule-widget/#/settings')
  })

  it('sets the widget when iOS runs it as a widget', async () => {
    const m = await load({ inWidget: 'accessoryRectangular' })
    env.files.set(FILE, JSON.stringify(schedule))
    await m.run()
    expect(env.widget).toBeDefined()
    expect(env.completed).toBe(true)
  })
})
