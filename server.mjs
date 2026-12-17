// ============================================================================
// Локальный генератор фермы роликів: http://127.0.0.1:4747
// Принимает видео, кліпи или картинки, монтирует на этом компьютере и отдаёт MP4.
// Страница кабинета cp.tyne.pro/tools/farm ходит сюда (CORS + Private Network);
// окно программы читает /api/status. Видео никуда не отправляются.
// ============================================================================

import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawn } from 'node:child_process'
import { runPipeline, renderProject, ROOT, DATA, CACHE, Cancelled } from './lib/pipeline.mjs'
import { totalDuration, parseSfx } from './engine/project.js'
import { FONT, resolveOutput } from './engine/style.js'
import { createSetup } from './lib/setup.mjs'
import { engineScript } from './lib/render.mjs'
import { mixSfx } from './lib/sfx.mjs'
import { ensureSfx, ffmpeg } from './lib/media.mjs'
import { fontFaces } from './lib/gfonts.mjs'
import { readSettings, writeSettings, readBrand, outDir, addEvent, listEvents, diskUsage, clearCache, supportReport, techLog, systemChecks, humanSize, freeSpace, NEED_BYTES } from './lib/desk.mjs'
import { loadProject, storeProject, findOutput, listProjects, trashItem, restoreItem, purgeTrash, reveal, applyEditorChanges, ensureProxies, mediaInfo, projectDir, projectPaths } from './lib/projects.mjs'
import { generateVoiceover, synthesize, VOICES, DEMO_VOICE, voiceById, voiceDownloaded, customVoices, ttsReady } from './lib/tts.mjs'
import { applyEdits } from './lib/plan.mjs'
import { loadMemes } from './lib/memes.mjs'
import { PORTAL, savedKey, portalMe, portalRefund } from './lib/portal.mjs'
import { t } from './lib/i18n.mjs'
import { analyzeReference, fetchImages, fetchReference, referenceBrief, refUrlOk } from './lib/reference.mjs'

const PORT = Number(process.env.FARM_PORT || 4747)
const HOST = '127.0.0.1'
const VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version
const WORK = path.join(DATA, 'work')
const MODES = new Set(['cut', 'clips', 'script'])
const LANGS = new Set(['uk', 'ru', 'en'])
const MAX_ITEMS = 20

// Исходники и промежуточные файлы живут не дольше суток после последней правки; ролики остаются в «Готово»
const KEEP_MS = 24 * 60 * 60 * 1000
function cleanWork() {
  try {
    for (const name of fs.readdirSync(WORK)) {
      const dir = path.join(WORK, name)
      const st = fs.statSync(dir)
      if (st.isDirectory() && Date.now() - st.mtimeMs > KEEP_MS) fs.rmSync(dir, { recursive: true, force: true })
    }
  } catch { /* папки ещё нет */ }
}
fs.mkdirSync(WORK, { recursive: true })
cleanWork()
purgeTrash(DATA)
setInterval(() => { cleanWork(); purgeTrash(DATA) }, 60 * 60 * 1000).unref()
const STUDIO = path.join(ROOT, 'studio', 'dist')
const SFX_DIR = path.join(CACHE, 'sfx')
const setup = createSetup({ DATA, CACHE, ROOT })

// Окно программы (tauri://localhost) тоже ходит сюда за очередью, событиями и местом на диске
const ALLOWED_ORIGINS = new Set([PORTAL, 'https://cp.tyne.pro', 'http://localhost:3000', 'http://localhost:3313', `http://${HOST}:${PORT}`, `http://localhost:${PORT}`, 'tauri://localhost', 'http://tauri.localhost'])
const originOk = (o) => ALLOWED_ORIGINS.has(o) || (!!process.env.FARM_TEST && /^http:\/\/127\.0\.0\.1:\d+$/.test(o))

// --- Задачи ------------------------------------------------------------------

const jobs = new Map()
const queue = []
let running = false
// Пауза очереди: текущий ролик доделывается, следующие ждут
let paused = !!readSettings(DATA).paused
const appLog = []
let meCache = null
const stampNow = () => new Date().toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })
const note = (line) => { line = `${stampNow()} ${line}`; appLog.push(line); if (appLog.length > 200) appLog.shift(); console.log(line) }

/** Сколько осталось: по скорости с начала работы (после 5 % — раньше оценка случайная) */
function etaOf(j) {
  if (j.state !== 'running' || !j.startedAt || j.progress < 0.05) return null
  const spent = (Date.now() - j.startedAt) / 1000
  return Math.max(1, Math.round(spent * (1 - j.progress) / j.progress))
}

function publicJob(j) {
  return {
    eta: etaOf(j), startedAt: j.startedAt || null,
    id: j.id, state: j.state, step: j.step, progress: j.progress, error: j.error, code: j.code || null,
    title: j.options?.title, mode: j.options?.mode, createdAt: j.createdAt, credits: j.credits || [],
    tier: j.run?.tier || null, left: j.run?.left ?? null,
    log: j.logs.slice(-40), result: j.result ? path.basename(j.result) : null,
    // Все файлы этой сборки: форматы, прозрачные накладки, GIF
    results: (j.results || []).map(({ file, kind, format }) => ({ file, kind, format })), draft: !!j.isDraft,
    hasPlan: !!j.projectId || fs.existsSync(path.join(j.dir, 'plan.json')),
    projectId: j.projectId || null,
    uploaded: (j.files.video ? 1 : 0) + j.files.items.length,
  }
}

function newJob(fixedId) {
  const id = fixedId || crypto.randomBytes(6).toString('hex')
  const dir = path.join(WORK, id)
  fs.mkdirSync(dir, { recursive: true })
  const job = {
    id, dir, files: { items: [] }, options: null, state: 'uploading', step: null, progress: 0,
    createdAt: Date.now(), logs: [], result: null, error: null,
    log(msg) {
      job.logs.push(`${stampNow()} ${msg}`)
      note(`${job.options?.title ? `«${job.options.title.slice(0, 40)}» ` : ''}${msg}`)
    },
    say(key, vars) { job.log(t(job.options?.lang, key, vars)) },
  }
  jobs.set(id, job)
  return job
}

function assetUrl(abs) {
  const rel = path.relative(DATA, abs).split(path.sep).map(encodeURIComponent).join('/')
  return `http://${HOST}:${PORT}/root/${rel}`
}

async function pump() {
  if (running || paused) return
  const job = queue.shift()
  if (!job) return
  running = true
  job.state = 'running'
  job.startedAt = Date.now()
  job.progress = 0
  try {
    // Программа ещё докачивает нужное после установки: ролик ждёт своей очереди, а не падает
    if (setup.running) { job.say('firstRun'); await setup.wait() }
    if (job.cancelled) throw new Cancelled('cancelled')
    if (job.rerender) { job.say('rerender'); await renderProject(job, job.rerender, { draft: job.rerenderDraft }) }
    else await runPipeline(job)
    job.state = 'done'
    job.progress = 1
    if (!job.isDraft) addEvent(DATA, { kind: 'clip', key: 'evDone', vars: { title: job.options?.title || '' }, projectId: job.projectId || null, file: job.result ? path.basename(job.result) : null })
  } catch (e) {
    job.state = 'error'
    // Технические подробности — только в файл ошибок; пользователю — понятная фраза
    const known = ['auth', 'limit', 'busy', 'offline', 'needVideo', 'needItems', 'needTopic', 'notVideo'].find((c) => e.message === t(job.options?.lang, c))
      || (e.message.startsWith(t(job.options?.lang, 'disk', { free: '', need: '' }).slice(0, 12)) ? 'disk' : null)
    job.code = e instanceof Cancelled ? 'cancelled' : known || 'error'
    job.error = e instanceof Cancelled ? t(job.options?.lang, 'cancelled') : known ? e.message : t(job.options?.lang, 'failed')
    job.log(job.error)
    if (!known && !(e instanceof Cancelled)) console.error(e)
    addEvent(DATA, e instanceof Cancelled
      ? { kind: 'system', key: 'evCancelled', vars: { title: job.options?.title || '' }, projectId: job.projectId || null }
      : { kind: 'error', key: 'evFailed', vars: { title: job.options?.title || '', reason: job.code === 'error' ? 'failed' : job.code, ...(job.code === 'disk' ? { free: freeSpace(DATA).free, need: NEED_BYTES } : {}) }, details: job.code === 'disk' ? 'detDisk' : 'detFailed', projectId: job.projectId || null })
    // Сорвавшийся ролик возвращаем в лимит (кроме ошибок самого ключа и лимита)
    if (job.run?.runId && !job.rerender) { await portalRefund(job.options?.k, job.run.runId); job.run.left += 1; meCache = null }
  } finally {
    job.rerender = null
    meCache = null
    running = false
    pump()
  }
}

// --- HTTP ----------------------------------------------------------------------

function cors(req, res) {
  const origin = req.headers.origin
  if (origin && originOk(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Vary', 'Origin')
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
    if (req.headers['access-control-request-private-network']) res.setHeader('Access-Control-Allow-Private-Network', 'true')
  }
  return !origin || originOk(origin)
}

function json(res, code, data) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(data))
}

async function readJson(req) {
  let body = ''
  for await (const chunk of req) {
    body += chunk
    if (body.length > 5_000_000) throw new Error('too big')
  }
  return body ? JSON.parse(body) : {}
}

const MIME = {
  '.mp4': 'video/mp4', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif', '.webm': 'video/webm', '.json': 'application/json',
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff': 'font/woff', '.woff2': 'font/woff2',
}

function sendFile(req, res, file, { download, cache } = {}) {
  if (!fs.existsSync(file)) return json(res, 404, { error: 'no file' })
  const stat = fs.statSync(file)
  const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream'
  const headers = { 'Content-Type': type, 'Accept-Ranges': 'bytes', ...(cache ? { 'Cache-Control': cache } : {}) }
  if (download) headers['Content-Disposition'] = `attachment; filename*=UTF-8''${encodeURIComponent(path.basename(file))}`
  const range = req.headers.range?.match(/bytes=(\d*)-(\d*)/)
  if (range) {
    const start = range[1] ? Number(range[1]) : stat.size - Number(range[2])
    const end = range[1] && range[2] ? Math.min(Number(range[2]), stat.size - 1) : stat.size - 1
    res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${stat.size}`, 'Content-Length': end - start + 1 })
    fs.createReadStream(file, { start, end }).pipe(res)
  } else {
    res.writeHead(200, { ...headers, 'Content-Length': stat.size })
    fs.createReadStream(file).pipe(res)
  }
}

/** Буфер с поддержкой Range: без неё звук в плеере не перематывается */
function sendBuffer(req, res, buf, type) {
  const m = req.headers.range?.match(/bytes=(\d+)-(\d*)/)
  const start = m ? Number(m[1]) : 0, end = m && m[2] ? Math.min(Number(m[2]), buf.length - 1) : buf.length - 1
  res.writeHead(m ? 206 : 200, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Length': Math.max(0, end - start + 1), ...(m ? { 'Content-Range': `bytes ${start}-${end}/${buf.length}` } : {}) })
  res.end(buf.subarray(start, end + 1))
}
let lastSfx = { key: null, buf: null }
function sfxTrack(key, events, durationSec) {
  if (lastSfx.key !== key) lastSfx = { key, buf: mixSfx(SFX_DIR, events, durationSec) }
  return lastSfx.buf
}

function queueProjectRender(job, project, draft) {
  fs.writeFileSync(path.join(projectDir(DATA, project.id), 'project.json'), JSON.stringify(project, null, 1))
  job.rerenderDraft = draft
  job.rerender = project
  job.state = 'queued'
  job.error = null
  job.code = null
  job.progress = 0
  queue.push(job)
  pump()
}

/** Тариф по ключу программы (с кэшем), чтобы закрыть финал из редактора в демо */
async function currentMe() {
  // Локальная проверка без кабинета: FARM_TEST=1 FARM_TEST_TIER=pro|premium|demo
  if (process.env.FARM_TEST && process.env.FARM_TEST_TIER) return { tier: process.env.FARM_TEST_TIER }
  const key = savedKey()
  if (!meCache || meCache.key !== key || Date.now() - meCache.at > 60_000) meCache = { key, at: Date.now(), me: await portalMe(key) }
  return meCache.me
}

// --- Проекты: список «Мої ролики» и редактор ----------------------------------------
async function projectsApi(req, res, url, parts) {
  const { OUT_DIR } = projectPaths(DATA)
  if (req.method === 'GET' && parts.length === 2) {
    const me = await currentMe()
    const busy = new Map([...jobs.values()].filter((j) => j.projectId && ['queued', 'running'].includes(j.state)).map((j) => [j.projectId, j.id]))
    const items = listProjects(DATA).map((p) => ({
      ...p,
      job: p.id ? busy.get(p.id) || null : null,
      thumb: p.id && p.thumb ? (mediaInfo(DATA, loadProject(DATA, p.id), assetUrl)[p.thumb]?.preview || null) : null,
      video: p.outputs?.length ? `http://${HOST}:${PORT}/api/projects/file/download?name=${encodeURIComponent(p.outputs.at(-1).file)}&inline=1` : null,
    }))
    return json(res, 200, { items, tier: me?.tier || null, version: VERSION })
  }
  // Готовый ролик по имени файла из «Готово»: скачать, открыть, показать в папке, удалить
  if (parts[2] === 'file') {
    const name = path.basename(url.searchParams.get('name') || '')
    const file = name ? findOutput(DATA, name) : null
    if (!file) return json(res, 404, { error: 'no file' })
    if (req.method === 'GET' && parts[3] === 'download') return sendFile(req, res, file, { download: url.searchParams.get('inline') !== '1' })
    if (req.method === 'POST' && parts[3] === 'reveal') { await reveal(file); return json(res, 200, { ok: true }) }
    if (req.method === 'DELETE') return json(res, 200, { ok: true, undo: trashItem(DATA, { file: name }) })
    return json(res, 404, { error: 'not found' })
  }
  if (req.method === 'POST' && parts[2] === 'restore') {
    const body = await readJson(req)
    restoreItem(DATA, String(body.undo || ''))
    return json(res, 200, { ok: true })
  }
  let project
  try { project = loadProject(DATA, parts[2]) } catch { project = null }
  if (!project) return json(res, 404, { error: 'no project' })
  const dir = projectDir(DATA, project.id)

  if (req.method === 'GET' && parts.length === 3) {
    await ensureProxies(DATA, project).catch((e) => console.error(e))
    const me = await currentMe()
    const ownFont = fs.existsSync(path.join(DATA, 'fonts')) && fs.readdirSync(path.join(DATA, 'fonts')).some((n) => /\.(ttf|otf|woff2?)$/i.test(n))
    return json(res, 200, { project, ownFont, media: mediaInfo(DATA, project, assetUrl), tier: me?.tier || null, brand: brandInfo() })
  }
  // Автосохранение монтажа
  if (req.method === 'PUT' && parts.length === 3) {
    const saved = applyEditorChanges(DATA, project, await readJson(req))
    return json(res, 200, { ok: true, updatedAt: saved.updatedAt, clips: saved.clips })
  }
  if (req.method === 'DELETE' && parts.length === 3) return json(res, 200, { ok: true, undo: trashItem(DATA, { id: project.id }) })
  if (req.method === 'GET' && parts[3] === 'original') {
    if (!project.original) return json(res, 404, { error: 'no original' })
    return sendFile(req, res, path.join(dir, project.original), { download: true })
  }
  if (req.method === 'POST' && parts[3] === 'reveal') {
    const last = project.outputs?.at(-1)
    const lastFile = last ? (last.dir ? path.join(last.dir, last.file) : findOutput(DATA, last.file)) : null
    await reveal(lastFile && fs.existsSync(lastFile) ? lastFile : dir)
    return json(res, 200, { ok: true })
  }
  // Стікери проекта для превью в редакторе
  if (req.method === 'GET' && parts[3] === 'memes') {
    const own = project.limits?.ownStickers
    const memes = await loadMemes(path.join(DATA, '.cache'), null, { only: new Set(project.plan.memes.map((m) => m.id)), packs: own ? project.stickers?.packs : [], adult: own && project.stickers?.adult, k: savedKey(), localDir: own ? path.join(DATA, 'stickers') : null })
    return json(res, 200, Object.fromEntries(memes.map((m) => [m.id, { kind: m.kind, src: assetUrl(m.file) }])))
  }
  // Финальная сборка 1080p из редактора: Premium и Pro (в демо — только превью)
  if (req.method === 'POST' && parts[3] === 'render') {
    const body = await readJson(req)
    const me = await currentMe()
    if (!me) return json(res, 401, { error: 'auth' })
    if (me.tier === 'demo' && body.draft !== true) return json(res, 402, { error: 'locked' })
    const running = [...jobs.values()].find((j) => j.projectId === project.id && ['queued', 'running'].includes(j.state))
    if (running) return json(res, 200, publicJob(running))
    const job = jobs.get(project.id) || newJob(`r${crypto.randomBytes(5).toString('hex')}`)
    job.dir = dir
    job.projectId = project.id
    job.options = { lang: project.lang, title: project.title, k: savedKey(), mode: project.mode }
    job.tier = me.tier
    job.say('rerender')
    queueProjectRender(job, project, body.draft === true)
    return json(res, 200, publicJob(job))
  }
  return json(res, 404, { error: 'not found' })
}

// --- Окно программы: очередь, место, события, отчёт, настройки -----------------------------
const LANG = (url) => (LANGS.has(url.searchParams.get('lang')) ? url.searchParams.get('lang') : 'uk')
let systemCache = null

/** Бренд-набор для студии: настройки и адрес логотипа */
function brandInfo() {
  const { logoFile, ...b } = readBrand(DATA)
  return { ...b, logoSrc: logoFile ? `${assetUrl(logoFile)}?v=${Math.round(fs.statSync(logoFile).mtimeMs)}` : null }
}

/** Бренд-набор (Pro): цвета, шрифты, логотип */
async function brandApi(req, res, parts) {
  if (req.method === 'GET') return json(res, 200, brandInfo())
  const me = await currentMe()
  if (me?.tier !== 'pro') return json(res, 402, { error: 'locked' })
  const cur = readSettings(DATA).brand || {}
  if (req.method === 'PUT' && parts[2] === 'logo') {
    const raw = path.join(WORK, `logo-${crypto.randomBytes(4).toString('hex')}`)
    await new Promise((resolve, reject) => { const ws = fs.createWriteStream(raw); let n = 0; req.on('data', (c) => { n += c.length; if (n > 10_000_000) req.destroy(new Error('too big')) }); req.pipe(ws); ws.on('finish', resolve); ws.on('error', reject); req.on('error', reject) })
    fs.mkdirSync(path.join(DATA, 'assets'), { recursive: true })
    const out = path.join(DATA, 'assets', 'brand-logo.png')
    // Любую картинку приводим к PNG до 600 px с прозрачностью
    try { await ffmpeg(['-i', raw, '-frames:v', '1', '-vf', "scale='min(600,iw)':-2:flags=lanczos,format=rgba", `${out}.tmp.png`]); fs.renameSync(`${out}.tmp.png`, out) } catch { return json(res, 400, { error: 'image' }) } finally { fs.rmSync(raw, { force: true }) }
    writeSettings(DATA, { brand: { ...cur, logo: 'brand-logo.png' } })
    return json(res, 200, brandInfo())
  }
  if (req.method === 'PUT') {
    const b = await readJson(req)
    const hex = (x) => (/^#[0-9a-f]{6}$/i.test(x || '') ? x : null)
    writeSettings(DATA, { brand: { ...cur, accent: hex(b.accent), text: hex(b.text), hookFont: FONT[b.hookFont] ? b.hookFont : null, subFont: FONT[b.subFont] ? b.subFont : null, ...(b.logo === null ? { logo: null } : {}) } })
    return json(res, 200, brandInfo())
  }
  return json(res, 404, { error: 'not found' })
}

// --- Озвучка (TTS): голоса, превью, генерация ---------------------------------

const TTS_SAMPLE = {
  uk: 'Привіт! Це приклад озвучки для ферми роликів.',
  ru: 'Привет! Это пример озвучки для фермы роликов.',
  en: 'Hi! This is a voiceover sample for the video farm.',
}

/** Доступен ли голос на этом тарифе */
function voiceAllowed(tier, voice) {
  if (!voice) return false
  if (voice.startsWith('custom:')) return tier === 'pro' && customVoices(DATA).some((v) => v.id === voice)
  if (!voiceById(voice)) return false
  if (tier === 'demo') return voice === DEMO_VOICE
  return true // premium и pro — все встроенные
}

/** Текст из субтитров проекта (для textSource = subtitles) */
function subtitleText(project) {
  const caps = project.plan?.captions || []
  return caps.map((c) => (c.words || []).map((w) => w.text).join(' ')).join(' ').replace(/\s+/g, ' ').trim()
}

async function ttsApi(req, res, url, parts) {
  const me = await currentMe()
  const tier = me?.tier || 'demo'

  if (req.method === 'GET' && parts[1] === 'voices') {
    const built = VOICES.map((v) => ({ id: v.id, name: v.name, lang: v.lang, gender: v.gender, quality: v.quality, desc: v.desc, mb: v.mb, downloaded: voiceDownloaded(CACHE, v.id) }))
    let voices = built
    if (tier === 'demo') voices = built.filter((v) => v.id === DEMO_VOICE)
    else if (tier === 'pro') voices = [...built, ...customVoices(DATA).map((v) => ({ id: v.id, name: v.name, lang: 'custom', gender: '', quality: 'custom', desc: v.desc, mb: 0, downloaded: true }))]
    return json(res, 200, { voices, tier, ready: ttsReady(CACHE), demoVoice: DEMO_VOICE })
  }

  if (req.method === 'POST' && parts[1] === 'preview') {
    const body = await readJson(req)
    const voice = String(body?.voice || '')
    if (!voiceAllowed(tier, voice)) return json(res, 403, { error: 'voice_locked' })
    const info = voiceById(voice)
    const text = String(body?.text || '').trim().slice(0, 200) || TTS_SAMPLE[info?.lang] || TTS_SAMPLE.uk
    const dir = path.join(CACHE, 'tts')
    fs.mkdirSync(dir, { recursive: true })
    const out = path.join(dir, `preview-${voice.replace(/[^\w]/g, '_')}.wav`)
    try {
      await synthesize({ cacheDir: CACHE, dataDir: DATA, text, voice, speed: 1, pitch: 0, outWav: out, log: () => {} })
    } catch (e) {
      return json(res, 500, { error: 'synth', detail: String(e?.message || e).slice(0, 200) })
    }
    return json(res, 200, { src: assetUrl(out) })
  }

  if (req.method === 'POST' && parts[1] === 'generate') {
    const body = await readJson(req)
    let project
    try { project = loadProject(DATA, String(body?.projectId || '')) } catch { project = null }
    if (!project) return json(res, 404, { error: 'no_project' })
    const voice = String(body?.voice || '')
    if (!voiceAllowed(tier, voice)) return json(res, 403, { error: 'voice_locked' })
    let text = String(body?.text || '')
    if (body?.textSource === 'subtitles') text = subtitleText(project)
    text = text.replace(/\s+/g, ' ').trim().slice(0, 5000)
    if (!text) return json(res, 400, { error: 'empty_text' })
    const info = voiceById(voice)
    const lang = info?.lang && info.lang !== 'custom' ? info.lang : (LANGS.has(body?.lang) ? body.lang : 'uk')
    const dir = projectDir(DATA, project.id)
    const out = path.join(dir, 'voiceover.wav')
    const speed = Math.max(0.5, Math.min(2, Number(body?.speed) || 1))
    const pitch = Math.max(-6, Math.min(6, Number(body?.pitch) || 0))
    let result
    try {
      result = await generateVoiceover({
        cacheDir: CACHE, dataDir: DATA, workDir: dir, text, voice, lang, speed, pitch, outWav: out,
        autoSubtitles: body?.autoSubtitles !== false, log: () => {},
      })
    } catch (e) {
      return json(res, 500, { error: 'synth', detail: String(e?.message || e).slice(0, 300) })
    }
    project.voiceover = {
      enabled: true,
      textSource: body?.textSource === 'subtitles' ? 'subtitles' : 'manual',
      text, voice, lang, speed, pitch,
      volume: body?.volume == null ? 1 : Math.max(0, Math.min(1.5, Number(body.volume))),
      mode: body?.mode === 'overlay' ? 'overlay' : 'replace',
      autoSubtitles: body?.autoSubtitles !== false,
      wav: 'voiceover.wav', durationMs: result.durationMs, captions: result.captions,
    }
    storeProject(DATA, project)
    return json(res, 200, { voiceover: project.voiceover, src: assetUrl(out), durationMs: result.durationMs, captions: result.captions })
  }

  return json(res, 404, { error: 'not found' })
}

async function deskApi(req, res, url, parts) {
  const lang = LANG(url)
  // Текущий ролик, очередь, пауза — окно спрашивает раз в секунду
  if (parts[1] === 'queue' && req.method === 'GET') {
    const current = [...jobs.values()].find((j) => j.state === 'running')
    return json(res, 200, { paused, current: current ? publicJob(current) : null, queued: queue.map(publicJob), version: VERSION })
  }
  if (parts[1] === 'queue' && parts[2] === 'pause' && req.method === 'POST') {
    const body = await readJson(req)
    paused = body.paused !== false
    writeSettings(DATA, { paused })
    addEvent(DATA, { kind: 'system', key: paused ? 'evPaused' : 'evResumed' })
    if (!paused) pump()
    return json(res, 200, { paused })
  }
  if (parts[1] === 'system' && req.method === 'GET') {
    if (!systemCache || Date.now() - systemCache.at > 15_000 || url.searchParams.get('fresh')) {
      const me = await currentMe()
      const usage = diskUsage(DATA)
      systemCache = { at: Date.now(), usage, me }
    }
    const { usage, me } = systemCache
    const state = await setup.status({ fresh: !!url.searchParams.get('fresh') })
    const checks = systemChecks(DATA, { connected: !!me, online: me !== null || !savedKey(), setup: state })
    return json(res, 200, {
      disk: { ...usage, human: Object.fromEntries(Object.entries({ free: usage.free, total: usage.total, cleanable: usage.cleanable, ...usage.parts }).map(([k, v]) => [k, humanSize(v, lang)])) },
      checks, repairing: state.running, setup: state, me, settings: { ...readSettings(DATA), outDir: outDir(DATA), defaultOutDir: path.join(DATA, 'Готово') },
    })
  }
  if (parts[1] === 'events' && req.method === 'GET') {
    return json(res, 200, { events: listEvents(DATA, lang, { after: Number(url.searchParams.get('after')) || 0, kind: url.searchParams.get('kind') || undefined }) })
  }
  if (parts[1] === 'cache' && parts[2] === 'clear' && req.method === 'POST') {
    const busyDirs = [...jobs.values()].filter((j) => ['queued', 'running', 'uploading'].includes(j.state)).map((j) => j.dir)
    const r = clearCache(DATA, { busyDirs })
    systemCache = null
    addEvent(DATA, { kind: 'system', key: 'evCache', vars: { size: humanSize(r.freed ?? 0, lang) } })
    return json(res, 200, { freed: r.freed, human: humanSize(r.freed ?? 0, lang) })
  }
  if (parts[1] === 'report' && req.method === 'GET') {
    const me = await currentMe()
    const checks = systemChecks(DATA, { connected: !!me, online: me !== null || !savedKey(), setup: await setup.status({ fresh: true }) })
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' })
    return res.end(supportReport(DATA, { lang, version: VERSION, tier: me?.tier, checks }))
  }
  if (parts[1] === 'techlog' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' })
    return res.end(techLog(DATA, 300))
  }
  if (parts[1] === 'settings') {
    if (req.method === 'PUT') {
      const body = await readJson(req)
      const patch = {}
      if (typeof body.outDir === 'string') {
        const dir = body.outDir.trim()
        if (dir && !path.isAbsolute(dir)) return json(res, 400, { error: 'path' })
        if (dir) fs.mkdirSync(dir, { recursive: true })
        patch.outDir = dir || null
      }
      writeSettings(DATA, patch)
      systemCache = null
    }
    return json(res, 200, { ...readSettings(DATA), outDir: outDir(DATA), defaultOutDir: path.join(DATA, 'Готово') })
  }
  // «Перевірка системи»: прогресс подготовки; «Полагодити» перепроверяет всё и перекачивает только сломанное
  if (parts[1] === 'setup' && req.method === 'GET') return json(res, 200, await setup.status({ fresh: !!url.searchParams.get('fresh') }))
  if (parts[1] === 'repair' && req.method === 'POST') {
    const busy = [...jobs.values()].some((j) => j.state === 'running')
    if (busy && !setup.running) return json(res, 409, { error: 'busy' })
    setup.start({ repair: true, only: setup.parts.includes(url.searchParams.get('part')) ? url.searchParams.get('part') : null }).then(() => { systemCache = null })
    return json(res, 200, { repairing: true, setup: await setup.status() })
  }
  return json(res, 404, { error: 'not found' })
}


// --- «Повторити за прикладом»: разбор ролика-примера на этом компьютере ---------------------------
// POST /api/reference {url} или PUT /api/reference/upload?name= (файл) → { id }; GET /api/reference/:id — ход и итог.
const refs = new Map()
const KEEP = new Set(['hook', 'rhythm', 'text', 'transitions', 'duration'])

function publicRef(r) {
  const a = r.analysis && { ...r.analysis, thumbs: r.analysis.thumbs.map((x) => ({ start: x.start, url: assetUrl(path.join(r.dir, x.file)) })) }
  return { id: r.id, state: r.state, step: r.step, progress: r.progress, code: r.code || null, analysis: a || null }
}

function startRef({ url, file }) {
  const id = crypto.randomBytes(6).toString('hex')
  const dir = path.join(WORK, `ref-${id}`)
  fs.mkdirSync(dir, { recursive: true })
  const r = { id, dir, state: 'working', step: url ? 'download' : 'cuts', progress: 0, analysis: null, code: null, createdAt: Date.now() }
  refs.set(id, r)
  if (refs.size > 30) refs.delete(refs.keys().next().value)
  ;(async () => {
    try {
      const src = file || await fetchReference({ url, dir, cacheDir: CACHE, onProgress: (p) => { r.progress = p } })
      r.analysis = await analyzeReference({ file: src, dir, cacheDir: CACHE, onStep: (step, p) => { r.step = step; r.progress = p } })
      fs.rmSync(src, { force: true }) // сам пример больше не нужен: остаются миниатюры и описание
      r.state = 'done'
      note(`Приклад розібрано: ${r.analysis.shots} планів, ${r.analysis.duration} с`)
    } catch (e) {
      r.state = 'error'
      r.code = e?.code || 'analyze'
      note(`Приклад не розібрано: ${e?.message || e}`)
    }
  })()
  return r
}

async function referenceApi(req, res, url, parts) {
  if (req.method === 'POST' && parts.length === 2) {
    const body = await readJson(req)
    const link = refUrlOk(body?.url)
    if (!link) return json(res, 400, { error: 'url' })
    return json(res, 200, publicRef(startRef({ url: link })))
  }
  // Фото-пост / карусель по ссылке: картинки отдаём кабинету, разбирает их браузер
  if (req.method === 'POST' && parts[2] === 'images') {
    const body = await readJson(req)
    const link = refUrlOk(body?.url)
    if (!link) return json(res, 400, { error: 'url' })
    const dir = path.join(WORK, `ref-img-${crypto.randomBytes(6).toString('hex')}`)
    try {
      const { files, caption } = await fetchImages({ url: link, dir, cacheDir: CACHE })
      note(`Карусель-приклад завантажено: ${files.length} слайдів`)
      return json(res, 200, { images: files.map(assetUrl), caption })
    } catch (e) {
      note(`Карусель-приклад не завантажено: ${e?.message || e}`)
      return json(res, 422, { error: e?.code || 'download' })
    }
  }
  if (req.method === 'PUT' && parts[2] === 'upload') {
    const id = crypto.randomBytes(6).toString('hex')
    const tmp = path.join(WORK, `ref-upload-${id}${(path.extname(cleanName(url.searchParams.get('name'))) || '.mp4').toLowerCase()}`)
    fs.mkdirSync(WORK, { recursive: true })
    await new Promise((resolve, reject) => { const ws = fs.createWriteStream(tmp); req.pipe(ws); ws.on('finish', resolve); ws.on('error', reject); req.on('error', reject) })
    return json(res, 200, publicRef(startRef({ file: tmp })))
  }
  const r = refs.get(parts[2])
  if (!r) return json(res, 404, { error: 'no reference' })
  if (req.method === 'GET') return json(res, 200, publicRef(r))
  return json(res, 405, { error: 'method' })
}

/** Опции задания: краткое описание примера и ритм, если выбран разобранный пример */
function referenceOption(raw) {
  const r = raw && refs.get(String(raw.id || ''))
  if (!r?.analysis) return null
  const keep = (Array.isArray(raw.keep) ? raw.keep : []).map(String).filter((k) => KEEP.has(k))
  return { brief: referenceBrief(r.analysis, keep), keep, rhythm: r.analysis.rhythm, duration: r.analysis.duration, avgShot: r.analysis.avgShot, hookEnd: r.analysis.hookEnd }
}

const cleanName = (name) => String(name || 'file').replace(/[^\p{L}\p{N}._-]+/gu, '_').slice(-80)

const server = http.createServer(async (req, res) => {
  try {
    // Только этот компьютер по имени 127.0.0.1/localhost: чужой сайт не достучится подменой адреса
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host || '')) return json(res, 403, { error: 'host' })
    if (!cors(req, res)) return json(res, 403, { error: 'origin' })
    if (req.method === 'OPTIONS') { res.writeHead(204); return res.end() }
    const url = new URL(req.url, `http://${HOST}`)
    const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent)

    if (req.method === 'GET' && url.pathname === '/') return sendFile(req, res, path.join(ROOT, 'ui', 'index.html'))

    if (req.method === 'GET' && url.pathname === '/api/health') {
      return json(res, 200, { ok: true, version: VERSION, busy: running, queue: queue.length, connected: !!savedKey() })
    }

    // Для окна программы: тариф по ключу, понятный журнал
    if (req.method === 'GET' && url.pathname === '/api/status') {
      const key = savedKey()
      if (!meCache || meCache.key !== key || Date.now() - meCache.at > (running ? 15_000 : 60_000)) meCache = { key, at: Date.now(), me: await portalMe(key) }
      const me = meCache.me
      return json(res, 200, { ok: true, version: VERSION, busy: running, connected: !!me, me, log: appLog.slice(-60) })
    }

    // Файлы для рендера (только внутри папки данных)
    if (req.method === 'GET' && parts[0] === 'root') {
      const file = path.resolve(DATA, ...parts.slice(1))
      const allowed = ['.cache', 'work', '.projects', 'music', 'assets', 'fonts', 'stickers'].some((d) => file.startsWith(path.join(DATA, d) + path.sep))
      if (!allowed) return json(res, 403, { error: 'forbidden' })
      return sendFile(req, res, file)
    }

    // Редактор и список роликов: сайт самой программы, тот же дизайн, что и кабинет
    if (req.method === 'GET' && parts[0] === 'studio') {
      if (!fs.existsSync(STUDIO)) return json(res, 404, { error: 'studio not built' })
      const file = path.resolve(STUDIO, ...parts.slice(1))
      // Файлы сборки с хешем в имени не меняются; страницу берём свежую после каждого обновления программы
      if (file.startsWith(STUDIO + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) return sendFile(req, res, file, { cache: /[\\/]assets[\\/]/.test(file) ? 'public, max-age=31536000, immutable' : 'no-cache' })
      return sendFile(req, res, path.join(STUDIO, 'index.html'), { cache: 'no-cache' })
    }

    if (parts[0] === 'tts') return ttsApi(req, res, url, parts)
    // Превью в студии — та же страница ролика, что и при сборке: движок и дорожка звуков отдаются отсюда
    if (req.method === 'GET' && url.pathname === '/engine.js') return sendFile(req, res, engineScript(), { cache: 'no-cache' })
    if (req.method === 'GET' && url.pathname === '/sfx.wav') {
      const { events, durationSec } = parseSfx(url.searchParams)
      if (!durationSec) return json(res, 400, { error: 'bad' })
      await ensureSfx(SFX_DIR)
      return sendBuffer(req, res, sfxTrack(url.search, events, durationSec), 'audio/wav')
    }
    if (parts[0] === 'api' && parts[1] === 'reference') return referenceApi(req, res, url, parts)
    if (parts[0] === 'api' && parts[1] === 'brand') return brandApi(req, res, parts)
    if (parts[0] === 'api' && parts[1] === 'projects') return projectsApi(req, res, url, parts)
    if (parts[0] === 'api' && ['queue', 'system', 'events', 'cache', 'report', 'techlog', 'settings', 'setup', 'repair'].includes(parts[1])) return deskApi(req, res, url, parts)

    // Шрифт стиля для превью: файлы скачиваются с Google Fonts один раз и дальше лежат на компьютере
    if (req.method === 'GET' && parts[0] === 'api' && parts[1] === 'fonts' && FONT[parts[2]]) {
      const faces = await fontFaces(path.join(DATA, '.cache'), parts[2]).catch(() => [])
      return json(res, faces.length ? 200 : 502, faces.map((f) => ({ src: assetUrl(f.file), weight: f.weight, style: f.style, unicodeRange: f.unicodeRange })))
    }

    if (parts[0] !== 'api' || parts[1] !== 'jobs') return json(res, 404, { error: 'not found' })

    if (req.method === 'GET' && parts.length === 2) {
      return json(res, 200, { jobs: [...jobs.values()].sort((a, b) => b.createdAt - a.createdAt).slice(0, 20).map(publicJob) })
    }
    if (req.method === 'POST' && parts.length === 2) return json(res, 200, publicJob(newJob()))

    const job = jobs.get(parts[2])
    if (!job) return json(res, 404, { error: 'no job' })

    // PUT /api/jobs/:id/upload/video|item — сырое тело файла; item можно несколько раз (порядок сохраняется)
    if (req.method === 'PUT' && parts[3] === 'upload' && ['video', 'item'].includes(parts[4])) {
      if (job.state !== 'uploading') return json(res, 409, { error: 'started' })
      if (parts[4] === 'item' && job.files.items.length >= MAX_ITEMS) return json(res, 400, { error: 'too many files' })
      const name = cleanName(url.searchParams.get('name'))
      const ext = (path.extname(name) || '.mp4').toLowerCase()
      const file = path.join(job.dir, parts[4] === 'video' ? `src-video${ext}` : `src-item-${String(job.files.items.length).padStart(2, '0')}${ext}`)
      await new Promise((resolve, reject) => {
        const ws = fs.createWriteStream(file)
        req.pipe(ws)
        ws.on('finish', resolve)
        ws.on('error', reject)
        req.on('error', reject)
      })
      if (parts[4] === 'video') job.files.video = file
      else job.files.items.push(file)
      job.names = { ...(job.names || {}), [file]: name }
      return json(res, 200, publicJob(job))
    }

    if (req.method === 'POST' && parts[3] === 'start') {
      if (job.state !== 'uploading') return json(res, 409, { error: 'started' })
      const body = await readJson(req)
      const lang = LANGS.has(body.lang) ? body.lang : 'uk'
      job.options = {
        mode: MODES.has(body.mode) ? body.mode : 'cut',
        lang,
        k: String(body.k || savedKey() || '').replace(/[^\w.-]/g, '').slice(0, 120),
        title: String(body.title || '').trim().slice(0, 200),
        hook: String(body.hook || '').trim().split(/\s+/).slice(0, 10).join(' ').slice(0, 120),
        notes: String(body.notes || '').trim().slice(0, 1500),
        emoji: String(body.emoji || '').slice(0, 8),
        stickers: body.stickers !== false,
        // Свои стикерпаки Telegram: ссылка t.me/addstickers/<имя> или имя, до 5 паков (Premium и Pro)
        adultMemes: body.adultMemes === true,
        stickerPacks: (Array.isArray(body.stickerPacks) ? body.stickerPacks : []).map((s) => String(s).trim().replace(/^.*addstickers\//, '').replace(/[/?#].*$/, '')).filter((s) => /^[A-Za-z0-9_]{3,64}$/.test(s)).slice(0, 5),
        memeDensity: ['rare', 'normal', 'often'].includes(body.memeDensity) ? body.memeDensity : 'normal',
        memeMood: ['smart', 'mix', 'absurd'].includes(body.memeMood) ? body.memeMood : 'mix',
        zooms: body.zooms !== false,
        draft: body.draft === true,
        // Стиль, движение и накладки; что из этого открыто на тарифе, решает сборка
        style: body.style && typeof body.style === 'object' ? body.style : null,
        output: resolveOutput(body.output, 'pro'),
        // «Повторити за прикладом»: описание и ритм разобранного примера
        reference: referenceOption(body.reference),
      }
      job.state = 'queued'
      job.say('files', { n: (job.files.video ? 1 : 0) + job.files.items.length })
      queue.push(job)
      pump()
      return json(res, 200, publicJob(job))
    }

    if (req.method === 'GET' && parts.length === 3) return json(res, 200, publicJob(job))

    // Отмена: из очереди — сразу, в работе — после текущего шага, рендер — сразу
    if (req.method === 'POST' && parts[3] === 'cancel') {
      if (['done', 'error'].includes(job.state)) return json(res, 200, publicJob(job))
      job.cancelled = true
      const i = queue.indexOf(job)
      if (i >= 0) { queue.splice(i, 1); job.state = 'error'; job.code = 'cancelled'; job.error = t(job.options?.lang, 'cancelled'); job.log(job.error) }
      job.cancelRender?.()
      return json(res, 200, publicJob(job))
    }

    // Повтор после ошибки или отмены: те же файлы и настройки, новый учёт ролика (сорвавшийся вернулся в лимит)
    if (req.method === 'POST' && parts[3] === 'retry') {
      if (job.state !== 'error' || !job.options) return json(res, 409, { error: 'not failed' })
      job.cancelled = false
      job.error = null
      job.code = null
      job.run = null
      job.progress = 0
      job.state = 'queued'
      job.say('retry')
      queue.push(job)
      pump()
      return json(res, 200, publicJob(job))
    }

    if (req.method === 'GET' && parts[3] === 'result') {
      if (!job.result) return json(res, 404, { error: 'not ready' })
      const one = job.results?.find((r) => r.file === url.searchParams.get('file'))
      return sendFile(req, res, one ? one.path : job.result, { download: url.searchParams.get('inline') !== '1' })
    }

    if (req.method === 'GET' && parts[3] === 'plan') {
      const project = job.projectId ? loadProject(DATA, job.projectId) : null
      return project ? json(res, 200, { ...project.plan, mode: project.mode, limits: project.limits, duration: totalDuration(project) }) : sendFile(req, res, path.join(job.dir, 'plan.json'))
    }

    // Правка плана в кабинете (хук, тексты, стикеры, заголовки) и быстрая пересборка без нового распознавания
    if (req.method === 'POST' && parts[3] === 'rerender') {
      const project = job.projectId ? loadProject(DATA, job.projectId) : null
      if (!['done', 'error'].includes(job.state) || !project) return json(res, 409, { error: 'no plan' })
      const body = await readJson(req)
      if (body.edits) {
        const own = project.limits?.ownStickers
        const catalog = await loadMemes(path.join(DATA, '.cache'), null, { packs: own ? project.stickers?.packs : [], adult: own && project.stickers?.adult, k: job.options?.k, localDir: own ? path.join(DATA, 'stickers') : null })
        const { mode, ...edited } = applyEdits({ ...project.plan, mode: project.mode }, body.edits, { memeIds: new Set(catalog.map((m) => m.id)) })
        project.plan = edited
      }
      queueProjectRender(job, project, body.draft === true)
      return json(res, 200, publicJob(job))
    }

    return json(res, 404, { error: 'not found' })
  } catch (e) {
    console.error(e)
    if (!res.headersSent) json(res, 500, { error: 'internal' })
  }
})

// Программа закрывается или обновляется: останавливаем рендер, чтобы его браузер и ffmpeg не остались в памяти
process.on('SIGTERM', () => {
  for (const job of jobs.values()) if (job.state === 'running') job.cancelRender?.()
  setTimeout(() => process.exit(0), 1200)
})

server.listen(PORT, HOST, () => {
  note(t('uk', 'started'))
  addEvent(DATA, { kind: 'system', key: 'evStarted' })
  // После установки и каждого обновления докачиваем недостающее и собираем тестовый ролик
  if (!process.env.FARM_NO_SETUP) setup.start().then(() => { systemCache = null })
  if (process.argv.includes('--open')) {
    const url = `${PORTAL}/tools/farm`
    const cmd = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]]
    spawn(cmd[0], cmd[1], { detached: true, stdio: 'ignore' }).unref()
  }
})
