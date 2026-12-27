// Nội dung "động" của site khách — quản trị sửa được (ảnh, chữ, lịch hiển thị theo dịp lễ).
// fe/src/types/homestay.ts là tập con của các kiểu này (site khách bỏ qua các trường lịch hiển thị).

/** Lịch hiển thị: tắt `active` để ẩn; `startsAt`/`endsAt` (YYYY-MM-DD, bao gồm 2 đầu) để tự bật/tắt theo dịp. */
export interface Schedule {
	active: boolean;
	startsAt?: string;
	endsAt?: string;
}

export interface HeroSlide extends Schedule {
	id: string;
	eyebrow: string;
	title: string;
	description: string;
	image: string;
	cta: { label: string; href: string };
}

export type OfferCategory = 'package' | 'seasonal' | 'long-stay' | 'couple';

export interface Offer extends Schedule {
	id: string;
	slug: string;
	title: string;
	description: string;
	terms: string[];
	image: string;
	badge: string;
	price: number;
	priceUnit: string;
	category: OfferCategory;
	promoCode?: string;
	validUntil: string;
}

export interface ServiceFeature extends Schedule {
	id: string;
	slug: string;
	eyebrow: string;
	name: string;
	teaser: string;
	description: string;
	image: string;
	info: { icon: string; label: string }[];
	primaryCta: string;
}

export type GalleryCategory = 'rooms' | 'common' | 'dining' | 'spa' | 'old-quarter';

export interface GalleryImage extends Schedule {
	id: string;
	src: string;
	caption: string;
	category: GalleryCategory;
	orientation: 'portrait' | 'landscape' | 'square';
}

export interface Review extends Schedule {
	id: string;
	author: string;
	content: string;
	rating: number;
	source: string;
	image: string;
}

export interface ContentCollections {
	'hero-slides': HeroSlide;
	offers: Offer;
	services: ServiceFeature;
	gallery: GalleryImage;
	reviews: Review;
}

export type ContentCollection = keyof ContentCollections;

/** Ảnh đơn lẻ trên các trang (banner đầu trang, ảnh khối giới thiệu…). */
export interface SiteImages {
	homeFacade: string;
	homeInterior: string;
	homeTourBanner: string;
	roomsHero: string;
	offersHero: string;
	servicesHero: string;
	galleryHero: string;
	galleryVideoCover: string;
	aboutHero: string;
	aboutOldHouse: string;
	aboutHost: string;
	contactHero: string;
	bestPricePopup: string;
}

/** Phần cài đặt ai đăng nhập cũng đọc được (in hoá đơn, phiếu chốt ca, đầu trang). */
export type HomestayInfo = Pick<HomestaySettings, "name" | "address" | "phone" | "email" | "checkInTime" | "checkOutTime" | "weekendDays" | "logoUrl" | "maxNights" | "childAgeLimit" | "childFreeAge">;

export interface HomestaySettings {
	name: string;
	tagline: string;
	intro: string;
	address: string;
	phone: string;
	phoneHref: string;
	zaloHref: string;
	email: string;
	/** HH:mm — giờ nhận phòng tiêu chuẩn. */
	checkInTime: string;
	/** HH:mm — giờ trả phòng tiêu chuẩn; quá giờ này khách chưa trả bị đánh dấu "trả muộn". */
	checkOutTime: string;
	/** Các đêm tính giá cuối tuần (ISO: 1 = thứ Hai … 7 = Chủ nhật); rỗng = không có giá cuối tuần. */
	weekendDays: number[];
	/** Số ngày giữ giấy tờ khách lưu trú sau khi trả phòng / huỷ. */
	guestDocumentRetentionDays?: number;
	/** % đặt cọc online chung (0–90); 0 = tắt, khách luôn trả đủ. */
	depositPercent: number;
	/** Số phòng tối đa một lần đặt trên website. */
	maxRoomsPerBooking: number;
	/** Số đêm tối đa một kỳ lưu trú. */
	maxNights: number;
	/** Số phút giữ phòng chờ chuyển khoản. */
	paymentHoldMinutes: number;
	/** Trẻ em = dưới chừng này tuổi. */
	childAgeLimit: number;
	/** Dưới chừng này tuổi ở miễn phí khi dùng giường có sẵn. */
	childFreeAge: number;
	/** Số ngày giữ tên, SĐT, email khách sau khi đơn kết thúc; 0 = không tự xoá. */
	contactRetentionDays: number;
	/** Rỗng = dùng chữ cái đầu của tên homestay. */
	logoUrl: string;
	foundedYear: number;
	roomCount: number;
	rating: number;
	reviewCount: number;
	guestsServed: string;
	mapQuery: string;
	social: { facebook: string; instagram: string; youtube: string };
}

export interface UploadResult {
	url: string;
}
