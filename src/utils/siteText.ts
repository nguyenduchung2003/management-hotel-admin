import type { TextBody, TextVariable } from '@/types/siteText'
import { slugify } from './slug'

const TOKEN = /\{([^{}]*)\}/g

export type Values = Record<string, string>

export const valuesOf = (variables: TextVariable[]): Values => Object.fromEntries(variables.map((v) => [v.name, v.value]))

/** Thay biến như máy chủ làm; biến không có trong danh sách thì giữ nguyên để người nhập thấy. */
export const fillText = (text: string, values: Values) => text.replace(TOKEN, (raw, name: string) => values[name] ?? raw)

/** Tên biến đang rỗng (homestay không có quy định đó) → website bỏ cả dòng. */
export function emptyVariableIn(text: string, values: Values): string | null {
  for (const [, name] of text.matchAll(TOKEN)) if (values[name] === '') return name
  return null
}

/** 'items[2].answer' của máy chủ → ['items', 2, 'answer'] của form. */
export const fieldPath = (path: string): (string | number)[] =>
  path.split(/[.[\]]+/).filter(Boolean).map((part) => (/^\d+$/.test(part) ? Number(part) : part))

/** Mục chính sách mới chưa có mã neo → sinh từ tên mục, không trùng mã đang có. Mã cũ giữ nguyên vì trang khác dẫn tới. */
export function withSectionIds(body: TextBody): TextBody {
  if (!Array.isArray(body.sections)) return body
  const sections = body.sections as { id?: string; title?: string }[]
  const used = new Set(sections.map((s) => s.id).filter(Boolean))
  return {
    ...body,
    sections: sections.map((section) => {
      if (section.id) return section
      const base = slugify(section.title ?? '').slice(0, 36).replace(/-$/, '') || 'muc'
      let id = base
      for (let n = 2; used.has(id); n++) id = `${base}-${n}`
      used.add(id)
      return { ...section, id }
    }),
  }
}
