import { useEffect, useState } from 'react'
import { api, ApiError, type Setup, type SetupPart } from './api'
import { lang, t, type Key } from './i18n'
import { Header, toast } from './ui'

const GB = (n: number) => `${(n / 1024 ** 3).toFixed(n < 10 * 1024 ** 3 ? 1 : 0).replace('.', lang === 'en' ? '.' : ',')} ${lang === 'en' ? 'GB' : 'ГБ'}`
const MB = (n: number) => Math.round(n / 1024 ** 2)
const eta = (s: number) => (s < 90 ? t('etaS', { n: s }) : t('etaM', { n: Math.round(s / 60) }))

/** Стан програми: поки йде підготовка — щосекунди, далі рідко */
export function useSetup(slow = false) {
  const [setup, setSetup] = useState<Setup | null>(null)
  const [offline, setOffline] = useState(false)
  useEffect(() => {
    let alive = true, timer = 0
    const tick = async () => {
      let next = slow ? 20000 : 5000
      try { const s = await api.setup(); if (!alive) return; setSetup(s); setOffline(false); if (s.running) next = slow ? 5000 : 1000 } catch { if (alive) setOffline(true) }
      if (alive) timer = window.setTimeout(tick, next)
    }
    tick()
    return () => { alive = false; clearTimeout(timer) }
  }, [slow])
  return { setup, setSetup, offline }
}

const Icon = ({ state }: { state: SetupPart['state'] }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    {state === 'ok' ? <><circle cx="12" cy="12" r="9" /><path d="m8 12.4 2.7 2.6L16 9.5" /></>
      : state === 'error' ? <><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5.2M12 16.2v.1" /></>
        : state === 'working' ? <path className="spin" d="M12 3a9 9 0 1 1-8.5 6" />
          : <circle cx="12" cy="12" r="9" strokeDasharray="2.5 4" />}
  </svg>
)

function Part({ p, free }: { p: SetupPart; free: number | null }) {
  const size = p.total && p.total > 1024 ** 2
  const note = p.fallback && p.detail ? t('fallbackChrome', { name: p.detail }) : p.id === 'disk' ? (free == null ? '' : t('spd_disk', { free: GB(free) })) : t(`spd_${p.id}` as Key)
  const state = p.state === 'working' && p.got && size
    ? [t('stGot', { got: MB(p.got), total: MB(p.total!) }), p.eta ? t('stEta', { eta: eta(p.eta) }) : ''].filter(Boolean).join(' · ')
    : t(`st_${p.state}` as Key)
  return (
    <li className={`s-${p.state}`}>
      <Icon state={p.state} />
      <span><b>{t(`sp_${p.id}` as Key)}{p.id === 'node' && p.detail ? ` ${p.detail.split('.')[0]}` : ''}</b><small>{note}</small></span>
      <span className="state">{state}</span>
      {p.state === 'working' && (p.got && p.total ? <span className="prog"><i style={{ width: `${Math.min(100, p.got / p.total * 100)}%` }} /></span> : <span className="prog wait"><i /></span>)}
      {p.state === 'error' && <p className="err">{t(`err_${p.error || 'failed'}` as Key)}</p>}
    </li>
  )
}

/** «Перевірка системи»: що готово, що качається, одна кнопка для ремонту */
export function System() {
  const { setup, setSetup, offline } = useSetup()
  const fix = async () => {
    try { setSetup((await api.repair()).setup) } catch (e) { toast(e instanceof ApiError && e.status === 409 ? t('fixBusy') : t('failed'), { err: true }) }
  }
  return (
    <>
      <Header />
      <main className="page">
        <div className="sys-head">
          <div><h1>{t(setup?.ready ? 'sysTitleOk' : 'sysTitle')}</h1><p className="sub">{t('sysLead')}</p></div>
          <span className="pill ok"><span className="dot" />{t('sysPill')}</span>
        </div>
        {offline && <p className="empty" role="alert">{t('noApp')}</p>}
        {setup && !offline && (
          <div className="sys">
            <section className="box" aria-busy={setup.running}>
              <h2>{t('sysCheck')}</h2>
              <ul className="parts">{setup.parts.map((p) => <Part key={p.id} p={p} free={setup.free} />)}</ul>
            </section>
            <section className="box">
              <h2>{t('sysHelp')}</h2>
              <dl className="help" style={{ margin: 0 }}>
                <dt>{t('h1q')}</dt><dd>{t('h1a')}</dd>
                <dt>{t('h2q')}</dt><dd>{t('h2a', { need: GB(setup.needBytes), free: setup.free == null ? '?' : GB(setup.free) })}</dd>
                <dt>{t('h3q')}</dt><dd>{t('h3a')}</dd>
              </dl>
              <div className="acts">
                <button className="btn main" onClick={fix} disabled={setup.running}>{t(setup.running ? 'fixing' : 'fix')}</button>
                <a className="btn" href="#/guides/help">{t('openGuide')}</a>
              </div>
            </section>
          </div>
        )}
      </main>
    </>
  )
}
