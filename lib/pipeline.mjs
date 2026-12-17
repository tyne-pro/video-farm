// ============================================================================
// Один ролик, три режима:
//   cut    — порізати готове відео: паузи, субтитри, хук, зуми, стікери
//   clips  — зібрати з кліпів і картинок: екрани з текстом, стікери
//   script — згенерувати за інструкцією: тема → текст по екранах, матеріали автора або фон
// Перед роликом программа спрашивает кабинет: ключ и лимит тарифа. Весь монтаж — здесь.
// ============================================================================

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { probe, normalizeVoice, speechSegments, cutAudio, cutVideo, regionBrightness, ensureSfx, ensureDefaultMusic, snapSegments, ffmpeg } from './media.mjs'
import { createStage, renderFile, makeGif } from './render.mjs'
import { mixSfx } from './sfx.mjs'
import { transcribeWords } from './transcribe.mjs'
import { loadMemes } from './memes.mjs'
import { buildPlan, buildSlidesPlan, sanitize, MEME_DENSITY } from './plan.mjs'
import { portalRun, portalStock, PortalError } from './portal.mjs'
import { downloadStock } from './stock.mjs'
import { t } from './i18n.mjs'
import { createProject, storeProject, loadProject, projectDir, ensureProxies, ensureBlur, ensureSharp } from './projects.mjs'
import { projectToProps, parseSfx } from '../engine/project.js'
import { fitFor, outputSize } from '../engine/compose.js'
import { resolveStyle, resolveOutput, applyBrand, tierOf } from '../engine/style.js'
import { fontFaces } from './gfonts.mjs'
import { outDir, freeSpace, humanSize, NEED_BYTES, readBrand } from './desk.mjs'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
// Writable data (cache, work files, finished clips, own music, fonts and stickers). The desktop app runs the code from its
// read-only bundle and points FARM_DATA at the TyneFarm folder; the script install keeps everything in one folder.
export const DATA = process.env.FARM_DATA ? path.resolve(process.env.FARM_DATA) : ROOT
export const CACHE = path.join(DATA, '.cache')
/** Папка готовых роликов (меняется в настройках программы) */
export const OUT_DIR = path.join(DATA, 'Готово')

/** Перед работой: хватит ли места на диске. Нет — понятная ошибка вместо падения посреди рендера */
export function checkDisk(lang) {
  const { free } = freeSpace(DATA)
  if (free != null && free < NEED_BYTES) throw new Error(t(lang, 'disk', { free: humanSize(free, lang), need: humanSize(NEED_BYTES, lang) }))
}

// Экран начинается чуть раньше (плавный переход), материал берём с запасом
const XFADE_SEC = 0.3
const IMAGE = /\.(jpe?g|png|webp|gif|heic|bmp)$/i

// Доли общего прогресса по шагам
const STEPS = [['check', 0.02], ['prepare', 0.2], ['speech', 0.25], ['text', 0.08], ['stickers', 0.03], ['render', 0.42]]

function progressTracker(job) {
  const base = {}
  let acc = 0
  for (const [k, w] of STEPS) { base[k] = [acc, w]; acc += w }
  return (step, frac = 0) => {
    const [b, w] = base[step]
    job.step = step
    job.progress = Math.min(0.999, b + w * Math.max(0, Math.min(1, frac)))
  }
}

/**
 * Длительности экранов по примеру: планы короче 1,4 с склеиваем (текст должен успеть прочитаться),
 * не больше 20 экранов, общая длина как у примера (если её сохраняем) и не больше тарифа.
 * Без «ритма» и «длительности» — null: работает обычная раскладка.
 */
export function referenceScreens(ref, maxSec) {
  if (!ref || !(ref.keep?.includes('rhythm') || ref.keep?.includes('duration'))) return null
  const target = Math.min(maxSec || 60, ref.keep.includes('duration') ? ref.duration : Math.min(ref.duration, 45))
  let durs = []
  if (ref.keep.includes('rhythm') && ref.rhythm?.length) {
    let acc = 0
    for (const d of ref.rhythm) { acc += d; if (acc >= 1.4) { durs.push(acc); acc = 0 } }
    if (acc) { if (durs.length) durs[durs.length - 1] += acc; else durs.push(acc) }
  } else {
    const n = Math.max(4, Math.round(target / 3))
    durs = Array(n).fill(target / n)
  }
  while (durs.length > 20) { const i = durs.indexOf(Math.min(...durs.slice(0, -1))); durs.splice(i, 2, durs[i] + durs[i + 1]) }
  const sum = durs.reduce((a, b) => a + b, 0)
  const k = sum > target ? target / sum : 1
  const out = durs.map((d) => Math.round(Math.max(1.2, d * k) * 100) / 100)
  return out.length >= 2 ? out : null
}

function safeName(title) {
  return sanitize(title).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'video'
}

const firstFile = (dir, re) => {
  if (!fs.existsSync(dir)) return null
  const list = fs.readdirSync(dir).filter((n) => re.test(n))
  return list.length ? path.join(dir, list[Math.floor(Math.random() * list.length)]) : null
}

/** Отрезок видео как экран без звука (кадр заполняет экран) */
async function screenClip(input, start, dur, output, [w, h] = [1080, 1920]) {
  await ffmpeg([
    '-ss', start.toFixed(3), '-t', dur.toFixed(3), '-i', input, '-an',
    '-vf', `fps=30,scale=${w}:${h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${w}:${h},format=yuv420p`,
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-g', '30', output,
  ])
}

/** Картинка в JPEG до 2160 px по высоте: HEIC и прочие форматы, которые браузер рендера не покажет */
async function screenImage(input, output) {
  await ffmpeg(['-i', input, '-frames:v', '1', '-vf', "scale='min(2160,iw)':-2:flags=lanczos", '-q:v', '2', output])
}

/** Отмена задачи: проверяется между шагами и в рендере */
export class Cancelled extends Error {}
const checkCancel = (job) => { if (job.cancelled) throw new Cancelled('cancelled') }

/**
 * job: { id, dir, files: { video?, items: [] }, options, log(), say(key, vars) }
 * options: { mode, lang, k, title, hook, notes, emoji, stickerPacks, adultMemes, memeDensity, memeMood, zooms, draft }
 */
export async function runPipeline(job) {
  const { dir, files, options } = job
  const say = job.say
  const step = progressTracker(job)
  const mode = options.mode

  // 1. Место на диске, ключ и лимит тарифа
  step('check')
  checkDisk(options.lang)
  say('check')
  let run
  try {
    run = await portalRun(options.k, mode, 0)
  } catch (e) {
    throw new Error(t(options.lang, e instanceof PortalError ? e.code : 'offline'))
  }
  job.run = run
  say('tier', { tier: run.tier, left: run.left })
  const limits = run.limits
  job.tier = run.tier
  // Исходники режем сразу под размер готового файла: 2K не растягивается из 1080p
  const { width: shortSide } = outputSize('9:16', resolveOutput(options.output, run.tier).quality)
  const longSide = Math.round(shortSide * 16 / 9)
  const screen = [shortSide, longSide]

  const ownStickers = limits.ownStickers
  // «Без стікерів»: у ролик не йде жоден стікер — порожній каталог мемів → план не додає жодного
  const stickersOff = options.stickers === false
  const memeOpts = { packs: ownStickers ? options.stickerPacks : [], adult: ownStickers && options.adultMemes, k: options.k, localDir: ownStickers ? path.join(DATA, 'stickers') : null }

  let plan
  let durationSec
  if (mode === 'cut') {
    if (!files.video) throw new Error(t(options.lang, 'needVideo'))
    step('prepare')
    say('prepare')
    let src
    try { src = await probe(files.video) } catch { throw new Error(t(options.lang, 'notVideo')) }
    if (!src.width || !src.height || !src.duration) throw new Error(t(options.lang, 'notVideo'))
    let segs = [[0, src.duration]]
    if (src.hasAudio) {
      const voiceFull = path.join(dir, 'voice-full.wav')
      await normalizeVoice(files.video, voiceFull)
      segs = await speechSegments(voiceFull, src.duration)
      const cut = segs.reduce((s, [a, b]) => s + (b - a), 0)
      say('cuts', { from: src.duration.toFixed(1), to: cut.toFixed(1) })
      // Ограничение тарифа по длине: отрезаем хвост
      let acc = 0
      const kept = []
      for (const [a, b] of segs) {
        if (acc >= limits.maxSec) break
        const take = Math.min(b - a, limits.maxSec - acc)
        kept.push([a, a + take]); acc += take
      }
      if (acc < cut - 0.5) say('trimmed', { sec: limits.maxSec })
      segs = snapSegments(kept)
      await cutAudio(voiceFull, segs, path.join(dir, 'voice.wav'), dir)
      fs.rmSync(voiceFull, { force: true })
    } else if (src.duration > limits.maxSec) {
      segs = [[0, limits.maxSec]]
      say('trimmed', { sec: limits.maxSec })
    }
    const wide = src.width > src.height
    durationSec = segs.reduce((s, [a, b]) => s + (b - a), 0)
    await cutVideo(files.video, segs, path.join(dir, 'video.mp4'), dir, {
      maxW: wide ? longSide : shortSide, maxH: wide ? shortSide : longSide, totalDuration: src.duration, onProgress: (p) => step('prepare', p),
    })
    job.landscape = src.width > src.height * 1.05
    // Где вырезаны паузы (для переходов) и из чего резали (для 2K и 60 кадров после правок)
    job.cuts = segs.slice(0, -1).reduce((list, [a, b]) => [...list, (list.at(-1) || 0) + b - a], []).map((x) => Math.round(x * 1000) / 1000)
    job.source = { segs, width: src.width, height: src.height, duration: src.duration }

    checkCancel(job)
    let words = []
    if (src.hasAudio) {
      step('speech')
      if (!fs.existsSync(path.join(CACHE, '.prepared-medium')) && !fs.existsSync(path.join(CACHE, 'whisper'))) say('firstRun')
      say('speech')
      words = await transcribeWords({
        audioFile: path.join(dir, 'voice.wav'), workDir: dir, cacheDir: CACHE, model: 'medium', language: 'auto',
        onProgress: (p) => step('speech', p), log: () => {},
      })
      say('words', { n: words.length })
    } else {
      say('noSpeech')
    }
    fs.writeFileSync(path.join(dir, 'words.json'), JSON.stringify(words))

    checkCancel(job)
    step('stickers')
    const memes = stickersOff ? [] : await loadMemes(CACHE, null, memeOpts)
    step('text')
    plan = await buildPlan({
      k: options.k, runId: run.runId, lang: options.lang, title: options.title, hook: options.hook, notes: options.notes,
      words, memes: memes.map((m) => ({ id: m.id, label: m.label })), duration: durationSec,
      memeDensity: options.memeDensity, memeMood: options.memeMood, zooms: options.zooms !== false, reference: options.reference,
      onText: () => say('text'), log: () => say('textRules'),
    })
  } else {
    const items = files.items || []
    if (mode === 'clips' && !items.length) throw new Error(t(options.lang, 'needItems'))
    if (mode === 'script' && !sanitize(options.title)) throw new Error(t(options.lang, 'needTopic'))
    step('prepare')
    say('prepare')
    // Материалы: кліп — 2–4 с (ритм коротких видео), картинка — 3 с. Битый файл пропускаем.
    const media = []
    for (let i = 0; i < items.length; i++) {
      checkCancel(job)
      const file = items[i]
      try {
        if (IMAGE.test(file)) {
          const out = path.join(dir, `screen-${i}.jpg`)
          await screenImage(file, out)
          media.push({ kind: 'image', file: out, dur: 3 })
        } else {
          const p = await probe(file)
          if (!p.width || !p.duration) throw new Error('not a video')
          const dur = Math.max(2, Math.min(4, p.duration))
          const out = path.join(dir, `screen-${i}.mp4`)
          await screenClip(file, Math.max(0, Math.min(p.duration - dur, p.duration * 0.15)), dur, out, screen)
          media.push({ kind: 'video', file: out, dur })
        }
      } catch {
        say('skipped', { name: job.names?.[file] || String(i + 1) })
      }
      step('prepare', (i + 1) / items.length)
    }
    if (mode === 'clips' && !media.length) throw new Error(t(options.lang, 'needItems'))
    // Экранов: в «з кліпів» — по материалам; в «за інструкцією» — 6–10. Своих материалов мало —
    // между ними живые фоны под тему, чтобы не повторять одно и то же и не было пустого экрана.
    // «Повторити за прикладом»: число экранов и их длительности берём из ритма примера
    const refDurs = referenceScreens(options.reference, limits.maxSec)
    const count = refDurs ? (mode === 'clips' ? Math.max(media.length, Math.min(20, refDurs.length)) : refDurs.length)
      : mode === 'script' ? Math.max(6, Math.min(10, media.length || 8)) : Math.min(20, media.length)
    const screens = Array.from({ length: count }, (_, i) => {
      let m = null
      if (i < media.length) m = media[i]
      else if (media.length && i % 2 === 1) m = media[i % media.length]
      const dur = refDurs ? (m?.kind === 'video' ? Math.min(m.dur, refDurs[i % refDurs.length]) : refDurs[i % refDurs.length]) : m ? m.dur : 3
      return { dur, media: m ? { kind: m.kind, file: m.file } : null }
    })
    checkCancel(job)
    step('stickers')
    const memes = stickersOff ? [] : await loadMemes(CACHE, null, memeOpts)
    step('text')
    plan = await buildSlidesPlan({
      k: options.k, runId: run.runId, lang: options.lang, mode, title: options.title, hook: options.hook, notes: options.notes,
      screens, memes: memes.map((m) => ({ id: m.id, label: m.label })), maxSec: limits.maxSec, memeMood: options.memeMood,
      reference: options.reference, fixedDur: !!refDurs,
      onText: () => say('text'), log: () => say('textRules'),
    })
    durationSec = plan.duration
    // Экраны без своих материалов: бесплатные стоковые клипы по теме, если они есть; иначе живой фон
    const empty = plan.screens.filter((sc) => !sc.media)
    if (empty.length) {
      checkCancel(job)
      say('stock')
      const queries = plan.stockQueries?.length ? plan.stockQueries : [sanitize(options.title).slice(0, 40)]
      const { clips = [] } = await portalStock(options.k, run.runId, queries, Math.min(12, empty.length))
      const got = clips.length ? await downloadStock(clips, path.join(CACHE, 'stock')) : []
      job.credits = []
      for (let i = 0; i < empty.length && got.length; i++) {
        const c = got[i % got.length]
        const sc = empty[i]
        const out = path.join(dir, `stock-${i}.mp4`)
        try {
          const len = Math.max(0, (c.duration || sc.dur + 1) - sc.dur - 0.2)
          await screenClip(c.file, Math.min(len, 1 + (i % 3)), sc.dur + XFADE_SEC, out, screen)
          sc.media = { kind: 'video', file: out }
          if (!job.credits.some((x) => x.page === c.page)) job.credits.push({ source: c.source, author: c.author, page: c.page, thumb: c.thumb })
        } catch { /* остаётся живой фон */ }
      }
      say(job.credits.length ? 'stockDone' : 'stockNone', { n: job.credits.length })
    }
  }
  checkCancel(job)
  plan.limits = limits
  plan.landscape = !!job.landscape
  plan.duration = durationSec
  if (job.cuts?.length) plan.cuts = job.cuts
  fs.writeFileSync(path.join(dir, 'plan.json'), JSON.stringify(plan, null, 1))
  // Цвет субтитров по яркости кадра и музыка (Pro) — один раз, дальше это часть проекта
  let captionColor = '#FFFFFF'
  if (plan.mode === 'cut' && !plan.landscape) {
    const b = await regionBrightness(path.join(dir, 'video.mp4'), durationSec, { x: 0.1, y: 0.6, w: 0.8, h: 0.17 })
    if (b > 0.68) captionColor = '#111111'
  }
  const musicFile = limits.music ? (firstFile(path.join(DATA, 'music'), /\.(mp3|m4a|wav|aac|ogg)$/i) || await ensureDefaultMusic(path.join(CACHE, 'music'))) : null
  const project = await createProject(DATA, job, plan, { captionColor, musicFile })
  job.projectId = project.id
  const out = await renderProject(job, project, { step, draft: false })
  // Лёгкие копии для редактора готовим после ролика, не задерживая его
  ensureProxies(DATA, project).catch((e) => console.error(e))
  return out
}

const FORMAT_TAG = { '9:16': '', '4:5': ' 4x5', '1:1': ' 1x1', '16:9': ' 16x9' }

/** Имя, которого ещё нет: готовый ролик никогда не перезаписываем */
function freeName(dir, base, ext) {
  let out = path.join(dir, base + ext)
  for (let n = 2; fs.existsSync(out); n++) out = path.join(dir, `${base} (${n})${ext}`)
  return out
}

/**
 * Сборка ролика из проекта (первый раз, после правок в редакторе и в кабинете).
 * За один раз — все выбранные форматы, затем прозрачные накладки и GIF, если их просили.
 */
export async function renderProject(job, project, { step, draft = false, tier }) {
  const say = job.say
  const dir = projectDir(DATA, project.id)
  const limits = project.limits || { watermark: true, music: false, fonts: false, ownStickers: false }
  step = step || progressTracker(job)
  step('render')
  checkDisk(job.options?.lang || project.lang)
  say('montage')
  const plan = tier || job.tier || job.run?.tier || tierOf(limits)
  const want = resolveOutput(project.output, plan)
  const target = draft ? { formats: want.formats.slice(0, 1), quality: '540p', fps: 30, gif: false, alpha: 'none' } : want
  const memes = await loadMemes(CACHE, null, {
    only: new Set(project.plan.memes.map((m) => m.id)), packs: limits.ownStickers ? project.stickers?.packs : [], adult: limits.ownStickers && project.stickers?.adult,
    k: job.options?.k, localDir: limits.ownStickers ? path.join(DATA, 'stickers') : null,
  })
  const sfxDir = path.join(CACHE, 'sfx')
  await ensureSfx(sfxDir)
  // Стиль по текущему тарифу; шрифты Google — из кэша на компьютере. Свой шрифт из папки fonts — Pro
  // (у роликов без стиля — как раньше: свой шрифт, если он есть и тариф позволяет)
  const brand = readBrand(DATA)
  const style = applyBrand(resolveStyle(project.style, plan), brand)
  const stage = createStage(path.join(dir, '.build'))
  const abort = new AbortController()
  job.cancelRender = () => abort.abort()
  const doneDir = outDir(DATA)
  fs.mkdirSync(doneDir, { recursive: true })
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')
  const base = `${safeName(project.title || 'tyne')} ${stamp}`
  const made = []
  // Файл собираем рядом с проектом и переносим в «Готово» целиком: оборванная сборка не оставит битый ролик
  const finish = (tmp, out, info) => { moveFile(tmp, out); made.push({ file: path.basename(out), path: out, ...info }) }
  try {
    const facesOf = async (id) => (id ? (await fontFaces(CACHE, id).catch(() => [])).map((f) => ({ src: stage.asset(f.file), weight: f.weight, style: f.style, unicodeRange: f.unicodeRange })) : null)
    const fontFile = limits.fonts && (project.style ? style.ownFont : true) ? firstFile(path.join(DATA, 'fonts'), /\.(ttf|otf|woff2?)$/i) : null
    const rollerFile = ['roller.png', 'roller.webp'].map((n) => path.join(DATA, 'assets', n)).find((p) => fs.existsSync(p))
    // Порезанное видео под 2K и 60 кадров и размытый фон готовим до сборки
    const mains = [...new Set(project.clips.filter((c) => c.kind === 'main' && c.src).map((c) => c.src))]
    const sharp = draft ? {} : await ensureSharp(DATA, project, target)
    const soft = {}
    if (target.formats.some((f) => fitFor(f, 'main', project.landscape) === 'contain')) for (const src of mains) soft[src] = await ensureBlur(DATA, project, src).catch(() => null)
    const props = projectToProps(project, {
      url: (src) => stage.asset(sharp[src] || path.join(dir, src)),
      blur: (src) => (soft[src] ? stage.asset(soft[src]) : null),
      memes: Object.fromEntries(memes.map((m) => [m.id, { kind: m.kind, src: stage.asset(m.file) }])),
      sfxUrl: (query) => { const { events, durationSec } = parseSfx(new URLSearchParams(query)); return stage.data('sfx.wav', mixSfx(sfxDir, events, durationSec)) },
      rollerSrc: rollerFile ? stage.asset(rollerFile) : null,
      fontSrc: fontFile ? stage.asset(fontFile) : null,
      logoSrc: style.brand && brand.logoFile ? stage.asset(brand.logoFile) : null,
      fontFaces: { hook: await facesOf(style.hookFont), sub: await facesOf(style.subFont) },
      watermarkText: limits.watermark ? t(project.lang, 'watermark') : null,
      style,
    })
    const jobs = [...target.formats.map((format) => ({ format })), ...(target.alpha !== 'none' ? [{ format: target.formats[0], alpha: target.alpha }] : [])]
    for (const [i, one] of jobs.entries()) {
      checkCancel(job)
      const ext = one.alpha ? `.${one.alpha}` : '.mp4'
      const tmp = path.join(dir, `.render-${i}${ext}`)
      fs.rmSync(tmp, { force: true })
      say(draft ? 'draft' : one.alpha ? 'renderAlpha' : 'render', { format: one.format, n: i + 1, all: jobs.length })
      await renderFile(DATA, stage, props, tmp, {
        format: one.format, quality: target.quality, fps: target.fps, alpha: one.alpha, draft, signal: abort.signal,
        onProgress: (p) => step('render', (i + p) / jobs.length),
      })
      const name = `${base}${FORMAT_TAG[one.format]}${one.alpha ? ` ${t(project.lang, 'alphaTag')}` : ''}`
      finish(tmp, draft ? freeName(dir, `draft-${stamp}`, ext) : freeName(doneDir, name, ext), { kind: one.alpha ? 'alpha' : 'video', format: one.format, quality: target.quality, fps: target.fps })
      if (i === 0 && target.gif) {
        const gif = path.join(dir, '.render.gif')
        await makeGif(made[0].path, gif)
        finish(gif, freeName(doneDir, base, '.gif'), { kind: 'gif', format: one.format })
      }
    }
  } catch (e) {
    if (job.cancelled || abort.signal.aborted) throw new Cancelled('cancelled')
    throw e
  } finally {
    job.cancelRender = null
    stage.remove()
  }
  const main = made.find((m) => m.kind === 'video')
  job.result = main.path
  job.results = made
  job.isDraft = draft
  if (!draft) {
    // Пока шла сборка, редактор мог сохранить новые правки: дописываем только готовые файлы к свежей версии.
    // Основной ролик — последним: по нему список роликов показывает превью
    const fresh = loadProject(DATA, project.id) || project
    const at = Date.now()
    const own = doneDir !== path.join(DATA, 'Готово') ? { dir: doneDir } : {}
    fresh.outputs = [...(fresh.outputs || []), ...[...made.filter((m) => m !== main), main].map(({ path: _, ...m }) => ({ ...m, at, ...own }))]
    storeProject(DATA, fresh)
    project.outputs = fresh.outputs
  }
  say(draft ? 'draftDone' : 'done', { file: made.filter((m) => m.kind !== 'gif').map((m) => m.file).join(', ') })
  if (job.run?.tier === 'demo' && job.run.left === 0) say('limitLeft')
  return job.result
}

function moveFile(src, dst) {
  try { fs.renameSync(src, dst) } catch (e) {
    if (e.code !== 'EXDEV') throw e
    fs.copyFileSync(src, dst)
    fs.rmSync(src, { force: true })
  }
}

export { MEME_DENSITY }
