import { Alert, Button, DatePicker, Drawer, Form, Input, InputNumber, Skeleton, Switch } from 'antd'
import dayjs from 'dayjs'
import { useState } from 'react'
import * as api from '@/api/admin'
import { ApiError } from '@/api/client'
import { useSaveMutation } from '@/api/mutations'
import { useRooms } from '@/api/queries'
import { PriceInput } from '@/components/PriceInput'
import { QueryError } from '@/components/QueryError'
import type { PriceSeason, PriceSeasonInput, Room } from '@/types/homestay'
import { ROOM_PRICE, roundThousand, weekdayPriceOn } from '@/utils/catalogPrice'
import { fromPicker, toPicker } from '@/utils/datePicker'
import { formatVND, priceRules } from '@/utils/money'
import { formatDate, todayISO } from '@/utils/stay'

interface SeasonFormValues {
  name: string
  startDate: string
  endDate: string
  active: boolean
  /** Giá theo id hạng phòng; bỏ trống = hạng đó giữ giá thường. */
  rates: Record<string, number | null | undefined>
}

/** "2 đêm, khách trả phòng sáng 04/01/2027" */
function nightsNote(start?: string, end?: string): string {
  if (!start || !end || end < start) return 'Đêm cuối cùng tính giá dịp lễ, không phải ngày trả phòng.'
  const nights = dayjs(end).diff(dayjs(start), 'day') + 1
  return `${nights} đêm. Khách ngủ đêm cuối này trả phòng ngày ${formatDate(dayjs(end).add(1, 'day').format('YYYY-MM-DD'))}.`
}

/** Tạo / sửa dịp lễ. `season` = null là tạo mới, undefined là đang đóng. */
export function PriceSeasonDrawer({
  season,
  invalidate,
  onClose,
}: {
  season: PriceSeason | null | undefined
  invalidate: readonly (readonly unknown[])[]
  onClose: () => void
}) {
  const rooms = useRooms()
  return (
    <Drawer
      open={season !== undefined}
      onClose={onClose}
      size={640}
      destroyOnHidden
      title={season ? `Sửa dịp lễ · ${season.name}` : 'Thêm dịp lễ'}
    >
      {season === undefined ? null : rooms.isError ? (
        <QueryError error={rooms.error} onRetry={() => rooms.refetch()} />
      ) : !rooms.data ? (
        <Skeleton active paragraph={{ rows: 8 }} />
      ) : (
        <SeasonForm key={season?.id ?? 'new'} season={season} rooms={rooms.data} invalidate={invalidate} onClose={onClose} />
      )}
    </Drawer>
  )
}

function SeasonForm({
  season,
  rooms,
  invalidate,
  onClose,
}: {
  season: PriceSeason | null
  rooms: Room[]
  invalidate: readonly (readonly unknown[])[]
  onClose: () => void
}) {
  const [form] = Form.useForm<SeasonFormValues>()
  const startDate = Form.useWatch('startDate', form)
  const endDate = Form.useWatch('endDate', form)
  const [percent, setPercent] = useState<number | null>(30)
  const [ratesError, setRatesError] = useState<string>()
  const percentError = percent === null || percent < 1 || percent > 500 ? 'Nhập từ 1% đến 500%' : undefined
  const pricedOn = startDate ?? todayISO()
  const sorted = [...rooms].sort((a, b) => Number(b.active) - Number(a.active) || a.basePrice - b.basePrice)

  const save = useSaveMutation({
    mutationFn: async (input: PriceSeasonInput) => {
      if (season) await api.updatePriceSeason(season.id, input)
      else await api.createPriceSeason(input)
    },
    invalidate,
    success: season ? 'Đã lưu dịp lễ.' : 'Đã thêm dịp lễ.',
    // 409 = chồng ngày với dịp đang bật khác: báo ngay dưới ô ngày
    handleError: (error) => {
      if (!(error instanceof ApiError) || error.status !== 409) return false
      form.setFields([{ name: 'endDate', errors: [error.message] }])
      form.scrollToField('endDate')
      return true
    },
  })

  function fillFromPercent() {
    if (percent === null || percentError) return
    const rates = { ...form.getFieldValue('rates') } as SeasonFormValues['rates']
    for (const room of rooms) {
      if (room.active) rates[room.id] = roundThousand(weekdayPriceOn(room, pricedOn) * (1 + percent / 100))
    }
    form.setFieldValue('rates', rates)
    setRatesError(undefined)
    void form.validateFields(rooms.map((room) => ['rates', room.id])).catch(() => undefined)
  }

  return (
    <Form<SeasonFormValues>
      form={form}
      preserve={false}
      layout="vertical"
      scrollToFirstError
      initialValues={
        season
          ? {
              name: season.name,
              startDate: season.startDate,
              endDate: season.endDate,
              active: season.active,
              rates: Object.fromEntries(season.rates.map((r) => [r.roomTypeId, r.price])),
            }
          : { name: '', active: true, rates: {} }
      }
      onValuesChange={(changed) => 'rates' in changed && setRatesError(undefined)}
      onFinish={async (values) => {
        const rates = Object.entries(values.rates ?? {}).flatMap(([roomTypeId, price]) => (price ? [{ roomTypeId, price }] : []))
        // Khớp máy chủ: tắt dịp, hoặc dịp còn giữ giá của hạng ở Lịch sử, thì được để trống
        if (rates.length === 0 && !(season && (!values.active || season.hiddenRates > 0))) {
          setRatesError('Nhập giá cho ít nhất một hạng phòng')
          return
        }
        try {
          await save.mutateAsync({
            name: values.name.trim(),
            startDate: values.startDate,
            endDate: values.endDate,
            active: values.active,
            rates,
          })
          onClose()
        } catch {
          // đã báo lỗi
        }
      }}
    >
      <Alert
        type="info"
        showIcon
        className="mb-4!"
        title="Mọi đêm trong khoảng ngày dùng giá dịp lễ, kể cả cuối tuần, rồi mới nhân hệ số gói giá. Đơn đã đặt giữ nguyên giá."
      />
      <Form.Item
        name="name"
        label="Tên dịp lễ"
        rules={[{ required: true, whitespace: true, message: 'Nhập tên dịp lễ' }]}
        extra="Khách thấy tên này trong chi tiết giá từng đêm."
      >
        <Input maxLength={60} placeholder="Ví dụ: Tết Nguyên đán 2027" />
      </Form.Item>
      <div className="grid gap-x-4 sm:grid-cols-2">
        <Form.Item
          name="startDate"
          label="Đêm đầu tiên"
          rules={[{ required: true, message: 'Chọn đêm đầu tiên' }]}
          getValueProps={toPicker}
          normalize={fromPicker}
        >
          <DatePicker format="DD/MM/YYYY" className="w-full" />
        </Form.Item>
        <Form.Item
          name="endDate"
          label="Đêm cuối cùng (tính cả đêm này)"
          extra={nightsNote(startDate, endDate)}
          getValueProps={toPicker}
          normalize={fromPicker}
          dependencies={['startDate']}
          rules={[
            { required: true, message: 'Chọn đêm cuối cùng' },
            ({ getFieldValue }) => ({
              validator: (_, value?: string) => {
                const start = getFieldValue('startDate') as string | undefined
                return !value || !start || value >= start
                  ? Promise.resolve()
                  : Promise.reject(new Error('Đêm cuối phải sau hoặc trùng đêm đầu'))
              },
            }),
          ]}
        >
          <DatePicker
            format="DD/MM/YYYY"
            className="w-full"
            defaultPickerValue={startDate ? dayjs(startDate) : undefined}
            disabledDate={(d) => Boolean(startDate) && d.format('YYYY-MM-DD') < startDate}
          />
        </Form.Item>
      </div>

      <fieldset className="m-0 mb-4 min-w-0 border-0 p-0" aria-describedby={ratesError ? 'season-rates-error' : undefined}>
        <legend className="mb-1 border-0! p-0 text-base font-semibold text-ink">Giá mỗi đêm theo hạng phòng</legend>
        <p className="m-0 mb-3 text-sm text-muted">Hạng bỏ trống vẫn tính giá ngày thường / cuối tuần trong dịp này.</p>
        <div className="mb-4 rounded-[4px] bg-mist p-3">
          <label htmlFor="season-percent" className="mb-1 block text-sm text-ink">
            Điền nhanh: tăng so với giá ngày thường
          </label>
          <div className="flex flex-wrap gap-2">
            <InputNumber<number>
              id="season-percent"
              value={percent}
              onChange={setPercent}
              onPressEnter={(e) => {
                // Enter ở ô này là điền giá, không phải lưu dịp lễ
                e.preventDefault()
                fillFromPercent()
              }}
              className="w-32!"
              suffix="%"
              inputMode="decimal"
              decimalSeparator=","
              status={percentError ? 'error' : undefined}
              aria-invalid={Boolean(percentError)}
              aria-describedby="season-percent-help"
            />
            <Button onClick={fillFromPercent} disabled={Boolean(percentError)}>
              Điền giá
            </Button>
          </div>
          <div id="season-percent-help" className={percentError ? 'mt-1 text-sm text-danger' : 'mt-1 text-sm text-muted'}>
            {percentError ?? 'Áp cho các hạng đang bán, làm tròn nghìn, thay giá đang nhập. Sửa lại từng hạng được.'}
          </div>
        </div>
        {season && season.hiddenRates > 0 && (
          <p className="mt-0 mb-3 text-sm text-muted">
            Dịp này còn giữ giá của {season.hiddenRates} hạng phòng đang ở Lịch sử, dùng lại khi khôi phục hạng.
          </p>
        )}
        {sorted.length === 0 && <p className="m-0 text-sm text-muted">Chưa có hạng phòng nào.</p>}
        <div className="grid gap-x-4 sm:grid-cols-2">
          {sorted.map((room) => (
            <Form.Item
              key={room.id}
              name={['rates', room.id]}
              label={room.active ? room.name : `${room.name} (ngừng bán)`}
              extra={`Ngày thường ${formatVND(weekdayPriceOn(room, pricedOn))}`}
              rules={priceRules({ label: 'Giá', ...ROOM_PRICE, required: false })}
            >
              <PriceInput placeholder="Giữ giá thường" />
            </Form.Item>
          ))}
        </div>
        {ratesError && (
          <p id="season-rates-error" role="alert" className="m-0 text-sm text-danger">
            {ratesError}
          </p>
        )}
      </fieldset>

      <Form.Item name="active" label="Áp dụng giá dịp lễ" valuePropName="checked" extra="Tắt để giữ lại dịp này mà chưa tính giá.">
        <Switch checkedChildren="Bật" unCheckedChildren="Tắt" />
      </Form.Item>
      <div className="flex justify-end gap-2">
        <Button onClick={onClose}>Đóng</Button>
        <Button type="primary" htmlType="submit" loading={save.isPending}>
          Lưu dịp lễ
        </Button>
      </div>
    </Form>
  )
}
