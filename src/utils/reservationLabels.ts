import type {
	BankTxOutcome,
	BankTxSource,
	InvoiceLineType,
	LedgerMethod,
	PaymentIssueKind,
	PaymentKind,
	PaymentLinkStatus,
	PaymentMethod,
	PaymentStatus,
	ReservationAction,
	ReservationSource,
	ReservationStatus,
} from '@/types/reservation';

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
	card: 'Thẻ tín dụng / ghi nợ',
	vnpay: 'QR Code / VNPay',
	momo: 'Ví MoMo',
	pay_at_property: 'Thanh toán tại homestay',
	payos: 'Chuyển khoản payOS',
	ota: 'Đã trả cho OTA',
};

/** Phương thức chỉ cổng thanh toán tạo được (không chọn tay khi tạo đơn hay ghi sổ). */
export const GATEWAY_ONLY_METHODS: readonly string[] = ['payos'];

/** `color` là preset color của antd Tag. */
export const STATUS_LABELS: Record<ReservationStatus, { label: string; color: string }> = {
	pending_payment: { label: 'Chờ thanh toán', color: 'gold' },
	confirmed: { label: 'Đã xác nhận', color: 'blue' },
	checked_in: { label: 'Đang lưu trú', color: 'green' },
	checked_out: { label: 'Đã trả phòng', color: 'default' },
	cancelled: { label: 'Đã huỷ', color: 'red' },
	no_show: { label: 'Không đến', color: 'volcano' },
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, { label: string; color: string }> = {
	unpaid: { label: 'Chưa thanh toán', color: 'orange' },
	paid: { label: 'Đã thanh toán', color: 'green' },
	refunded: { label: 'Đã hoàn tiền', color: 'purple' },
};

export const SOURCE_LABELS: Record<ReservationSource, string> = {
	website: 'Website',
	phone: 'Điện thoại',
	walk_in: 'Khách vãng lai',
	ota: 'OTA',
};

export const ACTION_LABELS: Record<ReservationAction, string> = {
	created: 'Tạo đặt phòng',
	updated: 'Cập nhật thông tin',
	payment_confirmed: 'Xác nhận thanh toán',
	checked_in: 'Nhận phòng',
	checked_out: 'Trả phòng',
	cancelled: 'Huỷ đặt phòng',
	no_show: 'Đánh dấu không đến',
	room_moved: 'Đổi phòng',
	payment_recorded: 'Ghi nhận thu tiền',
	refund_recorded: 'Ghi nhận hoàn tiền',
	payment_reversed: 'Đảo dòng ghi nhầm',
	invoice_issued: 'Phát hành hoá đơn',
	invoice_voided: 'Huỷ hoá đơn',
	payment_received: 'Nhận tiền (một phần)',
	hold_extended: 'Gia hạn giữ phòng',
	hold_expired: 'Hết hạn giữ phòng',
	reinstated: 'Khôi phục đơn',
	check_in_undone: 'Hoàn tác nhận phòng',
	no_show_undone: 'Hoàn tác không đến',
};

/** Phương thức ghi sổ thu/hoàn (gồm tiền mặt, chuyển khoản tại quầy). */
export const LEDGER_METHOD_LABELS: Record<LedgerMethod, string> = {
	cash: 'Tiền mặt',
	bank_transfer: 'Chuyển khoản',
	card: 'Thẻ',
	vnpay: 'VNPay',
	momo: 'MoMo',
	pay_at_property: 'Tại homestay',
	payos: 'payOS (VietQR)',
	ota: 'OTA thu hộ',
};

export const PAYMENT_KIND_LABELS: Record<PaymentKind, string> = {
	payment: 'Thu',
	refund: 'Hoàn',
};

/** `color` là preset color của antd Tag. */
export const ISSUE_KIND_LABELS: Record<PaymentIssueKind, { label: string; color: string }> = {
	refund_due: { label: 'Cần hoàn tiền', color: 'purple' },
	overpaid: { label: 'Thu thừa', color: 'gold' },
	late_payment: { label: 'Tiền về muộn', color: 'orange' },
	underpaid_expired: { label: 'Hết hạn khi trả thiếu', color: 'volcano' },
	unmatched: { label: 'Không khớp đơn', color: 'red' },
};

export const TX_OUTCOME_LABELS: Record<BankTxOutcome, { label: string; color: string }> = {
	credited: { label: 'Đã ghi có', color: 'green' },
	covered: { label: 'Đã ghi trước', color: 'blue' },
	issue: { label: 'Cần xử lý', color: 'orange' },
	unmatched: { label: 'Không khớp', color: 'red' },
	received: { label: 'Đang xử lý', color: 'default' },
};

export const TX_SOURCE_LABELS: Record<BankTxSource, string> = {
	webhook: 'Webhook',
	reconcile: 'Đối soát',
};

export const LINK_STATUS_LABELS: Record<PaymentLinkStatus, { label: string; color: string }> = {
	pending: { label: 'Chờ chuyển khoản', color: 'gold' },
	paid: { label: 'Đã trả đủ', color: 'green' },
	cancelled: { label: 'Đã huỷ', color: 'default' },
	expired: { label: 'Hết hạn', color: 'red' },
};

export const INVOICE_LINE_LABELS: Record<InvoiceLineType, string> = {
	room: 'Tiền phòng',
	amenity: 'Phụ thu tiện nghi',
	addon: 'Dịch vụ thêm',
	discount: 'Giảm giá',
	fee: 'Phí',
};

export const STATUS_ORDER: ReservationStatus[] = [
	'pending_payment',
	'confirmed',
	'checked_in',
	'checked_out',
	'cancelled',
	'no_show',
];

export const COUNTRIES = [
	'Việt Nam',
	'Hàn Quốc',
	'Nhật Bản',
	'Trung Quốc',
	'Hoa Kỳ',
	'Úc',
	'Pháp',
	'Anh',
];

export const ARRIVAL_TIMES = [
	'Chưa xác định',
	'12:00 – 14:00',
	'14:00 – 15:00',
	'15:00 – 18:00',
	'18:00 – 21:00',
	'Sau 21:00',
];

/**
 * `Reservation.children` là số trẻ em, nhưng antd Table mặc định coi trường `children` của bản ghi là
 * hàng con (lồng nhau) và sẽ lỗi. Truyền tên này vào `childrenColumnName` của mọi Table hiển thị Reservation.
 */
export const NO_NESTED_ROWS = '__nested_rows__'

export function toOptions<T extends string>(labels: Record<T, string>) {
	return (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }));
}
