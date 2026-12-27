// Contract gốc lấy từ fe/src/types/reservation.ts. Admin mở rộng thêm trạng thái vận hành
// (checked_in / checked_out / no_show), hoàn tiền, nguồn đặt, ghi chú nội bộ và lịch sử thao tác.

/** Dịch vụ thêm. `id` là định danh ổn định đơn đặt phòng tham chiếu; `code` sửa được (không trùng dịch vụ chưa xoá). */
export interface Addon {
	id: string;
	code: string;
	name: string;
	price: number;
	unit: 'per_stay' | 'per_night';
	/** false = ngừng bán: khách không thấy, không chọn được cho đơn mới; đơn cũ giữ bản chụp. */
	active: boolean;
}

/** Tạo/sửa dịch vụ thêm (PUT thay toàn bộ). `active` bỏ trống = bật. */
export interface AddonInput {
	name: string;
	price: number;
	unit: 'per_stay' | 'per_night';
	active?: boolean;
}

export interface Promotion {
	/** Do máy chủ cấp; thiếu khi đang tạo mới. */
	id?: number;
	code: string;
	label: string;
	type: 'percent' | 'fixed';
	value: number;
	minNights: number;
	/** Quản trị bật/tắt và đặt thời hạn mã (YYYY-MM-DD). Thiếu = luôn bật / không giới hạn. */
	active?: boolean;
	startsAt?: string;
	endsAt?: string;
	/** Chỉ áp dụng cho khách đã đăng nhập tài khoản. */
	memberOnly?: boolean;
	/** Số đơn tối đa được dùng mã; thiếu = không giới hạn. */
	maxUses?: number;
	/** Số đơn đã dùng mã, không tính đơn huỷ. Do máy chủ đếm, không gửi lên. */
	usedCount?: number;
	/** Trần tiền giảm, chỉ có nghĩa với loại %. */
	maxDiscount?: number;
	/** Mọi đêm ở phải nằm trong [stayFrom, stayTo] (YYYY-MM-DD, tính cả hai đầu). */
	stayFrom?: string;
	stayTo?: string;
	/** Nháp → đã phát hành (khoá nội dung) → hết hạn. Do máy chủ tính, không gửi lên. */
	state?: 'draft' | 'issued' | 'expired';
	issuedAt?: string;
	issuedBy?: string;
}

export interface QuoteLine {
	label: string;
	amount: number;
}

/** Phụ thu tiện nghi của một kỳ lưu trú (giá theo ngày nhận phòng, chụp lại khi đặt). */
export interface AmenityCharge {
	amenityId: number;
	name: string;
	priceUnit: 'per_night' | 'per_stay';
	unitPrice: number;
	/** Số đêm (per_night) hoặc 1 (per_stay). */
	quantity: number;
	amount: number;
}

/** Loại giá của một đêm: ngày thường, cuối tuần, dịp lễ (`label` = tên dịp). */
export type NightKind = 'weekday' | 'weekend' | 'season';

export interface NightPrice {
	/** Đêm bắt đầu từ ngày này (YYYY-MM-DD). */
	date: string;
	/** Giá khách trả, đã nhân hệ số gói. */
	price: number;
	basePrice: number;
	kind: NightKind;
	label: string | null;
	/** false = đêm đã bỏ khi rút ngắn kỳ ở: vẫn liệt kê nhưng không tính tiền. */
	charged: boolean;
}

export interface BookingQuote {
	nights: number;
	/** Giá trung bình / đêm (các đêm có thể khác giá, xem `nightly`). Tiền phòng luôn cộng từ từng đêm. */
	pricePerNight: number;
	nightly: NightPrice[];
	roomSubtotal: number;
	/** Tổng phụ thu tiện nghi. */
	amenitiesTotal: number;
	amenities: AmenityCharge[];
	addonsTotal: number;
	/** Giảm giá tính trên tiền phòng (roomSubtotal). */
	discount: number;
	/** Khoản giữ lại khi khách trả phòng sớm (0 với báo giá mới). */
	earlyCheckoutFee: number;
	/** roomSubtotal + amenitiesTotal + addonsTotal + earlyCheckoutFee − discount */
	total: number;
	/** Thứ tự: phòng (mỗi nhóm đêm cùng giá một dòng), phụ thu tiện nghi, dịch vụ thêm, giảm giá, phí trả phòng sớm. */
	lines: QuoteLine[];
}

export type PaymentMethod = 'card' | 'vnpay' | 'momo' | 'pay_at_property' | 'payos' | 'ota';
export type ReservationStatus =
	'pending_payment' | 'confirmed' | 'checked_in' | 'checked_out' | 'cancelled' | 'no_show';
export type PaymentStatus = 'unpaid' | 'paid' | 'refunded';
export type ReservationSource = 'website' | 'phone' | 'walk_in' | 'ota';

export interface OtaInfo {
	/** Mã trong danh mục kênh OTA. */
	channel: string;
	/** Mã đặt phòng bên OTA; danh sách đơn không kèm. */
	reference?: string;
	/** Hoa hồng OTA giữ (VND), chỉ để đối chiếu. */
	commission?: number;
}

export interface GuestDetails {
	title: 'mr' | 'ms';
	fullName: string;
	email: string;
	phone: string;
	country: string;
	arrivalTime: string;
	specialRequest?: string;
}

export type ReservationAction =
	| 'created'
	| 'updated'
	| 'payment_confirmed'
	| 'checked_in'
	| 'checked_out'
	| 'cancelled'
	| 'no_show'
	| 'room_moved'
	| 'payment_recorded'
	| 'refund_recorded'
	| 'payment_reversed'
	| 'invoice_issued'
	| 'invoice_voided'
	| 'payment_received'
	| 'hold_extended'
	| 'hold_expired'
	| 'reinstated'
	| 'check_in_undone'
	| 'no_show_undone';

export interface ReservationEvent {
	at: string;
	action: ReservationAction;
	actor: string;
	note?: string;
}

export interface ReservationAddon {
	/** Id của dòng trong đơn: một dịch vụ có thể có nhiều dòng (thêm nhiều lần). */
	lineId: number;
	addonId: string;
	name: string;
	priceUnit: 'per_stay' | 'per_night';
	unitPrice: number;
	/** Số lượng chọn (vd. 2 suất). */
	units: number;
	/** Số lượng tính tiền: per_night = units × số đêm, per_stay = units. */
	quantity: number;
	amount: number;
	/** Ngày bắt đầu dùng; `toDate` = ngày kết thúc (không tính đêm này), null với dịch vụ tính một lần. */
	fromDate: string | null;
	toDate: string | null;
	addedBy: string | null;
	/** Dòng đã huỷ: giữ lại để tra, không tính tiền. */
	voided: boolean;
	voidedBy: string | null;
	voidReason: string | null;
}

export interface Reservation {
	code: string;
	status: ReservationStatus;
	paymentStatus: PaymentStatus;
	paymentMethod: PaymentMethod;
	/** Thực thu (thu − hoàn); chỉ có ở danh sách, chi tiết đơn đọc từ sổ thu/hoàn. */
	netPaid?: number;
	/** false = đơn từ website chưa ai mở xem. */
	seen?: boolean;
	/** Mã đoàn: đặt cùng lần với các đơn khác; undefined = đơn lẻ. */
	groupCode?: string;
	/** Số cọc khách chọn trả online (chụp lúc đặt); undefined = trả đủ. Chỉ có ở chi tiết đơn. */
	depositAmount?: number;
	/** Đơn chờ thanh toán: quá giờ này mà chưa thu thì hệ thống tự huỷ (ISO). */
	holdExpiresAt?: string;
	source: ReservationSource;
	/** Chỉ đơn nhận từ trang đặt phòng. */
	ota?: OtaInfo;
	roomId: string;
	roomSlug: string;
	roomName: string;
	roomImage: string;
	ratePlanId: string;
	ratePlanName: string;
	refundable: boolean;
	/** Hạn huỷ miễn phí (YYYY-MM-DD), null nếu không hoàn huỷ. */
	freeCancelUntil: string | null;
	checkIn: string;
	checkOut: string;
	nights: number;
	adults: number;
	children: number;
	/** Dịch vụ thêm — giá chụp lại lúc đặt / lúc thêm tại quầy; gồm cả dòng đã huỷ. */
	addons: ReservationAddon[];
	/** Gói giá lúc đặt đã gồm bữa sáng; null = đơn cũ không lưu. */
	includesBreakfast: boolean | null;
	promoCode?: string;
	/** Mức giảm tối đa của mã lúc đặt; undefined = không giới hạn. */
	promoMaxDiscount?: number;
	// ---- Ảnh chụp giá lúc đặt (snapshot): đổi giá/đổi tên/xoá mềm danh mục không làm đổi đơn & hoá đơn ----
	roomTypeName: string;
	priceFactor: number;
	basePrice: number;
	promoLabel?: string;
	promoDiscountType?: 'percent' | 'fixed';
	promoValue?: number;
	amenities: AmenityCharge[];
	amenitiesTotal: number;
	guest: GuestDetails;
	quote: BookingQuote;
	internalNote?: string;
	cancelReason?: string;
	/** Phòng vật lý được gán khi nhận phòng. */
	unitId?: string;
	/** Bản chụp số phòng lúc nhận/đổi phòng — phòng đổi số hay bị xoá sau này, đơn và hoá đơn vẫn giữ số cũ. */
	roomNumber?: string;
	/** Tài khoản khách sở hữu đơn (đặt khi đã đăng nhập hoặc nhận lại đơn). */
	userId?: number;
	/** Thời điểm nhận/trả phòng thực tế (ISO). */
	checkedInAt?: string;
	checkedOutAt?: string;
	history: ReservationEvent[];
	/** Thao tác máy chủ cho phép ngay lúc này (confirm_payment, check_in…); undefined = dữ liệu không từ be_admin. */
	allowedActions?: string[];
	createdAt: string;
	updatedAt: string;
}

// ---- Admin API ----

export type ReservationDateField = 'checkIn' | 'checkOut' | 'createdAt';
export type ReservationSortField = 'checkIn' | 'createdAt' | 'total';
export type SortOrder = 'asc' | 'desc';
export type ReservationQueue = 'arrivals' | 'departures';

export interface ReservationListQuery {
	page: number;
	pageSize: number;
	keyword?: string;
	status?: ReservationStatus;
	paymentStatus?: PaymentStatus;
	roomId?: string;
	source?: ReservationSource;
	dateField?: ReservationDateField;
	/** YYYY-MM-DD, bao gồm cả 2 đầu. */
	dateFrom?: string;
	dateTo?: string;
	/** Việc hôm nay: khách đến (gồm khách tới muộn chưa nhận phòng) / khách đi (gồm khách ở quá ngày). */
	queue?: ReservationQueue;
	/** true = chỉ đơn website chưa ai xem. */
	unseen?: boolean;
	sortField?: ReservationSortField;
	sortOrder?: SortOrder;
}

export interface PagedResult<T> {
	items: T[];
	total: number;
	page: number;
	pageSize: number;
}

export interface ReservationStats {
	date: string;
	/** Khách đến hôm nay, gồm cả khách tới muộn từ hôm trước. */
	arrivalsToday: number;
	/** Khách đi hôm nay, gồm cả khách ở quá ngày trả. */
	departuresToday: number;
	lateArrivals: number;
	overdueDepartures: number;
	/** Đơn website chưa ai xem. */
	newWebOrders: number;
	inHouse: number;
	pendingPayment: number;
	occupiedUnits: number;
	totalUnits: number;
	/** Thực thu theo sổ (thu − hoàn) của các đơn có ngày nhận phòng trong tháng hiện tại, gồm tiền giữ lại của đơn huỷ. */
	revenueThisMonth: number;
	statusCounts: Record<ReservationStatus | 'all', number>;
}

export interface CalendarReservation {
	code: string;
	guestName: string;
	status: ReservationStatus;
	checkIn: string;
	checkOut: string;
}

/** Phòng bị khoá trong ô lịch. */
export interface CalendarBlock {
	roomNumber: string;
	startDate: string;
	/** Đêm cuối, tính cả đêm này. */
	endDate: string;
	reason: string;
}

export interface CalendarRoomRow {
	roomId: string;
	roomName: string;
	totalUnits: number;
	/** Cùng thứ tự với `CalendarData.dates`. */
	cells: { date: string; occupied: number; reservations: CalendarReservation[]; blocked: CalendarBlock[] }[];
}

export interface CalendarData {
	from: string;
	days: number;
	dates: string[];
	rooms: CalendarRoomRow[];
}

/** Dịch vụ chọn khi tạo đơn; `quantity` 1–20 (với dịch vụ theo đêm: số lượng mỗi đêm). */
export interface AddonChoice {
	addonId: string;
	quantity: number;
}

export interface QuoteRequest {
	roomId: string;
	ratePlanId: string;
	checkIn: string;
	checkOut: string;
	adults: number;
	children: number;
	addons: AddonChoice[];
	promoCode?: string;
}

export interface QuoteResult {
	quote: BookingQuote;
	availableUnits: number;
	totalUnits: number;
	fitsGuests: boolean;
	promotionError: string | null;
}

export interface AdminCreateReservationInput extends QuoteRequest {
	/** Tổng tiền đang hiện trên màn hình; máy chủ tính ra số khác thì trả 409, không tạo đơn. */
	expectedTotal: number;
	guest: GuestDetails;
	/** Đơn tại quầy luôn thu tại homestay; hình thức thật ghi ở `collectMethod`. */
	paymentMethod: 'pay_at_property';
	paymentStatus: Extract<PaymentStatus, 'unpaid' | 'paid'>;
	source: ReservationSource;
	internalNote?: string;
	/** Bắt buộc khi paymentStatus = 'paid': lễ tân đã thu bằng gì. */
	collectMethod?: CounterCollectMethod;
	/** Mã GD ngân hàng (chuyển khoản) / mã chuẩn chi POS (quẹt thẻ). */
	paymentReference?: string;
	/** Khách trả nhiều đơn bằng một giao dịch: cho phép trùng mã với đơn khác. */
	sharedReference?: boolean;
	/** Gói không hoàn huỷ chưa thu tiền: giữ phòng bao nhiêu giờ (1–72, mặc định 24) rồi tự huỷ. */
	holdHours?: number;
	/** Bắt buộc khi source = 'ota': giá đã chốt với OTA thay cho bảng giá. */
	ota?: {
		channel: string;
		reference: string;
		/** Tổng tiền phòng trọn kỳ. */
		total: number;
		/** OTA đã thu của khách. */
		collected: boolean;
		commission?: number;
		/** Một mã OTA gồm nhiều phòng: vẫn tạo dù mã đã có ở đơn khác. */
		allowDuplicate?: boolean;
	};
	/** Sinh một lần mỗi form, gửi với mọi đơn: bấm đúp / gửi lại không tạo đơn hay dòng thu thứ hai (máy chủ khoá theo mã). */
	requestId: string;
}

export interface UpdateReservationInput {
	guest?: GuestDetails;
	internalNote?: string;
}

/**
 * Cách xử lý tiền khi huỷ đơn đã thu (thực thu > 0, bắt buộc): now = đã trả lại khách ngay; later = tạo việc
 * "Cần hoàn tiền"; none = không hoàn (giữ lại toàn bộ).
 */
export type RefundMode = 'now' | 'later' | 'none';

export interface RefundChoiceInput {
	refundMode?: RefundMode;
	refundMethod?: CounterRefundMethod;
	/** Bỏ trống = hoàn toàn bộ thực thu; ít hơn = phần còn lại giữ lại. */
	refundAmount?: number;
	refundReference?: string;
	sharedReference?: boolean;
	requestId: string;
}

export interface CancelReservationInput extends RefundChoiceInput {
	reason: string;
}

/** Khách không đến; đơn đã thu tiền thì phải chọn cách xử lý tiền như khi huỷ. */
export interface NoShowInput extends RefundChoiceInput {
	reason?: string;
}

export interface CheckOutInput {
	/** Khách ở quá ngày trả nhưng không tính thêm tiền: bắt buộc lý do, ghi vào lịch sử đơn. */
	waiveReason?: string;
}

/** method bắt buộc khi đơn còn thiếu tiền. */
export interface ConfirmPaymentInput {
	method?: CounterCollectMethod;
	reference?: string;
	sharedReference?: boolean;
	/** Bỏ trống = thu đủ phần còn thiếu; ít hơn = đặt cọc / thu một phần. */
	amount?: number;
	requestId: string;
}

// ---- Sửa đơn đang mở (đã xác nhận / đang ở) ----

/** Thêm dịch vụ vào đơn. `serviceDate` trống = hôm nay (chưa nhận phòng: ngày nhận phòng); `nights` chỉ với dịch vụ theo đêm. */
export interface AddonLineInput {
	addonId: string;
	units: number;
	serviceDate?: string;
	/** Trống = tới ngày trả phòng. */
	nights?: number;
}

export interface AddonLineQuote {
	name: string;
	priceUnit: 'per_stay' | 'per_night';
	unitPrice: number;
	units: number;
	quantity: number;
	amount: number;
	currentTotal: number;
	newTotal: number;
}

export interface AddAddonLineInput extends AddonLineInput {
	/** = `newTotal` đang hiện; lệch → 409, không ghi gì. */
	expectedTotal: number;
	note?: string;
	requestId: string;
}

export interface VoidAddonLineInput {
	reason: string;
	/** Tổng đơn SAU khi huỷ dòng. */
	expectedTotal: number;
}

export interface StayChangeQuote {
	direction: 'extend' | 'shorten';
	oldCheckOut: string;
	newCheckOut: string;
	nights: number;
	nightsDelta: number;
	/** Chi tiết phần tăng (gia hạn) hoặc phần bỏ (rút ngắn). */
	lines: QuoteLine[];
	/** Số phòng còn trống cho các đêm thêm; null khi rút ngắn. */
	availableUnits: number | null;
	/** Số tiền giảm được khi rút ngắn (≥ 0); gia hạn = 0. */
	removedValue: number;
	currentTotal: number;
	/** Chưa cộng phí trả phòng sớm của lần đổi này. */
	newTotal: number;
	netPaid: number;
	/** Vì sao đêm thêm không (hoặc chỉ một phần) được giảm theo mã của đơn; null = không có gì cần nói. */
	promoNote: string | null;
}

export interface StayChangeInput {
	checkOut: string;
	/** Khoản giữ lại khi rút ngắn, 0…removedValue; không gửi khi gia hạn. */
	earlyFee?: number;
	/** = newTotal + earlyFee. */
	expectedTotal: number;
	reason?: string;
}

/** Đổi hạng phòng / dời ngày. Khách đang ở: chỉ đổi hạng, gửi đúng ngày hiện tại của đơn. */
export interface RebookQuoteInput {
	roomId: string;
	checkIn: string;
	checkOut: string;
	/** Giữ nguyên tiền của đơn; chỉ khi số đêm không đổi. */
	keepPrice: boolean;
}

export interface RebookInput extends RebookQuoteInput {
	/** Khách đang ở: phòng mới; bỏ trống = máy chủ tự chọn phòng trống. */
	unitId?: string;
	/** Bắt buộc khi giữ nguyên giá. */
	reason?: string;
	expectedTotal: number;
}

export interface RebookQuote {
	oldRoomTypeName: string;
	roomTypeName: string;
	oldCheckIn: string;
	oldCheckOut: string;
	checkIn: string;
	checkOut: string;
	oldNights: number;
	nights: number;
	/** Diễn giải toàn bộ đơn sau khi đổi, cộng lại = newTotal. */
	lines: QuoteLine[];
	/** Số phòng còn cho các đêm cần thêm; null = không cần thêm đêm nào. */
	availableUnits: number | null;
	currentTotal: number;
	newTotal: number;
	netPaid: number;
	freeCancelUntil: string | null;
	/** Điều cần báo khách: ưu đãi bị bỏ, hạn huỷ miễn phí đổi, dịch vụ bị bỏ. */
	notes: string[];
}

export interface CheckInInput {
	/** Phòng vật lý; bỏ trống = máy chủ tự chọn phòng sạch còn trống. */
	unitId?: string;
}

// ---- Sơ đồ phòng ----

/** blocked = đêm nay phòng bị khoá theo ngày. */
export type UnitState = 'occupied' | 'vacant' | 'blocked' | 'out_of_service';

/** Khoá phòng theo khoảng đêm. */
export interface RoomBlock {
	id: number;
	roomId: number;
	startDate: string;
	/** Đêm cuối, tính cả đêm này. */
	endDate: string;
	reason: string;
	createdBy: string;
	createdAt: string;
	/** 'ical' = do lịch OTA giữ, chỉ sửa ở trang Đồng bộ lịch. */
	source?: 'manual' | 'ical';
}

export interface RoomBlockInput {
	/** Phòng vật lý. */
	unitId: string;
	startDate: string;
	endDate: string;
	reason: string;
	/** Đã biết đơn đã nhận sẽ thiếu phòng và vẫn khoá. */
	acceptShortage?: boolean;
}

export interface BoardStay {
	code: string;
	guestName: string;
	phone: string;
	adults: number;
	children: number;
	checkIn: string;
	checkOut: string;
	checkedInAt?: string;
	paymentStatus: PaymentStatus;
	/** Hôm nay là ngày trả phòng. */
	departingToday: boolean;
	/** Đã quá giờ trả phòng (hoặc quá ngày) mà chưa trả. */
	overdue: boolean;
	/** Số đêm đã ở quá ngày trả; 0 = mới quá giờ hoặc chưa tới hạn. */
	overdueNights: number;
	total: number;
	netPaid: number;
}

export interface BoardUnit {
	unit: import('./homestay').RoomUnit;
	roomName: string;
	state: UnitState;
	stay?: BoardStay;
	/** Khoá đang chạy và sắp tới, sớm nhất trước. */
	blocks: RoomBlock[];
}

export interface BoardArrival {
	code: string;
	guestName: string;
	roomId: string;
	roomName: string;
	status: ReservationStatus;
	paymentStatus: PaymentStatus;
	arrivalTime: string;
	adults: number;
	children: number;
	nights: number;
	checkIn: string;
	checkOut: string;
	/** Ngày nhận phòng đã qua mà khách chưa tới. */
	late: boolean;
	paymentMethod: PaymentMethod;
	total: number;
	netPaid: number;
}

export interface BoardRoomType {
	roomId: string;
	roomName: string;
	totalUnits: number;
	/** Đang có khách ở. */
	inHouse: number;
	/** Phòng trống ngay lúc này (không có khách, không ngừng phục vụ, không bị khoá). */
	vacantNow: number;
	/** Còn bán được cho đêm nay (tồn kho theo đặt phòng). */
	availableTonight: number;
	arrivalsPending: number;
}

export interface RoomBoard {
	date: string;
	now: string;
	checkInTime: string;
	checkOutTime: string;
	units: BoardUnit[];
	/** Mọi tầng (kể cả tầng chưa có phòng), sắp theo level rồi tên. */
	floors: import('./homestay').Floor[];
	roomTypes: BoardRoomType[];
	arrivals: BoardArrival[];
	/** Khách đang ở nhưng chưa gán phòng vật lý (dữ liệu cũ / nhập tay) — cần lễ tân gán. */
	unassigned: BoardArrival[];
}

// ---- Sổ thu/hoàn tiền ----

/** Phương thức ghi sổ: gồm cả tiền mặt và chuyển khoản tại quầy. */
export type LedgerMethod = PaymentMethod | 'cash' | 'bank_transfer';
export type PaymentKind = 'payment' | 'refund';
/** Thu tại quầy: tiền mặt / chuyển khoản / quẹt thẻ POS. payOS, VNPay, MoMo, "tại homestay" không ghi tay được. */
export type CounterCollectMethod = 'cash' | 'bank_transfer' | 'card';
/** Hoàn tại quầy: tiền mặt / chuyển khoản; `ota` = OTA tự trả lại khách phần OTA đã thu hộ. */
export type CounterRefundMethod = 'cash' | 'bank_transfer' | 'ota';

export interface PaymentEntry {
	id: number;
	kind: PaymentKind;
	method: LedgerMethod;
	amount: number;
	paidAt: string;
	reference: string | null;
	note: string | null;
	actor: string;
	userId: number | null;
	/** Dòng này là dòng đảo của dòng #reversesId. */
	reversesId: number | null;
	/** Dòng này đã bị dòng #reversedById đảo (ghi nhầm). */
	reversedById: number | null;
}

/** Số liệu do máy chủ tính — giao diện không tự tính lại. */
export interface PaymentLedger {
	items: PaymentEntry[];
	/** Đã thu (đã bỏ các cặp dòng ghi nhầm + dòng đảo). */
	paid: number;
	refunded: number;
	/** Thực thu = paid − refunded */
	net: number;
	total: number;
	/** Còn phải thu */
	balanceDue: number;
	paymentStatus: PaymentStatus;
}

export interface RecordPaymentInput {
	kind: PaymentKind;
	method: CounterCollectMethod;
	amount: number;
	reference?: string;
	sharedReference?: boolean;
	note?: string;
	/** Sinh một lần mỗi lần mở form; gửi lại đúng mã khi bấm lại → máy chủ không ghi hai dòng. */
	requestId: string;
}

export interface ReversePaymentInput {
	reason: string;
	requestId: string;
}

// ---- Sổ quỹ (mọi dòng thu/hoàn của mọi đơn) ----

export interface CashEntry {
	id: number;
	paidAt: string;
	reservationCode: string;
	guestName: string;
	kind: PaymentKind;
	method: LedgerMethod;
	amount: number;
	/** Tiền vào dương, tiền ra âm. */
	signedAmount: number;
	reference: string | null;
	note: string | null;
	actor: string;
	reversesId: number | null;
	reversedById: number | null;
}

export interface CashMethodTotal {
	method: LedgerMethod;
	moneyIn: number;
	moneyOut: number;
	net: number;
	count: number;
}

export interface CashBook {
	from: string;
	to: string;
	items: CashEntry[];
	total: number;
	page: number;
	pageSize: number;
	byMethod: CashMethodTotal[];
	moneyIn: number;
	moneyOut: number;
	net: number;
	/** Ròng tiền mặt trong khoảng = tiền mặt thu trừ hoàn (chưa tính tiền đầu ca và chi khác). */
	cashNet: number;
	actors: string[];
	/** Chi vặt, nộp quỹ, bỏ thêm theo ngày chi; included = false khi bộ lọc loại chúng ra. */
	drawer: { included: boolean; expense: number; withdraw: number; deposit: number; cashAfter: number };
}

export interface CashBookFilter {
	/** YYYY-MM-DD (giờ VN), khoảng ≤ 92 ngày. */
	from: string;
	to: string;
	method?: LedgerMethod;
	kind?: PaymentKind;
	actor?: string;
	keyword?: string;
}

export interface CashBookQuery extends CashBookFilter {
	page: number;
	pageSize: number;
}

/** Đơn còn phải thu: khách đang ở, đã trả phòng còn nợ, đơn đã xác nhận nhận phòng tới ngày mai. */
export interface Receivable {
	code: string;
	guestName: string;
	guestPhone: string;
	reservationStatus: ReservationStatus;
	paymentMethod: PaymentMethod;
	roomNumber: string | null;
	checkIn: string;
	checkOut: string;
	total: number;
	net: number;
	due: number;
}

// ---- Hoá đơn ----

export type InvoiceLineType = 'room' | 'amenity' | 'addon' | 'discount' | 'fee';

export interface InvoiceLine {
	lineType: InvoiceLineType;
	label: string;
	quantity: number;
	unitPrice: number;
	amount: number;
}

export interface Invoice {
	/** INV-yyMMdd-XXXX */
	invoiceNo: string;
	reservationCode: string;
	version: number;
	invoiceStatus: 'issued' | 'void';
	issuedAt: string;
	issuedBy: string;
	voidedAt: string | null;
	voidedBy: string | null;
	voidReason: string | null;
	guestFullName: string;
	guestPhone: string;
	guestEmail: string;
	roomTypeName: string;
	roomNumber: string | null;
	checkIn: string;
	checkOut: string;
	nights: number;
	/** Tổng các dòng dương. */
	subtotal: number;
	discount: number;
	total: number;
	/** Số thực thu (net) của sổ thu/hoàn lúc phát hành. */
	paid: number;
	balanceDue: number;
	lines: InvoiceLine[];
}

/** Hoá đơn khách xem được (bỏ thông tin nội bộ và liên hệ). */
export type GuestInvoice = Omit<Invoice, 'issuedBy' | 'voidedBy' | 'guestPhone' | 'guestEmail'>;

/** Kết quả khách tra hoá đơn (POST /api/reservations/invoices) — cùng hình dạng với be. */
export interface GuestBill {
	reservationCode: string;
	/** Số thực thu hiện tại (thu − hoàn). */
	netPaid: number;
	invoices: GuestInvoice[];
	payments: Pick<PaymentEntry, 'kind' | 'method' | 'amount' | 'paidAt'>[];
}

// ---- Thanh toán online (payOS / VietQR) & đối soát ----

export type PaymentIssueKind = 'refund_due' | 'overpaid' | 'late_payment' | 'underpaid_expired' | 'unmatched';
export type PaymentIssueResolution = 'open' | 'resolved';

export interface PaymentIssue {
	id: number;
	reservationId: number | null;
	reservationCode: string | null;
	txKey: string | null;
	kind: PaymentIssueKind;
	amount: number;
	/** Đã hoàn cho riêng việc này. */
	refunded: number;
	/** Còn phải hoàn. */
	remaining: number;
	detail: string | null;
	resolution: PaymentIssueResolution;
	createdAt: string;
	resolvedAt: string | null;
	resolvedBy: string | null;
	resolutionNote: string | null;
}

/** Hoàn tiền cho việc refund_due / overpaid / late_payment / underpaid_expired. */
export interface IssueRefundInput {
	amount: number;
	method: CounterRefundMethod;
	reference?: string;
	sharedReference?: boolean;
	note?: string;
	/** Hoàn ít hơn số của việc mà vẫn đóng (bắt buộc note). */
	close: boolean;
	requestId: string;
}

/** Gắn giao dịch "Không khớp đơn" vào một đơn sau khi đã xác minh người chuyển. */
export interface IssueAssignInput {
	reservationCode: string;
	note: string;
}

export interface PaymentIssueQuery {
	resolution?: PaymentIssueResolution | 'all';
	kind?: PaymentIssueKind;
	page: number;
	pageSize: number;
}

export interface PaymentIssuePage extends PagedResult<PaymentIssue> {
	counts: Record<PaymentIssueResolution, number>;
}

export type BankTxOutcome = 'received' | 'credited' | 'covered' | 'issue' | 'unmatched';
export type BankTxSource = 'webhook' | 'reconcile';

export interface BankTransaction {
	txKey: string;
	provider: string;
	reference: string | null;
	orderCode: number | null;
	reservationId: number | null;
	reservationCode: string | null;
	amount: number;
	description: string | null;
	counterAccount: string | null;
	transactionAt: string | null;
	source: BankTxSource;
	outcome: BankTxOutcome;
	outcomeNote: string | null;
	receivedAt: string;
}

export interface BankTransactionQuery {
	outcome?: BankTxOutcome;
	keyword?: string;
	page: number;
	pageSize: number;
}

export type PaymentLinkStatus = 'pending' | 'paid' | 'cancelled' | 'expired';

export interface PaymentLink {
	id: number;
	orderCode: number;
	amount: number;
	description: string;
	status: PaymentLinkStatus;
	amountPaid: number;
	graceUsed: boolean;
	createdAt: string;
	expiresAt: string | null;
	paidAt: string | null;
	cancelledAt: string | null;
	cancelReason: string | null;
}

export interface ReservationOnlinePayments {
	holdExpiresAt: string | null;
	links: PaymentLink[];
	transactions: BankTransaction[];
	issues: PaymentIssue[];
}
