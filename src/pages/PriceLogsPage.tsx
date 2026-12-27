import { Button, Card, Select, Table, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useSearchParams } from 'react-router'
import { usePriceLogs } from '@/api/queries'
import { PageHeader } from '@/components/PageHeader'
import { QueryError } from '@/components/QueryError'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { PriceLog, PriceLogEntityType, PriceUnit } from '@/types/homestay'
import { factorText, unitPriceText, weekendText } from '@/utils/catalogPrice'
import { formatVND } from '@/utils/money'
import { formatDate, formatDateTime } from '@/utils/stay'

const ENTITY_LABELS: Record<PriceLogEntityType, string> = {
  room_type: 'Hạng phòng',
  rate_plan: 'Gói giá',
  addon: 'Dịch vụ thêm',
  promotion: 'Mã ưu đãi',
  amenity: 'Tiện nghi',
  price_season: 'Giá dịp lễ',
}
const ENTITY_OPTIONS = (Object.keys(ENTITY_LABELS) as PriceLogEntityType[]).map((value) => ({ value, label: ENTITY_LABELS[value] }))

/** Tên trường do be_admin ghi (snake_case). Trường lạ hiện nguyên tên để không mất thông tin. */
const FIELD_LABELS: Record<string, string> = {
  base_price: 'Giá ngày thường',
  weekend_price: 'Giá cuối tuần',
  weekend_days: 'Đêm cuối tuần',
  list_price: 'Giá niêm yết',
  price_factor: 'Hệ số giá',
  price: 'Giá',
  price_cancelled: 'Giá hẹn',
  unit: 'Đơn vị tính',
  discount_type: 'Loại giảm',
  value: 'Mức giảm',
  status: 'Trạng thái',
  period: 'Khoảng ngày',
  amenity_added: 'Gắn tiện nghi',
  amenity_removed: 'Gỡ tiện nghi',
}
const VALUE_LABELS: Record<string, string> = {
  per_night: 'Mỗi đêm',
  per_stay: 'Mỗi lượt lưu trú',
  percent: 'Phần trăm',
  fixed: 'Số tiền',
  active: 'Đang bật',
  inactive: 'Đang tắt',
  deleted: 'Đã xoá',
}
const MONEY_FIELDS = new Set(['base_price', 'weekend_price', 'list_price', 'price', 'price_cancelled'])

/** Giá dịp lễ ghi theo từng hạng: "price:Deluxe" → "Giá · Deluxe". */
const fieldText = (field: string) => (field.startsWith('price:') ? `Giá · ${field.slice(6)}` : (FIELD_LABELS[field] ?? field))

/**
 * Giá viết kèm đơn vị hoặc giá cuối tuần: "Minibar (70000/per_night)" → "Minibar (70.000đ/đêm)",
 * "550000 (cuối tuần 700000)" → "550.000đ (cuối tuần 700.000đ)".
 */
const readable = (text: string) =>
  text
    .replace(/(\d+)\/(per_night|per_stay)/g, (_, price: string, unit: PriceUnit) => unitPriceText(Number(price), unit))
    .replace(/^(\d+) \(cuối tuần (\d+)\)$/, (_, base: string, weekend: string) => `${formatVND(Number(base))} (cuối tuần ${formatVND(Number(weekend))})`)

function valueText(log: PriceLog, value: string | null): string {
  if (log.field === 'weekend_days') return value === null ? 'Theo cài đặt chung' : (weekendText(value.split(',').map(Number)) ?? 'Không có')
  if (value === null) return '—'
  if (VALUE_LABELS[value]) return VALUE_LABELS[value]
  const n = Number(value)
  if (!Number.isFinite(n)) return readable(value)
  if (log.field === 'price_factor' || (log.field === 'price_cancelled' && log.entityType === 'rate_plan')) return factorText(n)
  if (MONEY_FIELDS.has(log.field) || log.field.startsWith('price:')) return formatVND(n)
  return n.toLocaleString('vi-VN')
}

function ChangeText({ log }: { log: PriceLog }) {
  const { field, oldValue, newValue } = log
  if (field === 'price_cancelled') return <>Huỷ giá hẹn {valueText(log, oldValue)}</>
  if (field === 'amenity_added' || field === 'amenity_removed') {
    // Cột "Trường" đã nói gắn hay gỡ
    return <b className="text-ink">{valueText(log, newValue ?? oldValue)}</b>
  }
  // Ô trống có nghĩa: giá cuối tuần trống = như ngày thường, đêm cuối tuần trống = theo cài đặt chung; còn lại là chưa từng đặt / đã bỏ giá
  const weekend = field === 'weekend_price' ? 'Như ngày thường' : field === 'weekend_days' ? 'Theo cài đặt chung' : null
  return (
    <>
      <span className="text-muted">{oldValue === null ? (weekend ?? 'Chưa có') : valueText(log, oldValue)}</span> →{' '}
      <b className="text-ink">{newValue === null ? (weekend ?? 'Bỏ giá riêng') : valueText(log, newValue)}</b>
    </>
  )
}

const ENTITY_TYPES = Object.keys(ENTITY_LABELS) as PriceLogEntityType[]
const PAGE_SIZE = 20

export default function PriceLogsPage() {
  useDocumentTitle('Nhật ký giá')
  const [params, setParams] = useSearchParams()
  const rawType = params.get('entityType')
  const entityType = ENTITY_TYPES.includes(rawType as PriceLogEntityType) ? (rawType as PriceLogEntityType) : undefined
  const entityId = params.get('entityId') ?? undefined
  const page = Math.max(1, Number(params.get('page')) || 1)
  const query = usePriceLogs({ entityType, entityId, page, pageSize: PAGE_SIZE })

  const update = (next: Record<string, string | undefined>) => {
    const merged = new URLSearchParams(params)
    for (const [key, value] of Object.entries(next)) {
      if (value) merged.set(key, value)
      else merged.delete(key)
    }
    setParams(merged, { replace: true })
  }

  const columns: ColumnsType<PriceLog> = [
    { title: 'Thời điểm', dataIndex: 'createdAt', key: 'createdAt', render: (at: string) => formatDateTime(at) },
    {
      title: 'Đối tượng',
      key: 'entity',
      render: (_, log) => (
        <span className="flex flex-wrap items-center gap-1">
          <Tag>{ENTITY_LABELS[log.entityType] ?? log.entityType}</Tag>
          <span className="font-medium text-ink">{log.entityName}</span>
        </span>
      ),
    },
    { title: 'Trường', dataIndex: 'field', key: 'field', render: (field: string) => fieldText(field) },
    { title: 'Thay đổi', key: 'change', render: (_, log) => <ChangeText log={log} /> },
    {
      title: 'Hiệu lực từ',
      dataIndex: 'effectiveFrom',
      key: 'effectiveFrom',
      render: (date: string | null) => (date ? (date === '2000-01-01' ? 'Ban đầu' : formatDate(date)) : 'Ngay'),
    },
    { title: 'Người đổi', dataIndex: 'changedBy', key: 'changedBy' },
  ]

  return (
    <>
      <PageHeader
        title="Nhật ký giá"
        subtitle="Mọi thay đổi giá danh mục. Đơn và hoá đơn đã tạo luôn giữ giá lúc đặt."
      />
      <Card className="mb-4" size="small">
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted">Loại đối tượng</span>
            <Select
              allowClear
              placeholder="Tất cả"
              className="w-52"
              value={entityType}
              options={ENTITY_OPTIONS}
              aria-label="Lọc theo loại đối tượng"
              onChange={(value?: PriceLogEntityType) => update({ entityType: value, entityId: undefined, page: undefined })}
            />
          </label>
          {entityId && (
            <span className="flex items-center gap-2 text-sm">
              <Tag>Mã đối tượng: {entityId}</Tag>
              <Button size="small" onClick={() => update({ entityId: undefined, page: undefined })}>
                Bỏ lọc đối tượng
              </Button>
            </span>
          )}
        </div>
      </Card>
      {query.isError ? (
        <QueryError error={query.error} onRetry={() => query.refetch()} />
      ) : (
        <Card styles={{ body: { padding: 0 } }}>
          <Table<PriceLog>
            rowKey="id"
            columns={columns}
            dataSource={query.data?.items}
            loading={query.isFetching}
            scroll={{ x: 'max-content' }}
            locale={{ emptyText: 'Chưa có thay đổi giá nào.' }}
            pagination={{
              current: page,
              pageSize: PAGE_SIZE,
              total: query.data?.total ?? 0,
              showSizeChanger: false,
              showTotal: (total) => `${total} thay đổi`,
              onChange: (next) => update({ page: next > 1 ? String(next) : undefined }),
            }}
          />
        </Card>
      )}
    </>
  )
}
