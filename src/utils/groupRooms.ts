import type { Room } from '@/types/homestay'
import type { QuoteRequest } from '@/types/reservation'

/** Khớp GroupDtos.Create của be_admin. */
export const GROUP_ROOMS_MAX = 20

/** Một dòng phòng thêm ở form tạo đơn: `count` phòng giống hệt nhau. */
export interface ExtraRoom {
  roomId?: string
  ratePlanId?: string
  adults?: number | null
  children?: number | null
  count?: number | null
}

export interface GroupFormValues {
  /** Số phòng giống dòng đầu. */
  roomCount?: number | null
  extraRooms?: (ExtraRoom | undefined)[]
}

/**
 * Danh sách phòng của đoàn, mỗi phần tử một phòng; null = đơn lẻ (hoặc còn dòng chưa điền xong, xem {@link groupIncomplete}).
 * Dịch vụ thêm tính một lần nên chỉ nằm ở phòng đầu; mã ưu đãi áp cho từng phòng.
 */
export function groupRooms(first: QuoteRequest | null, values?: GroupFormValues): QuoteRequest[] | null {
  if (!first) return null
  const { addons, ...stay } = first
  const same = Math.max(1, values?.roomCount ?? 1)
  const rooms: QuoteRequest[] = [{ ...stay, addons }]
  for (let i = 1; i < same; i++) rooms.push({ ...stay, addons: [] })
  for (const extra of values?.extraRooms ?? []) {
    if (!extra?.roomId || !extra.ratePlanId || !extra.adults) continue
    const room: QuoteRequest = {
      ...stay,
      roomId: extra.roomId,
      ratePlanId: extra.ratePlanId,
      adults: extra.adults,
      children: extra.children ?? 0,
      addons: [],
    }
    for (let i = 0; i < Math.max(1, extra.count ?? 1); i++) rooms.push(room)
  }
  return rooms.length > 1 ? rooms : null
}

export type GroupProblem =
  | { kind: 'units'; roomId: string; available: number; needed: number }
  | { kind: 'guests'; roomId: string }
  | { kind: 'promo'; roomId: string; text: string }

/** Câu báo vì sao đoàn chưa đặt được, gọi tên hạng phòng. */
export function groupProblemText(problem: GroupProblem | null, rooms: Room[]): string | null {
  if (!problem) return null
  const name = rooms.find((room) => room.id === problem.roomId)?.name ?? 'Hạng phòng'
  if (problem.kind === 'units') return `${name} chỉ còn ${problem.available} phòng trong thời gian này, đoàn cần ${problem.needed} phòng.`
  if (problem.kind === 'guests') return `${name}: số khách vượt quá sức chứa một phòng.`
  return `${name}: ${problem.text}`
}

/** Có dòng phòng thêm chưa chọn đủ hạng, gói, số khách: chưa được tạo đơn. */
export const groupIncomplete = (values?: GroupFormValues) =>
  (values?.extraRooms ?? []).some((extra) => !extra?.roomId || !extra.ratePlanId || !extra.adults || !extra.count)
