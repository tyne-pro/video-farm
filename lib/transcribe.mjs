// ============================================================================
// Распознавание речи: whisper.cpp на этом компьютере, без интернета после первой загрузки.
// Возвращает слова с таймкодами (сек) на уже нарезанной (джамп-каты) дорожке.
// ============================================================================

import fs from 'node:fs'
import path from 'node:path'
import { ffmpeg, run } from './media.mjs'
import { download, unpack } from './download.mjs'

const WIN_ZIP = 'https://github.com/ggml-org/whisper.cpp/releases/download/v1.6.0/whisper-bin-x64.zip'
const SOURCE = 'https://github.com/ggml-org/whisper.cpp/archive/refs/tags/v1.5.5.tar.gz'
const MODEL_URL = (model) => `https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-${model}.bin`
/** Точный размер файла модели: недокачанная или битая модель видна сразу */
const MODEL_SIZE = { medium: 1533763059, tiny: 77691713 }

const whisperDir = (cacheDir) => path.join(cacheDir, 'whisper')
const exeFile = (cacheDir) => path.join(whisperDir(cacheDir), process.platform === 'win32' ? 'main.exe' : 'main')
const modelFile = (cacheDir, model) => path.join(whisperDir(cacheDir), `ggml-${model}.bin`)

/** Что на месте: программа распознавания и целая модель */
export function whisperState(cacheDir, model = 'medium') {
  const file = modelFile(cacheDir, model)
  const size = fs.existsSync(file) ? fs.statSync(file).size : 0
  return { engine: fs.existsSync(exeFile(cacheDir)), model: MODEL_SIZE[model] ? size === MODEL_SIZE[model] : size > 0, size: MODEL_SIZE[model] || null }
}

/** Запускается ли программа распознавания на этой системе (сломанную после обновления — удаляем, её поставят заново) */
export async function whisperRuns(cacheDir) {
  const exe = exeFile(cacheDir)
  if (!fs.existsSync(exe)) return false
  try { await run(exe, ['--help'], { cwd: whisperDir(cacheDir) }); return true } catch { return false }
}
export const dropWhisper = (cacheDir) => fs.rmSync(exeFile(cacheDir), { force: true })

/**
 * Программа распознавания. В приложение для Mac она уже вложена; Windows берёт готовую сборку авторов,
 * остальным собираем из исходников (нужен компилятор, он есть в Xcode Command Line Tools).
 */
async function installEngine(cacheDir) {
  const dir = whisperDir(cacheDir)
  fs.mkdirSync(dir, { recursive: true })
  const bundled = process.env.FARM_WHISPER
  if (bundled && fs.existsSync(path.join(bundled, path.basename(exeFile(cacheDir))))) {
    fs.cpSync(bundled, dir, { recursive: true, force: true })
    return
  }
  if (process.platform === 'win32') {
    const zip = path.join(dir, 'engine.zip')
    await download(WIN_ZIP, zip)
    await unpack(zip, dir)
    fs.rmSync(zip, { force: true })
    return
  }
  const tgz = path.join(dir, 'engine.tar.gz'), src = path.join(dir, 'src')
  await download(SOURCE, tgz)
  fs.rmSync(src, { recursive: true, force: true })
  fs.mkdirSync(src)
  await unpack(tgz, src)
  const root = path.join(src, fs.readdirSync(src)[0])
  await run('make', ['-C', root, '-j4', 'main'])
  for (const name of ['main', 'ggml-metal.metal', 'ggml-common.h']) if (fs.existsSync(path.join(root, name))) fs.copyFileSync(path.join(root, name), path.join(dir, name))
  fs.rmSync(src, { recursive: true, force: true })
  fs.rmSync(tgz, { force: true })
}

/** Готовит распознавание: качает только то, чего не хватает. onProgress(скачано, всего) */
const pending = new Map()
export function ensureWhisper(cacheDir, model = 'medium', onProgress) {
  // Подготовка и первый ролик могут попросить модель одновременно: качаем один раз
  const state = whisperState(cacheDir, model)
  if (state.engine && state.model) return Promise.resolve(whisperDir(cacheDir))
  if (!pending.has(model)) pending.set(model, prepareWhisper(cacheDir, model, onProgress).finally(() => pending.delete(model)))
  return pending.get(model)
}

async function prepareWhisper(cacheDir, model, onProgress) {
  const state = whisperState(cacheDir, model)
  if (!state.engine) await installEngine(cacheDir)
  if (!fs.existsSync(exeFile(cacheDir))) throw new Error('speech recognition is not installed')
  if (!state.model) {
    fs.rmSync(modelFile(cacheDir, model), { force: true })
    await download(MODEL_URL(model), modelFile(cacheDir, model), { size: MODEL_SIZE[model], onProgress })
  }
  return whisperDir(cacheDir)
}

async function recognise(dir, exe, wav, model, language, onProgress) {
  const base = wav.replace(/\.wav$/, '')
  // --max-len 1 и --split-on-word: каждое слово отдельной строкой со своим временем
  await run(exe, ['-f', wav, '--output-file', base, '--output-json', '--max-len', '1', '-ojf', '-m', path.join(dir, `ggml-${model}.bin`), '-pp', '-l', language, '--split-on-word', 'true'], {
    cwd: dir,
    onStderr: (s) => { const m = [...s.matchAll(/progress\s*=\s*(\d+)%/g)].at(-1); if (m) onProgress?.(Number(m[1]) / 100) },
  })
  const json = `${base}.json`
  try { return JSON.parse(fs.readFileSync(json, 'utf8')) } finally { fs.rmSync(json, { force: true }) }
}

/** Слова [{ text, start, end }] из 16 кГц WAV. */
export async function transcribeWords({ audioFile, workDir, cacheDir, model = 'medium', language = 'ru', onProgress }) {
  const dir = await ensureWhisper(cacheDir, model)
  const wav16 = path.join(workDir, 'voice16k.wav')
  await ffmpeg(['-i', audioFile, '-ar', '16000', '-ac', '1', '-c:a', 'pcm_s16le', wav16])
  const out = await recognise(dir, exeFile(cacheDir), wav16, model, language, onProgress)
  fs.rmSync(wav16, { force: true })
  const words = []
  // Пометки распознавания вроде «[Весела музика]» приходят по словам: в субтитры не берём ничего в скобках
  let note = false
  for (const item of out.transcription) {
    const text = item.text.trim()
    if (text.startsWith('[')) note = true
    const skip = note || text.endsWith(']')
    if (text.endsWith(']')) note = false
    if (!text || skip) continue
    // Пунктуация отдельным «словом» прилипает к предыдущему
    if (/^[.,!?…:;»)]+$/.test(text) && words.length) {
      words[words.length - 1].text += text
      continue
    }
    words.push({ text, start: item.offsets.from / 1000, end: item.offsets.to / 1000 })
  }
  // Whisper иногда даёт нулевую длину — растягиваем до следующего слова
  for (let i = 0; i < words.length; i++) {
    const next = words[i + 1]
    if (words[i].end <= words[i].start) words[i].end = next ? next.start : words[i].start + 0.3
  }
  return words
}
