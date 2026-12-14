export type GuideId = 'start' | 'cut' | 'script' | 'style' | 'timeline' | 'help'
export interface Guide { id: GuideId; title: string; sub: string; steps: { title: string; text: string }[]; tip: string }
export const GUIDE_IDS: GuideId[]
export const VIDEO_LANGS: string[]
export function videoLang(lang: string): string
export function guides(lang: string): Guide[]
