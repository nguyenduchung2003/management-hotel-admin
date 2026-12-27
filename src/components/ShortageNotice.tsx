import type { ReactNode } from 'react'
import { useCan } from '@/hooks/useCan'

/** Nội dung hộp xác nhận khi bớt phòng bán làm đơn đã nhận thiếu phòng: nêu lý do, liệt kê đơn, việc phải làm tiếp. */
export function ShortageNotice({ message, codes, children }: { message: string; codes: string[]; children: ReactNode }) {
  const canOpenReservation = useCan()('reservation:view')
  return (
    <div className="flex flex-col gap-2">
      <p className="m-0">{message}</p>
      {codes.length > 0 && (
        <div>
          Đơn bị ảnh hưởng:
          <ul className="m-0 pl-5">
            {codes.map((code) => (
              <li key={code} className="font-medium">
                {canOpenReservation ? (
                  <a href={`/dat-phong/${encodeURIComponent(code)}`} target="_blank" rel="noreferrer">
                    {code}
                  </a>
                ) : (
                  code
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="m-0">{children}</p>
    </div>
  )
}
