import { Alert, Checkbox, DatePicker, Form, Input, Select, Skeleton } from 'antd'
import dayjs from 'dayjs'
import { useReservationActions } from '@/api/mutations'
import { useRebookQuote, useRoomBoard, useRooms, useHomestayInfo } from '@/api/queries'
import { FolioTotals } from '@/components/FolioTotals'
import { MoneyReview } from '@/components/MoneyFields'
import { MoneyModal } from '@/components/MoneyModal'
import { QueryError } from '@/components/QueryError'
import { useFolioSubmit } from '@/hooks/useFolioSubmit'
import type { RebookQuoteInput, Reservation } from '@/types/reservation'
import { fromPicker, toPicker } from '@/utils/datePicker'
import { formatVND } from '@/utils/money'
import { NIGHT_ENDS_HOUR } from '@/utils/reservationRules'
import { blockOverlaps } from '@/utils/roomBlocks'
import { HOUSEKEEPING_LABELS } from '@/utils/roomLabels'
import { addDays, DATE_FORMAT, formatDate, nightsBetween, nowHour, todayISO } from '@/utils/stay'

interface Values {
  roomId: string
  checkIn?: string
  checkOut?: string
  keepPrice: boolean
  unitId?: string
  reason?: string
}

const stayText = (checkIn: string, checkOut: string) =>
  `${formatDate(checkIn)} – ${formatDate(checkOut)} (${nightsBetween(checkIn, checkOut)} đêm)`

/**
 * Đổi hạng phòng / dời ngày. Khách đang ở chỉ đổi hạng, tính từ đêm nay, và chuyển sang phòng mới ngay.
 * Mọi con số lấy từ `rebook/quote` của máy chủ. Cha đặt `key` mới mỗi lần mở.
 */
export function RebookModal({ reservation: r, open, onClose }: { reservation: Reservation; open: boolean; onClose: () => void }) {
  const [form] = Form.useForm<Values>()
  const actions = useReservationActions()
  const submitFolio = useFolioSubmit(r)
  const rooms = useRooms()
  const inHouse = r.status === 'checked_in'
  const board = useRoomBoard()
  // Máy chủ kiểm lại; chưa tải xong thì chưa giới hạn lịch
  const maxNights = useHomestayInfo().data?.maxNights

  const today = todayISO()
  const earliest = nowHour() < NIGHT_ENDS_HOUR ? addDays(today, -1) : today
  const roomId = (Form.useWatch('roomId', form) as string | undefined) ?? r.roomId
  const checkIn = Form.useWatch('checkIn', form) as string | undefined
  const checkOut = Form.useWatch('checkOut', form) as string | undefined
  const from = inHouse ? r.checkIn : checkIn
  const to = inHouse ? r.checkOut : checkOut
  const validDates = Boolean(from && to && from < to)
  const sameNights = validDates && nightsBetween(from!, to!) === r.nights
  const keepPrice = Boolean(Form.useWatch('keepPrice', form)) && sameNights
  const changed = roomId !== r.roomId || from !== r.checkIn || to !== r.checkOut
  const input: RebookQuoteInput | null = changed && validDates ? { roomId, checkIn: from!, checkOut: to!, keepPrice } : null

  const quote = useRebookQuote(r.code, input)
  const q = quote.data
  const ready = q !== undefined && !quote.isFetching
  const soldOut = q?.availableUnits === 0
  const typeChanged = roomId !== r.roomId

  const freeUnits = (board.data?.units ?? []).filter(
    (u) => u.unit.roomId === roomId && u.state === 'vacant' && !u.blocks.some((b) => blockOverlaps(b, today, r.checkOut)),
  )
  const noUnit = inHouse && typeChanged && board.isSuccess && freeUnits.length === 0

  return (
    <MoneyModal<Values>
      open={open}
      title={`${inHouse ? 'Đổi hạng phòng' : 'Đổi hạng / ngày'} · ${r.code}`}
      form={form}
      width={560}
      initialValues={{ roomId: r.roomId, checkIn: r.checkIn, checkOut: r.checkOut, keepPrice: false }}
      onClose={onClose}
      canProceed={ready && !soldOut && !noUnit}
      onSubmit={async (values) => {
        if (!q || !input) throw new Error('Chưa tính được số tiền, vui lòng thử lại.')
        const same = (fresh: Reservation | undefined) =>
          fresh?.roomId === input.roomId && fresh.checkIn === input.checkIn && fresh.checkOut === input.checkOut
        await submitFolio({
          currentTotal: q.currentTotal,
          expectedTotal: q.newTotal,
          applied: (fresh) => same(fresh) && fresh.quote.total === q.newTotal,
          freshTotal: async (latest) => (same(latest) ? undefined : (await quote.refetch()).data?.newTotal),
          send: () =>
            actions.rebook.mutateAsync({
              code: r.code,
              input: {
                ...input,
                unitId: inHouse ? values.unitId : undefined,
                reason: values.reason?.trim() || undefined,
                expectedTotal: q.newTotal,
              },
            }),
        })
      }}
      confirmText={q ? `Đổi đơn · tổng mới ${formatVND(q.newTotal)}` : 'Đổi đơn'}
      review={(v) =>
        q && (
          <MoneyReview
            action={[
              q.oldRoomTypeName !== q.roomTypeName && `${q.oldRoomTypeName} → ${q.roomTypeName}`,
              (q.oldCheckIn !== q.checkIn || q.oldCheckOut !== q.checkOut) && stayText(q.checkIn, q.checkOut),
            ]
              .filter(Boolean)
              .join(' · ')}
            amount={null}
            details={[
              { label: 'Khách', value: r.guest.fullName },
              { label: 'Đơn đang là', value: `${q.oldRoomTypeName} · ${stayText(q.oldCheckIn, q.oldCheckOut)}` },
              ...(inHouse
                ? [
                    {
                      label: 'Chuyển sang phòng',
                      value: freeUnits.find((u) => u.unit.id === v.unitId)?.unit.number ?? 'Tự chọn phòng trống, ưu tiên phòng sạch',
                    },
                  ]
                : []),
              ...(keepPrice ? [{ label: 'Giá', value: 'Giữ nguyên giá của đơn' }] : []),
              ...(v.reason?.trim() ? [{ label: 'Lý do', value: v.reason.trim() }] : []),
            ]}
            note={
              <div className="border-t border-line pt-3">
                <FolioTotals currentTotal={q.currentTotal} newTotal={q.newTotal} net={q.netPaid} />
              </div>
            }
          />
        )
      }
    >
      <p className="mt-0 mb-4 text-sm text-muted">
        Hiện tại: {r.roomTypeName ?? r.roomName} · {stayText(r.checkIn, r.checkOut)}
        {r.roomNumber ? ` · phòng ${r.roomNumber}` : ''}
      </p>
      <Form.Item name="roomId" label="Hạng phòng" rules={[{ required: true, message: 'Chọn hạng phòng' }]}>
        <Select
          loading={rooms.isPending}
          onChange={() => form.setFieldValue('unitId', undefined)}
          options={(rooms.data ?? [])
            .filter((room) => room.active || room.id === r.roomId)
            .map((room) => {
              const fits = r.adults <= room.maxAdults && r.adults + r.children <= room.maxAdults + room.maxChildren
              const current = room.id === r.roomId
              return {
                value: room.id,
                label: `${room.name}${current ? ' (hiện tại)' : fits ? '' : ' · không đủ chỗ cho số khách'}`,
                disabled: !fits && !current,
              }
            })}
        />
      </Form.Item>

      {inHouse ? (
        <p className="mt-0 mb-4 text-sm text-body">
          Các đêm đã ở giữ giá và hạng cũ, hạng mới tính từ đêm nay. Muốn ở thêm hoặc về sớm thì dùng “Đổi ngày trả”.
        </p>
      ) : (
        // Enter trong ô ngày chỉ chọn ngày, không gửi form khi chưa có số tính thử của ngày mới
        <div className="grid gap-x-4 sm:grid-cols-2" onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}>
          <Form.Item
            name="checkIn"
            label="Nhận phòng"
            getValueProps={toPicker}
            normalize={fromPicker}
            rules={[{ required: true, message: 'Chọn ngày nhận phòng' }]}
          >
            <DatePicker
              format="DD/MM/YYYY"
              className="w-full"
              allowClear={false}
              disabledDate={(date) => {
                const day = date.format(DATE_FORMAT)
                return day < earliest && day !== r.checkIn
              }}
              onChange={(value) => {
                // Dời ngày đến thì ngày trả dời theo, giữ số đêm; lễ tân sửa tiếp nếu khác
                if (value) form.setFieldValue('checkOut', value.add(from && to && from < to ? nightsBetween(from, to) : r.nights, 'day').format(DATE_FORMAT))
              }}
            />
          </Form.Item>
          <Form.Item
            name="checkOut"
            label="Trả phòng"
            getValueProps={toPicker}
            normalize={fromPicker}
            dependencies={['checkIn']}
            rules={[
              { required: true, message: 'Chọn ngày trả phòng' },
              {
                validator: (_, value?: string) =>
                  value && checkIn && value <= checkIn ? Promise.reject(new Error('Ngày trả phải sau ngày nhận')) : Promise.resolve(),
              },
            ]}
          >
            <DatePicker
              format="DD/MM/YYYY"
              className="w-full"
              allowClear={false}
              disabledDate={(date) => {
                const day = date.format(DATE_FORMAT)
                return !checkIn || day <= checkIn || (maxNights !== undefined && day > addDays(checkIn, maxNights))
              }}
              defaultPickerValue={dayjs(r.checkOut)}
            />
          </Form.Item>
        </div>
      )}

      {inHouse && typeChanged && !noUnit && (
        <Form.Item name="unitId" label="Phòng mới" extra="Bỏ trống thì hệ thống chọn phòng trống, ưu tiên phòng sạch. Phòng cũ chuyển sang cần dọn.">
          <Select
            allowClear
            loading={board.isPending}
            placeholder="Tự chọn"
            options={freeUnits.map(({ unit }) => ({ value: unit.id, label: `Phòng ${unit.number} · ${HOUSEKEEPING_LABELS[unit.housekeeping]}` }))}
          />
        </Form.Item>
      )}
      {noUnit && (
        <Alert
          type="error"
          showIcon
          className="mb-4"
          title="Hạng này không còn phòng trống để chuyển khách sang."
          description="Kiểm tra phòng của khách đã đi mà chưa bấm “Trả phòng”, hoặc phòng đang bị khoá ở Sơ đồ phòng."
        />
      )}

      <Form.Item
        name="keepPrice"
        valuePropName="checked"
        extra={sameNights ? 'Ví dụ nâng hạng miễn phí vì phòng hỏng. Phải nhập lý do.' : 'Chỉ giữ được giá khi số đêm không đổi.'}
      >
        <Checkbox disabled={!sameNights}>Giữ nguyên giá của đơn</Checkbox>
      </Form.Item>

      <div aria-live="polite">
        {!input ? (
          <p className="mt-0 mb-4 text-sm text-muted">{inHouse ? 'Chọn hạng khác để xem tiền thay đổi.' : 'Chọn hạng hoặc ngày khác để xem tiền thay đổi.'}</p>
        ) : quote.isError ? (
          <QueryError error={quote.error} onRetry={() => quote.refetch()} />
        ) : !q || !ready ? (
          <Skeleton active title={false} paragraph={{ rows: 5 }} />
        ) : (
          <>
            <div className="mb-4 rounded-[4px] bg-mist px-4 py-4 text-sm">
              <div className="font-semibold text-ink">Đơn sau khi đổi</div>
              <ul className="mt-2 mb-0 flex list-none flex-col gap-1.5 p-0 lining-nums tabular-nums">
                {q.lines.map((line, index) => (
                  <li key={`${index}-${line.label}`} className="flex justify-between gap-4">
                    <span className="min-w-0">{line.label}</span>
                    <span className="whitespace-nowrap text-ink">{formatVND(line.amount)}</span>
                  </li>
                ))}
              </ul>
              {q.availableUnits !== null && !soldOut && <p className="mt-2 mb-0">Còn {q.availableUnits} phòng trống cho các đêm cần đổi.</p>}
              {q.notes.length > 0 && (
                <Alert
                  type="warning"
                  showIcon
                  className="mt-3"
                  title="Cần báo khách"
                  description={
                    <ul className="m-0 pl-4">
                      {q.notes.map((note) => (
                        <li key={note}>{note.charAt(0).toUpperCase() + note.slice(1)}.</li>
                      ))}
                    </ul>
                  }
                />
              )}
              {soldOut && (
                <Alert type="error" showIcon className="mt-3" title={`Hạng ${q.roomTypeName} đã hết phòng trong những đêm này.`} description="Chọn hạng khác hoặc ngày khác." />
              )}
            </div>
            {!soldOut && (
              <div className="mb-4 rounded-[4px] border border-line px-4 py-3">
                <FolioTotals currentTotal={q.currentTotal} newTotal={q.newTotal} net={q.netPaid} />
              </div>
            )}
          </>
        )}
      </div>

      <Form.Item
        name="reason"
        label="Lý do"
        rules={[
          { max: 200, message: 'Tối đa 200 ký tự' },
          ...(keepPrice ? [{ required: true, whitespace: true, message: 'Giữ nguyên giá thì phải nhập lý do' }] : []),
        ]}
      >
        <Input maxLength={200} placeholder={keepPrice ? 'Ví dụ: Phòng cũ hỏng điều hoà' : 'Không bắt buộc. Ví dụ: Khách xin dời sang tuần sau'} />
      </Form.Item>
    </MoneyModal>
  )
}
