// ============================================================================
// Сборка готового файла движком HyperFrames. Всё на этом компьютере: страница ролика
// (engine/compose.js) снимается по кадрам локальным браузером, FFmpeg собирает видео и звук.
// Облака, аккаунтов и внешних адресов здесь нет: странице закрыта сеть, файлы лежат рядом с ней.
// ============================================================================

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { buildHtml, outputSize } from '../engine/compose.js'
import { ensureChrome } from './chrome.mjs'
import { ffmpeg } from './media.mjs'

const ENGINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'engine')
const runtime = () => fs.readFileSync(path.join(ENGINE, 'runtime.js'), 'utf8')

/** Скрипт движка для превью в студии (при сборке движок добавляет его сам) */
export const engineScript = () => path.join(path.dirname(createRequire(import.meta.url).resolve('@hyperframes/producer')), 'hyperframe.runtime.iife.js')

let producer = null
async function loadProducer() {
  if (!producer) {
    // Движок ищет FFmpeg по своим переменным: направляем на встроенный
    const env = process.env
    if (env.FFMPEG_PATH) env.HYPERFRAMES_FFMPEG_PATH ||= env.FFMPEG_PATH
    if (env.FFPROBE_PATH) env.HYPERFRAMES_FFPROBE_PATH ||= env.FFPROBE_PATH
    producer = import('@hyperframes/producer')
  }
  return producer
}

/** Сколько кадров снимать одновременно: памяти по 1,5 ГБ на браузер, половина ядер, не больше 6 */
export function workerCount() {
  const byCpu = Math.floor(os.cpus().length / 2)
  const byRam = Math.floor(os.totalmem() / 1024 ** 3 / 2.5)
  return Math.max(1, Math.min(6, byCpu, byRam))
}

/** Файл рядом со страницей: жёсткая ссылка без копирования, а на другом диске — копия */
function place(src, dst) {
  try { fs.linkSync(src, dst) } catch { fs.copyFileSync(src, dst) }
}

/**
 * Папка одной сборки: index.html и assets/. urls собирает файлы по мере того,
 * как свойства ролика просят их адреса.
 */
export function createStage(dir) {
  fs.rmSync(dir, { recursive: true, force: true })
  fs.mkdirSync(path.join(dir, 'assets'), { recursive: true })
  const seen = new Map()
  // Кадры исходников: один раз на все форматы этой сборки, после неё удаляются
  const frames = `${dir}-frames`
  fs.rmSync(frames, { recursive: true, force: true })
  return {
    dir,
    frames,
    /** Абсолютный путь файла → адрес внутри страницы */
    asset(file) {
      if (!seen.has(file)) {
        const name = `${seen.size}${path.extname(file).toLowerCase()}`
        place(file, path.join(dir, 'assets', name))
        seen.set(file, `assets/${name}`)
      }
      return seen.get(file)
    },
    /** Готовые данные (например, дорожка звуков) → адрес внутри страницы */
    data(name, buffer) {
      fs.writeFileSync(path.join(dir, 'assets', name), buffer)
      return `assets/${name}`
    },
    remove() { for (const d of [dir, frames]) fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) },
  }
}

// Чёткость: чем выше размер, тем мягче можно сжимать без видимой потери
const CRF = { draft: 27, '540p': 20, '1080p': 16, '2k': 17 }

/**
 * Один файл: props → видео. opts: format, quality, fps, alpha ('mov'|'webm'|null), draft, signal, onProgress(0…1)
 */
export async function renderFile(DATA, stage, props, output, { format = '9:16', quality = '1080p', fps = 30, alpha = null, draft = false, signal, onProgress, workers } = {}) {
  const chromePath = await ensureChrome(DATA)
  const { createRenderJob, executeRenderJob, resolveConfig } = await loadProducer()
  fs.writeFileSync(path.join(stage.dir, 'index.html'), buildHtml(props, { format, quality, alpha: !!alpha, runtime: runtime() }))
  const count = workers || workerCount()
  const job = createRenderJob({
    fps, quality: draft ? 'draft' : 'high', format: alpha || 'mp4', workers: count, entryFile: 'index.html', hdrMode: 'force-sdr',
    ...(alpha ? {} : { crf: draft ? CRF.draft : CRF[quality] }),
    logger: quiet,
    producerConfig: resolveConfig({ chromePath, concurrency: count, extractCacheDir: stage.frames, ...(draft ? {} : { jpegQuality: 100 }) }),
  })
  await executeRenderJob(job, stage.dir, output, (j) => onProgress?.(Math.min(1, (j.progress || 0) / 100)), signal)
  return { output, ...outputSize(format, quality) }
}

const debug = !!process.env.FARM_DEBUG
const quiet = {
  error: (...a) => console.error('[render]', ...a), warn: (...a) => { if (debug) console.warn('[render]', ...a) },
  info: (...a) => { if (debug) console.log('[render]', ...a) }, debug() {}, isLevelEnabled: () => debug,
}

/** GIF-превью: первые секунды ролика, маленький размер, своя палитра */
export async function makeGif(video, output, { seconds = 6, width = 360 } = {}) {
  await ffmpeg(['-t', String(seconds), '-i', video, '-vf', `fps=12,scale=${width}:-2:flags=lanczos,split[a][b];[a]palettegen=max_colors=160:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4`, '-loop', '0', output])
}
