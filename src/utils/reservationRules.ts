import type { Reservation, ReservationStatus } from '@/types/reservation';
import { addDays, formatDate, nightsBetween, nowHour, todayISO } from '@/utils/stay';

// Luật chuyển trạng thái để ẩn/khoá nút, khớp ReservationRules.java của be_admin. Máy chủ vẫn tự kiểm tra.

export type AdminAction = 'confirm_payment' | 'check_in' | 'check_out' | 'no_show' | 'cancel';

const ACTION_STATUSES: Record<AdminAction, ReservationStatus[]> = {
	confirm_payment: ['pending_payment', 'confirmed', 'checked_in'],
	check_in: ['confirmed'],
	check_out: ['checked_in'],
	no_show: ['confirmed'],
	cancel: ['pending_payment', 'confirmed'],
};

/** Trước giờ này vẫn tính là đêm hôm trước: khách của đêm qua tới sau nửa đêm vẫn nhận phòng được. */
export const NIGHT_ENDS_HOUR = 12;

/** Phần của đơn mà luật cần, để dùng được cho cả dòng ở sơ đồ phòng. */
type ActionSubject = Pick<Reservation, 'status' | 'paymentStatus' | 'checkIn' | 'checkOut'>;

/** Thao tác có áp dụng cho trạng thái hiện tại không (để quyết định hiển thị nút). */
export function isActionVisible(action: AdminAction, reservation: ActionSubject): boolean {
	if (action === 'confirm_payment' && reservation.paymentStatus !== 'unpaid') return false;
	return ACTION_STATUSES[action].includes(reservation.status);
}

/** Lý do không thực hiện được thao tác; null = hợp lệ. */
export function actionError(
	action: AdminAction,
	reservation: ActionSubject,
	today = todayISO(),
	hour = nowHour(),
): string | null {
	if (!isActionVisible(action, reservation)) {
		return 'Thao tác không hợp lệ với trạng thái hiện tại của đặt phòng.';
	}
	switch (action) {
		case 'check_in':
			if (today < reservation.checkIn) {
				return `Chưa đến ngày nhận phòng (${formatDate(reservation.checkIn)}).`;
			}
			if (today > reservation.checkOut || (today === reservation.checkOut && hour >= NIGHT_ENDS_HOUR)) {
				return 'Đã qua ngày trả phòng, không thể nhận phòng.';
			}
			return null;
		case 'check_out':
			// Ở quá ngày trả: hộp thoại trả phòng sẽ hỏi tính thêm tiền hay không trước
			if (overdueNights(reservation, today) > 0) return null;
			return reservation.paymentStatus === 'paid'
				? null
				: 'Vui lòng xác nhận thanh toán trước khi trả phòng.';
		case 'no_show':
			return today < reservation.checkIn ? 'Chỉ đánh dấu không đến từ ngày nhận phòng.' : null;
		default:
			return null;
	}
}

// Giới hạn khớp máy chủ khi chọn dịch vụ thêm.
export const ADDON_UNITS_MAX = 20;
export const ADDON_LINES_MAX = 10;
/** Gia hạn tối đa mỗi lần. */
export const EXTEND_NIGHTS_MAX = 30;

export const isAddonUnits = (value: number | null | undefined): value is number =>
	typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= ADDON_UNITS_MAX;

/** Đơn còn sửa được dịch vụ / ngày trả (máy chủ quyết định: đã xác nhận hoặc đang ở). */
export const canEditFolio = (reservation: Reservation) => reservation.allowedActions?.includes('edit_folio') ?? false;

type StayDates = Pick<Reservation, 'status' | 'checkIn' | 'checkOut'>;

/** Ngày trả sớm nhất còn chọn được: ở ít nhất một đêm; khách đang ở thì không lùi về trước hôm nay. */
export function earliestCheckOut(stay: StayDates, today = todayISO()): string {
	const min = addDays(stay.checkIn, 1);
	return stay.status === 'checked_in' && today > min ? today : min;
}

export function canShortenStay(stay: StayDates, today = todayISO()): boolean {
	return stay.checkOut > earliestCheckOut(stay, today);
}

/**
 * Số đêm còn lại khi khách đang ở muốn trả phòng hôm nay; 0 = trả phòng thẳng được. Lớn hơn 0 thì phải đổi ngày trả
 * trước (chọn thu đủ hay hoàn phần chưa ở), máy chủ cũng từ chối trả phòng (409).
 */
export function earlyNights(stay: StayDates, today = todayISO()): number {
	return stay.status === 'checked_in' && canShortenStay(stay, today)
		? nightsBetween(earliestCheckOut(stay, today), stay.checkOut)
		: 0;
}

/** Số đêm khách đang ở đã quá ngày trả; 0 = còn trong kỳ. */
export function overdueNights(stay: Pick<StayDates, 'status' | 'checkOut'>, today = todayISO()): number {
	return stay.status === 'checked_in' && today > stay.checkOut ? nightsBetween(stay.checkOut, today) : 0;
}

/** Đơn chuyển khoản payOS đang chờ tiền: tự xác nhận khi ngân hàng báo có, không xác nhận tay. */
export const isAwaitingTransfer = (r: Pick<Reservation, 'status' | 'paymentMethod'>) =>
	r.status === 'pending_payment' && r.paymentMethod === 'payos';

/** Nút "Đổi hạng / ngày": đơn chưa đến hoặc khách đang ở; `reason` nói vì sao đang bị khoá. */
export function rebookState(r: Reservation): { visible: boolean; allowed: boolean; reason?: string } {
	const visible = r.status === 'pending_payment' || r.status === 'confirmed' || r.status === 'checked_in';
	const allowed = visible && (r.allowedActions?.includes('rebook') ?? false);
	if (!visible || allowed) return { visible, allowed };
	return {
		visible,
		allowed,
		reason:
			r.status === 'checked_in'
				? 'Khách đã tới ngày trả phòng. Gia hạn bằng “Đổi ngày trả” trước rồi mới đổi hạng.'
				: 'Đơn đang chờ khách chuyển khoản đúng số tiền cũ. Đợi khách trả xong rồi đổi.',
	};
}

/** Còn trong hạn huỷ miễn phí theo gói giá. */
export function isFreeCancel(reservation: Reservation, today = todayISO()): boolean {
	return (
		reservation.refundable &&
		reservation.freeCancelUntil !== null &&
		today <= reservation.freeCancelUntil
	);
}
