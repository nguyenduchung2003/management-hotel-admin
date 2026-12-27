/** Biến chèn được vào chữ, ví dụ {gio_nhan_phong}. value rỗng = homestay không có quy định này. */
export interface TextVariable {
  name: string
  label: string
  value: string
}

export type TextBody = Record<string, unknown>

/** Một khối chữ trên website khách. */
export interface TextBlock {
  key: string
  enabled: boolean
  /** Luôn hiện, không tắt được. */
  required: boolean
  /** Chữ mẫu, chủ homestay chưa đọc lại; lưu lần đầu thì hết. */
  sample: boolean
  /** Chống hai người sửa đè nhau. */
  version: number
  updatedAt: string | null
  body: TextBody
}

export interface SiteTextOverview {
  variables: TextVariable[]
  blocks: TextBlock[]
}
