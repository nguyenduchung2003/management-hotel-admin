import { useMutation, useQuery, useQueryClient, type QueryClient, useQueries } from '@tanstack/react-query'
import { App } from 'antd'
import type { CollectGroupInput, CreateGroupInput, ReservationGroup } from '@/types/group'
import type { QuoteRequest } from '@/types/reservation'
import type { GroupProblem } from '@/utils/groupRooms'
import { quoteToBe } from './adapters'
import { fetchQuote } from './admin'
import { http } from './client'
import { invalidateMoney } from './mutations'
import { keys } from './queries'

const path = (groupCode: string) => `/admin/reservation-groups/${encodeURIComponent(groupCode)}`

const fetchGroup = (groupCode: string) => http.get<ReservationGroup>(path(groupCode)).then((r) => r.data)

const createGroup = ({ rooms, ...input }: CreateGroupInput) =>
  http.post<ReservationGroup>('/admin/reservation-groups', { ...input, rooms: rooms.map(quoteToBe) }).then((r) => r.data)

export const collectGroup = (groupCode: string, input: CollectGroupInput) =>
  http.post<ReservationGroup>(`${path(groupCode)}/collect`, input).then((r) => r.data)

/** Khoá nằm dưới `reservations`: thao tác trên bất kỳ đơn nào của đoàn cũng làm mới thẻ đoàn. */
export const useReservationGroup = (groupCode: string) =>
  useQuery({ queryKey: [...keys.reservations, 'group', groupCode], queryFn: () => fetchGroup(groupCode) })

/** Lỗi do trang xử lý (409 có thể là giá đổi, hết phòng, trùng mã giao dịch). */
export function useCreateGroup() {
  const queryClient = useQueryClient()
  const { message } = App.useApp()
  return useMutation({
    mutationFn: createGroup,
    onSuccess: (group) => {
      invalidateMoney(queryClient)
      void message.success(`Đã tạo đoàn ${group.groupCode} gồm ${group.orders.length} phòng.`)
    },
  })
}

const idOf = (room: QuoteRequest) => JSON.stringify(room)

/** Các báo giá khác nhau của đoàn: phòng giống hệt nhau chỉ hỏi máy chủ một lần. */
const distinct = (rooms: QuoteRequest[]) => [...new Map(rooms.map((room) => [idOf(room), room])).values()]

export interface GroupQuoteLine {
  room: QuoteRequest
  count: number
  /** Tiền một phòng; undefined = đang tính. */
  unitTotal?: number
}

/** Báo giá đoàn = cộng báo giá từng phòng, đúng cách máy chủ tính `expectedTotal`. */
export function useGroupQuote(rooms: QuoteRequest[]) {
  const unique = distinct(rooms)
  const queries = useQueries({
    queries: unique.map((room) => ({ queryKey: keys.quote(room), queryFn: () => fetchQuote(room) })),
  })
  const lines: GroupQuoteLine[] = unique.map((room, i) => ({
    room,
    count: rooms.filter((r) => idOf(r) === idOf(room)).length,
    unitTotal: queries[i]?.data?.quote.total,
  }))
  const ready = rooms.length > 0 && queries.every((q) => q.isSuccess)
  return {
    lines,
    ready,
    error: queries.find((q) => q.isError)?.error ?? null,
    refetch: () => void Promise.all(queries.map((q) => q.refetch())),
    total: ready ? lines.reduce((sum, line) => sum + (line.unitTotal ?? 0) * line.count, 0) : undefined,
    /** Vì sao chưa đặt được: hạng nào thiếu phòng, phòng nào quá sức chứa, mã ưu đãi không dùng được. */
    problem: ready ? problemOf(rooms, unique, (i) => queries[i]!.data!) : null,
  }
}

type Quoted = Awaited<ReturnType<typeof fetchQuote>>

function problemOf(rooms: QuoteRequest[], unique: QuoteRequest[], quoteAt: (index: number) => Quoted): GroupProblem | null {
  for (const [i, room] of unique.entries()) {
    const quoted = quoteAt(i)
    const needed = rooms.filter((r) => r.roomId === room.roomId).length
    if (quoted.availableUnits < needed) return { kind: 'units', roomId: room.roomId, available: quoted.availableUnits, needed }
    if (!quoted.fitsGuests) return { kind: 'guests', roomId: room.roomId }
    if (room.promoCode && quoted.promotionError) return { kind: 'promo', roomId: room.roomId, text: quoted.promotionError }
  }
  return null
}

/** Tổng mới của đoàn (bỏ qua bộ nhớ đệm) nếu vẫn đặt được; null = không đặt được. */
export async function freshGroupTotal(queryClient: QueryClient, rooms: QuoteRequest[]): Promise<number | null> {
  const unique = distinct(rooms)
  const quotes = await Promise.all(
    unique.map((room) => queryClient.fetchQuery({ queryKey: keys.quote(room), queryFn: () => fetchQuote(room), staleTime: 0 })),
  )
  if (problemOf(rooms, unique, (i) => quotes[i]!)) return null
  return unique.reduce((sum, room, i) => sum + quotes[i]!.quote.total * rooms.filter((r) => idOf(r) === idOf(room)).length, 0)
}
