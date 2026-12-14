// ============================================================================
// Стиль ролика: шрифты (бесплатные Google Fonts с кириллицей и латиницей),
// цвета, как выделять акцентное слово и подложка под субтитры.
// Общий для редактора (превью) и сборки на компьютере. Хранится в project.style.
// ============================================================================

/** Шрифты: id — имя на Google Fonts без пробелов; w — начертание; i — курсив; g — группа в списке */
export const FONTS = [
  { id: 'Unbounded', name: 'Unbounded', w: 700, g: 'display' },
  { id: 'RussoOne', name: 'Russo One', w: 400, g: 'display' },
  { id: 'Oswald', name: 'Oswald', w: 600, g: 'display' },
  { id: 'PlayfairDisplay', name: 'Playfair Display', w: 700, i: true, g: 'display' },
  { id: 'Exo2', name: 'Exo 2', w: 800, g: 'display' },
  { id: 'DelaGothicOne', name: 'Dela Gothic One', w: 400, g: 'display' },
  { id: 'Tektur', name: 'Tektur', w: 700, g: 'display' },
  { id: 'YesevaOne', name: 'Yeseva One', w: 400, g: 'display' },
  { id: 'MontserratAlternates', name: 'Montserrat Alternates', w: 800, g: 'display' },
  { id: 'Philosopher', name: 'Philosopher', w: 700, g: 'display' },
  { id: 'Comfortaa', name: 'Comfortaa', w: 700, g: 'display' },
  { id: 'Lora', name: 'Lora', w: 700, i: true, g: 'display' },
  { id: 'Caveat', name: 'Caveat', w: 700, g: 'hand' },
  { id: 'Pacifico', name: 'Pacifico', w: 400, g: 'hand' },
  { id: 'Lobster', name: 'Lobster', w: 400, g: 'hand' },
  { id: 'AmaticSC', name: 'Amatic SC', w: 700, g: 'hand' },
  { id: 'BadScript', name: 'Bad Script', w: 400, g: 'hand' },
  { id: 'Neucha', name: 'Neucha', w: 400, g: 'hand' },
  { id: 'Montserrat', name: 'Montserrat', w: 700, g: 'text' },
  { id: 'Rubik', name: 'Rubik', w: 700, g: 'text' },
  { id: 'GolosText', name: 'Golos Text', w: 600, g: 'text' },
  { id: 'Nunito', name: 'Nunito', w: 800, g: 'text' },
  { id: 'Manrope', name: 'Manrope', w: 700, g: 'text' },
  { id: 'Inter', name: 'Inter', w: 700, g: 'text' },
  { id: 'Onest', name: 'Onest', w: 700, g: 'text' },
  { id: 'Geologica', name: 'Geologica', w: 700, g: 'text' },
  { id: 'Raleway', name: 'Raleway', w: 700, g: 'text' },
  { id: 'Jost', name: 'Jost', w: 600, g: 'text' },
  { id: 'Commissioner', name: 'Commissioner', w: 700, g: 'text' },
  { id: 'PTSans', name: 'PT Sans', w: 700, g: 'text' },
  { id: 'Ubuntu', name: 'Ubuntu', w: 700, g: 'text' },
  { id: 'FiraSansCondensed', name: 'Fira Sans Condensed', w: 700, g: 'text' },
  { id: 'RobotoSlab', name: 'Roboto Slab', w: 700, g: 'text' },
  { id: 'Merriweather', name: 'Merriweather', w: 700, g: 'text' },
]
export const FONT = Object.fromEntries(FONTS.map((f) => [f.id, f]))

export const ACCENT_MODES = ['color', 'marker', 'glow', 'bigger']
export const BACKINGS = ['shadow', 'plate', 'outline', 'none']
export const TEXT_SWATCHES = ['#FFFFFF', '#111111', '#FBE7A1', '#FFD400']
export const ACCENT_SWATCHES = ['#FBE7A1', '#FFD400', '#00E5FF', '#FF3DF2', '#3EE6A8', '#FF7A59']

/**
 * Готовые стили. classic — исходный вид фермы (свои смешанные шрифты хука, цвет текста по кадру).
 * text: null — цвет текста подбирается по яркости кадра.
 */
export const PRESETS = {
  classic: { hookFont: null, subFont: null, text: null, accent: '#FBE7A1', accentMode: 'color', backing: 'shadow' },
  neon: { hookFont: 'RussoOne', subFont: 'Exo2', text: '#FFFFFF', accent: '#00E5FF', accentMode: 'glow', backing: 'none' },
  plate: { hookFont: 'Caveat', subFont: 'Rubik', text: '#111111', accent: '#FFD400', accentMode: 'marker', backing: 'plate' },
  minimal: { hookFont: 'Inter', subFont: 'Inter', text: '#FFFFFF', accent: '#FFFFFF', accentMode: 'bigger', backing: 'shadow' },
  magazine: { hookFont: 'PlayfairDisplay', subFont: 'Manrope', text: '#FFFFFF', accent: '#FF7A59', accentMode: 'color', backing: 'shadow' },
  handwritten: { hookFont: 'Caveat', subFont: 'Comfortaa', text: '#FFFFFF', accent: '#FBE7A1', accentMode: 'color', backing: 'outline' },
}
export const PRESET_IDS = Object.keys(PRESETS)
/** В демо — три готовых стиля без своих настроек */
export const DEMO_PRESETS = ['classic', 'neon', 'plate']

const HEX = /^#[0-9a-f]{6}$/i

/** Тариф по лимитам проекта, если текущий неизвестен */
export const tierOf = (limits) => (!limits || limits.watermark ? 'demo' : limits.fonts ? 'pro' : 'premium')

// --- Движение и накладки -------------------------------------------------------------
// classic / auto — исходный вид фермы; с ними старые проекты собираются как раньше.

/** Анимация слов в субтитрах: караоке, поп-ап, друкарка, подпрыгивание, кольцо слов вокруг головы */
export const CAP_ANIMS = ['classic', 'karaoke', 'pop', 'type', 'bounce', 'orbit']
/** Хук: исходный, большой заголовок, кинетический текст, наклейки */
export const HOOK_ANIMS = ['classic', 'title', 'kinetic', 'sticker']
/** Переходы между кадрами: auto — резкий для видео и мягкий для экранов */
export const TRANSITIONS = ['auto', 'hard', 'zoom', 'wipe', 'whip', 'mix']
/** С какого тарифа открыта опция; чего нет в списке — доступно в демо */
export const OPTION_TIER = {
  capAnim: { type: 'premium', bounce: 'premium', orbit: 'premium' },
  hookAnim: { kinetic: 'premium' },
  transition: { wipe: 'premium', whip: 'premium' },
  overlay: { cta: 'premium', brand: 'pro' },
  format: { '16:9': 'premium' },
  quality: { '2k': 'pro' },
  fps: { 60: 'pro' },
  file: { alpha: 'pro' },
}
const RANK = { demo: 0, premium: 1, pro: 2 }
/** Открыта ли опция на тарифе: allowed('capAnim', 'orbit', 'demo') → false */
export const allowed = (group, value, tier) => (RANK[tier] ?? 0) >= RANK[OPTION_TIER[group]?.[value] || 'demo']

const pick = (group, list, value, tier) => (list.includes(value) && allowed(group, value, tier) ? value : list[0])
const line = (x, max) => String(x ?? '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)

/** Движение и накладки с учётом тарифа: закрытое заменяется исходным видом */
function resolveMotion(style, tier) {
  return {
    capAnim: pick('capAnim', CAP_ANIMS, style?.capAnim, tier),
    hookAnim: pick('hookAnim', HOOK_ANIMS, style?.hookAnim, tier),
    transition: pick('transition', TRANSITIONS, style?.transition, tier),
    progress: style?.progress === true,
    author: line(style?.author, 40),
    cta: allowed('overlay', 'cta', tier) ? line(style?.cta, 60) : '',
    brand: style?.brand === true && allowed('overlay', 'brand', tier),
  }
}

// --- Авто-стиль ------------------------------------------------------------------------
// Языковая модель выбирает стиль по теме и тексту в том же запросе, что и хук с акцентами.

/** Из чего модели можно выбирать на тарифе: закрытое ей даже не показываем */
export function autoMenu(tier) {
  const open = (group, list) => list.filter((v) => allowed(group, v, tier))
  return {
    preset: tier === 'premium' || tier === 'pro' ? PRESET_IDS : DEMO_PRESETS,
    capAnim: open('capAnim', CAP_ANIMS),
    hookAnim: open('hookAnim', HOOK_ANIMS),
    transition: open('transition', TRANSITIONS),
    accent: tier === 'premium' || tier === 'pro' ? ACCENT_SWATCHES : [],
    cta: allowed('overlay', 'cta', tier),
  }
}

/** Ответ модели → проверенный стиль: чужое и закрытое отбрасываем. Выбирать нечего — null */
export function autoStyle(ai, tier) {
  if (!ai || typeof ai !== 'object') return null
  const menu = autoMenu(tier)
  const out = {}
  for (const key of ['preset', 'capAnim', 'hookAnim', 'transition']) if (menu[key].includes(ai[key])) out[key] = ai[key]
  const accent = String(ai.accent || '').toUpperCase()
  if (menu.accent.includes(accent)) out.accent = accent
  if (typeof ai.progress === 'boolean') out.progress = ai.progress
  const cta = menu.cta ? line(String(ai.cta ?? '').replace(/[*«»"]/g, ''), 60) : ''
  if (cta) out.cta = cta
  return Object.keys(out).length ? out : null
}

/** Подобранный стиль поверх выбранного. keep — группы, которые человек выбрал сам: их не трогаем */
export function applyAuto(style, auto, keep = []) {
  const cur = style || {}
  if (!auto) return cur
  const next = { ...cur }
  if (auto.preset && !keep.includes('preset')) Object.assign(next, PRESETS[auto.preset], { preset: auto.preset })
  for (const key of ['capAnim', 'hookAnim', 'transition']) if (auto[key] && !keep.includes(key)) next[key] = auto[key]
  if (auto.accent && !keep.includes('preset')) next.accent = auto.accent
  if (auto.progress !== undefined && !keep.includes('progress')) next.progress = auto.progress
  if (auto.cta && !keep.includes('cta')) next.cta = auto.cta
  return next
}

// --- Готовый файл ---------------------------------------------------------------------

export const OUT_FORMATS = ['9:16', '4:5', '1:1', '16:9']
export const OUT_QUALITY = ['540p', '1080p', '2k']
export const OUT_FPS = [30, 60]
export const OUT_ALPHA = ['none', 'mov', 'webm']
export const DEFAULT_OUTPUT = { formats: ['9:16'], quality: '1080p', fps: 30, gif: false, alpha: 'none' }

/** Что собрать за один раз, с учётом тарифа. Хотя бы один формат остаётся всегда */
export function resolveOutput(output, tier) {
  const o = output && typeof output === 'object' ? output : {}
  const formats = OUT_FORMATS.filter((f) => Array.isArray(o.formats) && o.formats.includes(f) && allowed('format', f, tier))
  return {
    formats: formats.length ? formats : ['9:16'],
    quality: OUT_QUALITY.includes(o.quality) && allowed('quality', o.quality, tier) ? o.quality : '1080p',
    fps: Number(o.fps) === 60 && allowed('fps', 60, tier) ? 60 : 30,
    gif: o.gif === true,
    alpha: OUT_ALPHA.includes(o.alpha) && allowed('file', 'alpha', tier) ? o.alpha : 'none',
  }
}

/** Бренд-набор поверх стиля: свои цвета и шрифты важнее выбранных в ролике */
export function applyBrand(style, brand) {
  if (!style?.brand || !brand) return style
  return {
    ...style,
    accent: HEX.test(brand.accent || '') ? brand.accent : style.accent,
    text: HEX.test(brand.text || '') ? brand.text : style.text,
    hookFont: FONT[brand.hookFont] ? brand.hookFont : style.hookFont,
    subFont: FONT[brand.subFont] ? brand.subFont : style.subFont,
  }
}

/**
 * Стиль с учётом тарифа: в демо — только готовый стиль целиком; дальше — любые шрифты из списка,
 * цвета, акценты и подложки; свой шрифт из папки fonts — только Pro.
 */
export function resolveStyle(style, tier) {
  const preset = PRESETS[style?.preset] ? style.preset : 'classic'
  const motion = resolveMotion(style, tier)
  const base = { preset, ...PRESETS[preset], ownFont: false, ...motion }
  if (!style || tier === 'demo' || !tier) return DEMO_PRESETS.includes(preset) ? base : { ...PRESETS.classic, preset: 'classic', ownFont: false, ...motion }
  return {
    preset,
    hookFont: style.hookFont === null ? null : FONT[style.hookFont] ? style.hookFont : base.hookFont,
    subFont: style.subFont === null ? null : FONT[style.subFont] ? style.subFont : base.subFont,
    text: style.text === null ? null : HEX.test(style.text || '') ? style.text : base.text,
    accent: HEX.test(style.accent || '') ? style.accent : base.accent,
    accentMode: ACCENT_MODES.includes(style.accentMode) ? style.accentMode : base.accentMode,
    backing: BACKINGS.includes(style.backing) ? style.backing : base.backing,
    ownFont: tier === 'pro' && style.ownFont === true,
    ...motion,
  }
}

/** Светлый ли цвет: для текста на маркере и цвета плашки */
export function isLight(hex) {
  const m = HEX.test(hex || '') ? hex : '#FFFFFF'
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(m.slice(i, i + 2), 16))
  return 0.299 * r + 0.587 * g + 0.114 * b > 150
}

/** Параметр family для css2 Google Fonts */
export const googleFamily = (f) => `${f.name.replace(/ /g, '+')}:${f.i ? `ital,wght@1,${f.w}` : `wght@${f.w}`}`
