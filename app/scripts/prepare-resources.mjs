// Puts everything the app carries next to the Tauri project before a build:
//   src-tauri/binaries/node-<target>, ffmpeg-<target>, ffprobe-<target>  (Tauri "externalBin")
//   src-tauri/resources/generator/   the generator from frontend/farm-generator with its production packages
//   src-tauri/resources/whisper/     speech recognition program for this system (the model is downloaded on first run)
//   src-tauri/resources/NOTICE.txt   licences of the bundled programs
// Usage: node scripts/prepare-resources.mjs [target-triple]   (default: the host, from rustc -vV)
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync, chmodSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const app = join(dirname(fileURLToPath(import.meta.url)), '..')
const repo = join(app, '..')
const tauri = join(app, 'src-tauri')
const NODE_VERSION = '24.24.0'

const target = process.argv[2] || execFileSync('rustc', ['-vV']).toString().match(/host: (\S+)/)[1]
const os = target.includes('apple') ? 'mac' : target.includes('windows') ? 'win' : 'linux'
const arm = target.startsWith('aarch64')
const ext = os === 'win' ? '.exe' : ''
console.log(`[resources] target ${target}`)

const tmp = mkdtempSync(join(tmpdir(), 'farm-res-'))
const bins = join(tauri, 'binaries')
mkdirSync(bins, { recursive: true })

// In this repository the generator is frontend/farm-generator; in the public tyne-pro/video-farm copy it is the repository root
const generator = process.env.FARM_GENERATOR_DIR ? join(app, process.env.FARM_GENERATOR_DIR) : join(repo, 'frontend', 'farm-generator')
// The same downloader as in the app: a lost connection continues the file instead of failing the build
const lib = await import(pathToFileURL(join(generator, 'lib', 'download.mjs')).href)
function download(url, file) {
  console.log(`[resources] ${url}`)
  return lib.download(url, file, { tries: 6 })
}
const untar = (file, dir) => { mkdirSync(dir, { recursive: true }); execFileSync('tar', ['-xf', file, '-C', dir]) }
function find(dir, name) {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry)
    if (statSync(p).isDirectory()) { const hit = find(p, name); if (hit) return hit } else if (entry === name) return p
  }
  return null
}
function place(src, name) {
  const out = join(bins, `${name}-${target}${ext}`)
  cpSync(src, out)
  if (os !== 'win') chmodSync(out, 0o755)
  console.log(`[resources] ${out}`)
}

// 1. Node.js (official build)
{
  const arch = arm ? 'arm64' : 'x64'
  const plat = os === 'mac' ? 'darwin' : os === 'win' ? 'win' : 'linux'
  const name = `node-v${NODE_VERSION}-${plat}-${arch}`
  const file = await download(`https://nodejs.org/dist/v${NODE_VERSION}/${name}.${os === 'win' ? 'zip' : 'tar.xz'}`, join(tmp, `node.${os === 'win' ? 'zip' : 'tar.xz'}`))
  untar(file, join(tmp, 'node'))
  place(find(join(tmp, 'node'), `node${ext}`), 'node')
}

// 2. ffmpeg and ffprobe: static builds listed on ffmpeg.org (macOS: Martin Riedl, Windows/Linux: BtbN)
if (os === 'mac') {
  const arch = arm ? 'arm64' : 'amd64'
  for (const tool of ['ffmpeg', 'ffprobe']) {
    const file = await download(`https://ffmpeg.martin-riedl.de/redirect/latest/macos/${arch}/release/${tool}.zip`, join(tmp, `${tool}.zip`))
    untar(file, join(tmp, tool))
    place(find(join(tmp, tool), tool), tool)
  }
} else {
  const plat = os === 'win' ? (arm ? 'winarm64' : 'win64') : (arm ? 'linuxarm64' : 'linux64')
  // File names carry the FFmpeg version, which changes: take the newest release build (static, GPL) from the list
  const headers = { Accept: 'application/vnd.github+json', ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}) }
  let rel = {}
  for (let n = 1; !rel.assets; n++) {
    try {
      rel = await (await fetch('https://api.github.com/repos/BtbN/FFmpeg-Builds/releases/tags/latest', { headers })).json()
      if (!rel.assets) throw new Error(rel.message || 'no release list')
    } catch (e) {
      if (n >= 6) throw e
      await new Promise((r) => setTimeout(r, 1500 * n))
    }
  }
  const re = new RegExp(`^ffmpeg-n(\\d+)\\.(\\d+)-latest-${plat}-gpl-[\\d.]+\\.(zip|tar\\.xz)$`)
  const asset = (rel.assets || []).filter((a) => re.test(a.name)).sort((x, y) => { const [, a1, a2] = x.name.match(re); const [, b1, b2] = y.name.match(re); return (b1 - a1) || (b2 - a2) })[0]
  if (!asset) throw new Error(`no ffmpeg build for ${plat}`)
  const archive = asset.name
  const file = await download(asset.browser_download_url, join(tmp, archive))
  untar(file, join(tmp, 'ffmpeg'))
  for (const tool of ['ffmpeg', 'ffprobe']) place(find(join(tmp, 'ffmpeg'), `${tool}${ext}`), tool)
}

// 3. The generator with its production packages (installed for this platform)
{
  const src = generator
  const out = join(tauri, 'resources', 'generator')
  rmSync(out, { recursive: true, force: true })
  mkdirSync(out, { recursive: true })
  for (const item of ['package.json', 'package-lock.json', 'server.mjs', 'lib', 'engine', 'ui', 'scripts']) cpSync(join(src, item), join(out, item), { recursive: true })
  // «Мої ролики» и редактор: страница самой программы (127.0.0.1:4747/studio), собирается здесь
  {
    const studio = join(src, 'studio')
    const npmS = os === 'win' && process.platform === 'win32' ? 'npm.cmd' : 'npm'
    execFileSync(npmS, ['ci', '--no-audit', '--no-fund', '--loglevel=error'], { cwd: studio, stdio: 'inherit', shell: process.platform === 'win32' })
    execFileSync(npmS, ['run', 'build'], { cwd: studio, stdio: 'inherit', shell: process.platform === 'win32' })
    cpSync(join(studio, 'dist'), join(out, 'studio', 'dist'), { recursive: true })
  }
  const npm = os === 'win' && process.platform === 'win32' ? 'npm.cmd' : 'npm'
  execFileSync(npm, ['ci', '--omit=dev', '--no-audit', '--no-fund', '--loglevel=error'], { cwd: out, stdio: 'inherit', shell: process.platform === 'win32' })
  // Caches that npm or a local run could leave behind
  rmSync(join(out, 'node_modules/.cache'), { recursive: true, force: true })
}

// 4. Speech recognition (whisper.cpp). macOS: built here, so that the user does not need a compiler; Windows: the authors' build
{
  const out = join(tauri, 'resources', 'whisper')
  rmSync(out, { recursive: true, force: true })
  mkdirSync(out, { recursive: true })
  writeFileSync(join(out, 'README.txt'), 'whisper.cpp, MIT licence: https://github.com/ggml-org/whisper.cpp\n')
  if (os === 'win') {
    untar(await download('https://github.com/ggml-org/whisper.cpp/releases/download/v1.6.0/whisper-bin-x64.zip', join(tmp, 'whisper.zip')), join(tmp, 'whisper'))
    const dir = dirname(find(join(tmp, 'whisper'), 'main.exe'))
    for (const name of readdirSync(dir)) if (name === 'main.exe' || name.endsWith('.dll')) cpSync(join(dir, name), join(out, name))
  } else if (os === 'mac') {
    untar(await download('https://github.com/ggml-org/whisper.cpp/archive/refs/tags/v1.5.5.tar.gz', join(tmp, 'whisper.tar.gz')), join(tmp, 'whisper'))
    const dir = join(tmp, 'whisper', readdirSync(join(tmp, 'whisper'))[0])
    execFileSync('make', ['-C', dir, '-j4', 'main'], { stdio: 'inherit', env: { ...process.env, MACOSX_DEPLOYMENT_TARGET: '13.5' } })
    for (const name of ['main', 'ggml-metal.metal', 'ggml-common.h']) cpSync(join(dir, name), join(out, name))
  }
}

// 5. Licences of what the app carries
writeFileSync(join(tauri, 'resources', 'NOTICE.txt'), `Ферма роликів · tyne.pro
© tyne.pro. The app and the generator code: https://github.com/tyne-pro/video-farm

The app includes these programs, each under its own licence:

Node.js ${NODE_VERSION} — MIT licence. https://nodejs.org
FFmpeg (ffmpeg, ffprobe) — GPL licence, unmodified static builds listed on https://ffmpeg.org/download.html
  (macOS: https://ffmpeg.martin-riedl.de, Windows and Linux: https://github.com/BtbN/FFmpeg-Builds).
  The source code of FFmpeg is available at https://ffmpeg.org and from those build pages.
HyperFrames (@hyperframes/producer, @hyperframes/player) — Apache License 2.0. https://github.com/heygen-com/hyperframes
whisper.cpp — MIT licence. https://github.com/ggml-org/whisper.cpp
Fonts inside the generator — SIL Open Font License 1.1. https://fonts.google.com

Downloaded on first run:

Chrome Headless Shell — https://developer.chrome.com/docs/chromium/headless
Whisper speech model (ggml-medium) — MIT licence. https://huggingface.co/ggerganov/whisper.cpp
Python (python-build-standalone, only when the computer has none) — PSF licence. https://github.com/astral-sh/python-build-standalone
Piper voiceover — GPL-3.0, runs as a separate program. https://github.com/OHF-Voice/piper1-gpl
`)

rmSync(tmp, { recursive: true, force: true })
console.log('[resources] ready')
