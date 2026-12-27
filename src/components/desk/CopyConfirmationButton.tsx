import { CopyOutlined } from '@ant-design/icons'
import { App, Button, Input, Modal } from 'antd'
import { useState } from 'react'
import { useReservationGroup } from '@/api/groups'
import { useHomestayInfo, usePayments } from '@/api/queries'
import { useCan } from '@/hooks/useCan'
import type { ReservationGroup } from '@/types/group'
import type { Reservation } from '@/types/reservation'
import { confirmationText, copyText } from '@/utils/confirmationText'

/** Chép tin xác nhận để dán vào Zalo. Không gửi đi đâu; đơn đã đóng thì không còn gì để xác nhận. */
export function CopyConfirmationButton({ reservation: r, primary }: { reservation: Reservation; primary?: boolean }) {
  if (r.status !== 'pending_payment' && r.status !== 'confirmed' && r.status !== 'checked_in') return null
  return r.groupCode ? <GroupCopy groupCode={r.groupCode} reservation={r} primary={primary} /> : <SingleCopy reservation={r} primary={primary} />
}

function SingleCopy({ reservation: r, primary }: { reservation: Reservation; primary?: boolean }) {
  const canView = useCan()('invoice:view')
  const ledger = usePayments(canView ? r.code : '')
  return (
    <CopyButton reservation={r} primary={primary} ready={!canView || ledger.isSuccess} money={{ total: ledger.data?.total ?? r.quote.total, net: ledger.data?.net }} />
  )
}

function GroupCopy({ groupCode, reservation, primary }: { groupCode: string; reservation: Reservation; primary?: boolean }) {
  const query = useReservationGroup(groupCode)
  return (
    <CopyButton
      reservation={reservation}
      primary={primary}
      ready={query.isSuccess}
      group={query.data}
      money={{ total: query.data?.total ?? 0, net: query.data?.netPaid }}
    />
  )
}

function CopyButton({
  reservation,
  primary,
  ready,
  group,
  money,
}: {
  reservation: Reservation
  primary?: boolean
  ready: boolean
  group?: ReservationGroup
  money: { total: number; net?: number }
}) {
  const home = useHomestayInfo()
  const { message } = App.useApp()
  const [manual, setManual] = useState<string | null>(null)

  async function copy() {
    if (!home.data) return
    const text = confirmationText(reservation, home.data, money, group)
    if (await copyText(text)) void message.success('Đã chép tin xác nhận. Dán vào Zalo để gửi khách.')
    else setManual(text)
  }

  return (
    <>
      <Button icon={<CopyOutlined />} type={primary ? 'primary' : 'default'} disabled={!ready || !home.isSuccess} onClick={() => void copy()}>
        Sao chép xác nhận
      </Button>
      <Modal open={manual !== null} title="Sao chép xác nhận" onCancel={() => setManual(null)} footer={<Button onClick={() => setManual(null)}>Đóng</Button>}>
        <p className="mt-0 mb-3 text-sm text-body">Trình duyệt không cho chép tự động. Bấm vào ô dưới rồi nhấn Ctrl+C.</p>
        <Input.TextArea value={manual ?? ''} readOnly autoSize autoFocus aria-label="Tin xác nhận" onFocus={(event) => event.target.select()} />
      </Modal>
    </>
  )
}
