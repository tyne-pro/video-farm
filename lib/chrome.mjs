// ============================================================================
// Браузер, который снимает кадры ролика: закреплённая сборка Chrome Headless Shell.
// Скачивается один раз в папку данных фермы (~100 МБ), с докачкой прогресса в окно.
// Не скачалось (нет интернета, закрыта сеть) — берём Chrome или Edge с этого компьютера.
// ============================================================================

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { download, unpack } from './download.mjs'

/** Сборка, с которой проверен движок. На macOS 12 и старше новые сборки не запускаются */
const PINNED = '158.0.8127.107'
const PINNED_OLD_MAC = '150.0.7871.124'
const BROWSER = 'chrome-headless-shell'
export const chromeBuild = () => (process.platform === 'darwin' && Number(os.release().split('.')[0]) < 22 ? PINNED_OLD_MAC : PINNED)

const engineDir = (DATA) => path.join(DATA, '.engine')

function platformName() {
  const arm = process.arch === 'arm64'
  if (process.platform === 'darwin') return arm ? 'mac_arm' : 'mac'
  if (process.platform === 'win32') return process.arch === 'ia32' ? 'win32' : 'win64'
  return arm ? 'linux_arm' : 'linux'
}

const folderName = () => ({ mac_arm: 'mac-arm64', mac: 'mac-x64', win32: 'win32', win64: 'win64', linux: 'linux64', linux_arm: 'linux-arm64' }[platformName()])

/** Скачанный браузер: путь к программе или null */
export function installedChrome(DATA) {
  const exe = path.join(engineDir(DATA), BROWSER, `${platformName()}-${chromeBuild()}`, `${BROWSER}-${folderName()}`, process.platform === 'win32' ? `${BROWSER}.exe` : BROWSER)
  return fs.existsSync(exe) ? exe : null
}

/** Chrome или Edge, который уже стоит на компьютере */
export function systemChrome() {
  const env = (k) => process.env[k] || ''
  const list = {
    darwin: ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', path.join(os.homedir(), 'Applications/Google Chrome.app/Contents/MacOS/Google Chrome'), '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Chromium.app/Contents/MacOS/Chromium'],
    win32: ['ProgramFiles', 'ProgramFiles(x86)', 'LOCALAPPDATA'].flatMap((k) => (env(k) ? [path.join(env(k), 'Google\\Chrome\\Application\\chrome.exe'), path.join(env(k), 'Microsoft\\Edge\\Application\\msedge.exe')] : [])),
    linux: ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge'],
  }[process.platform] || []
  return list.find((p) => fs.existsSync(p)) || null
}

/** Чем снимать кадры: свой браузер, указанный вручную, или системный */
export function findChrome(DATA) {
  if (process.env.FARM_CHROME && fs.existsSync(process.env.FARM_CHROME)) return { path: process.env.FARM_CHROME, kind: 'custom' }
  const own = installedChrome(DATA)
  if (own) return { path: own, kind: 'own' }
  const sys = systemChrome()
  return sys ? { path: sys, kind: 'system' } : null
}

/** Запускается ли программа вообще (битая докачка, чужая архитектура, карантин) */
export function chromeRuns(exe) {
  return new Promise((resolve) => {
    // Системный Chrome в Windows на --version открывает окно, поэтому ему верим по наличию файла
    if (process.platform === 'win32' && !/headless-shell/i.test(exe)) return resolve(true)
    let done = false
    const finish = (ok) => { if (!done) { done = true; resolve(ok) } }
    let p
    // Испорченный файл ломает сам запуск, а не программу
    try { p = spawn(exe, ['--version'], { stdio: 'ignore', windowsHide: true }) } catch { return finish(false) }
    p.on('error', () => finish(false))
    p.on('close', (code) => finish(code === 0))
    setTimeout(() => { p.kill(); finish(false) }, 20_000).unref()
  })
}

/**
 * Скачать закреплённую сборку. onProgress(скачано, всего) в байтах. Старые сборки убираем после успешной
 * установки новой. force — перекачать, даже если файл на месте.
 */
let installing = null
export function installChrome(DATA, opts = {}) {
  installing ||= fetchChrome(DATA, opts).finally(() => { installing = null })
  return installing
}

async function fetchChrome(DATA, { onProgress, force = false }) {
  const ready = installedChrome(DATA)
  // force — перепроверить запуском; целую сборку заново не качаем
  if (ready && (!force || await chromeRuns(ready))) return ready
  const buildId = chromeBuild()
  const root = path.join(engineDir(DATA), BROWSER)
  const dir = path.join(root, `${platformName()}-${buildId}`)
  fs.mkdirSync(root, { recursive: true })
  // Своя докачка вместо загрузчика @puppeteer/browsers: у того нет таймаута, и при обрыве связи он ждёт вечно
  const zip = path.join(root, `${buildId}-${folderName()}.zip`)
  await download(`https://storage.googleapis.com/chrome-for-testing-public/${buildId}/${folderName()}/${BROWSER}-${folderName()}.zip`, zip, { onProgress })
  // Сначала в соседнюю папку: прерванная распаковка не выдаст себя за готовый браузер
  const tmp = `${dir}.new`
  fs.rmSync(tmp, { recursive: true, force: true })
  try { await unpack(zip, tmp) } finally { fs.rmSync(zip, { force: true }) }
  for (const name of fs.readdirSync(root)) if (path.join(root, name) !== tmp) fs.rmSync(path.join(root, name), { recursive: true, force: true })
  fs.renameSync(tmp, dir)
  const exe = installedChrome(DATA)
  if (!exe || !await chromeRuns(exe)) throw new Error('chrome-headless-shell does not start')
  return exe
}

/** Браузер для рендера: ставит свой, если нет; не вышло — системный; нет и его — понятная ошибка */
export async function ensureChrome(DATA, opts = {}) {
  if (process.env.FARM_CHROME && fs.existsSync(process.env.FARM_CHROME)) return process.env.FARM_CHROME
  try { return await installChrome(DATA, opts) } catch (e) {
    const sys = systemChrome()
    if (sys) return sys
    throw e
  }
}
