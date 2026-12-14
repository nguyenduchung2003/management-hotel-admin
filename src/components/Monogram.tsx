/** Dấu chữ "H" trong vòng tròn vàng đồng — giống logo site khách. */
export function Monogram({ size = 36, light = false }: { size?: number; light?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center rounded-full border border-gold font-serif font-bold text-gold"
      style={{ width: size, height: size, fontSize: size * 0.5, background: light ? 'transparent' : '#FFFFFF' }}
    >
      H
    </span>
  )
}
