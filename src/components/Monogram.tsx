import { useState } from 'react'
import { rememberedHomestayLogo, rememberedHomestayName } from '@/utils/homestayName'

interface MonogramProps {
  size?: number
  light?: boolean
  /** Bỏ trống = của lần đăng nhập gần nhất (trang đăng nhập chưa gọi được máy chủ). */
  name?: string
  logoUrl?: string
}

/** Logo homestay; chưa có hoặc ảnh lỗi thì chữ cái đầu của tên trong vòng tròn vàng đồng, giống site khách. */
export function Monogram({ size = 36, light = false, name, logoUrl }: MonogramProps) {
  const logo = logoUrl ?? rememberedHomestayLogo()
  const [broken, setBroken] = useState<string | null>(null)
  if (logo && broken !== logo) {
    return (
      <img
        src={logo}
        alt=""
        className="shrink-0 rounded-[4px] bg-white object-contain"
        style={{ width: size, height: size }}
        onError={() => setBroken(logo)}
      />
    )
  }
  const letter = Array.from((name ?? rememberedHomestayName() ?? '').trim())[0]?.toLocaleUpperCase('vi') ?? 'H'
  return (
    <span
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center rounded-full border border-gold font-serif font-bold text-gold"
      style={{ width: size, height: size, fontSize: size * 0.5, background: light ? 'transparent' : '#FFFFFF' }}
    >
      {letter}
    </span>
  )
}
