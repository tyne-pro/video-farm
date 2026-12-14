// ============================================================================
// Дорожка звуков ролика: клики, машинка, «поп» стикеров сводятся в один WAV.
// Один и тот же файл слышно в превью и в готовом ролике.
// ============================================================================

import fs from 'node:fs'
import path from 'node:path'

const RATE = 48000
const GAIN = { type: 0.35, whoosh: 0.3, click: 0.55, pop: 0.55 }

/** WAV 16 бит → отсчёты по каналам */
function readWav(file) {
  const b = fs.readFileSync(file)
  let channels = 2, at = 12
  while (at + 8 <= b.length) {
    const id = b.toString('latin1', at, at + 4), size = b.readUInt32LE(at + 4)
    if (id === 'fmt ') channels = b.readUInt16LE(at + 10)
    if (id === 'data') {
      const end = Math.min(b.length, at + 8 + size), n = Math.floor((end - at - 8) / 2 / channels)
      const out = [new Float32Array(n), new Float32Array(n)]
      for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) out[c][i] = b.readInt16LE(at + 8 + (i * channels + Math.min(c, channels - 1)) * 2) / 32768
      return out
    }
    at += 8 + size + (size % 2)
  }
  throw new Error('bad wav')
}

const cache = new Map()
const sound = (dir, kind) => {
  const file = path.join(dir, `${kind}.wav`)
  if (!cache.has(file)) cache.set(file, readWav(file))
  return cache.get(file)
}

/** events: [{ t, kind }] → WAV на всю длину ролика */
export function mixSfx(dir, events, durationSec) {
  const n = Math.ceil(durationSec * RATE)
  const mix = new Float32Array(n * 2)
  for (const e of events) {
    let pcm
    try { pcm = sound(dir, e.kind) } catch { continue }
    const from = Math.round(e.t * RATE), gain = GAIN[e.kind] ?? 0.5
    for (let i = 0; i < pcm[0].length && from + i < n; i++) {
      mix[(from + i) * 2] += pcm[0][i] * gain
      mix[(from + i) * 2 + 1] += pcm[1][i] * gain
    }
  }
  const out = Buffer.alloc(44 + n * 4)
  out.write('RIFF', 0, 'latin1'); out.writeUInt32LE(36 + n * 4, 4); out.write('WAVEfmt ', 8, 'latin1')
  out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22); out.writeUInt32LE(RATE, 24)
  out.writeUInt32LE(RATE * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34); out.write('data', 36, 'latin1'); out.writeUInt32LE(n * 4, 40)
  for (let i = 0; i < mix.length; i++) out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, mix[i])) * 32767), 44 + i * 2)
  return out
}
