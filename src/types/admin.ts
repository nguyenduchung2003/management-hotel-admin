// Người dùng, role/quyền, phiên đăng nhập và hộp thư liên hệ — khớp be_admin
// (UserController, AuthController, InquiryController + DTO tương ứng).

/** Người dùng quản trị (UserResponse). Không bao giờ chứa mật khẩu. */
export interface AdminUser {
	id: number;
	username: string;
	fullName: string;
	email: string | null;
	phone: string | null;
	/** active | inactive (inactive = đã khoá). */
	status: 'active' | 'inactive';
	lastLoginAt: string | null;
	createdAt: string;
	/** Mã role đang hiệu lực, ví dụ ["ADMIN"]. */
	roles: string[];
	/** Hợp quyền của các role, ví dụ ["reservation:view", …]. */
	permissions: string[];
}

/** Cặp token trả về khi đăng nhập / refresh / đổi mật khẩu. Access token sống 5 phút, refresh token 7 ngày (dùng một lần). */
export interface LoginResponse {
	accessToken: string;
	accessTokenExpiresAt: string;
	refreshToken: string;
	refreshTokenExpiresAt: string;
	tokenType: 'Bearer';
	user: AdminUser;
}

export interface CreateUserInput {
	username: string;
	password: string;
	fullName: string;
	email?: string;
	phone?: string;
	roles: string[];
}

export interface UpdateUserInput {
	fullName: string;
	email?: string;
	phone?: string;
	roles: string[];
}

export interface UpdateProfileInput {
	fullName: string;
	email?: string;
	phone?: string;
}

export interface ChangePasswordInput {
	currentPassword: string;
	newPassword: string;
}

export interface Permission {
	id: number;
	code: string;
	name: string;
	description: string | null;
	module: string;
}

export interface Role {
	id: number;
	code: string;
	name: string;
	description: string | null;
	/** Role hệ thống (ADMIN, STAFF, CUSTOMER) không xoá được; ADMIN và CUSTOMER khoá danh sách quyền. */
	builtIn: boolean;
	status: 'active' | 'inactive';
	permissions: string[];
}

/** Tạo / sửa role. `code` chỉ dùng khi tạo. */
export interface RoleInput {
	code?: string;
	name: string;
	description?: string;
	permissions: string[];
}

// ---- Hộp thư liên hệ ----

export type InquirySource = 'contact' | 'service' | 'offer';
export type InquiryStatus = 'new' | 'in_progress' | 'done' | 'spam';

export interface Inquiry {
	id: number;
	/** INQ-yyMMdd-XXXX — mã khách nhận được để tham chiếu. */
	code: string;
	source: InquirySource;
	topic: string;
	fullName: string;
	phone: string;
	email: string | null;
	preferredDate: string | null;
	message: string;
	/** Tài khoản khách đã đăng nhập khi gửi (nếu có). */
	userId: number | null;
	inquiryStatus: InquiryStatus;
	handledBy: string | null;
	handledAt: string | null;
	adminNote: string | null;
	createdAt: string;
}

export interface InquiryPage {
	items: Inquiry[];
	total: number;
	page: number;
	pageSize: number;
	/** Số yêu cầu theo trạng thái (toàn bộ hộp thư, không theo bộ lọc) — dùng cho badge. */
	counts: Record<InquiryStatus, number>;
}

export interface InquiryQuery {
	status?: InquiryStatus;
	source?: InquirySource;
	/** Mã trong danh mục chủ đề liên hệ. */
	topic?: string;
	keyword?: string;
	page: number;
	pageSize: number;
}

/** Cập nhật xử lý: trường bỏ trống = giữ nguyên; adminNote "" = xoá ghi chú. */
export interface InquiryUpdateInput {
	inquiryStatus?: InquiryStatus;
	adminNote?: string;
}

export interface Subscriber {
	id: number;
	email: string;
	subscribed: boolean;
	createdAt: string;
	unsubscribedAt: string | null;
}

export interface SubscriberPage {
	items: Subscriber[];
	total: number;
	page: number;
	pageSize: number;
	/** Tổng số email đang nhận tin. */
	activeCount: number;
}

export interface SubscriberQuery {
	status?: 'subscribed' | 'unsubscribed';
	keyword?: string;
	page: number;
	pageSize: number;
}
