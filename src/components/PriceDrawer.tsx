import { Alert, Button, Card, DatePicker, Drawer, Form, Input, Popconfirm, Select, Table, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import { Link } from 'react-router'
import * as api from '@/api/admin'
import { useSaveMutation } from '@/api/mutations'
import { keys, useCatalogPrices, useHomestayInfo } from '@/api/queries'
import { FactorInput } from '@/components/FactorInput'
import { PriceInput } from '@/components/PriceInput'
import { QueryError } from '@/components/QueryError'
import { useCan } from '@/hooks/useCan'
import type { CatalogPrice, CatalogPriceInput, PriceLogEntityType, PricedModule, PriceUnit } from '@/types/homestay'
import { catalogPriceText, factorRules, MAX_SERVICE_PRICE, ROOM_PRICE, UNIT_OPTIONS, weekendText } from '@/utils/catalogPrice'
import { WeekendDaysCard } from '@/components/WeekendDaysCard'
import { fromPicker, toPicker } from '@/utils/datePicker'
import { formatVND, priceRules } from '@/utils/money'
import { formatDate, formatDateTime, todayISO } from '@/utils/stay'

/** Mục danh mục đang mở bảng giá, kèm giá đang áp dụng để điền sẵn form. */
export interface PriceTarget {
  id: string
  name: string
  value: number
  weekendValue?: number | null
  /** Chỉ hạng phòng: đêm cuối tuần riêng; null = theo Cài đặt. */
  weekendDays?: number[] | null
  unit?: PriceUnit
}

const MODULES: Record<PricedModule, { permission: string; logType: PriceLogEntityType; valueLabel: string; note: string }> = {
  'room-types': {
    permission: 'room-type:update',
    logType: 'room_type',
    valueLabel: 'Giá ngày thường / đêm',
    note: 'Đêm nào tính theo giá có hiệu lực của đêm đó. Đêm thuộc dịp lễ dùng giá ở Lịch giá. Đơn đã đặt và hoá đơn đã phát hành giữ nguyên giá.',
  },
  'rate-plans': {
    permission: 'rate-plan:update',
    logType: 'rate_plan',
    valueLabel: 'Hệ số giá',
    note: 'Cả kỳ ở dùng hệ số có hiệu lực vào ngày nhận phòng. Đơn đã đặt và hoá đơn đã phát hành giữ nguyên giá.',
  },
  addons: {
    permission: 'addon:update',
    logType: 'addon',
    valueLabel: 'Giá',
    note: 'Giá áp dụng theo ngày nhận phòng; dịch vụ thêm vào đơn đang mở tính theo ngày dùng. Đơn đã đặt và hoá đơn đã phát hành giữ nguyên giá.',
  },
}

interface PriceFormValues {
  value: number
  weekendValue?: number | null
  unit?: PriceUnit
  effectiveFrom: string
  note?: string
}

/** Ngăn kéo giá dùng chung cho hạng phòng, gói giá, dịch vụ: đặt giá từ ngày, lịch sử, huỷ giá hẹn. */
export function PriceDrawer({
  module,
  target,
  invalidate,
  onClose,
}: {
  module: PricedModule
  target: PriceTarget | null
  /** Các khoá query của danh mục cần làm mới (nhật ký giá, lịch giá và báo giá đã gồm sẵn). */
  invalidate: readonly (readonly unknown[])[]
  onClose: () => void
}) {
  return (
    <Drawer open={target !== null} onClose={onClose} size={760} destroyOnHidden title={target ? `Giá · ${target.name}` : 'Giá'}>
      {target && <PriceBook key={target.id} module={module} target={target} invalidate={invalidate} />}
    </Drawer>
  )
}

function PriceBook({ module, target, invalidate }: { module: PricedModule; target: PriceTarget; invalidate: readonly (readonly unknown[])[] }) {
  const config = MODULES[module]
  const isRoom = module === 'room-types'
  const [form] = Form.useForm<PriceFormValues>()
  const editable = useCan()(config.permission)
  const prices = useCatalogPrices(module, target.id)
  const common = useHomestayInfo().data?.weekendDays ?? []
  const weekend = weekendText(target.weekendDays ?? common)
  const weekendHint = weekend ? ` Cuối tuần là ${weekend}${target.weekendDays ? ' (riêng hạng này)' : ''}.` : ' Hạng này chưa chọn đêm cuối tuần nào.'
  const refresh = [...invalidate, keys.catalogPrices(module, target.id), keys.priceLogs, keys.priceCalendar, ['quote']]
  const add = useSaveMutation({
    mutationFn: (input: CatalogPriceInput) => api.addCatalogPrice(module, target.id, input),
    invalidate: refresh,
    success: 'Đã lưu giá mới.',
  })
  const cancel = useSaveMutation({
    mutationFn: (priceId: number) => api.cancelCatalogPrice(module, target.id, priceId),
    invalidate: refresh,
    success: 'Đã huỷ giá hẹn.',
  })
  const today = todayISO()

  const columns: ColumnsType<CatalogPrice> = [
    {
      title: 'Áp dụng từ',
      dataIndex: 'effectiveFrom',
      key: 'effectiveFrom',
      render: (date: string, row) => (
        <span className="flex flex-wrap items-center gap-1">
          {date === '2000-01-01' ? 'Ban đầu' : formatDate(date)}
          {row.current && <Tag color="green">Đang áp dụng</Tag>}
          {date > today && <Tag color="gold">Đã hẹn</Tag>}
        </span>
      ),
    },
    {
      title: isRoom ? 'Ngày thường' : config.valueLabel,
      key: 'value',
      align: 'right',
      render: (_, row) => <span className="font-medium text-ink">{catalogPriceText(module, row)}</span>,
    },
    ...(isRoom
      ? [
          {
            title: 'Cuối tuần',
            key: 'weekend',
            align: 'right' as const,
            render: (_: unknown, row: CatalogPrice) =>
              row.weekendValue === null ? <span className="text-muted">Như ngày thường</span> : formatVND(row.weekendValue),
          },
        ]
      : []),
    { title: 'Ghi chú', dataIndex: 'note', key: 'note', render: (note: string | null) => note || '—' },
    {
      title: 'Người đổi',
      key: 'by',
      render: (_, row) => (
        <span className="text-xs">
          {row.changedBy}
          <br />
          <span className="text-muted">{formatDateTime(row.createdAt)}</span>
        </span>
      ),
    },
    {
      title: '',
      key: 'actions',
      align: 'right',
      render: (_, row) =>
        editable && row.effectiveFrom > today ? (
          <Popconfirm
            title="Huỷ giá hẹn này?"
            description={`${catalogPriceText(module, row)} từ ${formatDate(row.effectiveFrom)} sẽ không được áp dụng.`}
            okText="Huỷ giá"
            okButtonProps={{ danger: true }}
            cancelText="Đóng"
            onConfirm={() => cancel.mutateAsync(row.id).catch(() => undefined)}
          >
            <Button size="small" danger aria-label={`Huỷ giá hẹn từ ${formatDate(row.effectiveFrom)}`}>
              Huỷ
            </Button>
          </Popconfirm>
        ) : null,
    },
  ]

  return (
    <>
      <Alert type="info" showIcon className="mb-4!" title={config.note} />
      {editable && (
        <Card size="small" title="Đặt giá mới" className="mb-4!">
          <Form<PriceFormValues>
            form={form}
            preserve={false}
            layout="vertical"
            initialValues={{ value: target.value, weekendValue: target.weekendValue, unit: target.unit, effectiveFrom: today }}
            onFinish={async (values) => {
              try {
                await add.mutateAsync({
                  value: values.value,
                  ...(isRoom && { weekendValue: values.weekendValue ?? null }),
                  ...(module === 'addons' && { unit: values.unit }),
                  effectiveFrom: values.effectiveFrom,
                  note: values.note?.trim() || undefined,
                })
                form.setFieldsValue({ note: undefined })
              } catch {
                // đã báo lỗi
              }
            }}
          >
            <div className={isRoom || module === 'addons' ? 'grid gap-x-3 sm:grid-cols-3' : 'grid gap-x-3 sm:grid-cols-2'}>
              {module === 'rate-plans' ? (
                <Form.Item
                  name="value"
                  label={config.valueLabel}
                  extra="Nhân với giá hạng phòng: 1 = giá gốc, 0,9 = giảm 10%, 1,15 = cộng 15%."
                  rules={factorRules}
                >
                  <FactorInput />
                </Form.Item>
              ) : (
                <Form.Item
                  name="value"
                  label={config.valueLabel}
                  extra={isRoom ? undefined : '0 = miễn phí.'}
                  rules={priceRules(isRoom ? { label: 'Giá ngày thường', ...ROOM_PRICE } : { label: 'Giá', min: 0, max: MAX_SERVICE_PRICE })}
                >
                  <PriceInput />
                </Form.Item>
              )}
              {isRoom && (
                <Form.Item
                  name="weekendValue"
                  label="Giá cuối tuần / đêm"
                  extra={`Bỏ trống = như ngày thường.${weekendHint}`}
                  rules={priceRules({ label: 'Giá cuối tuần', ...ROOM_PRICE, required: false })}
                >
                  <PriceInput placeholder="Như ngày thường" />
                </Form.Item>
              )}
              {module === 'addons' && (
                <Form.Item name="unit" label="Tính theo" rules={[{ required: true, message: 'Chọn cách tính' }]}>
                  <Select options={UNIT_OPTIONS} />
                </Form.Item>
              )}
              <Form.Item
                name="effectiveFrom"
                label="Áp dụng từ ngày"
                rules={[{ required: true, message: 'Chọn ngày' }]}
                getValueProps={toPicker}
                normalize={fromPicker}
              >
                <DatePicker
                  format="DD/MM/YYYY"
                  className="w-full"
                  allowClear={false}
                  disabledDate={(d) => d.isBefore(dayjs().startOf('day'))}
                />
              </Form.Item>
            </div>
            <Form.Item name="note" label="Ghi chú" extra="Trùng ngày với giá đã có thì giá mới thay giá đó.">
              <Input maxLength={200} placeholder="Ví dụ: Điều chỉnh theo mùa cao điểm" />
            </Form.Item>
            <div className="flex justify-end">
              <Button type="primary" htmlType="submit" loading={add.isPending}>
                Lưu giá
              </Button>
            </div>
          </Form>
        </Card>
      )}

      {isRoom && editable && <WeekendDaysCard roomId={target.id} saved={target.weekendDays ?? null} invalidate={refresh} />}

      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 text-base font-semibold text-ink">Lịch sử giá</h2>
        <LogLink entityType={config.logType} id={target.id} />
      </div>
      {prices.isError ? (
        <QueryError error={prices.error} onRetry={() => prices.refetch()} />
      ) : (
        <Table<CatalogPrice>
          rowKey="id"
          size="small"
          columns={columns}
          dataSource={prices.data}
          loading={prices.isPending}
          pagination={false}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: 'Chưa có giá nào.' }}
        />
      )}
    </>
  )
}

function LogLink({ entityType, id }: { entityType: PriceLogEntityType; id: string }) {
  const can = useCan()
  return can('price-log:view') ? <Link to={`/nhat-ky-gia?entityType=${entityType}&entityId=${id}`}>Xem nhật ký thay đổi</Link> : null
}
