import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { HousekeepingBoard, HousekeepingChange, HousekeepingResult, RoomCalendarData } from '@/types/roomPlan'
import { http } from './client'
import { keys } from './queries'

const housekeepingKey = ['housekeeping'] as const

/** Lịch theo phòng. Khoá nằm dưới `calendar`: mọi thao tác trên đơn làm mới lịch là làm mới luôn. */
export const useRoomCalendar = (from: string, days: number, enabled: boolean) =>
  useQuery({
    queryKey: [...keys.calendar, 'rooms', from, days],
    queryFn: () => http.get<RoomCalendarData>('/admin/calendar/rooms', { params: { from, days } }).then((r) => r.data),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
    enabled,
  })

export const useHousekeeping = () =>
  useQuery({
    queryKey: housekeepingKey,
    queryFn: () => http.get<HousekeepingBoard>('/admin/housekeeping/rooms').then((r) => r.data),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  })

/** Đổi tình trạng dọn một hay nhiều phòng; kết quả và lỗi hiện ngay trên trang. */
export function useUpdateHousekeeping() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (changes: HousekeepingChange[]) =>
      http.patch<HousekeepingResult>('/admin/housekeeping/rooms', { changes }).then((r) => r.data),
    // Chờ danh sách mới về rồi mới mở lại nút, không bấm nhầm trên dữ liệu cũ
    onSettled: () =>
      Promise.all([housekeepingKey, keys.board, keys.units].map((queryKey) => queryClient.invalidateQueries({ queryKey }))),
  })
}
