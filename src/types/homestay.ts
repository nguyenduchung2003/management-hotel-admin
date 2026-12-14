// Đồng bộ với fe/src/types/homestay.ts (phần admin cần dùng).

export type AmenityId =
	| 'wifi'
	| 'air-conditioner'
	| 'smart-tv'
	| 'shower'
	| 'bathtub'
	| 'minibar'
	| 'safe'
	| 'toiletries'
	| 'cotton-linen'
	| 'housekeeping'
	| 'breakfast'
	| 'balcony'
	| 'non-smoking'
	| 'work-desk'
	| 'skylight';

export type RoomCategory = 'standard' | 'deluxe' | 'suite' | 'family' | 'duplex';

export interface Room {
	id: string;
	slug: string;
	name: string;
	category: RoomCategory;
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
	/** Giá đặt trực tiếp / đêm cho gói linh hoạt. */
	basePrice: number;
	amenityIds: AmenityId[];
	/** Số phòng đang bán = số phòng vật lý của hạng này không ngừng phục vụ (máy chủ tự tính). */
	totalUnits: number;
	featured: boolean;
}

/** Thông tin tạo/sửa hạng phòng (không gồm id, totalUnits — do máy chủ quản lý). */
export type RoomInput = Omit<Room, 'id' | 'totalUnits'>;

export type Housekeeping = 'clean' | 'dirty' | 'inspecting';

/** Một phòng vật lý (số phòng) thuộc một hạng phòng. */
export interface RoomUnit {
	id: string;
	/** Số phòng hiển thị, ví dụ "201". */
	number: string;
	floor: number;
	roomId: string;
	housekeeping: Housekeeping;
	/** Ngừng phục vụ (sửa chữa) — không tính vào tồn kho bán. */
	outOfService: boolean;
	note?: string;
}

export type RoomUnitInput = Omit<RoomUnit, 'id'>;

export interface RatePlan {
	id: string;
	name: string;
	description: string;
	priceFactor: number;
	includesBreakfast: boolean;
	refundable: boolean;
	/** Số ngày trước ngày nhận phòng được huỷ miễn phí; null = không hoàn huỷ. */
	freeCancelDays: number | null;
}
