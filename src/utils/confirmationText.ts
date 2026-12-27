import type { HomestayInfo } from '@/types/content'
import type { ReservationGroup } from '@/types/group'
import type { Reservation } from '@/types/reservation'
import { formatVND } from '@/utils/money'
import { formatDateTime, formatStayDate, guestLabel } from '@/utils/stay'

/** "14:00:00" → "14:00" */
const hhmm = (time: string) => time.slice(0, 5)

interface Money {
  total: number
  /** undefined = người đang xem không có quyền xem sổ: bỏ các dòng đã thu / còn lại. */
  net?: number
}

/** Các phòng còn hiệu lực của đoàn, gộp phòng giống nhau: "2 phòng Standard Double". */
function groupRoomsText(group: ReservationGroup): string {
  const count = new Map<string, number>()
  for (const o of group.orders) {
    if (o.reservationStatus === 'cancelled' || o.reservationStatus === 'no_show') continue
    count.set(o.roomTypeName, (count.get(o.roomTypeName) ?? 0) + 1)
  }
  return [...count].map(([name, n]) => `${n} phòng ${name}`).join(', ')
}

/** Tin nhắn xác nhận để lễ tân dán vào Zalo / SMS. Đơn đoàn: một tin chung cho cả đoàn. */
export function confirmationText(r: Reservation, home: HomestayInfo, money: Money, group?: ReservationGroup): string {
  const { total, net } = money
  const due = net === undefined ? 0 : Math.max(0, total - net)
  const held = r.status === 'pending_payment' && r.holdExpiresAt
  const people = group
    ? group.orders
        .filter((o) => o.reservationStatus !== 'cancelled' && o.reservationStatus !== 'no_show')
        .reduce((sum, o) => ({ adults: sum.adults + o.adults, children: sum.children + o.children }), { adults: 0, children: 0 })
    : r
  return [
    held ? `${home.name} đang giữ phòng cho quý khách` : `${home.name} xác nhận đặt phòng`,
    group ? `Mã đoàn: ${group.groupCode}` : `Mã đơn: ${r.code}`,
    `Khách: ${r.guest.title === 'ms' ? 'Bà' : 'Ông'} ${r.guest.fullName}`,
    `Nhận phòng: ${formatStayDate(r.checkIn)}, từ ${hhmm(home.checkInTime)}`,
    `Trả phòng: ${formatStayDate(r.checkOut)}, trước ${hhmm(home.checkOutTime)} (${r.nights} đêm)`,
    `Phòng: ${group ? groupRoomsText(group) : `${r.roomName}${r.roomNumber ? ` (phòng ${r.roomNumber})` : ''}`}, ${guestLabel(people.adults, people.children)}`,
    ...(group ? [] : [`Gói giá: ${r.ratePlanName}`]),
    `Tổng tiền: ${formatVND(total)}`,
    ...(net === undefined ? [] : [`Đã thu: ${formatVND(net)}`, `Còn lại: ${formatVND(due)}`]),
    ...(held && r.holdExpiresAt ? [`Giữ phòng đến ${formatDateTime(r.holdExpiresAt)}. Quá giờ này chưa thanh toán, đơn tự huỷ.`] : []),
    ...(home.address ? [`Địa chỉ: ${home.address}`] : []),
    ...(home.phone ? [`Điện thoại: ${home.phone}`] : []),
  ].join('\n')
}

/** Chép vào bộ nhớ tạm; trang chạy http (không có Clipboard API) thì dùng cách cũ. false = trình duyệt chặn cả hai. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // bị từ chối quyền: thử cách cũ
  }
  const area = document.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', '')
  area.style.position = 'fixed'
  area.style.opacity = '0'
  const focused = document.activeElement as HTMLElement | null
  document.body.appendChild(area)
  area.select()
  try {
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    area.remove()
    focused?.focus()
  }
}
