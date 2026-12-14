// Подготовка из командной строки: то же, что «Перевірка системи» в программе.
// Докачивает только то, чего не хватает: браузер для рендера, модель речи, озвучку; в конце — тестовый рендер.
import { CACHE, DATA, ROOT } from '../lib/pipeline.mjs'
import { createSetup } from '../lib/setup.mjs'

const NAMES = { node: 'Node.js', ffmpeg: 'FFmpeg', chrome: 'Браузер для рендеру', whisper: 'Розпізнавання мови', voice: 'Озвучка', disk: 'Місце на диску', test: 'Тестовий рендер' }
const setup = createSetup({ DATA, CACHE, ROOT })
let last = ''
const timer = setInterval(async () => {
  const now = (await setup.status()).parts.find((p) => p.state === 'working')
  const line = now ? `${NAMES[now.id]}${now.total && now.got ? `: ${Math.floor(now.got / now.total * 10) * 10}%` : '…'}` : ''
  if (line && line !== last) { last = line; console.log(line) }
}, 500)
const ok = await setup.start({ repair: process.argv.includes('--repair') })
clearInterval(timer)
for (const p of (await setup.status({ fresh: true })).parts) console.log(`${p.state === 'ok' ? '✓' : '✗'} ${NAMES[p.id]}${p.error ? ` (${p.error})` : ''}`)
console.log(ok ? 'Підготовку завершено' : 'Підготовку не завершено: запустіть ще раз')
process.exit(ok ? 0 : 1)
