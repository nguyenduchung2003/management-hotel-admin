export type LookupType = 'expense_category' | 'ota_channel' | 'room_category' | 'contact_topic'

/** Một lựa chọn trong danh mục (Cài đặt → Danh mục). `code` nằm trong dữ liệu và không đổi, `label` đổi được. */
export interface LookupItem {
  id: number
  code: string
  label: string
  sortOrder: number
  /** false = đã tắt: không chọn được cho dữ liệu mới, dữ liệu cũ vẫn hiện tên. */
  active: boolean
  /** Mục hệ thống: chỉ đổi được tên. */
  system: boolean
  /** Đang có dữ liệu dùng (chỉ có khi hỏi kèm usage). */
  used?: boolean
}
