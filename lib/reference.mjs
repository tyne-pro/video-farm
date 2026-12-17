// ============================================================================
// «Повторити за прикладом»: ролик-приклад по ссылке (или файлом) разбирается здесь, на компьютере.
// Скачиваем через yt-dlp (свободная программа, Unlicense) в папку программы, режем на планы по смене кадра,
// распознаём речь и считаем ритм. На сервер потом уходит только короткое текстовое описание структуры.
// ============================================================================

import fs from 'node:fs'
import path from 'node:path'
import { download } from './download.mjs'
import { ffmpeg, normalizeVoice, probe, run, speechSegments } from './media.mjs'
import { transcribeWords } from './transcribe.mjs'

const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg'
const MAX_SEC = 180          // разбираем первые 3 минуты
const STALE_MS = 10 * 24 * 3600 * 1000 // площадки меняются часто: yt-dlp обновляем раз в 10 дней

/** Площадки, ссылки которых принимаем */
export const REF_HOSTS = ['instagram.com', 'tiktok.com', 'youtube.com', 'youtu.be', 'x.com', 'twitter.com', 'threads.net', 'threads.com']

export function refUrlOk(raw) {
  try {
    const u = new URL(String(raw).trim())
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null
    const host = u.hostname.replace(/^(www|m|vm|vt|mobile)\./, '')
    return REF_HOSTS.some((h) => host === h || host.endsWith(`.${h}`)) ? u.toString() : null
  } catch { return null }
}

function asset() {
  if (process.platform === 'darwin') return 'yt-dlp_macos'
  if (process.platform === 'win32') return 'yt-dlp.exe'
  return process.arch === 'arm64' ? 'yt-dlp_linux_aarch64' : 'yt-dlp_linux'
}

export const ytdlpFile = (cacheDir) => path.join(cacheDir, 'bin', process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp')

/** yt-dlp в папке программы: качаем при первом разборе ссылки, потом обновляем раз в 10 дней */
export async function ensureYtDlp(cacheDir, onProgress) {
  const file = ytdlpFile(cacheDir)
  const have = fs.existsSync(file)
  if (have && Date.now() - fs.statSync(file).mtimeMs < STALE_MS) return file
  const tmp = `${file}.new`
  try {
    fs.rmSync(tmp, { force: true })
    await download(`https://github.com/yt-dlp/yt-dlp/releases/latest/download/${asset()}`, tmp, { onProgress })
    if (process.platform !== 'win32') fs.chmodSync(tmp, 0o755)
    fs.renameSync(tmp, file)
  } catch (e) {
    fs.rmSync(tmp, { force: true })
    if (!have) throw e
    fs.utimesSync(file, new Date(), new Date()) // старый работает — попробуем обновиться позже
  }
  return file
}

/** Скачать ролик по ссылке в dir/ref.mp4 */
export async function fetchReference({ url, dir, cacheDir, onProgress }) {
  const bin = await ensureYtDlp(cacheDir)
  fs.mkdirSync(dir, { recursive: true })
  const args = [
    '--no-playlist', '--no-warnings', '--no-part', '--newline', '--no-mtime',
    '-f', 'bv*[height<=1280]+ba/b[height<=1280]/bv*+ba/b', '--merge-output-format', 'mp4', '--max-filesize', '400M',
    '-o', path.join(dir, 'ref.%(ext)s'),
  ]
  if (path.isAbsolute(FFMPEG)) args.push('--ffmpeg-location', FFMPEG)
  args.push(url)
  await run(bin, args, { onStderr: () => {}, cwd: dir }).catch(async (e) => {
    // Сообщение yt-dlp о входе/приватности — понятная причина для пользователя
    const msg = String(e.message || '')
    const code = /\blog ?in\b|sign in|private video|private account|cookies|confirm your age|age-restricted/i.test(msg) ? 'private' : /unsupported url|unable to extract/i.test(msg) ? 'unsupported' : 'download'
    throw Object.assign(new Error(code), { code })
  })
  onProgress?.(1)
  const file = fs.readdirSync(dir).filter((f) => /^ref\.(mp4|mkv|webm|mov)$/i.test(f)).map((f) => path.join(dir, f))[0]
  if (!file) throw Object.assign(new Error('download'), { code: 'download' })
  return file
}

/**
 * Фото-пост или карусель по ссылке: yt-dlp отдаёт описание поста (без видео тоже), из него берём
 * самые крупные картинки каждого слайда и качаем в dir/img-N. До 20 штук.
 */
export async function fetchImages({ url, dir, cacheDir }) {
  const bin = await ensureYtDlp(cacheDir)
  fs.mkdirSync(dir, { recursive: true })
  const { stdout } = await run(bin, ['-J', '--ignore-no-formats-error', '--no-warnings', url], { cwd: dir }).catch((e) => {
    const msg = String(e.message || '')
    const code = /\blog ?in\b|sign in|private|cookies|confirm your age|age-restricted/i.test(msg) ? 'private' : /unsupported url|unable to extract/i.test(msg) ? 'unsupported' : 'download'
    throw Object.assign(new Error(code), { code })
  })
  let info
  try { info = JSON.parse(stdout.toString('utf8')) } catch { throw Object.assign(new Error('download'), { code: 'download' }) }
  const entries = Array.isArray(info?.entries) && info.entries.length ? info.entries : [info]
  const pics = []
  for (const e of entries) {
    if (!e) continue
    const direct = /^(jpe?g|png|webp|heic)$/i.test(String(e.ext || '')) && e.url
    const best = (Array.isArray(e.thumbnails) ? e.thumbnails : [])
      .filter((t) => t?.url)
      .sort((a, b) => ((b.width || 0) * (b.height || 0) - (a.width || 0) * (a.height || 0)) || ((b.preference || 0) - (a.preference || 0)))[0]
    const link = direct || best?.url || e.thumbnail
    if (link && !pics.includes(link)) pics.push(link)
    if (pics.length >= 20) break
  }
  if (!pics.length) throw Object.assign(new Error('noimages'), { code: 'noimages' })
  const files = []
  for (const [i, link] of pics.entries()) {
    const file = path.join(dir, `img-${String(i + 1).padStart(2, '0')}.jpg`)
    try { await download(link, file, { tries: 2 }); files.push(file) } catch { /* одна картинка не скачалась — остальные годятся */ }
  }
  if (!files.length) throw Object.assign(new Error('download'), { code: 'download' })
  return { files, caption: String(info?.description || info?.title || '').slice(0, 600) }
}

/** Моменты смены плана (сек) по резкой смене картинки */
async function sceneCuts(file, duration) {
  const { stderr } = await ffmpeg(['-t', String(Math.min(duration, MAX_SEC)), '-i', file, '-an', '-vf', "scale=240:-2,select='gt(scene,0.3)',showinfo", '-f', 'null', '-'])
  const cuts = []
  for (const m of stderr.matchAll(/pts_time:([\d.]+)/g)) {
    const t = Number(m[1])
    if (t > 0.3 && t < duration - 0.3 && (!cuts.length || t - cuts[cuts.length - 1] > 0.35)) cuts.push(Math.round(t * 100) / 100)
  }
  return cuts
}

/** Кадры-миниатюры по середине планов (для полосы в кабинете) */
async function thumbs(file, shots, dir) {
  const pick = shots.length <= 14 ? shots : Array.from({ length: 14 }, (_, i) => shots[Math.floor((i * shots.length) / 14)])
  const out = []
  for (let i = 0; i < pick.length; i++) {
    const s = pick[i]
    const name = `thumb-${i}.jpg`
    try {
      await ffmpeg(['-ss', String((s.start + s.end) / 2), '-i', file, '-frames:v', '1', '-vf', 'scale=-2:160', '-q:v', '5', path.join(dir, name)])
      out.push({ start: s.start, file: name })
    } catch { /* без миниатюры */ }
  }
  return out
}

const round = (x) => Math.round(x * 10) / 10

/**
 * Разбор: длительность, планы, хук (первые секунды), темп речи и сам текст.
 * Возвращает объект для кабинета и короткое описание для языковой модели.
 */
export async function analyzeReference({ file, dir, cacheDir, onStep }) {
  const src = await probe(file)
  if (!src.width || !src.duration) throw Object.assign(new Error('notVideo'), { code: 'notVideo' })
  const duration = Math.min(src.duration, MAX_SEC)
  onStep?.('cuts', 0)
  const cuts = await sceneCuts(file, duration)
  const edges = [0, ...cuts, duration]
  const shots = edges.slice(0, -1).map((a, i) => ({ start: a, end: edges[i + 1] })).filter((s) => s.end - s.start > 0.05)
  onStep?.('thumbs', 0)
  const pics = await thumbs(file, shots, dir)

  let words = []
  let speechShare = 0
  if (src.hasAudio) {
    onStep?.('speech', 0)
    const wav = path.join(dir, 'voice.wav')
    await ffmpeg(['-t', String(duration), '-i', file, '-vn', '-ac', '1', '-ar', '48000', path.join(dir, 'audio.wav')])
    await normalizeVoice(path.join(dir, 'audio.wav'), wav)
    const segs = await speechSegments(wav, duration)
    speechShare = segs.reduce((s, [a, b]) => s + b - a, 0) / duration
    if (speechShare > 0.15) {
      words = await transcribeWords({ audioFile: wav, workDir: dir, cacheDir, model: 'medium', language: 'auto', onProgress: (p) => onStep?.('speech', p) })
    }
    fs.rmSync(path.join(dir, 'audio.wav'), { force: true })
    fs.rmSync(wav, { force: true })
  }

  const lens = shots.map((s) => s.end - s.start)
  const avgShot = lens.reduce((a, b) => a + b, 0) / Math.max(1, lens.length)
  // Хук: первый план, но не короче 1,5 и не длиннее 4 секунд
  const hookEnd = Math.max(1.5, Math.min(4, shots[0]?.end || 3))
  const hookText = words.filter((w) => w.start < hookEnd).map((w) => w.text).join(' ').slice(0, 200)
  const spoken = words.length ? words[words.length - 1].end - words[0].start : 0
  const wps = spoken > 1 ? words.length / spoken : 0
  const text = words.map((w) => w.text).join(' ').replace(/\s+/g, ' ').trim()

  const analysis = {
    duration: round(duration),
    full: round(src.duration),
    vertical: src.height > src.width,
    shots: shots.length,
    avgShot: round(avgShot),
    shortest: round(Math.min(...lens)),
    longest: round(Math.max(...lens)),
    rhythm: lens.map(round),
    hookEnd: round(hookEnd),
    hookText,
    speech: round(speechShare),
    wps: round(wps),
    words: words.length,
    text: text.slice(0, 2400),
    thumbs: pics,
  }
  fs.writeFileSync(path.join(dir, 'analysis.json'), JSON.stringify(analysis))
  return analysis
}

/** Короткое описание структуры для языковой модели: что сохранить и как устроен пример */
export function referenceBrief(a, keep = []) {
  const k = new Set(keep)
  const lines = [
    `Reference clip: ${a.duration}s, ${a.vertical ? 'vertical' : 'horizontal'}, ${a.shots} shots, average shot ${a.avgShot}s (shortest ${a.shortest}s, longest ${a.longest}s).`,
    a.speech > 0.15 ? `Voice: speech ${Math.round(a.speech * 100)}% of the time, about ${a.wps} words per second.` : 'Voice: almost no speech (music or ambient only).',
  ]
  if (k.has('hook') && a.hookText) lines.push(`Hook (first ${a.hookEnd}s), what is said: "${a.hookText}". Reuse the hook MECHANISM (question, bold claim, promise, conflict), never its words.`)
  else if (k.has('hook')) lines.push(`Hook: the first ${a.hookEnd}s are one shot. Make the hook as fast.`)
  if (a.text) lines.push(`Transcript (structure only, do not copy wording): ${a.text.slice(0, 1600)}`)
  const wants = []
  if (k.has('rhythm')) wants.push(`cut rhythm (a new screen about every ${a.avgShot}s)`)
  if (k.has('text')) wants.push(a.wps > 2.6 ? 'fast captions in short chunks' : 'calm captions')
  if (k.has('transitions')) wants.push(a.avgShot < 1.6 ? 'hard, fast transitions' : 'smooth transitions')
  if (k.has('duration')) wants.push(`about ${Math.round(a.duration)}s total`)
  if (wants.length) lines.push(`Keep from the reference: ${wants.join('; ')}.`)
  lines.push('Follow the same order of beats (hook → build-up → payoff → call to action) but on the author\'s topic. Never copy names, brands, facts or sentences from the reference.')
  return lines.join('\n').slice(0, 3200)
}
