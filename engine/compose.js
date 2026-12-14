// ============================================================================
// Ролик как HTML-страница движка HyperFrames. Один и тот же HTML открывает превью
// в студии и снимает по кадрам финальная сборка, поэтому картинка совпадает.
// Здесь — размеры, раскладка под форматы и разметка медиа (видео, картинки, звук).
// Движение, субтитры и тексты рисует runtime.js по времени ролика.
// ============================================================================

import { BASE_FONTS } from './basefonts.js'

/** Холст формата в единицах раскладки (короткая сторона всегда 1080) */
export const FORMATS = { '9:16': [1080, 1920], '4:5': [1080, 1350], '1:1': [1080, 1080], '16:9': [1920, 1080] }
export const FORMAT_IDS = Object.keys(FORMATS)
/** Короткая сторона готового файла */
export const QUALITY = { '540p': 540, '1080p': 1080, '2k': 1440 }

/** Размер файла: стороны чётные (требование H.264) */
export function outputSize(format = '9:16', quality = '1080p') {
  const [w, h] = FORMATS[format] || FORMATS['9:16']
  const k = (QUALITY[quality] || 1080) / 1080
  const even = (x) => Math.round((x * k) / 2) * 2
  return { width: even(w), height: even(h), k }
}

// --- Раскладка ------------------------------------------------------------------

// Вертикаль 9:16 — раскладка фермы: лицо обычно на 30–55% высоты, снизу место под интерфейс TikTok
const BASE = {
  '9:16': {
    captions: { left: 90, top: 1180, width: 900, height: 300, align: 'center', size: 62, lineSize: 88, blockWidth: 820 },
    meme: { cx: 540, cy: 420, max: 460 }, hookMeme: { cx: 540, cy: 1400, max: 520 },
    hook: { left: 80, top: 260, width: 920, height: 760, size: 116 },
    heading: { cx: 540, bottom: 760, size: 72 }, roller: { top: 1770, size: 100 },
    chip: { left: 36, top: 120 }, mark: { right: 36, top: 120, bottom: 210 }, cta: { cy: 520, size: 84 },
    slides: { captions: { left: 80, top: 760, width: 920, height: 520, align: 'center', size: 76, lineSize: 92, blockWidth: 900 }, heading: { cx: 540, bottom: 1180, size: 72 }, meme: { cx: 540, cy: 1380, max: 420 } },
  },
  '4:5': {
    captions: { left: 90, top: 930, width: 900, height: 270, align: 'center', size: 58, lineSize: 80, blockWidth: 840 },
    meme: { cx: 540, cy: 300, max: 340 }, hookMeme: { cx: 540, cy: 1020, max: 340 },
    hook: { left: 80, top: 170, width: 920, height: 620, size: 108 },
    heading: { cx: 540, bottom: 440, size: 64 }, roller: { top: 1236, size: 84 },
    chip: { left: 36, top: 56 }, mark: { right: 36, top: 56, bottom: 150 }, cta: { cy: 420, size: 78 },
    slides: { captions: { left: 80, top: 450, width: 920, height: 450, align: 'center', size: 72, lineSize: 86, blockWidth: 900 }, heading: { cx: 540, bottom: 920, size: 64 }, meme: { cx: 540, cy: 1060, max: 290 } },
  },
  '1:1': {
    captions: { left: 90, top: 730, width: 900, height: 220, align: 'center', size: 54, lineSize: 72, blockWidth: 860 },
    meme: { cx: 540, cy: 250, max: 290 }, hookMeme: { cx: 540, cy: 820, max: 280 },
    hook: { left: 80, top: 130, width: 920, height: 520, size: 100 },
    heading: { cx: 540, bottom: 370, size: 58 }, roller: { top: 984, size: 74 },
    chip: { left: 32, top: 44 }, mark: { right: 32, top: 44, bottom: 120 }, cta: { cy: 360, size: 72 },
    slides: { captions: { left: 80, top: 340, width: 920, height: 400, align: 'center', size: 66, lineSize: 78, blockWidth: 900 }, heading: { cx: 540, bottom: 758, size: 58 }, meme: { cx: 540, cy: 860, max: 230 } },
  },
  '16:9': {
    captions: { left: 260, top: 760, width: 1400, height: 200, align: 'center', size: 58, lineSize: 76, blockWidth: 1240 },
    meme: { cx: 1590, cy: 330, max: 380 }, hookMeme: { cx: 1590, cy: 760, max: 360 },
    hook: { left: 260, top: 150, width: 1400, height: 600, size: 124 },
    heading: { cx: 960, bottom: 340, size: 64 }, roller: { top: 984, size: 74 },
    chip: { left: 44, top: 44 }, mark: { right: 44, top: 44, bottom: 110 }, cta: { cy: 400, size: 84 },
    slides: { captions: { left: 260, top: 330, width: 1400, height: 420, align: 'center', size: 78, lineSize: 94, blockWidth: 1300 }, heading: { cx: 960, bottom: 768, size: 64 }, meme: { cx: 1640, cy: 830, max: 300 } },
  },
}

export function layoutFor(format, slides) {
  const { slides: over, ...box } = BASE[format] || BASE['9:16']
  return slides ? { ...box, ...over } : box
}

// --- Клипы, переходы ------------------------------------------------------------

const XFADE = 8 / 30 // исходный переход фермы между экранами: новый проявляется поверх старого
const GHOST = { mix: 0.4, wipe: 0.45 }
const CUT_GAP = 3.5 // внутри одного видео переход ставим не чаще, иначе рябит
const r3 = (x) => Math.round(x * 1000) / 1000

/**
 * Слои основной дорожки. Переход «змішати» и «шторка»: поверх нового клипа ещё миг доигрывает
 * конец прошлого и уходит — голос и губы не сдвигаются. «Зум-блюр» и «хлист» двигают всю дорожку
 * вокруг склейки, второй слой им не нужен.
 */
export function planLayers(p) {
  const type = p.style?.transition || 'auto'
  const clips = p.clips || []
  const layers = []
  const fx = []
  let n = 0
  const ghost = (from, kind, at, len, media) => {
    const T = r3(Math.min(GHOST[kind], from.dur, len))
    if (T < 0.12) return
    layers.push({ ...from, id: `G${n}`, ghost: kind, dir: n % 2 ? 1 : -1, start: r3(at), end: r3(at + T), media: r3(Math.max(0, media - T)), fade: 0, span: T })
    n++
  }
  clips.forEach((c, i) => {
    const prev = clips[i - 1]
    const main = c.kind === 'main'
    const joined = prev && prev.src && prev.src === c.src && Math.abs(prev.srcIn + prev.dur - c.srcIn) < 0.02
    const tr = !i ? 'hard' : type === 'auto' ? (main ? 'hard' : 'fade') : joined ? 'hard' : type
    const pre = tr === 'fade' ? Math.min(XFADE, c.start) : 0
    const end = r3(c.start + c.dur)
    const layer = {
      id: `L${i}`, kind: c.src ? c.kind : 'bg', src: c.src, blur: c.blur || null, start: r3(c.start - pre), end, t0: r3(c.start - pre), dur: c.dur, fade: pre,
      media: r3(Math.max(0, c.srcIn - pre)), span: r3(end - c.start + pre), index: i, bg: c.bg ?? i,
    }
    layers.push(layer)
    if (tr === 'mix' || tr === 'wipe') {
      const last = layers.find((l) => l.id === `L${i - 1}`)
      ghost(last, tr, c.start, c.dur * 0.8, prev.srcIn + prev.dur)
    }
    if (tr === 'zoom' || tr === 'whip') fx.push({ t: c.start, type: tr, dir: fx.length % 2 ? 1 : -1 })
    // Вырезанные паузы внутри видео — такие же склейки
    if (main && type !== 'auto' && type !== 'hard') {
      let at = c.start
      for (const t of p.cuts || []) {
        if (t < Math.max(at + CUT_GAP, c.start) || t > end - 1) continue
        at = t
        if (type === 'mix' || type === 'wipe') ghost(layer, type, t, 1, c.srcIn + (t - c.start))
        else fx.push({ t: r3(t), type, dir: fx.length % 2 ? 1 : -1 })
      }
    }
  })
  return { layers, fx }
}

/** Как видео ложится на холст: заполняет кадр или стоит по центру на своей же размытой копии */
export function fitFor(format, kind, landscape) {
  if (kind !== 'main') return 'cover'
  if (landscape) return format === '16:9' ? 'cover' : 'contain'
  return format === '16:9' ? 'contain' : 'cover'
}

// --- Разметка --------------------------------------------------------------------

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const json = (x) => JSON.stringify(x).replace(/</g, '\\u003c')

const fontFace = (family, { src, weight, style, range }) =>
  `@font-face{font-family:"${family}";font-weight:${weight};font-style:${style};font-display:block;src:url("${src}");${range ? `unicode-range:${range};` : ''}}`

/** Что в ролике меняется без пересборки страницы: если ключ тот же, студии хватает update(props) */
export function mediaKey(p, format) {
  const { layers, fx } = planLayers(p)
  return JSON.stringify([format, p.mode, p.landscape, p.durationSec, layers, fx, p.plan.memes, Object.keys(p.memes || {}), p.voiceClips, p.voiceover, p.music, p.sfxSrc, p.fontSrc, p.fontFaces, p.logoSrc, p.rollerSrc])
}

/**
 * props — из projectToProps. opts:
 *   format, quality      — холст и размер файла
 *   alpha                — только накладки на прозрачном фоне (без видео и фонов)
 *   runtime              — текст runtime.js
 *   engineSrc            — адрес скрипта движка (нужен только превью; при сборке движок ставит свой)
 */
export function buildHtml(props, { format = '9:16', quality = '1080p', alpha = false, runtime, engineSrc = null } = {}) {
  const [W, H] = FORMATS[format] || FORMATS['9:16']
  const { width, height, k } = outputSize(format, quality)
  const D = r3(props.durationSec)
  const slides = props.mode !== 'cut'
  const { layers, fx } = planLayers(props)
  let track = 10
  const video = (id, src, start, dur, media, extra = '') =>
    `<video id="${id}" class="m" muted playsinline preload="auto" data-start="${r3(start)}" data-duration="${r3(dur)}" data-media-start="${r3(media)}" data-track-index="${track++}" src="${esc(src)}"${extra}></video>`

  const base = alpha ? '' : layers.map((l) => {
    if (l.kind === 'bg') return `<div class="lyr" id="${l.id}"></div>`
    if (l.kind === 'image') return `<div class="lyr" id="${l.id}"><div class="mv"><img class="m cover" src="${esc(l.src)}" alt=""></div><div class="shade"></div></div>`
    const fit = fitFor(format, l.kind, props.landscape)
    const span = Math.min(l.span, D - l.start)
    const under = fit === 'contain' ? `<div class="under">${video(`${l.id}u`, l.blur || l.src, l.start, span, l.media, l.blur ? ' data-soft' : ' data-hard')}</div>` : ''
    return `<div class="lyr" id="${l.id}">${under}<div class="mv ${fit}${l.kind === 'main' && !props.landscape ? ' face' : ''}">${video(`${l.id}v`, l.src, l.start, span, l.media)}</div>${l.kind === 'main' ? '' : '<div class="shade"></div>'}</div>`
  }).join('\n')

  const memes = (props.plan.memes || []).map((m, i) => {
    const meme = props.memes?.[m.id]
    if (!meme) return ''
    const dur = Math.max(8 / 30, Math.min(m.dur, D - m.start))
    const inner = meme.kind === 'video' ? video(`M${i}v`, meme.src, m.start, dur, 0) : `<img class="m" src="${esc(meme.src)}" alt="">`
    return `<div class="meme ${meme.kind}" id="M${i}">${inner}</div>`
  }).join('\n')

  // Звук: голос за клипами, озвучка, музыка (повтор — отдельными кусками) и дорожка эффектов
  const audio = []
  const sound = (id, src, start, dur, media, volume) => {
    const len = Math.min(dur, D - start)
    if (!src || len <= 0.02 || !(volume > 0)) return
    audio.push(`<audio id="${id}" preload="auto" data-start="${r3(start)}" data-duration="${r3(len)}" data-media-start="${r3(media)}" data-volume="${r3(volume)}" data-track-index="${track++}" src="${esc(src)}"></audio>`)
  }
  ;(props.voiceClips || []).forEach((v, i) => sound(`voice${i}`, v.src, v.start, v.dur, v.srcIn, v.volume ?? 1))
  if (props.voiceover) sound('voiceover', props.voiceover.src, 0, props.voiceover.dur || D, 0, props.voiceover.volume ?? 1)
  if (props.music) {
    const m = props.music
    const end = Math.min(D, m.start + m.dur)
    const one = m.loop && m.srcLen > 1 ? m.srcLen : Infinity
    let at = m.start
    for (let i = 0; at < end - 0.05 && i < 200; i++) {
      const from = i ? 0 : m.srcIn % (one === Infinity ? 1e9 : one)
      const len = Math.min(one - from, end - at)
      sound(`music${i}`, m.src, at, len, from, m.volume)
      at += len
    }
  }
  if (props.sfxSrc) sound('sfx', props.sfxSrc, 0, D, 0, 1)

  const faces = [
    ...BASE_FONTS.map((x) => fontFace(x.family, { src: `data:font/woff2;base64,${x.data}`, weight: x.weight, style: x.style, range: x.range })),
    ...['hook', 'sub'].flatMap((id) => (props.fontFaces?.[id] || []).map((x) => fontFace(`Farm_${id}`, { src: esc(x.src), weight: x.weight, style: x.style, range: x.unicodeRange }))),
    ...(props.fontSrc ? [fontFace('Farm_own', { src: esc(props.fontSrc), weight: '100 900', style: 'normal' })] : []),
  ].join('\n')

  const data = { ...runtimeProps(props), W, H, format, alpha, layers, fx, box: layoutFor(format, slides) }

  return `<!doctype html>
<html lang="uk">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=${width}, height=${height}">
<title>farm</title>
<style>
${faces}
*{box-sizing:border-box}
html,body{margin:0;width:${width}px;height:${height}px;overflow:hidden;background:${alpha ? 'transparent' : '#0a0a0a'}}
#farm{position:relative;width:${width}px;height:${height}px;overflow:hidden;background:${alpha ? 'transparent' : '#0a0a0a'}}
#stage{position:absolute;left:0;top:0;width:${W}px;height:${H}px;transform:scale(${width / W});transform-origin:0 0;overflow:hidden}
#base,#over,.lyr,.mv,.under,.shade,.full{position:absolute;left:0;top:0;width:100%;height:100%}
.lyr{overflow:hidden;background:#000;opacity:0}
.lyr .m{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover}
.mv.face .m{object-position:50% ${format === '9:16' ? 50 : 30}%}
.mv.face{transform-origin:50% 35%}
.mv.contain .m{object-fit:contain}
.mv.contain.face{transform-origin:50% 50%}
.under .m{transform:scale(1.2)}
.under [data-hard]{filter:blur(40px) brightness(.55)}
.shade{background:linear-gradient(180deg,rgba(0,0,0,.25) 0%,rgba(0,0,0,.15) 30%,rgba(0,0,0,.5) 55%,rgba(0,0,0,.25) 100%)}
.meme{position:absolute;display:flex;align-items:center;justify-content:center;opacity:0}
.meme .m{max-width:100%;max-height:100%;object-fit:contain}
.meme.image .m{border-radius:18px}
.w{display:inline-block;white-space:pre}
</style>
${engineSrc ? `<script src="${esc(engineSrc)}"></script>` : ''}
</head>
<body>
<div id="farm" data-composition-id="farm" data-start="0" data-duration="${D}" data-width="${width}" data-height="${height}">
<div id="stage">
<div id="base">
${base}
</div>
<div id="over"></div>
<div id="memes">${alpha || memes ? memes : ''}</div>
<div id="top"></div>
</div>
${alpha ? '' : audio.join('\n')}
</div>
<script type="application/json" id="farm-props">${json(data)}</script>
<script>${String(runtime || '').replace(/<\/script/gi, '<\\/script')}</script>
</body>
</html>`
}

/** Часть свойств, которую рисует runtime: тексты, стиль, накладки */
export function runtimeProps(p) {
  return {
    mode: p.mode, durationSec: r3(p.durationSec), plan: p.plan, landscape: p.landscape, voiceoverCaptions: p.voiceoverCaptions || [],
    captionColor: p.captionColor, emoji: p.emoji, rollerSrc: p.rollerSrc || null, watermark: p.watermark, watermarkText: p.watermarkText, style: p.style || null,
    fonts: { own: !!p.fontSrc, hook: !!p.fontFaces?.hook?.length, sub: !!p.fontFaces?.sub?.length }, logoSrc: p.logoSrc || null,
    memeKinds: Object.fromEntries(Object.entries(p.memes || {}).map(([id, m]) => [id, { kind: m.kind, seed: m.seed ?? id.length }])),
  }
}
