/**
 * Quyền cần để mở từng trang/mục menu (có MỘT trong các quyền là đủ) — khớp quyền của API mà trang gọi chính
 * (@PreAuthorize của be_admin).
 */
export const ROUTE_PERMISSIONS: Record<string, string[]> = {
  '/': ['dashboard:view'],
  '/so-do-phong': ['dashboard:view'],
  '/dat-phong': ['reservation:view'],
  '/dat-phong/moi': ['reservation:create'],
  '/lich-phong': ['dashboard:view'],
  '/don-phong': ['room:housekeeping'],
  '/dong-bo-lich': ['channel:view'],
  '/khai-bao-luu-tru': ['guest-document:view'],
  '/hang-phong': ['room-type:view', 'room:view'],
  '/lich-gia': ['room-type:view'],
  '/tien-nghi': ['amenity:view'],
  '/dich-vu': ['addon:view'],
  '/goi-gia': ['rate-plan:view'],
  '/ma-uu-dai': ['promotion:view'],
  '/nhat-ky-gia': ['price-log:view'],
  '/lich-su': ['room-type:view', 'amenity:view', 'rate-plan:view', 'addon:view', 'promotion:view'],
  '/hop-thu': ['inquiry:view'],
  '/doi-soat-thanh-toan': ['invoice:view'],
  '/so-quy': ['invoice:view'],
  '/bao-cao': ['report:view'],
  '/noi-dung': ['content:view'],
  '/cai-dat': ['settings:view'],
  '/nguoi-dung': ['user:view', 'role:view'],
}

/** Trang chính của người dùng: Tổng quan, không có quyền thì trang đầu tiên họ mở được. */
export function homePath(permissions: readonly string[]): string {
  const allowed = (codes: string[]) => codes.some((code) => permissions.includes(code))
  return Object.keys(ROUTE_PERMISSIONS).find((path) => allowed(ROUTE_PERMISSIONS[path])) ?? '/tai-khoan'
}

/** Nơi tới sau đăng nhập: trang đang mở dở nếu người vừa đăng nhập có quyền (máy dùng chung), không thì trang chính của họ. */
export function landingPath(from: string, permissions: readonly string[]): string {
  const { pathname } = new URL(from, window.location.origin)
  const route = Object.keys(ROUTE_PERMISSIONS)
    .filter((path) => pathname === path || (path !== '/' && pathname.startsWith(`${path}/`)))
    .sort((a, b) => b.length - a.length)[0]
  return !route || ROUTE_PERMISSIONS[route].some((code) => permissions.includes(code)) ? from : homePath(permissions)
}
