import { Button, Card } from 'antd'
import { useState } from 'react'
import { GuestDocumentLogModal, StayGuestList } from '@/components/guests/StayGuestList'
import { useCan } from '@/hooks/useCan'
import type { Reservation } from '@/types/reservation'

/** Thẻ “Khách lưu trú” ở chi tiết đơn. */
export function StayGuestsCard({ reservation: r }: { reservation: Reservation }) {
  const can = useCan()
  const [logs, setLogs] = useState(false)
  if (!can('guest-document:view')) return null
  return (
    <Card
      title="Khách lưu trú"
      extra={
        can('guest-document:reveal') && (
          <Button size="small" type="text" onClick={() => setLogs(true)}>
            Nhật ký
          </Button>
        )
      }
    >
      <StayGuestList
        code={r.code}
        readOnly={r.status === 'cancelled' || r.status === 'no_show'}
        suggested={{ fullName: r.guest.fullName, nationality: r.guest.country || undefined }}
      />
      <GuestDocumentLogModal code={r.code} open={logs} onClose={() => setLogs(false)} />
    </Card>
  )
}
