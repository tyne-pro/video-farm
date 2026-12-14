import { allowed, OPTION_TIER } from '../../engine/style.js'
import { t, type Key } from './i18n'
import { tierName, toast } from './ui'

export const Lock = () => <svg className="lk" viewBox="0 0 12 12" aria-hidden="true"><path d="M3.5 5V3.8a2.5 2.5 0 0 1 5 0V5M2.8 5h6.4c.4 0 .8.4.8.8v3.4c0 .4-.4.8-.8.8H2.8a.8.8 0 0 1-.8-.8V5.8c0-.4.4-.8.8-.8Z" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" /></svg>

/** З якого тарифу відкрита опція; null — уже доступна */
export const lockedBy = (group: string, value: string | number, tier: string | null) => (allowed(group, value, tier) ? null : OPTION_TIER[group]?.[value] || null)

/** Варіант на вибір. Закритий тарифом не ховаємо: видно, що є і де відкривається */
export function Opt({ group, value, on, tier, label, onPick }: { group: string; value: string | number; on: boolean; tier: string | null; label: string; onPick: () => void }) {
  const need = lockedBy(group, value, tier)
  return (
    <button type="button" className={`chip${on && !need ? ' on' : ''}${need ? ' locked' : ''}`} aria-pressed={on && !need} aria-disabled={!!need}
      onClick={() => (need ? toast(t('needTier', { name: label, tier: tierName(need) || '' })) : onPick())}>
      {label}{need && <span className="need"><Lock />{tierName(need)}</span>}
    </button>
  )
}

export function Switch({ on, label, hint, disabled, onChange }: { on: boolean; label: string; hint?: string; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className={`switch${disabled ? ' off' : ''}`}>
      <span>{label}{hint && <small>{hint}</small>}</span>
      <input type="checkbox" role="switch" checked={on} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    </label>
  )
}

export const optLabel = (prefix: string, id: string) => t(`${prefix}_${id}` as Key)
