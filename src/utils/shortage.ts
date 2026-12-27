import { ApiError } from '@/api/client'

/** 409 do số phòng bán còn lại ít hơn số đơn đã nhận: máy chủ nêu các mã đơn ở `errors.shortage`. */
export function shortageOf(error: unknown): string[] | null {
  if (!(error instanceof ApiError) || error.status !== 409) return null
  const codes = (error.data as { errors?: { shortage?: string } } | undefined)?.errors?.shortage
  return codes === undefined ? null : codes.split(',').map((code) => code.trim()).filter(Boolean)
}
