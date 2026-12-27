import { Button } from 'antd'
import { useEffect, useState } from 'react'
import { useReturningGuests } from '@/api/desk'
import type { ReturningGuest } from '@/types/desk'
import { formatDate } from '@/utils/stay'

const DEBOUNCE_MS = 400

/** Số gọn đủ dài mới tra (từ 9 chữ số); máy chủ chỉ khớp đúng cả số. */
function lookupPhone(raw: string | undefined): string | null {
  const phone = (raw ?? '').replace(/[\s.()-]/g, '')
  return /^\+?\d{9,15}$/.test(phone) ? phone : null
}

/** Khách từng đặt bằng số này: chỉ điền vào form khi lễ tân bấm, không tự ghi đè. */
export function ReturningGuestHint({ phone: raw, onPick }: { phone?: string; onPick: (guest: ReturningGuest) => void }) {
  const phone = lookupPhone(raw)
  const [settled, setSettled] = useState<string | null>(null)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(phone), DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [phone])
  const guests = useReturningGuests(settled !== null && settled === phone ? settled : null)
  const list = guests.data ?? []

  return (
    <div aria-live="polite">
      {list.length > 0 && (
        <ul className="m-0 mb-4 list-none rounded-[4px] bg-mist px-4 py-2" aria-label="Khách cũ theo số điện thoại">
          {list.map((guest) => (
            <li key={guest.fullName} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line py-2 last:border-b-0">
              <span className="min-w-0 text-sm text-body">
                <span className="font-semibold text-ink">
                  {guest.title === 'ms' ? 'Bà ' : guest.title === 'mr' ? 'Ông ' : ''}
                  {guest.fullName}
                </span>
                <span className="block break-words">
                  {guest.stays > 0
                    ? `Đã ở ${guest.stays} lần${guest.lastStay ? `, gần nhất ${formatDate(guest.lastStay)}` : ''}`
                    : 'Đã đặt, chưa ở lần nào'}
                  {guest.email && ` · ${guest.email}`}
                  {guest.country && ` · ${guest.country}`}
                </span>
              </span>
              <Button size="small" onClick={() => onPick(guest)} aria-label={`Điền thông tin khách cũ ${guest.fullName}`}>
                Điền thông tin
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
