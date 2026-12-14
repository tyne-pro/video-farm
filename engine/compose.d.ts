// Типы сборки страницы ролика (сам код — compose.js)
import type { OutFormat, OutQuality } from './style.js'
import type { FarmProps } from './project.js'
export const FORMATS: Record<OutFormat, [number, number]>
export const FORMAT_IDS: OutFormat[]
export const QUALITY: Record<OutQuality, number>
export function outputSize(format?: OutFormat, quality?: OutQuality): { width: number; height: number; k: number }
export function mediaKey(props: FarmProps, format: OutFormat): string
export function runtimeProps(props: FarmProps): Record<string, unknown>
export function buildHtml(props: FarmProps, opts: { format?: OutFormat; quality?: OutQuality; alpha?: boolean; runtime: string; engineSrc?: string | null }): string
