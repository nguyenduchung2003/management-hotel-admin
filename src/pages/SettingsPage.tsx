import { Button, Form, Input, InputNumber, Skeleton, TimePicker } from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import type { ReactNode } from 'react'
import * as api from '@/api/admin'
import { useSaveMutation } from '@/api/mutations'
import { keys, useSettings } from '@/api/queries'
import { PageHeader } from '@/components/PageHeader'
import { QueryError } from '@/components/QueryError'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { HomestaySettings } from '@/types/content'

const toTime = (value?: string) => ({ value: value ? dayjs(value, 'HH:mm') : null })
const fromTime = (value: Dayjs | null) => (value ? value.format('HH:mm') : undefined)
const required = (message: string) => [{ required: true, whitespace: true, message }]

/** Một nhóm cài đặt: nhãn + mô tả bên trái, các trường bên phải. */
function Section({ title, description, children }: { title: string; description: ReactNode; children: ReactNode }) {
  return (
    <section className="grid gap-4 border-b border-line py-7 last:border-0 lg:grid-cols-[320px_1fr] lg:gap-10">
      <div>
        <h2 className="m-0 text-base font-semibold text-ink">{title}</h2>
        <div className="mt-1 text-sm leading-relaxed text-muted">{description}</div>
      </div>
      <div className="rounded-[4px] bg-white p-5 ring-1 ring-line">{children}</div>
    </section>
  )
}

export default function SettingsPage() {
  useDocumentTitle('Cài đặt homestay')
  const query = useSettings()
  const [form] = Form.useForm<HomestaySettings>()
  const save = useSaveMutation({
    mutationFn: api.updateSettings,
    invalidate: [keys.settings, keys.board],
    success: 'Đã lưu cài đặt. Website và sơ đồ phòng dùng giờ mới ngay.',
  })

  return (
    <>
      <PageHeader
        title="Cài đặt homestay"
        subtitle="Giờ nhận/trả phòng, thông tin liên hệ và số liệu giới thiệu hiển thị trên website."
        extra={
          <Button type="primary" loading={save.isPending} onClick={() => form.submit()} disabled={!query.data}>
            Lưu cài đặt
          </Button>
        }
      />
      {query.isError ? (
        <QueryError error={query.error} onRetry={() => query.refetch()} />
      ) : !query.data ? (
        <Skeleton active paragraph={{ rows: 10 }} />
      ) : (
        <Form<HomestaySettings>
          form={form}
          layout="vertical"
          requiredMark={false}
          initialValues={query.data}
          onFinish={(values) => save.mutate({ ...query.data, ...values, social: { ...query.data.social, ...values.social } })}
          scrollToFirstError
          className="max-w-6xl"
        >
          <Section
            title="Giờ nhận & trả phòng"
            description="Hiện trên website, email xác nhận và sơ đồ phòng. Quá giờ trả phòng mà khách chưa trả, sơ đồ phòng đánh dấu “Trả muộn”."
          >
            <div className="grid gap-x-4 sm:grid-cols-2">
              <Form.Item name="checkInTime" label="Nhận phòng từ" rules={[{ required: true, message: 'Chọn giờ' }]} getValueProps={toTime} normalize={fromTime}>
                <TimePicker format="HH:mm" minuteStep={15} className="w-full" needConfirm={false} />
              </Form.Item>
              <Form.Item name="checkOutTime" label="Trả phòng trước" rules={[{ required: true, message: 'Chọn giờ' }]} getValueProps={toTime} normalize={fromTime}>
                <TimePicker format="HH:mm" minuteStep={15} className="w-full" needConfirm={false} />
              </Form.Item>
            </div>
          </Section>

          <Section title="Thông tin homestay" description="Tên, khẩu hiệu và đoạn giới thiệu ở trang chủ.">
            <div className="grid gap-x-4 sm:grid-cols-2">
              <Form.Item name="name" label="Tên homestay" rules={required('Nhập tên')}>
                <Input maxLength={60} />
              </Form.Item>
              <Form.Item name="tagline" label="Khẩu hiệu" rules={required('Nhập khẩu hiệu')}>
                <Input maxLength={80} />
              </Form.Item>
            </div>
            <Form.Item name="intro" label="Giới thiệu" rules={required('Nhập giới thiệu')} className="mb-0!">
              <Input.TextArea rows={4} maxLength={800} showCount />
            </Form.Item>
          </Section>

          <Section title="Liên hệ" description="Hiện ở chân trang, trang Liên hệ và nút gọi nhanh.">
            <div className="grid gap-x-4 sm:grid-cols-2">
              <Form.Item name="phone" label="Số điện thoại hiển thị" rules={required('Nhập số điện thoại')}>
                <Input maxLength={20} />
              </Form.Item>
              <Form.Item name="phoneHref" label="Liên kết gọi" rules={[{ required: true, pattern: /^tel:\+?\d+$/, message: 'Dạng tel:+84900000000' }]}>
                <Input maxLength={30} />
              </Form.Item>
              <Form.Item name="email" label="Email đặt phòng" rules={[{ required: true, type: 'email', message: 'Email chưa đúng' }]}>
                <Input maxLength={120} />
              </Form.Item>
              <Form.Item name="zaloHref" label="Liên kết Zalo" rules={[{ required: true, type: 'url', message: 'Nhập URL' }]}>
                <Input maxLength={200} />
              </Form.Item>
              <Form.Item name="address" label="Địa chỉ" rules={required('Nhập địa chỉ')}>
                <Input maxLength={160} />
              </Form.Item>
              <Form.Item name="mapQuery" label="Địa điểm trên bản đồ" rules={required('Nhập địa điểm')} extra="Từ khoá tìm trên Google Maps.">
                <Input maxLength={160} />
              </Form.Item>
            </div>
          </Section>

          <Section title="Số liệu giới thiệu" description="Chỉ ghi số liệu thật — hiển thị ở trang chủ và trang Giới thiệu.">
            <div className="grid gap-x-4 sm:grid-cols-3">
              <Form.Item name="foundedYear" label="Năm thành lập" rules={[{ required: true }]}>
                <InputNumber min={1900} max={2100} className="w-full!" />
              </Form.Item>
              <Form.Item name="roomCount" label="Số phòng" rules={[{ required: true }]}>
                <InputNumber min={1} max={500} className="w-full!" />
              </Form.Item>
              <Form.Item name="guestsServed" label="Lượt khách đã phục vụ" rules={required('Nhập số')}>
                <Input maxLength={20} />
              </Form.Item>
              <Form.Item name="rating" label="Điểm đánh giá" rules={[{ required: true }]}>
                <InputNumber min={0} max={5} step={0.1} className="w-full!" suffix="/ 5" />
              </Form.Item>
              <Form.Item name="reviewCount" label="Số đánh giá" rules={[{ required: true }]}>
                <InputNumber min={0} className="w-full!" />
              </Form.Item>
            </div>
          </Section>

          <Section title="Mạng xã hội" description="Liên kết ở chân trang website.">
            <div className="grid gap-x-4 sm:grid-cols-3">
              {(['facebook', 'instagram', 'youtube'] as const).map((key) => (
                <Form.Item key={key} name={['social', key]} label={{ facebook: 'Facebook', instagram: 'Instagram', youtube: 'YouTube' }[key]} rules={[{ required: true, message: 'Nhập liên kết hoặc #' }]}>
                  <Input maxLength={200} placeholder="https://…" />
                </Form.Item>
              ))}
            </div>
          </Section>
        </Form>
      )}
    </>
  )
}
