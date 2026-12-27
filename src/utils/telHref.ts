/**
 * Số điện thoại hiển thị → liên kết gọi: "0900 000 000" → "tel:+84900000000", "+82 10…" giữ mã nước, "1900 1234" giữ nguyên.
 * Nhiều số trong một ô thì lấy số đầu. Không đọc ra số nào thì null.
 */
export function telHref(phone: string | undefined): string | null {
  const first = (phone ?? '').split(/[/,;|]| [-–—] /)[0].replace('(0)', '')
  const digits = first.replace(/\D/g, '')
  if (digits.length < 3) return null
  if (first.trim().startsWith('+')) return `tel:+${digits}`
  if (/^0\d{9,10}$/.test(digits)) return `tel:+84${digits.slice(1)}`
  if (/^84\d{9}$/.test(digits)) return `tel:+${digits}`
  return `tel:${digits}`
}
