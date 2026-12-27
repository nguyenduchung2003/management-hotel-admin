import { useQueryClient } from '@tanstack/react-query'
import { ApiError } from '@/api/client'
import { invalidateMoney } from '@/api/mutations'
import { keys } from '@/api/queries'
import type { Reservation } from '@/types/reservation'
import { formatVND } from '@/utils/money'

/** Máy chủ có thể đã ghi mà trả lời không về tới (mất mạng, hết giờ chờ, lỗi 5xx). */
const outcomeUnknown = (error: unknown) => !(error instanceof ApiError) || error.status === 0 || error.status >= 500

/**
 * Gửi một thao tác sửa tiền của đơn (thêm / huỷ dịch vụ, đổi ngày trả) kèm tổng đang hiện. Lỗi thì tải lại đơn, sổ thu và
 * số tính thử rồi ném lỗi cho hộp thoại hiện ra; KHÔNG tự gửi lại — lễ tân phải xem số mới và xác nhận lần nữa.
 */
export function useFolioSubmit(reservation: Reservation) {
  const queryClient = useQueryClient()
  const { code } = reservation

  async function reload(): Promise<Reservation | undefined> {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: keys.detail(code) }),
      queryClient.invalidateQueries({ queryKey: keys.payments(code) }),
    ])
    const state = queryClient.getQueryState<Reservation>(keys.detail(code))
    return state?.status === 'success' ? state.data : undefined
  }

  return async (options: {
    /** Tổng đơn hiện tại theo số tính thử. */
    currentTotal: number
    expectedTotal: number
    send: () => Promise<unknown>
    /** Tính lại tổng sau thao tác từ dữ liệu vừa tải lại. */
    freshTotal: (fresh: Reservation | undefined) => Promise<number | undefined>
    /** Đơn vừa tải lại đã có thay đổi này chưa (dùng khi không rõ lần gửi vừa rồi đã ghi hay chưa). */
    applied: (fresh: Reservation) => boolean
  }) => {
    // Đơn đã đổi so với màn hình phía sau (người khác sửa, hoặc lần gửi trước đã ghi mà mất trả lời): xem lại đã, tránh ghi hai lần
    if (options.currentTotal !== reservation.quote.total) {
      await reload()
      throw new Error(
        `Đơn vừa có thay đổi khác: tổng hiện tại là ${formatVND(options.currentTotal)}, không phải ${formatVND(reservation.quote.total)}. Đã tải lại đơn, hãy đóng hộp thoại xem đơn trước khi xác nhận tiếp.`,
      )
    }
    try {
      await options.send()
    } catch (error) {
      const fresh = await reload()
      if (outcomeUnknown(error) && fresh && options.applied(fresh)) {
        invalidateMoney(queryClient)
        return
      }
      const total = await options.freshTotal(fresh).catch(() => undefined)
      if (error instanceof ApiError && error.status === 409 && total !== undefined && total !== options.expectedTotal) {
        throw new Error(
          `Số tiền của đơn vừa đổi: tổng mới là ${formatVND(total)}, không phải ${formatVND(options.expectedTotal)}. Chưa ghi gì, hãy xem lại số liệu rồi xác nhận lại.`,
          { cause: error },
        )
      }
      throw error
    }
  }
}
