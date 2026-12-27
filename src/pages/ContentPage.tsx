import { ArrowDownOutlined, ArrowUpOutlined, DeleteOutlined, EditOutlined, MinusCircleOutlined, PlusOutlined } from '@ant-design/icons'
import { Button, Card, DatePicker, Drawer, Form, Input, Popconfirm, Rate, Select, Skeleton, Table, Tabs } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import * as api from '@/api/admin'
import { useSaveMutation } from '@/api/mutations'
import { keys, usePromotions, useContent, useSiteImages } from '@/api/queries'
import { ImageField } from '@/components/ImageField'
import { PageHeader } from '@/components/PageHeader'
import { QueryError } from '@/components/QueryError'
import { ScheduleFields } from '@/components/ScheduleFields'
import { fromPicker, toPicker } from '@/utils/datePicker'
import { ScheduleTag } from '@/components/ScheduleTag'
import { SiteTextsTab } from '@/components/site-texts/SiteTextsTab'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { ContentCollection, ContentCollections, SiteImages } from '@/types/content'
import { PriceInput } from '@/components/PriceInput'
import { formatVND, priceRules } from '@/utils/money'
import { GALLERY_CATEGORY_LABELS, OFFER_CATEGORY_LABELS } from '@/utils/roomLabels'
import { slugify } from '@/utils/slug'
import { formatDate } from '@/utils/stay'

const SITE_URL: string = import.meta.env.VITE_SITE_URL ?? 'http://localhost:3000'

const required = (message: string) => [{ required: true, whitespace: true, message }]

// ---------- Cấu hình từng nhóm nội dung ----------

interface CollectionConfig<C extends ContentCollection> {
  label: string
  /** Mô tả hiện ở đầu tab: nội dung này nằm ở đâu trên website. */
  where: string
  noun: string
  empty: Omit<ContentCollections[C], 'id'>
  thumb: (item: ContentCollections[C]) => string
  title: (item: ContentCollections[C]) => ReactNode
  meta: (item: ContentCollections[C]) => ReactNode
  fields: () => ReactNode
  aspect: string
}

const CTA_LINKS = [
  { value: '/phong', label: 'Phòng & Suite' },
  { value: '/uu-dai', label: 'Ưu đãi' },
  { value: '/dich-vu', label: 'Ẩm thực & Dịch vụ' },
  { value: '/thu-vien-anh', label: 'Thư viện ảnh' },
  { value: '/gioi-thieu', label: 'Giới thiệu' },
  { value: '/lien-he', label: 'Liên hệ' },
  { value: '/dat-phong', label: 'Đặt phòng' },
]

const SERVICE_ICONS = [
  { value: 'clock', label: 'Giờ mở cửa' },
  { value: 'pin', label: 'Vị trí' },
  { value: 'users', label: 'Sức chứa' },
  { value: 'music', label: 'Âm nhạc' },
  { value: 'gift', label: 'Quà tặng' },
  { value: 'car', label: 'Xe' },
  { value: 'shield', label: 'Bảo hiểm' },
  { value: 'phone', label: 'Điện thoại' },
  { value: 'star', label: 'Nổi bật' },
]

function PromoCodeSelect(props: { value?: string; onChange?: (value?: string) => void; id?: string }) {
  const promotions = usePromotions()
  return (
    <Select
      {...props}
      allowClear
      placeholder="Không gắn mã"
      loading={promotions.isPending}
      options={promotions.data?.filter((p) => p.state !== 'draft').map((p) => ({ value: p.code, label: `${p.code} — ${p.label}` }))}
    />
  )
}

const CONFIGS: { [C in ContentCollection]: CollectionConfig<C> } = {
  'hero-slides': {
    label: 'Banner trang chủ',
    where: 'Các ảnh lớn chạy đầu trang chủ. Thêm banner cho dịp lễ và đặt khoảng ngày — banner tự hiện và tự ẩn.',
    noun: 'banner',
    aspect: '16 / 9',
    empty: { active: true, eyebrow: '', title: '', description: '', image: '', cta: { label: 'Khám phá ngay', href: '/phong' } },
    thumb: (item) => item.image,
    title: (item) => item.title,
    meta: (item) => `${item.eyebrow} · Nút “${item.cta.label}” → ${item.cta.href}`,
    fields: () => (
      <>
        <Form.Item name="image" label="Ảnh nền" rules={[{ required: true, message: 'Chọn ảnh nền' }]} extra="Ảnh ngang, tối thiểu 1920×1080. Chữ trắng sẽ đặt lên ảnh.">
          <ImageField aspect="16 / 9" />
        </Form.Item>
        <Form.Item name="eyebrow" label="Dòng giới thiệu nhỏ phía trên" rules={required('Nhập dòng giới thiệu')}>
          <Input maxLength={80} showCount placeholder="Giáng sinh 2026" />
        </Form.Item>
        <Form.Item name="title" label="Tiêu đề lớn" rules={required('Nhập tiêu đề')} extra="Ngắn gọn, khoảng 30 ký tự để nằm gọn trong 2 dòng.">
          <Input maxLength={80} showCount />
        </Form.Item>
        <Form.Item name="description" label="Mô tả" rules={required('Nhập mô tả')}>
          <Input.TextArea rows={2} maxLength={240} showCount />
        </Form.Item>
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Form.Item name={['cta', 'label']} label="Chữ trên nút" rules={required('Nhập chữ trên nút')}>
            <Input maxLength={30} />
          </Form.Item>
          <Form.Item name={['cta', 'href']} label="Nút dẫn tới" rules={[{ required: true, message: 'Chọn trang' }]}>
            <Select options={CTA_LINKS} showSearch />
          </Form.Item>
        </div>
      </>
    ),
  },
  offers: {
    label: 'Ưu đãi',
    where: 'Trang Ưu đãi và 3 ưu đãi đầu tiên trên trang chủ. Ưu đãi tự ẩn sau ngày hết hạn.',
    noun: 'ưu đãi',
    aspect: '40 / 27',
    empty: {
      active: true,
      slug: '',
      title: '',
      description: '',
      terms: [],
      image: '',
      badge: 'HOT',
      price: 0,
      priceUnit: '/ đêm',
      category: 'seasonal',
      validUntil: '',
    },
    thumb: (item) => item.image,
    title: (item) => (
      <>
        {item.title} <span className="ml-1 bg-gold-tint px-1.5 py-0.5 text-xs font-semibold text-[#6E4C17]">{item.badge}</span>
      </>
    ),
    meta: (item) =>
      `Từ ${formatVND(item.price)} ${item.priceUnit} · ${OFFER_CATEGORY_LABELS[item.category]}${item.promoCode ? ` · Mã ${item.promoCode}` : ''} · Hạn ${formatDate(item.validUntil)}`,
    fields: () => (
      <>
        <Form.Item name="image" label="Ảnh" rules={[{ required: true, message: 'Chọn ảnh' }]}>
          <ImageField aspect="40 / 27" />
        </Form.Item>
        <div className="grid gap-x-4 sm:grid-cols-[1fr_140px]">
          <Form.Item name="title" label="Tên ưu đãi" rules={required('Nhập tên ưu đãi')}>
            <Input maxLength={80} />
          </Form.Item>
          <Form.Item name="badge" label="Nhãn trên ảnh" rules={required('Nhập nhãn')}>
            <Input maxLength={12} placeholder="-15%" />
          </Form.Item>
        </div>
        <Form.Item name="slug" label="Slug" rules={[{ required: true, pattern: /^[a-z0-9]+(-[a-z0-9]+)*$/, message: 'Chữ thường không dấu, số, gạch ngang' }]}>
          <Input maxLength={60} />
        </Form.Item>
        <Form.Item name="description" label="Mô tả" rules={required('Nhập mô tả')}>
          <Input.TextArea rows={2} maxLength={300} showCount />
        </Form.Item>
        <div className="grid gap-x-4 sm:grid-cols-3">
          <Form.Item name="price" label="Giá từ" rules={priceRules({ label: 'Giá', min: 0, max: 100_000_000 })}>
            <PriceInput />
          </Form.Item>
          <Form.Item name="priceUnit" label="Đơn vị giá" rules={required('Nhập đơn vị')}>
            <Input maxLength={20} placeholder="/ đêm" />
          </Form.Item>
          <Form.Item name="category" label="Nhóm" rules={[{ required: true }]}>
            <Select options={Object.entries(OFFER_CATEGORY_LABELS).map(([value, label]) => ({ value, label }))} />
          </Form.Item>
        </div>
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Form.Item name="promoCode" label="Mã ưu đãi áp dụng khi đặt" extra="Quản lý mã ở mục Mã ưu đãi.">
            <PromoCodeSelect />
          </Form.Item>
          <Form.Item name="validUntil" label="Hạn ưu đãi" rules={[{ required: true, message: 'Chọn hạn ưu đãi' }]} getValueProps={toPicker} normalize={fromPicker}>
            <DatePicker format="DD/MM/YYYY" className="w-full" />
          </Form.Item>
        </div>
        <Form.List name="terms">
          {(fields, { add, remove }) => (
            <Form.Item label="Điều kiện áp dụng">
              <div className="flex flex-col gap-2">
                {fields.map(({ key, ...field }) => (
                  <div key={key} className="flex gap-2">
                    <Form.Item {...field} noStyle rules={required('Nhập điều kiện hoặc xoá dòng')}>
                      <Input maxLength={160} />
                    </Form.Item>
                    <Button type="text" icon={<MinusCircleOutlined />} onClick={() => remove(field.name)} aria-label="Xoá điều kiện" />
                  </div>
                ))}
                <Button type="dashed" icon={<PlusOutlined />} onClick={() => add('')} disabled={fields.length >= 10}>
                  Thêm điều kiện
                </Button>
              </div>
            </Form.Item>
          )}
        </Form.List>
      </>
    ),
  },
  services: {
    label: 'Dịch vụ',
    where: 'Trang Ẩm thực & Dịch vụ và khối “Khám phá” trên trang chủ.',
    noun: 'dịch vụ',
    aspect: '30 / 23',
    empty: { active: true, slug: '', eyebrow: '', name: '', teaser: '', description: '', image: '', info: [], primaryCta: 'Gửi yêu cầu' },
    thumb: (item) => item.image,
    title: (item) => item.name,
    meta: (item) => `${item.eyebrow} · ${item.teaser}`,
    fields: () => (
      <>
        <Form.Item name="image" label="Ảnh" rules={[{ required: true, message: 'Chọn ảnh' }]}>
          <ImageField aspect="30 / 23" />
        </Form.Item>
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Form.Item name="name" label="Tên dịch vụ" rules={required('Nhập tên')}>
            <Input maxLength={60} />
          </Form.Item>
          <Form.Item name="eyebrow" label="Nhóm dịch vụ" rules={required('Nhập nhóm')}>
            <Input maxLength={40} placeholder="Ẩm thực" />
          </Form.Item>
          <Form.Item name="slug" label="Slug (neo trên trang)" rules={[{ required: true, pattern: /^[a-z0-9]+(-[a-z0-9]+)*$/, message: 'Chữ thường không dấu, số, gạch ngang' }]}>
            <Input maxLength={60} />
          </Form.Item>
          <Form.Item name="primaryCta" label="Chữ trên nút" rules={required('Nhập chữ trên nút')}>
            <Input maxLength={30} />
          </Form.Item>
        </div>
        <Form.Item name="teaser" label="Mô tả ngắn" rules={required('Nhập mô tả ngắn')}>
          <Input maxLength={160} showCount />
        </Form.Item>
        <Form.Item name="description" label="Mô tả chi tiết" rules={required('Nhập mô tả')}>
          <Input.TextArea rows={3} maxLength={600} showCount />
        </Form.Item>
        <Form.List name="info">
          {(fields, { add, remove }) => (
            <Form.Item label="Thông tin nhanh (giờ mở cửa, vị trí…)">
              <div className="flex flex-col gap-2">
                {fields.map((field) => (
                  <div key={field.key} className="flex gap-2">
                    <Form.Item name={[field.name, 'icon']} noStyle rules={[{ required: true }]}>
                      <Select options={SERVICE_ICONS} className="w-36!" aria-label="Biểu tượng" />
                    </Form.Item>
                    <Form.Item name={[field.name, 'label']} noStyle rules={required('Nhập nội dung')}>
                      <Input maxLength={80} placeholder="06:30 – 22:00 hằng ngày" />
                    </Form.Item>
                    <Button type="text" icon={<MinusCircleOutlined />} onClick={() => remove(field.name)} aria-label="Xoá dòng" />
                  </div>
                ))}
                <Button type="dashed" icon={<PlusOutlined />} onClick={() => add({ icon: 'clock', label: '' })} disabled={fields.length >= 6}>
                  Thêm dòng
                </Button>
              </div>
            </Form.Item>
          )}
        </Form.List>
      </>
    ),
  },
  gallery: {
    label: 'Thư viện ảnh',
    where: 'Trang Thư viện ảnh. Thứ tự trong danh sách là thứ tự trên website.',
    noun: 'ảnh',
    aspect: '1 / 1',
    empty: { active: true, src: '', caption: '', category: 'common', orientation: 'landscape' },
    thumb: (item) => item.src,
    title: (item) => item.caption,
    meta: (item) => `${GALLERY_CATEGORY_LABELS[item.category]} · ${{ portrait: 'Ảnh dọc', landscape: 'Ảnh ngang', square: 'Ảnh vuông' }[item.orientation]}`,
    fields: () => (
      <>
        <Form.Item name="src" label="Ảnh" rules={[{ required: true, message: 'Chọn ảnh' }]}>
          <ImageField aspect="3 / 2" />
        </Form.Item>
        <Form.Item name="caption" label="Chú thích" rules={required('Nhập chú thích')}>
          <Input maxLength={80} />
        </Form.Item>
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Form.Item name="category" label="Nhóm ảnh" rules={[{ required: true }]}>
            <Select options={Object.entries(GALLERY_CATEGORY_LABELS).map(([value, label]) => ({ value, label }))} />
          </Form.Item>
          <Form.Item name="orientation" label="Hướng ảnh" rules={[{ required: true }]}>
            <Select options={[{ value: 'landscape', label: 'Ngang' }, { value: 'portrait', label: 'Dọc' }, { value: 'square', label: 'Vuông' }]} />
          </Form.Item>
        </div>
      </>
    ),
  },
  reviews: {
    label: 'Đánh giá',
    where: 'Phần đánh giá trên trang chủ và trang Giới thiệu. Chỉ đăng đánh giá thật của khách đã đồng ý.',
    noun: 'đánh giá',
    aspect: '3 / 4',
    empty: { active: true, author: '', content: '', rating: 5, source: 'Google', image: '' },
    thumb: (item) => item.image,
    title: (item) => `“${item.content}”`,
    meta: (item) => `${item.author} · ${item.source} · ${item.rating} sao`,
    fields: () => (
      <>
        <Form.Item name="image" label="Ảnh" rules={[{ required: true, message: 'Chọn ảnh' }]}>
          <ImageField aspect="3 / 4" />
        </Form.Item>
        <Form.Item name="content" label="Nội dung" rules={required('Nhập nội dung')}>
          <Input.TextArea rows={3} maxLength={300} showCount />
        </Form.Item>
        <div className="grid gap-x-4 sm:grid-cols-3">
          <Form.Item name="author" label="Người đánh giá" rules={required('Nhập tên')}>
            <Input maxLength={40} placeholder="@ten.khach" />
          </Form.Item>
          <Form.Item name="source" label="Nguồn" rules={required('Nhập nguồn')}>
            <Select options={['Google', 'TripAdvisor', 'Booking.com', 'Agoda', 'Instagram', 'Facebook'].map((v) => ({ value: v, label: v }))} />
          </Form.Item>
          <Form.Item name="rating" label="Số sao" rules={[{ required: true }]}>
            <Rate />
          </Form.Item>
        </div>
      </>
    ),
  },
}

// ---------- Tab một nhóm nội dung ----------

type AnyItem = ContentCollections[ContentCollection]

function CollectionTab<C extends ContentCollection>({ collection }: { collection: C }) {
  const config = CONFIGS[collection] as unknown as CollectionConfig<ContentCollection>
  const query = useContent(collection)
  const [editing, setEditing] = useState<AnyItem | null | undefined>(undefined)
  const formId = `content-${collection}`
  const invalidate = [keys.content(collection)] as const

  const save = useSaveMutation({
    mutationFn: (vars: { id?: string; input: Omit<AnyItem, 'id'> }) =>
      vars.id ? api.updateContent(collection, vars.id, vars.input as never) : api.createContent(collection, vars.input as never),
    invalidate,
    success: `Đã lưu ${config.noun}. Website cập nhật ngay.`,
  })
  const remove = useSaveMutation({ mutationFn: (id: string) => api.deleteContent(collection, id), invalidate, success: `Đã xoá ${config.noun}.` })
  const reorder = useSaveMutation({ mutationFn: (ids: string[]) => api.reorderContent(collection, ids), invalidate, success: 'Đã đổi thứ tự.' })

  const items = (query.data ?? []) as AnyItem[]
  const move = (index: number, step: number) => {
    const ids = items.map((item) => item.id)
    const [id] = ids.splice(index, 1)
    ids.splice(index + step, 0, id)
    reorder.mutate(ids)
  }

  const columns: ColumnsType<AnyItem> = [
    {
      title: 'Thứ tự',
      key: 'order',
      width: 84,
      render: (_, __, index) => (
        <span className="flex">
          <Button size="small" type="text" icon={<ArrowUpOutlined />} disabled={index === 0 || reorder.isPending} onClick={() => move(index, -1)} aria-label="Lên trên" />
          <Button size="small" type="text" icon={<ArrowDownOutlined />} disabled={index === items.length - 1 || reorder.isPending} onClick={() => move(index, 1)} aria-label="Xuống dưới" />
        </span>
      ),
    },
    {
      title: config.label,
      key: 'item',
      render: (_, item) => (
        <div className="flex items-center gap-3">
          <img src={config.thumb(item)} alt="" className="h-14 w-20 shrink-0 bg-mist object-cover" />
          <div className="min-w-0 max-w-xl">
            <div className="line-clamp-1 font-semibold text-ink">{config.title(item)}</div>
            <div className="line-clamp-1 text-xs text-muted">{config.meta(item)}</div>
          </div>
        </div>
      ),
    },
    { title: 'Hiển thị', key: 'schedule', width: 170, render: (_, item) => <ScheduleTag item={item} /> },
    {
      title: '',
      key: 'actions',
      align: 'right',
      render: (_, item) => (
        <span className="flex justify-end gap-1">
          <Button size="small" icon={<EditOutlined />} onClick={() => setEditing(item)}>
            Sửa
          </Button>
          <Popconfirm
            title={`Xoá ${config.noun} này?`}
            description="Muốn tạm ẩn thì tắt “Hiển thị trên website” thay vì xoá."
            okText="Xoá"
            okButtonProps={{ danger: true }}
            cancelText="Đóng"
            onConfirm={() => remove.mutateAsync(item.id).catch(() => undefined)}
          >
            <Button size="small" type="text" danger icon={<DeleteOutlined />} aria-label={`Xoá ${config.noun}`} />
          </Popconfirm>
        </span>
      ),
    },
  ]

  async function submit(values: Record<string, unknown>) {
    const input = { ...values } as Omit<AnyItem, 'id'> & { slug?: string; title?: string; name?: string }
    if ('slug' in config.empty && !input.slug) input.slug = slugify(String(input.title ?? input.name ?? ''))
    try {
      await save.mutateAsync({ id: editing?.id, input })
      setEditing(undefined)
    } catch {
      // đã báo lỗi
    }
  }

  const live = items.filter((item) => item.active).length

  return (
    <>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <p className="m-0 max-w-2xl text-[15px] text-body">{config.where}</p>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing(null)}>
          Thêm {config.noun}
        </Button>
      </div>
      {query.isError ? (
        <QueryError error={query.error} onRetry={() => query.refetch()} />
      ) : (
        <Card styles={{ body: { padding: 0 } }} title={<span className="text-sm font-normal text-muted">{items.length} mục · {live} đang bật</span>}>
          <Table<AnyItem>
            rowKey="id"
            columns={columns}
            dataSource={items}
            loading={query.isPending}
            pagination={false}
            scroll={{ x: 'max-content' }}
            locale={{ emptyText: `Chưa có ${config.noun} nào` }}
          />
        </Card>
      )}

      <Drawer
        open={editing !== undefined}
        onClose={() => setEditing(undefined)}
        size={640}
        destroyOnHidden
        title={editing ? `Sửa ${config.noun}` : `Thêm ${config.noun}`}
        extra={
          <Button type="primary" loading={save.isPending} htmlType="submit" form={formId}>
            Lưu
          </Button>
        }
      >
        {/*
          Không truyền `form` dùng chung: mỗi lần mở là một form mới, nếu không mở mục khác vẫn còn dữ liệu của mục trước và Lưu
          là ghi đè nhầm. Cũng không dùng preserve={false}: Form.List có dòng nhiều ô (info) bị mất giá trị.
        */}
        <Form
          key={editing?.id ?? 'new'}
          id={formId}
          layout="vertical"
          requiredMark="optional"
          initialValues={editing ?? config.empty}
          onFinish={submit}
          scrollToFirstError
        >
          <ScheduleFields />
          {config.fields()}
        </Form>
      </Drawer>
    </>
  )
}

// ---------- Ảnh từng trang ----------

const SITE_IMAGE_GROUPS: { title: string; items: { key: keyof SiteImages; label: string; aspect: string; path: string }[] }[] = [
  {
    title: 'Trang chủ',
    items: [
      { key: 'homeFacade', label: 'Ảnh lớn khối “Chào mừng”', aspect: '2 / 3', path: '/' },
      { key: 'homeInterior', label: 'Ảnh nhỏ khối “Chào mừng”', aspect: '216 / 300', path: '/' },
      { key: 'homeTourBanner', label: 'Banner tour', aspect: '15 / 4', path: '/' },
      { key: 'bestPricePopup', label: 'Ảnh popup đặt trực tiếp', aspect: '12 / 5', path: '/' },
    ],
  },
  {
    title: 'Banner đầu các trang',
    items: [
      { key: 'roomsHero', label: 'Phòng & Suite', aspect: '24 / 13', path: '/phong' },
      { key: 'offersHero', label: 'Ưu đãi', aspect: '24 / 13', path: '/uu-dai' },
      { key: 'servicesHero', label: 'Ẩm thực & Dịch vụ', aspect: '24 / 13', path: '/dich-vu' },
      { key: 'galleryHero', label: 'Thư viện ảnh', aspect: '24 / 13', path: '/thu-vien-anh' },
      { key: 'aboutHero', label: 'Giới thiệu', aspect: '24 / 13', path: '/gioi-thieu' },
      { key: 'contactHero', label: 'Liên hệ', aspect: '24 / 13', path: '/lien-he' },
    ],
  },
  {
    title: 'Ảnh khác',
    items: [
      { key: 'galleryVideoCover', label: 'Ảnh bìa video (Thư viện ảnh)', aspect: '15 / 7', path: '/thu-vien-anh' },
      { key: 'aboutOldHouse', label: 'Ngôi nhà xưa (Giới thiệu)', aspect: '17 / 27', path: '/gioi-thieu' },
      { key: 'aboutHost', label: 'Chủ nhà (Giới thiệu)', aspect: '6 / 7', path: '/gioi-thieu' },
    ],
  },
]

function SiteImagesTab() {
  const query = useSiteImages()
  const [form] = Form.useForm<SiteImages>()
  const save = useSaveMutation({ mutationFn: api.updateSiteImages, invalidate: [keys.siteImages], success: 'Đã lưu ảnh. Website cập nhật ngay.' })

  if (query.isError) return <QueryError error={query.error} onRetry={() => query.refetch()} />
  if (!query.data) return <Skeleton active paragraph={{ rows: 8 }} />

  return (
    <Form<SiteImages> form={form} layout="vertical" initialValues={query.data} onFinish={(values) => save.mutate(values)}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <p className="m-0 max-w-2xl text-[15px] text-body">
          Ảnh cố định trên từng trang. Đổi ảnh theo mùa (Tết, Giáng sinh, mùa thu…) rồi bấm Lưu.
        </p>
        <Button type="primary" htmlType="submit" loading={save.isPending}>
          Lưu ảnh
        </Button>
      </div>
      <div className="flex flex-col gap-5">
        {SITE_IMAGE_GROUPS.map((group) => (
          <Card key={group.title} title={group.title}>
            <div className="grid gap-x-6 gap-y-2 md:grid-cols-2 2xl:grid-cols-3">
              {group.items.map((item) => (
                <Form.Item
                  key={item.key}
                  name={item.key}
                  label={
                    <span>
                      {item.label}{' '}
                      <a href={`${SITE_URL}${item.path}`} target="_blank" rel="noreferrer" className="text-xs font-normal">
                        xem trang
                      </a>
                    </span>
                  }
                  rules={[{ required: true, message: 'Cần một ảnh' }]}
                >
                  <ImageField aspect={item.aspect} />
                </Form.Item>
              ))}
            </div>
          </Card>
        ))}
      </div>
    </Form>
  )
}

const TABS = ['hero-slides', 'offers', 'services', 'gallery', 'reviews', 'images', 'texts'] as const

export default function ContentPage() {
  useDocumentTitle('Nội dung & hình ảnh')
  const [params, setParams] = useSearchParams()
  const tab = (TABS as readonly string[]).includes(params.get('tab') ?? '') ? (params.get('tab') as (typeof TABS)[number]) : 'hero-slides'

  return (
    <>
      <PageHeader
        title="Nội dung & hình ảnh"
        subtitle="Mọi thay đổi hiện ngay trên website khách. Chuẩn bị trước nội dung dịp lễ bằng khoảng ngày hiển thị."
        extra={
          <a href={SITE_URL} target="_blank" rel="noreferrer">
            <Button>Mở website</Button>
          </a>
        }
      />
      <Tabs
        activeKey={tab}
        onChange={(key) => setParams({ tab: key }, { replace: true })}
        items={[
          ...(Object.keys(CONFIGS) as ContentCollection[]).map((collection) => ({
            key: collection,
            label: CONFIGS[collection].label,
            children: <CollectionTab collection={collection} />,
          })),
          { key: 'images', label: 'Ảnh các trang', children: <SiteImagesTab /> },
          // Gỡ hẳn khi rời tab: ô chưa lưu của tab này không được chặn chuyển trang ở tab khác
          { key: 'texts', label: 'Chữ trên website', children: <SiteTextsTab />, destroyOnHidden: true },
        ]}
      />
    </>
  )
}
