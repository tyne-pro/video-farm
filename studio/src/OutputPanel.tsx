import { useState } from 'react'
import { FONTS, OUT_FORMATS, resolveOutput, type Brand, type OutFormat, type Output } from '../../engine/style.js'
import { api, type BrandInfo } from './api'
import { t } from './i18n'
import { Lock, lockedBy, Opt, Switch } from './options'
import { useEdit } from './store'
import { tierName, toast } from './ui'

const SHAPE: Record<OutFormat, [number, number]> = { '9:16': [14, 24], '4:5': [17, 21], '1:1': [20, 20], '16:9': [26, 15] }

/** Вихід: формати за один раз, якість, кадри, файл і бренд-набір */
export function OutputPanel({ tier, brand, onBrand, onFormat }: { tier: string | null; brand: BrandInfo | null; onBrand: (b: BrandInfo) => void; onFormat: (f: OutFormat) => void }) {
  const out = resolveOutput(useEdit((s) => s.output), tier)
  const style = useEdit((s) => s.style)
  const set = useEdit((s) => s.set)
  const [busy, setBusy] = useState(false)
  const patch = (p: Partial<Output>) => set({ output: { ...out, ...p } })
  const toggleFormat = (f: OutFormat) => {
    const has = out.formats.includes(f)
    if (has && out.formats.length === 1) return
    patch({ formats: OUT_FORMATS.filter((x) => (x === f ? !has : out.formats.includes(x))) })
    if (!has) onFormat(f)
  }
  const pro = tier === 'pro'
  const saveBrand = (p: Partial<Brand>) => { const { logoSrc: _src, ...b } = brand || { logoSrc: null }; const next = { ...b, ...p }; onBrand({ ...next, logoSrc: p.logo === null ? null : brand?.logoSrc || null }); api.saveBrand(next).then(onBrand).catch(() => toast(t('failed'), { err: true })) }
  const logo = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    try { onBrand(await api.saveLogo(file)) } catch { toast(t('logoBad'), { err: true }) } finally { setBusy(false) }
  }

  return (
    <div className="style">
      <h3>{t('formatsT')}</h3>
      <div className="formats">
        {OUT_FORMATS.map((f) => {
          const need = lockedBy('format', f, tier)
          const on = out.formats.includes(f)
          return (
            <button key={f} type="button" className={`fmt${on ? ' on' : ''}${need ? ' locked' : ''}`} aria-pressed={on} aria-disabled={!!need}
              onClick={() => (need ? toast(t('needTier', { name: f, tier: tierName(need) || '' })) : toggleFormat(f))}>
              <i style={{ width: SHAPE[f][0], height: SHAPE[f][1] }} /><b>{f}</b><small>{need ? <><Lock />{tierName(need)}</> : t(`f_${f.replace(':', 'x')}` as 'f_9x16')}</small>
            </button>
          )
        })}
      </div>
      <p className="hint">{t('formatsHint')}</p>

      <h3>{t('qualityT')}</h3>
      <div className="chips">
        {([['540p', t('q_540p')], ['1080p', '1080p'], ['2k', '2K']] as const).map(([q, label]) => <Opt key={q} group="quality" value={q} tier={tier} on={out.quality === q} label={label} onPick={() => patch({ quality: q })} />)}
      </div>
      <h3>{t('fpsT')}</h3>
      <div className="chips">
        {([30, 60] as const).map((f) => <Opt key={f} group="fps" value={f} tier={tier} on={out.fps === f} label={String(f)} onPick={() => patch({ fps: f })} />)}
      </div>
      {(out.quality === '2k' || out.fps === 60) && <p className="hint">{t('slowHint')}</p>}

      <h3>{t('fileT')}</h3>
      <Switch on label="MP4" hint={t('mp4Hint')} disabled onChange={() => {}} />
      <Switch on={out.gif} label={t('gifT')} hint={t('gifHint')} onChange={(gif) => patch({ gif })} />
      <p className="lbl2">{t('alphaT')}</p>
      <div className="chips">
        {(['none', 'mov', 'webm'] as const).map((a) => a === 'none'
          ? <button key={a} type="button" className={`chip${out.alpha === a ? ' on' : ''}`} aria-pressed={out.alpha === a} onClick={() => patch({ alpha: a })}>{t('alphaNone')}</button>
          : <Opt key={a} group="file" value="alpha" tier={tier} on={out.alpha === a} label={a === 'mov' ? 'MOV' : 'WebM'} onPick={() => patch({ alpha: a })} />)}
      </div>
      <p className="hint">{t('alphaHint')}</p>

      <h3>{t('brandT')}{!pro && <span className="need"><Lock />Pro</span>}</h3>
      <fieldset disabled={!pro} className="fs">
        <Switch on={style?.brand === true} label={t('brandOn')} hint={t('brandHint')} onChange={(on) => set({ style: { ...(style || { preset: 'classic' }), brand: on } })} />
        <div className="row-c">
          <span className="l">{t('textColor')}</span>
          <label className="colorin"><input type="color" value={brand?.text || '#ffffff'} onChange={(e) => onBrand({ ...brand!, text: e.target.value })} onBlur={(e) => saveBrand({ text: e.target.value })} /><span>{brand?.text || '—'}</span></label>
          <span className="l">{t('accentColor')}</span>
          <label className="colorin"><input type="color" value={brand?.accent || '#fbe7a1'} onChange={(e) => onBrand({ ...brand!, accent: e.target.value })} onBlur={(e) => saveBrand({ accent: e.target.value })} /><span>{brand?.accent || '—'}</span></label>
        </div>
        <div className="two">
          {([['hookFont', t('hookFont')], ['subFont', t('subFont')]] as const).map(([k, label]) => (
            <label key={k}>{label}
              <select className="field" value={brand?.[k] || ''} onChange={(e) => saveBrand({ [k]: e.target.value || null })}>
                <option value="">{t('fontAuto')}</option>
                {FONTS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </label>
          ))}
        </div>
        <div className="logo-row">
          <span className="logo-box">{brand?.logoSrc ? <img src={brand.logoSrc} alt={t('logoT')} /> : t('logoT')}</span>
          <label className="btn">{busy ? t('saving') : brand?.logoSrc ? t('logoChange') : t('logoAdd')}<input type="file" accept="image/*" hidden disabled={!pro || busy} onChange={(e) => { logo(e.target.files?.[0]); e.target.value = '' }} /></label>
          {brand?.logoSrc && <button type="button" className="btn danger" onClick={() => saveBrand({ logo: null })}>{t('logoDrop')}</button>}
        </div>
      </fieldset>
    </div>
  )
}
