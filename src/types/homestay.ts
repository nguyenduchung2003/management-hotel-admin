// Đồng bộ với fe/src/types/homestay.ts (phần admin cần dùng).

import type { Addon, AddonInput } from './reservation';

/** Mã tiện nghi (slug), ví dụ "wifi" — danh mục động, xem Amenity. */
export type AmenityId = string;

/** Đơn vị phụ thu: theo đêm hoặc một lần cho cả kỳ lưu trú. */
export type PriceUnit = 'per_night' | 'per_stay';

/** Giá hẹn áp dụng trong tương lai. */
export interface ScheduledPrice {
	price: number;
	priceUnit: PriceUnit;
	/** YYYY-MM-DD */
	effectiveFrom: string;
}

/**
 * Tiện nghi trong phòng — danh mục do quản trị tạo/sửa/xoá mềm. Giá > 0 là phụ thu tự động cho mọi
 * hạng phòng có tiện nghi này; giá có lịch sử và có thể hẹn ngày áp dụng.
 */
/** Vòng đời: nháp (`issuedAt` null, khách chưa thấy) → đã phát hành. Do máy chủ ghi, không gửi lên. */
export interface Issuable {
	issuedAt: string | null;
	issuedBy: string | null;
}

/** Loại danh mục có tab ở trang Lịch sử (trùng `type` trên API). */
export type HistoryType = 'room-type' | 'price-season' | 'amenity' | 'addon' | 'rate-plan' | 'promotion';
/** Loại phát hành bằng một nút; mã ưu đãi có hộp xác nhận riêng. */
export type IssuableType = 'amenity' | 'addon' | 'rate-plan';
export type HistoryReason = 'deleted' | 'archived' | 'expired';

export interface HistoryItem {
	id: number;
	code: string | null;
	name: string;
	reason: HistoryReason;
	by: string | null;
	at: string;
	issued: boolean;
	/** Đã có đơn dùng (kể cả đơn đã huỷ / kết thúc). */
	used: boolean;
	/** Hạn nhập mã của mã ưu đãi, đêm đầu / cuối của dịp lễ. */
	startDate: string | null;
	endDate: string | null;
	restorable: boolean;
	purgeable: boolean;
}

export interface Amenity extends Issuable {
	id: number;
	/** Mã không đổi sau khi tạo; hạng phòng tham chiếu qua `Room.amenityIds`, site khách dùng để chọn icon. */
	code: AmenityId;
	name: string;
	/** false = tạm tắt: khách không thấy và không tính phụ thu (vẫn gán được cho hạng phòng). */
	active: boolean;
	/** Số hạng phòng đang dùng tiện nghi này (máy chủ tự tính). */
	roomTypeCount: number;
	/** Giá áp dụng hôm nay (0 = không phụ thu). */
	price: number;
	priceUnit: PriceUnit;
	/** Ngày bắt đầu áp dụng của giá hiện tại; null nếu chưa có giá hiệu lực. */
	priceEffectiveFrom: string | null;
	/** Giá hẹn gần nhất trong tương lai. */
	nextPrice: ScheduledPrice | null;
}

/** Tạo tiện nghi — giá ban đầu hiệu lực từ 2000-01-01. */
export interface AmenityInput {
	name: string;
	price: number;
	priceUnit: PriceUnit;
	/** Bỏ trống = bật. */
	active?: boolean;
}

/** Sửa tiện nghi (PUT): đổi tên và bật/tắt; giá đổi qua lịch sử giá. `active` bỏ trống = giữ nguyên. */
export interface AmenityUpdateInput {
	name: string;
	active?: boolean;
}

/** Một mục trong lịch sử giá tiện nghi. */
export interface AmenityPrice {
	id: number;
	price: number;
	priceUnit: PriceUnit;
	effectiveFrom: string;
	note: string | null;
	changedBy: string;
	createdAt: string;
	/** Đang là giá áp dụng hôm nay. */
	current: boolean;
}

export interface AmenityPriceInput {
	price: number;
	priceUnit: PriceUnit;
	/** Mặc định hôm nay; không được ở quá khứ. Trùng ngày với giá đã có thì thay giá đó. */
	effectiveFrom?: string;
	note?: string;
}

/** Danh mục có bảng giá theo ngày; giá trị = đoạn đường dẫn của API (`/admin/{module}/{id}/prices`). */
export type PricedModule = 'room-types' | 'rate-plans' | 'addons';

/** Một mức giá trong bảng giá: có hiệu lực từ `effectiveFrom` cho tới mức kế tiếp. */
export interface CatalogPrice {
	id: number;
	/** Hạng phòng: giá đêm ngày thường; gói giá: hệ số; dịch vụ: đơn giá. */
	value: number;
	/** Chỉ hạng phòng: giá đêm cuối tuần; null = như ngày thường. */
	weekendValue: number | null;
	/** Chỉ dịch vụ. */
	unit: PriceUnit | null;
	/** YYYY-MM-DD */
	effectiveFrom: string;
	note: string | null;
	changedBy: string;
	createdAt: string;
	/** Đang là giá áp dụng hôm nay. */
	current: boolean;
}

export interface CatalogPriceInput {
	value: number;
	weekendValue?: number | null;
	unit?: PriceUnit;
	/** Mặc định hôm nay; không được ở quá khứ. Trùng ngày với mức đã có thì thay mức đó. */
	effectiveFrom?: string;
	note?: string;
}

/** Phần giá theo ngày có ở mọi mục danh mục có bảng giá (máy chủ tự tính, không gửi lên). */
export interface PriceSchedule {
	/** Ngày bắt đầu của giá đang áp dụng; null nếu chưa có giá hiệu lực. */
	priceEffectiveFrom: string | null;
	/** Giá hẹn gần nhất trong tương lai. */
	nextPrice: CatalogPrice | null;
}

/** Dịch vụ thêm ở màn danh mục: `price` / `unit` là giá áp dụng hôm nay. */
export interface AddonItem extends Addon, PriceSchedule, Issuable {}

/** Sửa dịch vụ (PUT) không đổi giá; giá đổi qua bảng giá. */
export type AddonUpdateInput = Omit<AddonInput, 'price' | 'unit'>;

export type SeasonState = 'upcoming' | 'current' | 'past';

/** Dịp lễ có giá riêng: mọi đêm từ `startDate` đến hết đêm `endDate`. Hai dịp đang bật không được chồng ngày. */
export interface PriceSeason {
	id: number;
	name: string;
	/** Đêm đầu tiên (YYYY-MM-DD). */
	startDate: string;
	/** Đêm cuối cùng, tính cả đêm này. */
	endDate: string;
	active: boolean;
	rates: { roomTypeId: string; price: number }[];
	state: SeasonState;
	/** Đã có đơn tính giá theo dịp này: không xoá được, chỉ đưa vào lịch sử. */
	used: boolean;
	/** Số hạng phòng đang ở Lịch sử mà dịp này còn giữ giá (không nằm trong `rates`). */
	hiddenRates: number;
}

export type PriceSeasonInput = Omit<PriceSeason, 'id' | 'state' | 'used' | 'hiddenRates'>;

export type NightKind = 'weekday' | 'weekend' | 'season';

/** Lưới giá từng đêm của mọi hạng phòng, trước hệ số gói giá. */
export interface PriceCalendar {
	from: string;
	days: number;
	/** Cài đặt chung: các đêm tính giá cuối tuần (ISO: 1 = thứ Hai … 7 = Chủ nhật). */
	weekendDays: number[];
	rows: {
		roomTypeId: string;
		name: string;
		active: boolean;
		/** Cài đặt riêng của hạng; null = theo cài đặt chung. */
		weekendDays: number[] | null;
		/** `label` = tên dịp lễ, chỉ có khi `kind` là season. */
		nights: { date: string; price: number; kind: NightKind; label: string | null }[];
	}[];
}

/** Nhật ký thay đổi giá (hạng phòng, gói giá, dịch vụ thêm, mã ưu đãi, tiện nghi, giá dịp lễ). */
export type PriceLogEntityType = 'room_type' | 'rate_plan' | 'addon' | 'promotion' | 'amenity' | 'price_season';

export interface PriceLog {
	id: number;
	entityType: PriceLogEntityType;
	entityId: string;
	entityName: string;
	field: string;
	oldValue: string | null;
	newValue: string | null;
	/** Ngày giá mới có hiệu lực; null = có hiệu lực ngay. */
	effectiveFrom: string | null;
	changedBy: string;
	createdAt: string;
}

export interface PriceLogQuery {
	entityType?: PriceLogEntityType;
	entityId?: string;
	page: number;
	pageSize: number;
}


export interface Room extends PriceSchedule {
	id: string;
	slug: string;
	name: string;
	/** Mã trong danh mục loại phòng. */
	category: string;
	summary: string;
	/** Các đoạn mô tả chi tiết trên trang phòng của site khách. */
	description: string[];
	images: string[];
	areaM2: number;
	maxAdults: number;
	maxChildren: number;
	bedType: string;
	view: string;
	/** Giá niêm yết (giá trên OTA) — chỉ để hiển thị gạch ngang. */
	listPrice: number;
	/** Giá đặt trực tiếp / đêm ngày thường, đang áp dụng hôm nay (gói linh hoạt). */
	basePrice: number;
	/** Giá đêm cuối tuần đang áp dụng; null = như ngày thường. */
	weekendPrice: number | null;
	/** Đêm cuối tuần riêng của hạng (ISO: 1 = thứ Hai … 7 = Chủ nhật); null = theo Cài đặt, rỗng = không có giá cuối tuần. */
	weekendDays: number[] | null;
	amenityIds: AmenityId[];
	/** Số phòng đang bán = số phòng vật lý của hạng này không ngừng phục vụ (máy chủ tự tính). */
	totalUnits: number;
	featured: boolean;
	/** false = ngừng bán: ẩn khỏi site khách, không nhận đặt mới; đơn cũ giữ nguyên. */
	active: boolean;
	/** Đã có đơn dùng: không xoá được, chỉ đưa vào lịch sử. */
	used: boolean;
}

/**
 * Thông tin tạo/sửa hạng phòng (không gồm id, totalUnits — do máy chủ quản lý). `active` bỏ trống = giữ nguyên (tạo mới: bật).
 * `basePrice` / `weekendPrice` chỉ dùng khi tạo mới; sửa giá đi qua bảng giá.
 */
export type RoomInput = Omit<Room, 'id' | 'totalUnits' | 'active' | 'used' | 'basePrice' | 'weekendPrice' | 'weekendDays' | keyof PriceSchedule> & {
	active?: boolean;
	basePrice?: number;
	weekendPrice?: number | null;
};

export type Housekeeping = 'clean' | 'dirty' | 'inspecting';

/** Tầng của toà nhà — danh mục do quản trị tạo/sửa/xoá. */
export interface Floor {
	id: number;
	/** Tên hiển thị, ví dụ "Tầng 2", "Tầng áp mái" (không trùng, không phân biệt hoa thường). */
	name: string;
	/** Thứ tự tầng dùng để sắp xếp (-5 … 200; tầng hầm là số âm). */
	level: number;
	note?: string;
	/** Số phòng vật lý đang thuộc tầng này (máy chủ tự tính). */
	roomCount: number;
}

export type FloorInput = Omit<Floor, 'id' | 'roomCount'>;

/** Một phòng vật lý (số phòng) thuộc một hạng phòng. */
export interface RoomUnit {
	id: string;
	/** Số phòng hiển thị, ví dụ "201". */
	number: string;
	floorId: number;
	/** Tên tầng (máy chủ tự điền theo floorId). */
	floorName: string;
	/** Thứ tự tầng = `level` của tầng (máy chủ tự điền theo floorId). */
	floor: number;
	roomId: string;
	housekeeping: Housekeeping;
	/** Ngừng phục vụ (sửa chữa) — không tính vào tồn kho bán. */
	outOfService: boolean;
	note?: string;
}

/** Thông tin tạo/sửa phòng vật lý: chọn tầng theo `floorId` (floor, floorName do máy chủ điền). */
export type RoomUnitInput = Omit<RoomUnit, 'id' | 'floor' | 'floorName'> & {
	/** Vẫn ngừng phục vụ dù số phòng còn lại ít hơn số đơn đã nhận (chỉ gửi sau khi người dùng xác nhận). */
	acceptShortage?: boolean;
};

/** Gói giá. `id` là định danh ổn định đơn đặt phòng tham chiếu; `code` sửa được (không trùng gói chưa xoá). */
export interface RatePlan extends PriceSchedule, Issuable {
	id: string;
	code: string;
	name: string;
	description: string;
	/** Hệ số đang áp dụng hôm nay. */
	priceFactor: number;
	includesBreakfast: boolean;
	refundable: boolean;
	/** Số ngày trước ngày nhận phòng được huỷ miễn phí; null = không hoàn huỷ. */
	freeCancelDays: number | null;
	/** % cọc online riêng của gói; null = theo Cài đặt homestay, 0 = không cho đặt cọc. */
	depositPercent: number | null;
	/** false = ngừng bán: khách không thấy, không nhận đặt mới; đơn cũ giữ bản chụp. */
	active: boolean;
}

/** Tạo/sửa gói giá. `refundable` thì bắt buộc `freeCancelDays`; `active` bỏ trống = bật. `priceFactor` chỉ dùng khi tạo mới. */
export interface RatePlanInput {
	name: string;
	description?: string;
	priceFactor?: number;
	includesBreakfast: boolean;
	refundable: boolean;
	freeCancelDays?: number | null;
	depositPercent?: number | null;
	active?: boolean;
}
