// ============================================================================
// Скачивание больших файлов с докачкой: обрыв связи не начинает всё заново.
// Пишем в <файл>.part и переименовываем, только когда скачано целиком.
// ============================================================================

import fs from 'node:fs'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'

/** Распаковать архив (zip или tar.gz) системной программой: она есть и в macOS, и в Windows 10+ */
export async function unpack(archive, dir) {
  fs.mkdirSync(dir, { recursive: true })
  const win = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe')
  const [cmd, args] = process.platform === 'linux' && archive.endsWith('.zip') ? ['unzip', ['-qo', archive, '-d', dir]]
    : [process.platform === 'win32' && fs.existsSync(win) ? win : 'tar', ['-xf', archive, '-C', dir]]
  await promisify(execFile)(cmd, args, { windowsHide: true })
}

export async function download(url, file, { onProgress, size = null, tries = 4 } = {}) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const part = `${file}.part`
  const saved = () => (fs.existsSync(part) ? fs.statSync(part).size : 0)
  for (let n = 1; ; n++) {
    const before = saved()
    try {
      let have = saved()
      if (size && have > size) { fs.rmSync(part); have = 0 }
      if (!size || have < size) {
        const ctrl = new AbortController()
        // Связь есть, но данные не идут 60 с — рвём и докачиваем
        let timer = setTimeout(() => ctrl.abort(), 60_000)
        try {
          const res = await fetch(url, { headers: have ? { Range: `bytes=${have}-` } : {}, signal: ctrl.signal })
          // 416: остаток не подходит к файлу на сервере — начинаем файл заново
          if (res.status === 416) fs.rmSync(part, { force: true })
          if (have && res.status === 200) { fs.rmSync(part); have = 0 } else if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { fatal: res.status === 404 })
          const total = size || have + (Number(res.headers.get('content-length')) || 0)
          let got = have, shown = 0
          const body = Readable.fromWeb(res.body)
          body.on('data', (c) => {
            got += c.length
            clearTimeout(timer); timer = setTimeout(() => ctrl.abort(), 60_000)
            if (Date.now() - shown > 250) { shown = Date.now(); onProgress?.(got, total) }
          })
          await pipeline(body, fs.createWriteStream(part, { flags: have ? 'a' : 'w' }))
          if (total && got !== total) throw new Error(`short read ${got}/${total}`)
          onProgress?.(got, total)
        } finally { clearTimeout(timer) }
      }
      fs.renameSync(part, file)
      return file
    } catch (e) {
      // Файл продвинулся хотя бы на 1 МБ — обрыв не считаем: большие модели доедут и на плохой связи
      if (saved() - before > 1e6) n = 0
      if (e.fatal || n >= tries) throw e
      await new Promise((r) => setTimeout(r, 1500 * Math.max(1, n)))
    }
  }
}
