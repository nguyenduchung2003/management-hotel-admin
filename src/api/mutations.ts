import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { App } from 'antd'
import type {
  AddAddonLineInput,
  CancelReservationInput,
  CheckOutInput,
  ConfirmPaymentInput,
  NoShowInput,
  RebookInput,
  Reservation,
  StayChangeInput,
  VoidAddonLineInput,
} from '@/types/reservation'
import { formatVND } from '@/utils/money'
import { canShortenStay } from '@/utils/reservationRules'
import * as api from './admin'
import { keys } from './queries'

/**
 * Sau mọi thao tác tiền: làm mới mọi nơi hiển thị tiền. `keys.reservations` là tiền tố của chi tiết đơn, sổ thu/hoàn,
 * hoá đơn và thanh toán online của đơn. Không cập nhật lạc quan (optimistic) cho tiền — luôn lấy lại từ máy chủ.
 */
export function invalidateMoney(queryClient: QueryClient) {
  for (const queryKey of [
    keys.reservations,
    keys.stats,
    keys.board,
    keys.calendar,
    keys.units,
    keys.paymentIssues,
    keys.bankTransactions,
    keys.cashBook,
    keys.receivables,
  ]) {
    void queryClient.invalidateQueries({ queryKey })
  }
}

/**
 * Mutation tiền dùng trong hộp thoại: báo thành công + làm mới mọi query tiền; lỗi KHÔNG bật toast —
 * hộp thoại hiện nguyên `message` của máy chủ ngay trong form để lễ tân sửa và gửi lại (cùng requestId).
 */
export function useMoneyMutation<TVars, TResult>(options: {
  mutationFn: (vars: TVars) => Promise<TResult>
  success: string | ((result: TResult, vars: TVars) => string)
}) {
  const queryClient = useQueryClient()
  const { message } = App.useApp()
  return useMutation({
    mutationFn: options.mutationFn,
    onSuccess: (result, vars) => {
      invalidateMoney(queryClient)
      void message.success(typeof options.success === 'function' ? options.success(result, vars) : options.success)
    },
  })
}

/** Các thao tác trên một đặt phòng; sau mỗi thao tác làm mới danh sách, thống kê và lịch. */
export function useReservationActions() {
  const queryClient = useQueryClient()
  const { message } = App.useApp()

  const done = (text: string) => (reservation: Reservation) => {
    queryClient.setQueryData(keys.detail(reservation.code), reservation)
    void queryClient.invalidateQueries({ queryKey: keys.reservations })
    void queryClient.invalidateQueries({ queryKey: keys.stats })
    void queryClient.invalidateQueries({ queryKey: keys.calendar })
    void queryClient.invalidateQueries({ queryKey: keys.board })
    void queryClient.invalidateQueries({ queryKey: keys.units })
    // Huỷ đơn đã thu tiền / hoàn tiền làm mở hoặc đóng việc đối soát
    void queryClient.invalidateQueries({ queryKey: keys.paymentIssues })
    void queryClient.invalidateQueries({ queryKey: keys.bankTransactions })
    void queryClient.invalidateQueries({ queryKey: keys.cashBook })
    void queryClient.invalidateQueries({ queryKey: keys.receivables })
    void message.success(text)
  }
  const failed = (error: Error) => {
    void message.error(error.message)
  }

  // Xác nhận thanh toán, trả phòng, không đến, huỷ đơn, hoàn tác chạy trong hộp thoại có form → lỗi hiện trong hộp thoại, không bật toast.
  const confirmPayment = useMutation({
    mutationFn: (vars: { code: string; input: ConfirmPaymentInput }) => api.confirmPayment(vars.code, vars.input),
    onSuccess: (reservation, { input }) =>
      done(
        reservation.paymentStatus === 'unpaid' && input.amount
          ? `Đã ghi thu ${formatVND(input.amount)}, đơn còn phần chưa thu.`
          : 'Đã xác nhận thanh toán.',
      )(reservation),
  })
  const checkIn = useMutation({
    mutationFn: (vars: { code: string; unitId?: string }) => api.checkIn(vars.code, vars.unitId),
    onSuccess: (reservation) => done(`Đã nhận phòng ${reservation.roomNumber ?? ''} cho khách.`)(reservation),
    onError: failed,
  })
  const moveRoom = useMutation({
    mutationFn: (vars: { code: string; unitId: string }) => api.moveRoom(vars.code, vars.unitId),
    onSuccess: (reservation) => done(`Đã chuyển khách sang phòng ${reservation.roomNumber}.`)(reservation),
    onError: failed,
  })
  const checkOut = useMutation({
    mutationFn: (vars: { code: string; input?: CheckOutInput }) => api.checkOut(vars.code, vars.input),
    onSuccess: done('Đã trả phòng.'),
  })
  const noShow = useMutation({
    mutationFn: (vars: { code: string; input: NoShowInput }) => api.markNoShow(vars.code, vars.input),
    onSuccess: done('Đã đánh dấu khách không đến.'),
  })
  const cancel = useMutation({
    mutationFn: (vars: { code: string; input: CancelReservationInput }) => api.cancelReservation(vars.code, vars.input),
    onSuccess: done('Đã huỷ đặt phòng.'),
  })
  const undoCheckIn = useMutation({
    mutationFn: (vars: { code: string; reason: string }) => api.undoCheckIn(vars.code, vars.reason),
    onSuccess: done('Đã hoàn tác nhận phòng. Đơn về trạng thái đã xác nhận.'),
  })
  const undoNoShow = useMutation({
    mutationFn: (vars: { code: string; reason: string }) => api.undoNoShow(vars.code, vars.reason),
    onSuccess: done('Đã mở lại đơn.'),
  })
  const update = useMutation({
    mutationFn: (vars: { code: string; input: Parameters<typeof api.updateReservation>[1] }) =>
      api.updateReservation(vars.code, vars.input),
    onSuccess: done('Đã lưu thay đổi.'),
    onError: failed,
  })

  // Sửa tiền của đơn (dịch vụ, ngày trả) chạy trong hộp thoại → lỗi hiện trong hộp thoại, không bật toast.
  const addAddon = useMutation({
    mutationFn: (vars: { code: string; input: AddAddonLineInput }) => api.addAddonLine(vars.code, vars.input),
    onSuccess: done('Đã thêm dịch vụ vào đơn.'),
  })
  const voidAddon = useMutation({
    mutationFn: (vars: { code: string; lineId: number; input: VoidAddonLineInput }) => api.voidAddonLine(vars.code, vars.lineId, vars.input),
    onSuccess: done('Đã huỷ dòng dịch vụ.'),
  })
  const changeStay = useMutation({
    mutationFn: (vars: { code: string; input: StayChangeInput }) => api.changeStay(vars.code, vars.input),
    onSuccess: (reservation) => {
      const leaving = reservation.status === 'checked_in' && !canShortenStay(reservation)
      done(leaving ? 'Đã đổi ngày trả phòng. Khách đi thì bấm “Trả phòng” để hoàn tất.' : 'Đã đổi ngày trả phòng.')(reservation)
    },
  })

  const rebook = useMutation({
    mutationFn: (vars: { code: string; input: RebookInput }) => api.rebook(vars.code, vars.input),
    onSuccess: done('Đã đổi hạng phòng / ngày ở của đơn.'),
  })

  return { confirmPayment, checkIn, moveRoom, checkOut, noShow, cancel, undoCheckIn, undoNoShow, update, addAddon, voidAddon, changeStay, rebook }
}

export function useCreateReservation() {
  const queryClient = useQueryClient()
  const { message } = App.useApp()

  return useMutation({
    mutationFn: api.createReservation,
    onSuccess: (reservation) => {
      queryClient.setQueryData(keys.detail(reservation.code), reservation)
      void queryClient.invalidateQueries({ queryKey: keys.reservations })
      void queryClient.invalidateQueries({ queryKey: keys.stats })
      void queryClient.invalidateQueries({ queryKey: keys.calendar })
      void queryClient.invalidateQueries({ queryKey: keys.board })
      // Tạo đơn "đã thanh toán" ghi một dòng thu vào sổ
      void queryClient.invalidateQueries({ queryKey: keys.cashBook })
      void queryClient.invalidateQueries({ queryKey: keys.receivables })
      void message.success(`Đã tạo đặt phòng ${reservation.code}.`)
    },
    // Lỗi do trang xử lý: 409 có thể là giá đã đổi (hỏi lại lễ tân) hoặc hết phòng / trùng mã giao dịch (báo lỗi).
  })
}

/**
 * Mutation cho các trang danh mục/nội dung: báo thành công/thất bại và làm mới các query liên quan.
 * `invalidate` = các khoá query cần làm mới sau khi lưu.
 * `handleError` trả về true khi màn hình tự hiện lỗi (cạnh ô, trong hộp xác nhận) → không bật toast nữa.
 */
export function useSaveMutation<TVars, TResult>(options: {
  mutationFn: (vars: TVars) => Promise<TResult>
  invalidate: readonly (readonly unknown[])[]
  success: string
  handleError?: (error: Error, vars: TVars) => boolean
}) {
  const queryClient = useQueryClient()
  const { message } = App.useApp()
  return useMutation({
    mutationFn: options.mutationFn,
    onSuccess: () => {
      for (const queryKey of options.invalidate) void queryClient.invalidateQueries({ queryKey })
      void message.success(options.success)
    },
    onError: (error: Error, vars) => {
      if (options.handleError?.(error, vars)) return
      // Lỗi nghiệp vụ dài (nêu ngày, mã đơn) cần thời gian đọc hơn 3 giây mặc định
      void message.error(error.message, error.message.length > 80 ? 8 : 3)
    },
  })
}

/** Đóng một việc đối soát (đã hoàn tiền/đã xử lý ngoài hệ thống) — làm mới hàng đợi, huy hiệu menu và chi tiết đơn. */
export function useResolvePaymentIssue() {
  const queryClient = useQueryClient()
  const { message } = App.useApp()
  return useMutation({
    mutationFn: (vars: { id: number; note: string }) => api.resolvePaymentIssue(vars.id, vars.note),
    onSuccess: (issue) => {
      void queryClient.invalidateQueries({ queryKey: keys.paymentIssues })
      if (issue.reservationCode) void queryClient.invalidateQueries({ queryKey: keys.onlinePayments(issue.reservationCode) })
      void queryClient.invalidateQueries({ queryKey: keys.bankTransactions })
      void message.success('Đã đánh dấu việc là đã xử lý.')
    },
  })
}
