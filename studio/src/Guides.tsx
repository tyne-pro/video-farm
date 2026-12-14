import { useState } from 'react'
import { guides, videoLang, type GuideId } from '../../guides/guides.js'
import { covers } from '../../guides/covers.js'
import { lang, t } from './i18n'
import { Header } from './ui'

// Обкладинки лежать у самій програмі, відео — на сайті кабінету: інсталятор від них не важчає
const cover = (id: GuideId) => covers[`${id}-${videoLang(lang)}`]
const video = (id: GuideId) => `https://cp.tyne.pro/farm-guides/${id}-${videoLang(lang)}.mp4`

export function Guides({ id }: { id: string | null }) {
  const all = guides(lang)
  const g = all.find((x) => x.id === id)
  const [bad, setBad] = useState<string | null>(null)
  if (g) {
    return (
      <>
        <Header left={<a className="btn" href="#/guides">← {t('guideAll')}</a>} />
        <main className="page gd">
          {bad === g.id ? <p className="novideo">{t('guideNoVideo')}</p>
            : <video key={g.id} src={video(g.id)} poster={cover(g.id)} controls playsInline preload="none" onError={() => setBad(g.id)} />}
          <article>
            <h1>{g.title}</h1>
            <p className="sub" style={{ margin: 0 }}>{g.sub}</p>
            <ol>{g.steps.map((s) => <li key={s.title}><b>{s.title}</b><p>{s.text}</p></li>)}</ol>
            <p className="tip">{g.tip}</p>
          </article>
        </main>
      </>
    )
  }
  return (
    <>
      <Header />
      <main className="page">
        <h1>{t('guidesT')}</h1>
        <p className="sub">{t('guidesLead')}</p>
        <div className="guides">
          {all.map((x) => (
            <a key={x.id} className="guide" href={`#/guides/${x.id}`}>
              <span className="pic" style={{ display: 'block' }}>{cover(x.id) && <img src={cover(x.id)} alt="" loading="lazy" />}</span>
              <h2>{x.title}</h2><p>{x.sub}</p>
            </a>
          ))}
        </div>
      </main>
    </>
  )
}
