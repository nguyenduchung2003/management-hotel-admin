const NAME_KEY = 'hs-homestay-name'
const LOGO_KEY = 'hs-homestay-logo'

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

/** Tên homestay của lần đăng nhập gần nhất: trang đăng nhập và tab trình duyệt dùng khi chưa gọi được máy chủ. */
export const rememberedHomestayName = () => read(NAME_KEY)
/** Rỗng / null = dùng chữ cái đầu của tên. */
export const rememberedHomestayLogo = () => read(LOGO_KEY)

export function rememberHomestay(name: string, logoUrl: string) {
  try {
    localStorage.setItem(NAME_KEY, name)
    localStorage.setItem(LOGO_KEY, logoUrl)
  } catch {
    // Trình duyệt chặn lưu trữ: chỉ mất phần hiển thị tên, logo.
  }
}
