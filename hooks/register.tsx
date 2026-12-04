import type { EngineInterface, Register, ThemeSetArgs, Timer } from 'claude-code'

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
    `.h{fill:#f0fff3;filter:url(#glow)}` +
    `.f{animation-name:fall;animation-timing-function:linear;animation-iteration-count:infinite}` +
    `@keyframes fall{from{transform:translateY(var(--t))}to{transform:translateY(${H}px)}}` +
    `.r{animation:roll 9s linear infinite}` +
    `@keyframes roll{from{transform:translateY(-160px)}to{transform:translateY(${H}px)}}` +
    `</style>` +
    `<defs><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" stop-color="#00ff41" stop-opacity="0"/>` +
    `<stop offset="0.4" stop-color="#1aff55" stop-opacity="0.75"/>` +
    `<stop offset="1" stop-color="#7dff9e" stop-opacity="1"/>` +
    `</linearGradient>` +
    // Phosphor bloom around each bright head glyph.
    `<filter id="glow" x="-1" y="-1" width="3" height="3">` +
    `<feGaussianBlur stdDeviation="4" result="b"/>` +
    `<feFlood flood-color="#39ff6a"/><feComposite in2="b" operator="in" result="g"/>` +
    `<feMerge><feMergeNode in="g"/><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge>` +
    `</filter>` +
    // CRT: scanlines, a slow rolling refresh band, and a dark vignette.
    `<pattern id="scan" width="4" height="4" patternUnits="userSpaceOnUse">` +
    `<rect width="4" height="2" fill="#000000" fill-opacity="0.3"/></pattern>` +
    `<linearGradient id="band" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" stop-color="#9dffb4" stop-opacity="0"/>` +
    `<stop offset="0.5" stop-color="#9dffb4" stop-opacity="0.05"/>` +
    `<stop offset="1" stop-color="#9dffb4" stop-opacity="0"/>` +
    `</linearGradient>` +
    `<radialGradient id="vig" cx="0.5" cy="0.5" r="0.75">` +
    `<stop offset="0.55" stop-color="#000000" stop-opacity="0"/>` +
    `<stop offset="1" stop-color="#000000" stop-opacity="0.6"/>` +
    `</radialGradient></defs>` +
    `<rect width="${W}" height="${H}" fill="#020803"/>` +
    cols.join('') +
    `<rect class="r" width="${W}" height="160" fill="url(#band)" transform="translate(0 -160)"/>` +
    `<rect width="${W}" height="${H}" fill="url(#scan)"/>` +
    `<rect width="${W}" height="${H}" fill="url(#vig)"/>` +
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
  backdrop: { scene: SCENE, glass: { blur: 10, tint: '#010301', opacity: 0.6 } },
}

// Faint phosphor scanlines tiled inside each message box.
const SCANLINES = {
  vector: { viewBox: [4, 4], size: [4, 4], repeat: true, paths: [{ d: 'M0 0H4V2H0Z', color: '#00ff4112' }] },
} as const

const GLOW = { x: 0, y: 0, blur: 14, color: '#00ff4140' } as const

// A retro terminal: square boxes, green phosphor edges and glow, scanlines.
const STYLE: ThemeSetArgs['style'] = {
  // Courier itself cannot be named here (themes take generic families only),
  // so messages use the app's monospace; the rain itself is drawn in Courier.
  Text: { color: '#ffffff', fontFamily: ['mono'], fontSize: 15, lineHeight: 22, letterSpacing: 0.5 },
  Heading: { color: '#ffffff', fontFamily: ['mono'], fontWeight: 'bold', letterSpacing: 1.5 },
  UserMessage: {
    radius: 0,
    backgroundColor: '#000000d9',
    fill: SCANLINES,
    borderColor: '#00ff41',
    borderWidth: 1,
    shadow: GLOW,
    paddingX: 14,
    paddingY: 10,
  },
  AssistantMessage: {
    radius: 0,
    backgroundColor: '#000000bf',
    fill: SCANLINES,
    borderColor: '#00ff4166',
    borderWidth: 1,
    paddingX: 14,
    paddingY: 12,
  },
  ToolUse: {
    color: '#ffffff',
    fontFamily: ['mono'],
    backgroundColor: '#000000cc',
    borderColor: '#00ff4144',
    borderWidth: 1,
    radius: 0,
    paddingX: 8,
  },
}

// Terminal beeps, played by the desktop app once its sound is turned on.
const SOUND: ThemeSetArgs['sound'] = {
  cues: {
    send: { layers: [{ wave: 'square', notes: ['A5'], gain: 0.12 }] },
    tool: { layers: [{ wave: 'square', notes: ['C7'], gain: 0.04 }] },
    done: { layers: [{ wave: 'square', notes: ['E5', 'A5'], step: 0.08, gain: 0.12 }] },
    error: { layers: [{ wave: 'square', notes: ['A3', 'F3'], step: 0.15, gain: 0.14 }] },
  },
}

// What the working line says, in capitals with a block cursor.
const MODE_WORD = {
  requesting: 'TRANSMITTING',
  thinking: 'COMPUTING',
  'tool-input': 'LOADING',
  'tool-use': 'EXECUTING',
  responding: 'RECEIVING',
} as const

let level = 0
let percent: number | undefined

// The working line's block cursor blinks while a turn runs: on, off, on...
let cursorOn = true
let blink: Timer | undefined

function startBlink($: EngineInterface) {
  blink?.cancel()
  cursorOn = true
  blink = $.clock.every(530, () => {
    cursorOn = !cursorOn
    $.ui.invalidate('ui.render')
  })
}

function stopBlink() {
  blink?.cancel()
  blink = undefined
  cursorOn = true
}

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
      set = await $.theme.set({ ...LOOK, style: STYLE, sound: SOUND })
    } catch (error) {
      $.ui.log(String(error))
      try {
        set = await $.theme.set({ ...LOOK, style: STYLE })
      } catch (error2) {
        $.ui.log(String(error2))
        set = await $.theme.set(LOOK)
      }
    }
    if (!set.isDrawn) {
      $.ui.log(set.reason)
    }
    await refresh($)

    return next(e)
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      startBlink($)
    }

    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) {
      stopBlink()
    }
    const result = await next(e)

    if (e.agentId === undefined) {
      await refresh($)
    }

    return result
  })

  on('ui.render', { component: 'Spinner' }, ($, e, next) => {
    const { word, message, mode } = e.props
    const text = e.surface === 'desktop' ? word.toUpperCase() : MODE_WORD[mode]

    return next({
      ...e,
      props: { ...e.props, word: `> ${text}`, message: message === null ? null : `> ${message.toUpperCase()}`, suffix: cursorOn ? ' █' : '  ' },
    })
  })

  on('ui.render', { component: 'Placeholder' }, ($, e, next) =>
    next({ ...e, props: { ...e.props, text: '> READY. TYPE A COMMAND_' } }),
  )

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
