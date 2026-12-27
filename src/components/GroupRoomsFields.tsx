import { DeleteOutlined, PlusOutlined } from '@ant-design/icons'
import { Alert, Button, Form, InputNumber, Select } from 'antd'
import { QueryError } from '@/components/QueryError'
import type { useGroupQuote } from '@/api/groups'
import { useHomestayInfo } from '@/api/queries'
import type { RatePlan, Room } from '@/types/homestay'
import type { ExtraRoom } from '@/utils/groupRooms'
import { GROUP_ROOMS_MAX } from '@/utils/groupRooms'
import { formatVND } from '@/utils/money'
import { guestLabel } from '@/utils/stay'

/**
 * Đặt nhiều phòng một lần: số phòng giống lựa chọn ở trên + các dòng phòng khác hạng / gói / số khách. Cùng khách, cùng ngày.
 * Phải nằm trong một antd Form; trường `roomCount`, `extraRooms`.
 */
export function GroupRoomsFields({ rooms, ratePlans, seed }: { rooms: Room[]; ratePlans: RatePlan[]; seed: () => ExtraRoom }) {
  const required = (message: string) => [{ required: true, message }]
  const childAgeLimit = useHomestayInfo().data?.childAgeLimit
  return (
    <fieldset className="m-0 mb-6 min-w-0 border-0 p-0">
      <legend className="sr-only">Đặt nhiều phòng một lần</legend>
      <Form.Item
        name="roomCount"
        label="Số phòng giống hệt lựa chọn trên"
        extra="Mỗi phòng thành một đơn riêng, nối bằng mã đoàn. Số khách ở trên là của một phòng."
        rules={required('Nhập số phòng')}
        className="md:max-w-xs"
      >
        <InputNumber min={1} max={GROUP_ROOMS_MAX} precision={0} className="w-full!" />
      </Form.Item>
      <Form.List name="extraRooms">
        {(fields, { add, remove }) => (
          <div className="flex flex-col gap-3">
            {fields.map(({ key, name }, index) => (
              <div key={key} role="group" aria-label={`Dòng phòng thêm ${index + 1}`} className="rounded-[4px] bg-mist px-4 pt-3">
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-sm font-semibold text-ink">Phòng khác {index + 1}</span>
                  <Button
                    type="text"
                    icon={<DeleteOutlined aria-hidden="true" />}
                    aria-label={`Bỏ dòng phòng khác ${index + 1}`}
                    onClick={() => remove(name)}
                  >
                    Bỏ
                  </Button>
                </div>
                <div className="grid grid-cols-1 gap-x-4 md:grid-cols-2">
                  <Form.Item name={[name, 'roomId']} label="Hạng phòng" rules={required('Chọn hạng phòng')}>
                    <Select
                      placeholder="Chọn hạng phòng"
                      options={rooms.map((room) => ({
                        value: room.id,
                        label: `${room.name} · tối đa ${room.maxAdults} NL + ${room.maxChildren} TE`,
                      }))}
                    />
                  </Form.Item>
                  <Form.Item name={[name, 'ratePlanId']} label="Gói giá" rules={required('Chọn gói giá')}>
                    <Select placeholder="Chọn gói giá" options={ratePlans.map((plan) => ({ value: plan.id, label: plan.name }))} />
                  </Form.Item>
                </div>
                <div className="grid grid-cols-3 gap-x-4">
                  <Form.Item name={[name, 'adults']} label="Người lớn" rules={required('Nhập số')}>
                    <InputNumber min={1} max={8} precision={0} className="w-full!" />
                  </Form.Item>
                  <Form.Item name={[name, 'children']} label="Trẻ em" tooltip={childAgeLimit === undefined ? undefined : `Dưới ${childAgeLimit} tuổi`}>
                    <InputNumber min={0} max={6} precision={0} className="w-full!" />
                  </Form.Item>
                  <Form.Item name={[name, 'count']} label="Số phòng" rules={required('Nhập số')}>
                    <InputNumber min={1} max={GROUP_ROOMS_MAX - 1} precision={0} className="w-full!" />
                  </Form.Item>
                </div>
              </div>
            ))}
            <div>
              <Button icon={<PlusOutlined aria-hidden="true" />} onClick={() => add(seed())} disabled={fields.length >= GROUP_ROOMS_MAX - 1}>
                Thêm phòng khác hạng hoặc gói
              </Button>
            </div>
          </div>
        )}
      </Form.List>
    </fieldset>
  )
}

/** Báo giá đoàn: mỗi loại phòng một dòng, tổng cả đoàn. */
export function GroupQuotePanel({
  quote,
  blocker,
  rooms,
  ratePlans,
  roomCount,
  addonCount,
}: {
  quote: ReturnType<typeof useGroupQuote>
  blocker: string | null
  rooms: Room[]
  ratePlans: RatePlan[]
  roomCount: number
  addonCount: number
}) {
  if (quote.error) return <QueryError error={quote.error} onRetry={quote.refetch} />
  return (
    <div className="text-sm" aria-live="polite">
      {blocker && <Alert type="warning" showIcon title={blocker} className="mb-3" />}
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {quote.lines.map(({ room, count, unitTotal }) => (
          <li key={JSON.stringify(room)} className="flex justify-between gap-4">
            <span className="min-w-0">
              <span className="font-medium text-ink">
                {count} × {rooms.find((item) => item.id === room.roomId)?.name}
              </span>
              <span className="block text-xs text-muted">
                {ratePlans.find((item) => item.id === room.ratePlanId)?.name} · {guestLabel(room.adults, room.children)}
                {room.addons.length > 0 && ' · gồm dịch vụ thêm'}
              </span>
            </span>
            <span className="font-medium whitespace-nowrap text-ink lining-nums tabular-nums">
              {unitTotal === undefined ? '…' : formatVND(unitTotal * count)}
            </span>
          </li>
        ))}
      </ul>
      {addonCount > 0 && <p className="mt-3 mb-0 text-xs text-muted">Dịch vụ thêm tính một lần cho cả đoàn, ghi ở đơn của phòng đầu.</p>}
      <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
        <span className="font-semibold text-ink">Tổng {roomCount} phòng</span>
        <span className="text-xl font-bold text-gold-dark lining-nums tabular-nums">{quote.total === undefined ? '…' : formatVND(quote.total)}</span>
      </div>
    </div>
  )
}
