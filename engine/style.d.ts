// Типы стиля ролика для страницы редактора (сам код — style.js)
export interface FontInfo { id: string; name: string; w: number; i?: boolean; g: 'display' | 'hand' | 'text' }
export type AccentMode = 'color' | 'marker' | 'glow' | 'bigger'
export type Backing = 'shadow' | 'plate' | 'outline' | 'none'
export type CapAnim = 'classic' | 'karaoke' | 'pop' | 'type' | 'bounce' | 'orbit'
export type HookAnim = 'classic' | 'title' | 'kinetic' | 'sticker'
export type Transition = 'auto' | 'hard' | 'zoom' | 'wipe' | 'whip' | 'mix'
export interface Motion { capAnim?: CapAnim; hookAnim?: HookAnim; transition?: Transition; progress?: boolean; author?: string; cta?: string; brand?: boolean }
export type OutFormat = '9:16' | '4:5' | '1:1' | '16:9'
export type OutQuality = '540p' | '1080p' | '2k'
export interface Output { formats: OutFormat[]; quality: OutQuality; fps: 30 | 60; gif: boolean; alpha: 'none' | 'mov' | 'webm' }
export interface Brand { accent?: string | null; text?: string | null; hookFont?: string | null; subFont?: string | null; logo?: string | null }
export type Tier = 'demo' | 'premium' | 'pro'
export interface Style extends Motion { preset: string; hookFont?: string | null; subFont?: string | null; text?: string | null; accent?: string; accentMode?: AccentMode; backing?: Backing; ownFont?: boolean }
export const FONTS: FontInfo[]
export const FONT: Record<string, FontInfo>
export const ACCENT_MODES: AccentMode[]
export const BACKINGS: Backing[]
export const TEXT_SWATCHES: string[]
export const ACCENT_SWATCHES: string[]
export const PRESETS: Record<string, Required<Omit<Style, 'preset' | 'ownFont' | keyof Motion>>>
export const PRESET_IDS: string[]
export const DEMO_PRESETS: string[]
export function tierOf(limits: unknown): 'demo' | 'premium' | 'pro'
export function resolveStyle(style: Style | null | undefined, tier: string | null | undefined): Required<Style>
export function isLight(hex: string): boolean
export function googleFamily(f: FontInfo): string
export const CAP_ANIMS: CapAnim[]
export const HOOK_ANIMS: HookAnim[]
export const TRANSITIONS: Transition[]
export const OPTION_TIER: Record<string, Record<string, Tier>>
export function allowed(group: string, value: string | number, tier: string | null | undefined): boolean
export interface AutoStyle { preset?: string; capAnim?: CapAnim; hookAnim?: HookAnim; transition?: Transition; accent?: string; progress?: boolean; cta?: string }
export function autoMenu(tier: string | null | undefined): { preset: string[]; capAnim: CapAnim[]; hookAnim: HookAnim[]; transition: Transition[]; accent: string[]; cta: boolean }
export function autoStyle(ai: unknown, tier: string | null | undefined): AutoStyle | null
export function applyAuto<T extends object>(style: T | null | undefined, auto: AutoStyle | null | undefined, keep?: string[]): T
export const OUT_FORMATS: OutFormat[]
export const OUT_QUALITY: OutQuality[]
export const OUT_FPS: (30 | 60)[]
export const OUT_ALPHA: Output['alpha'][]
export const DEFAULT_OUTPUT: Output
export function resolveOutput(output: Partial<Output> | null | undefined, tier: string | null | undefined): Output
export function applyBrand<T extends Style>(style: T, brand: Brand | null | undefined): T
