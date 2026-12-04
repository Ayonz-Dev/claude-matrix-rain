import type { EngineInterface, Register, ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'

// Digital rain. The rain thickens with the context window: more columns
// fall, and each trail grows longer, as the window fills.

const LEVELS = 20 // 0 (empty window) .. 20 (full), one step per 5%
const SCENE = 'matrix-rain'

// Half-width katakana, digits and a few symbols, the classic rain alphabet.
const GLYPHS = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789Z:=+*<>¦'

const W = 1600
const H = 1000
const CELL = 26 // glyph height and column pitch, in viewBox units

// Small seeded generator, so a level always draws the same rain and a redraw
// at the same level does not reshuffle the screen.
const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const escape = (c: string) => (c === '<' ? '&lt;' : c === '>' ? '&gt;' : c)

// How heavy the rain is, 0 to 1, for a level. Gentle up to 70% of the
// window (a third of the way), then a steep climb to full over the last 30%.
export const intensity = (level: number) => {
  const t = level / LEVELS

  return t <= 0.7 ? 0.3 * (t / 0.7) : 0.3 + 0.7 * ((t - 0.7) / 0.3) ** 1.5
}

// Empty: 10 sparse columns, trails of 5. Full: 50 columns, trails of 22.
export const shape = (level: number) => {
  const f = intensity(level)

  return {
    columns: Math.round(10 + 40 * f),
    trail: Math.round(5 + 17 * f),
    // Heavier context falls faster: 13s down to 7s average.
    speed: 13 - 6 * f,
  }
}

export const scene = (level: number): string => {
  const { columns, trail, speed } = shape(level)
  const r = rng(1337 + level)
  const slots = Math.floor(W / CELL)
  // Spread columns across the width without two in one slot.
  const free = Array.from({ length: slots }, (_, i) => i)
  const cols: string[] = []

  for (let i = 0; i < columns && free.length > 0; i++) {
    const slot = free.splice(Math.floor(r() * free.length), 1)[0]!
    const x = slot * CELL + CELL / 2
    const len = Math.max(3, trail - 3 + Math.floor(r() * 6))
    const tall = len * CELL
    const dur = (speed * (0.7 + r() * 0.6)).toFixed(1)
    const delay = (-r() * Number(dur)).toFixed(1)
    const rest = Math.floor(r() * (H + tall)) - tall
    let body = ''

    for (let g = 0; g < len - 1; g++) {
      body += `<tspan x="0" dy="${CELL}">${escape(GLYPHS[Math.floor(r() * GLYPHS.length)]!)}</tspan>`
    }
    const head = escape(GLYPHS[Math.floor(r() * GLYPHS.length)]!)

    cols.push(
      `<g transform="translate(${x} 0)"><g class="f" transform="translate(0 ${rest})" style="--t:${-tall}px;animation-duration:${dur}s;animation-delay:${delay}s">` +
        `<text class="b">${body}</text>` +
        `<text class="h" y="${len * CELL}">${head}</text></g></g>`,
    )
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">` +
    `<style>` +
    `text{font-family:'Courier New',Courier,monospace;font-size:22px;text-anchor:middle}` +
    `.b{fill:url(#fade)}` +
    `.h{fill:#d8ffe0}` +
    `.f{animation-name:fall;animation-timing-function:linear;animation-iteration-count:infinite}` +
    `@keyframes fall{from{transform:translateY(var(--t))}to{transform:translateY(${H}px)}}` +
    `</style>` +
    `<defs><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" stop-color="#00ff41" stop-opacity="0"/>` +
    `<stop offset="0.6" stop-color="#00c832" stop-opacity="0.55"/>` +
    `<stop offset="1" stop-color="#39ff6a" stop-opacity="0.95"/>` +
    `</linearGradient></defs>` +
    `<rect width="${W}" height="${H}" fill="#020803"/>` +
    cols.join('') +
    `</svg>`
  )
}

// Built on first use and kept: one scene per level.
const SCENES: string[] = []
const sceneFor = (l: number) => (SCENES[l] ??= scene(l))

export const levelFor = (percent: number | undefined) =>
  Math.max(0, Math.min(LEVELS, Math.round((percent ?? 0) / (100 / LEVELS))))

const { theme, problems } = makeColors({
  label: 'Matrix rain',
  only: 'dark',
  roles: { accent: '#00e03c', danger: '#e5484d', success: '#3dd68c', warning: '#d6a72a', pro: '#7fd4a8' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#030a05',
        'surface-1': '#07120a',
        'surface-2': '#0a170d',
        'surface-3': '#0e1d11',
        'text-primary': '#ffffff',
        'text-secondary': '#ffffff',
        'text-muted': '#ffffff',
      },
    },
  },
})

const LOOK: ThemeSetArgs = {
  colors: theme,
  overrideColorScheme: 'dark',
  backdrop: { scene: SCENE, glass: { blur: 14, tint: '#010301', opacity: 0.88 } },
}

const STYLE: ThemeSetArgs['style'] = {
  // Courier itself cannot be named here (themes take generic families only),
  // so messages use the app's monospace; the rain itself is drawn in Courier.
  Text: { color: '#ffffff', fontFamily: ['mono'] },
  Heading: { color: '#ffffff', fontFamily: ['mono'] },
  ToolUse: { color: '#ffffff', fontFamily: ['mono'], backgroundColor: '#07120a', radius: 4, paddingX: 8 },
}

let level = 0
let percent: number | undefined

async function refresh($: EngineInterface) {
  const { context } = await $.session.usage()

  percent = context.percent
  const next = levelFor(percent)

  $.ui.status(`▒ rain ${next}/${LEVELS} · context ${percent ?? 0}%`)
  if (next !== level) {
    level = next
    $.ui.invalidate('ui.render')
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))

    if (unpainted !== undefined) {
      $.ui.toast(unpainted)
    }
    let set

    try {
      set = await $.theme.set({ ...LOOK, style: STYLE })
    } catch (error) {
      $.ui.log(String(error))
      set = await $.theme.set(LOOK)
    }
    if (!set.isDrawn) {
      $.ui.log(set.reason)
    }
    await refresh($)

    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)

    if (e.agentId === undefined) {
      await refresh($)
    }

    return result
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') {
      return next(e)
    }
    if (e.props.scene !== SCENE) {
      return next(e)
    }
    const { Svg } = $.ui.resolve(e)

    return (
      <Svg
        source={sceneFor(level)}
        alt={`Green digital rain, density ${level} of ${LEVELS}, following the context window`}
      />
    )
  })
}
