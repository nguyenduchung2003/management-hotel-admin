import { keepPreviousData, skipToken, useQuery } from '@tanstack/react-query'
import type { AvailabilityQuery, DeskCheckOutInput, DeskCollect, DeskCreateInput, ReturningGuest, TypeAvailability, UsablePromotion } from '@/types/desk'
import { formatVND } from '@/utils/money'
import { type BeReservationDetail, createReservationToBe, toId } from './adapters'
import { http } from './client'
import { useMoneyMutation } from './mutations'
import { keys } from './queries'

// API gộp của quầy lễ tân: mỗi lời gọi là một transaction ở máy chủ, cần đủ quyền của từng việc.

type Order = Pick<BeReservationDetail, 'code' | 'roomNumber' | 'paymentStatus' | 'reservationStatus'>

const order = (code: string, action: string, body: unknown) =>
  http.post<Order>(`/admin/reservations/${encodeURIComponent(code)}/${action}`, body).then((r) => r.data)

const unit = (unitId?: string) => (unitId ? toId(unitId) : null)

export const useCollectAndCheckIn = () =>
  useMoneyMutation({
    mutationFn: (vars: { code: string; unitId?: string; collect: DeskCollect }) =>
      order(vars.code, 'collect-and-check-in', { roomId: unit(vars.unitId), collect: vars.collect }),
    success: (r, { collect }) => `Đã thu ${formatVND(collect.amount)} và nhận phòng ${r.roomNumber ?? ''}.`,
  })

export const useCollectAndCheckOut = () =>
  useMoneyMutation({
    mutationFn: ({ code, ...body }: DeskCheckOutInput & { code: string }) => order(code, 'collect-and-check-out', body),
    success: (_, { collect }) => `Đã thu ${formatVND(collect.amount)} và trả phòng.`,
  })

/** Lỗi do trang xử lý (giá đổi, hết phòng, trùng mã giao dịch, lần gửi trước đã tạo đơn). */
export const useDeskCreate = () =>
  useMoneyMutation({
    mutationFn: ({ order: input, deposit, checkIn, unitId }: DeskCreateInput) =>
      http
        .post<Order>('/admin/desk/reservations', { order: createReservationToBe(input), deposit: deposit ?? null, checkIn, roomId: checkIn ? unit(unitId) : null })
        .then((r) => r.data),
    success: (r, { checkIn }) => (checkIn ? `Đã tạo đơn ${r.code} và nhận phòng ${r.roomNumber ?? ''}.` : `Đã tạo đơn ${r.code}.`),
  })

/** Nằm dưới `reservations` để tạo / huỷ đơn ở máy này làm mới số phòng trống ngay. */
export const useAvailability = (query: AvailabilityQuery | null) =>
  useQuery({
    queryKey: [...keys.reservations, 'availability', query],
    queryFn: query
      ? () => http.get<TypeAvailability[]>('/admin/desk/availability', { params: { ...query, ratePlanId: toId(query.ratePlanId) } }).then((r) => r.data)
      : skipToken,
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  })

export const useUsablePromotions = (query: { roomId: string; ratePlanId: string; checkIn: string; checkOut: string } | null) =>
  useQuery({
    queryKey: [...keys.reservations, 'usable-promotions', query],
    queryFn: query
      ? () =>
          http
            .get<UsablePromotion[]>('/admin/desk/promotions', {
              params: { roomTypeId: toId(query.roomId), ratePlanId: toId(query.ratePlanId), checkIn: query.checkIn, checkOut: query.checkOut },
            })
            .then((r) => r.data)
      : skipToken,
  })

/** Gửi bằng POST để số điện thoại không nằm trên URL; rời màn là xoá khỏi bộ nhớ đệm. */
export const useReturningGuests = (phone: string | null) =>
  useQuery({
    queryKey: ['desk', 'returning-guests', phone],
    queryFn: phone ? () => http.post<ReturningGuest[]>('/admin/desk/returning-guests', { phone }).then((r) => r.data) : skipToken,
    gcTime: 0,
    retry: false,
  })
