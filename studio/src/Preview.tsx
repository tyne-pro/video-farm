import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react'
import '@hyperframes/player'
import type { HyperframesPlayer } from '@hyperframes/player'
// Та сама сторінка ролика, що збирає фінал на компʼютері: що бачиш у превʼю, те й отримаєш
import { buildHtml, FORMATS, mediaKey, runtimeProps } from '../../engine/compose.js'
import runtime from '../../engine/runtime.js?raw'
import type { FarmProps } from '../../engine/project.js'
import type { OutFormat } from '../../engine/style.js'
import { usePlay } from './store'

export type PreviewRef = { seek: (sec: number) => void; toggle: () => void }
type FarmWindow = Window & { FarmRuntime?: { update: (p: unknown) => void; ready: Promise<void> } }

/**
 * Два програвачі один над одним. Тексти й стиль міняються на місці, без перезавантаження;
 * коли змінився монтаж, нова версія готується під поточною і стає на її місце вже з потрібним кадром.
 */
export const Preview = forwardRef<PreviewRef, { props: FarmProps; format: OutFormat }>(function Preview({ props, format }, ref) {
  const box = useRef<HTMLDivElement>(null)
  const live = useRef<{ el: HyperframesPlayer; key: string } | null>(null)
  const next = useRef<{ el: HyperframesPlayer; key: string } | null>(null)
  const latest = useRef({ props, format })
  latest.current = { props, format }

  const frame = (el: HyperframesPlayer) => (el.iframeElement?.contentWindow as FarmWindow | null)?.FarmRuntime
  const refresh = useCallback((el: HyperframesPlayer, p: FarmProps) => {
    frame(el)?.update(runtimeProps(p))
  }, [])

  const load = useCallback((p: FarmProps, f: OutFormat, key: string) => {
    next.current?.el.remove()
    const el = document.createElement('hyperframes-player') as HyperframesPlayer
    const [w, h] = FORMATS[f]
    el.setAttribute('width', String(w / 2))
    el.setAttribute('height', String(h / 2))
    el.setAttribute('assets-loading-ui', 'none')
    el.className = 'hf'
    const mine = { el, key }
    next.current = mine
    let shown = false
    el.addEventListener('ready', async () => {
      await frame(el)?.ready
      if (shown || next.current !== mine) return
      shown = true
      const old = live.current?.el
      const { t, playing } = usePlay.getState()
      el.seek(Math.min(t, latest.current.props.durationSec - 0.05))
      // Поки сторінка готувалась, могли змінитись тексти: наздоганяємо
      refresh(el, latest.current.props)
      live.current = mine
      next.current = null
      el.classList.add('on')
      old?.pause()
      if (old) setTimeout(() => old.remove(), 120)
      if (playing) el.play()
    })
    el.addEventListener('timeupdate', () => { if (live.current === mine) usePlay.getState().set({ t: el.currentTime }) })
    for (const [name, playing] of [['play', true], ['pause', false], ['ended', false]] as const) el.addEventListener(name, () => { if (live.current === mine) usePlay.getState().set({ playing }) })
    el.setAttribute('srcdoc', buildHtml(p, { format: f, quality: '540p', runtime, engineSrc: `${location.origin}/engine.js` }))
    box.current?.append(el)
  }, [refresh])

  useEffect(() => {
    const key = mediaKey(props, format)
    if (live.current?.key === key) {
      next.current?.el.remove(); next.current = null
      refresh(live.current.el, props)
      return
    }
    if (next.current?.key === key) return
    // Під час перетягування монтаж міняється десятки разів на секунду: чекаємо паузу
    const timer = setTimeout(() => load(props, format, key), live.current ? 220 : 0)
    return () => clearTimeout(timer)
  }, [props, format, load, refresh])

  useEffect(() => () => { live.current?.el.remove(); next.current?.el.remove(); live.current = null; next.current = null; usePlay.getState().set({ playing: false }) }, [])

  useImperativeHandle(ref, () => ({
    seek: (sec) => { const el = live.current?.el; if (el) el.seek(sec, { keepPlaying: !el.paused }) },
    toggle: () => {
      const el = live.current?.el
      if (!el) return
      if (!el.paused) { el.pause(); return }
      if (el.currentTime >= el.duration - 0.06) el.seek(0)
      el.play()
    },
  }), [])

  const [w, h] = FORMATS[format]
  return <div className="player" style={{ '--ar': w / h } as React.CSSProperties}><div className="hfbox" ref={box} /></div>
})
