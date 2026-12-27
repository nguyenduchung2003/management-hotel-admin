import { Alert, App, Button, Checkbox, Form, Input, InputNumber, Modal, Skeleton, Tabs, TimePicker } from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useBlocker, useSearchParams } from 'react-router'
import * as api from '@/api/admin'
import { useSaveMutation } from '@/api/mutations'
import { keys, useRatePlans, useRooms, useSettings } from '@/api/queries'
import { ImageField } from '@/components/ImageField'
import { Monogram } from '@/components/Monogram'
import { PageHeader } from '@/components/PageHeader'
import { QueryError } from '@/components/QueryError'
import { LookupManager } from '@/components/settings/LookupManager'
import { SettingsSection } from '@/components/settings/SettingsSection'
import { useCan } from '@/hooks/useCan'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { HomestaySettings } from '@/types/content'
import { sortDays, WEEKEND_OPTIONS, weekendText } from '@/utils/catalogPrice'
import { telHref } from '@/utils/telHref'

type TabKey = 'dat-phong' | 'thong-tin' | 'du-lieu-khach' | 'danh-muc'

const TAB_LABELS: Record<TabKey, string> = {
  'dat-phong': 'Đặt phòng',
  'thong-tin': 'Thông tin homestay',
  'du-lieu-khach': 'Dữ liệu khách',
  'danh-muc': 'Danh mục',
}

/** Nhóm chứa từng trường; trường không liệt kê nằm ở "Thông tin homestay". */
const FIELD_TABS: Record<string, TabKey> = {
  checkInTime: 'dat-phong',
  checkOutTime: 'dat-phong',
  maxRoomsPerBooking: 'dat-phong',
  maxNights: 'dat-phong',
  paymentHoldMinutes: 'dat-phong',
  childAgeLimit: 'dat-phong',
  childFreeAge: 'dat-phong',
  depositPercent: 'dat-phong',
  weekendDays: 'dat-phong',
  guestDocumentRetentionDays: 'du-lieu-khach',
  contactRetentionDays: 'du-lieu-khach',
}
const tabOf = (field: unknown): TabKey => FIELD_TABS[String(field)] ?? 'thong-tin'

const toTime = (value?: string) => ({ value: value ? dayjs(value, 'HH:mm') : null })
const fromTime = (value: Dayjs | null) => (value ? value.format('HH:mm') : undefined)
const required = (message: string) => [{ required: true, whitespace: true, message }]
const whole = (min: number, max: number) => [
  { required: true, type: 'integer' as const, min, max, message: `Nhập số nguyên từ ${min} đến ${max.toLocaleString('vi-VN')}` },
]

/** Hạng phòng đã chọn riêng thì không đổi theo cài đặt chung: nêu tên để không tưởng cài đặt bị lỗi. */
function OwnWeekendRooms() {
  const own = (useRooms().data ?? []).filter((room) => room.weekendDays !== null)
  return (
    <>
      <p className="mt-2 mb-0">
        Muốn một hạng khác đi: <Link to="/hang-phong" className="underline">Hạng phòng</Link>, nút “Giá”.
      </p>
      {own.length > 0 && (
        <p className="mt-2 mb-0 text-ink">
          Đang dùng riêng: {own.map((room) => `${room.name} (${weekendText(room.weekendDays ?? []) ?? 'không có'})`).join('; ')}.
        </p>
      )}
    </>
  )
}

/** Gói đặt tỷ lệ cọc riêng thì không đổi theo cài đặt chung. */
function OwnDepositPlans() {
  const own = (useRatePlans().data ?? []).filter((plan) => plan.refundable && plan.depositPercent !== null)
  return (
    <>
      <p className="mt-2 mb-0">
        Muốn một gói khác đi: <Link to="/goi-gia" className="underline">Gói giá</Link>, nút “Sửa”.
      </p>
      {own.length > 0 && (
        <p className="mt-2 mb-0 text-ink">
          Đang dùng riêng: {own.map((plan) => `${plan.name} (${plan.depositPercent ? `${plan.depositPercent}%` : 'không cọc'})`).join('; ')}.
        </p>
      )}
    </>
  )
}

/** Số hiển thị; liên kết gọi tự sinh từ số này, chỉ nhập riêng khi cần gọi số khác. */
function PhoneFields({ custom, onCustomChange }: { custom: boolean; onCustomChange: (custom: boolean) => void }) {
  const form = Form.useFormInstance<HomestaySettings>()
  const auto = telHref(Form.useWatch('phone', form))
  return (
    <div>
      <Form.Item
        name="phone"
        label="Số điện thoại hiển thị"
        className="mb-2!"
        rules={[
          ...required('Nhập số điện thoại'),
          {
            validator: (_, value?: string) =>
              custom || !value?.trim() || telHref(value) ? Promise.resolve() : Promise.reject(new Error('Chưa đọc được số điện thoại')),
          },
        ]}
        extra={!custom && auto ? `Khách bấm gọi trên website: ${auto.slice(4)}` : undefined}
      >
        <Input maxLength={20} inputMode="tel" />
      </Form.Item>
      <Checkbox
        checked={custom}
        className="mb-4!"
        onChange={(e) => {
          if (e.target.checked && auto) form.setFieldValue('phoneHref', auto)
          onCustomChange(e.target.checked)
        }}
      >
        Nút gọi dùng số khác
      </Checkbox>
      {custom && (
        <Form.Item
          name="phoneHref"
          label="Số khi khách bấm gọi"
          rules={[{ required: true, pattern: /^tel:\+?\d{3,15}$/, message: 'Chỉ gồm chữ số, có thể có dấu + ở đầu' }]}
          getValueProps={(value?: string) => ({ value: (value ?? '').replace(/^tel:/, '') })}
          normalize={(value: string) => `tel:${value.replace(/[^\d+]/g, '')}`}
        >
          <Input maxLength={20} inputMode="tel" placeholder="+84900000000" />
        </Form.Item>
      )}
    </div>
  )
}

/** Giảm số ngày giữ (hoặc bật tự xoá) là xoá thêm dữ liệu cũ, không lấy lại được. */
function deletesMore(before: HomestaySettings, after: HomestaySettings) {
  const contact = after.contactRetentionDays
  return (
    (contact > 0 && (before.contactRetentionDays === 0 || contact < before.contactRetentionDays)) ||
    (after.guestDocumentRetentionDays ?? 0) < (before.guestDocumentRetentionDays ?? 0)
  )
}

function SettingsForm({ data }: { data: HomestaySettings }) {
  const can = useCan()
  const editable = can('settings:update')
  const { modal } = App.useApp()
  const queryClient = useQueryClient()
  const [params, setParams] = useSearchParams()
  const [form] = Form.useForm<HomestaySettings>()
  // Bản đang sửa so với bản này; trang tải lại ngầm không được đè lên chữ đang gõ
  const [base, setBase] = useState(data)
  const [customPhone, setCustomPhone] = useState(data.phoneHref !== telHref(data.phone))
  const [errors, setErrors] = useState<Partial<Record<TabKey, number>>>({})
  const values = Form.useWatch([], form) as HomestaySettings | undefined

  const requested = params.get('muc') as TabKey | null
  const tab: TabKey = requested && requested in TAB_LABELS ? requested : 'dat-phong'
  const setTab = (key: string) =>
    setParams((p) => {
      p.set('muc', key)
      return p
    }, { replace: true })

  const save = useSaveMutation({
    mutationFn: api.updateSettings,
    invalidate: [keys.settings, keys.board, keys.priceCalendar, ['quote']],
    success: 'Đã lưu cài đặt. Website, sơ đồ phòng và đơn mới áp dụng ngay.',
  })

  const merge = (v: HomestaySettings): HomestaySettings => ({
    ...base,
    ...v,
    phoneHref: customPhone ? v.phoneHref : (telHref(v.phone) ?? base.phoneHref),
    logoUrl: v.logoUrl ?? '',
    social: { ...base.social, ...v.social },
  })
  const next = values?.name === undefined ? base : merge(values)
  const dirty = (Object.keys(next) as (keyof HomestaySettings)[]).some((key) => JSON.stringify(next[key]) !== JSON.stringify(base[key]))

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && !save.isPending && nextLocation.pathname !== currentLocation.pathname && nextLocation.pathname !== '/login',
  )
  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  async function submit(v: HomestaySettings) {
    const input = merge(v)
    if (deletesMore(base, input)) {
      const agreed = await modal.confirm({
        title: 'Giữ thông tin khách ít ngày hơn?',
        content: 'Thông tin của các đơn đã quá số ngày mới sẽ bị xoá trong đêm nay và không lấy lại được. Hoá đơn và số tiền vẫn giữ.',
        okText: 'Lưu và cho xoá',
        okButtonProps: { danger: true },
        cancelText: 'Xem lại',
      })
      if (!agreed) return
    }
    try {
      const saved = await save.mutateAsync(input)
      queryClient.setQueryData(keys.settings, saved)
      form.setFieldsValue(saved)
      setBase(saved)
    } catch {
      // đã báo lỗi
    }
  }

  const label = (key: TabKey) => (
    <span>
      {TAB_LABELS[key]}
      {errors[key] ? <span className="ml-1.5 font-semibold text-danger">({errors[key]} lỗi)</span> : null}
    </span>
  )

  return (
    <>
      <PageHeader
        title="Cài đặt homestay"
        subtitle="Quy định đặt phòng, thông tin trên website, dữ liệu khách và các danh mục lựa chọn."
        extra={
          editable &&
          (tab !== 'danh-muc' || dirty) && (
            <>
              {dirty && (
                <span role="status" className="text-sm text-body">
                  Có thay đổi chưa lưu
                </span>
              )}
              <Button type="primary" loading={save.isPending} disabled={!dirty} onClick={() => form.submit()}>
                Lưu cài đặt
              </Button>
            </>
          )
        }
      />
      {!editable && <Alert type="info" showIcon className="mb-4" title="Bạn chỉ xem được cài đặt. Cần quyền sửa cài đặt để thay đổi." />}
      <Form<HomestaySettings>
        form={form}
        // Không dùng thẻ form: tab Danh mục có ô nhập riêng, bấm Enter ở đó không được lưu cả trang
        component={false}
        layout="vertical"
        requiredMark={false}
        disabled={!editable || save.isPending}
        initialValues={data}
        onFieldsChange={(_, all) => {
          const count: Partial<Record<TabKey, number>> = {}
          for (const field of all) {
            if (field.errors?.length) count[tabOf(field.name[0])] = (count[tabOf(field.name[0])] ?? 0) + 1
          }
          setErrors(count)
        }}
        onFinish={submit}
        // Lỗi có thể nằm ở nhóm khác: mở nhóm đó rồi mới cuộn tới ô
        onFinishFailed={({ errorFields }) => {
          const field = (errorFields.find((f) => tabOf(f.name[0]) === tab) ?? errorFields[0])?.name
          if (!field) return
          setTab(tabOf(field[0]))
          setTimeout(() => form.scrollToField(field, { block: 'center', focus: true }), 50)
        }}
      >
        <Tabs
          activeKey={tab}
          onChange={setTab}
          className="max-w-6xl"
          items={[
            {
              key: 'dat-phong',
              label: label('dat-phong'),
              forceRender: true,
              children: (
                <>
              <SettingsSection
                title="Giờ nhận & trả phòng"
                description="Hiện trên website, email xác nhận và sơ đồ phòng. Quá giờ trả phòng mà khách chưa trả, sơ đồ phòng đánh dấu “Trả muộn”."
              >
                <div className="grid gap-x-4 sm:grid-cols-2">
                  <Form.Item name="checkInTime" label="Nhận phòng từ" rules={[{ required: true, message: 'Chọn giờ' }]} getValueProps={toTime} normalize={fromTime}>
                    <TimePicker format="HH:mm" minuteStep={15} className="w-full" needConfirm={false} />
                  </Form.Item>
                  <Form.Item name="checkOutTime" label="Trả phòng trước"
                      dependencies={['checkInTime']}
                      rules={[
                        { required: true, message: 'Chọn giờ' },
                        ({ getFieldValue }) => ({
                          validator: (_, value?: string) =>
                            value && getFieldValue('checkInTime') && value >= getFieldValue('checkInTime')
                              ? Promise.reject(new Error('Giờ trả phải trước giờ nhận'))
                              : Promise.resolve(),
                        }),
                      ]} getValueProps={toTime} normalize={fromTime}>
                    <TimePicker format="HH:mm" minuteStep={15} className="w-full" needConfirm={false} />
                  </Form.Item>
                </div>
              </SettingsSection>
              <SettingsSection
                title="Quy định đặt phòng"
                description="Số phòng và thời gian giữ phòng áp dụng cho đơn khách tự đặt trên website. Số đêm tối đa áp dụng cả khi lễ tân tạo đơn hoặc dời ngày. Đơn đã đặt không đổi."
              >
                <div className="grid gap-x-4 sm:grid-cols-2">
                  <Form.Item name="maxRoomsPerBooking" label="Số phòng tối đa mỗi lần đặt" extra="Đoàn đông hơn thì lễ tân tạo đơn tại quầy." rules={whole(1, 20)}>
                    <InputNumber className="w-full!" suffix="phòng" inputMode="numeric" />
                  </Form.Item>
                  <Form.Item name="maxNights" label="Số đêm tối đa mỗi kỳ ở" rules={whole(1, 365)}>
                    <InputNumber className="w-full!" suffix="đêm" inputMode="numeric" />
                  </Form.Item>
                  <Form.Item
                    name="paymentHoldMinutes"
                    label="Giữ phòng chờ chuyển khoản"
                    extra="Hết giờ mà chưa nhận được tiền thì đơn tự huỷ. Đơn đang chờ giữ nguyên hạn cũ."
                    rules={whole(5, 120)}
                    className="mb-0!"
                  >
                    <InputNumber className="w-full!" suffix="phút" inputMode="numeric" />
                  </Form.Item>
                </div>
              </SettingsSection>
              <SettingsSection
                title="Đặt cọc online"
                description={
                  <>
                    Áp dụng cho đơn website trả qua mã QR với gói cho hoàn huỷ: khách chọn trả toàn bộ hoặc đặt cọc, phần còn lại thu tại homestay.
                    Gói không hoàn huỷ luôn trả đủ. Đơn đã đặt giữ nguyên số cọc.
                    {can('rate-plan:view') && <OwnDepositPlans />}
                  </>
                }
              >
                <Form.Item
                  name="depositPercent"
                  label="Tỷ lệ đặt cọc"
                  extra="Phần trăm của tổng tiền, làm tròn lên hàng nghìn. Nhập 0 để tắt đặt cọc."
                  rules={[{ required: true, message: 'Nhập tỷ lệ từ 0 đến 90' }]}
                  className="mb-0! sm:max-w-60"
                >
                  <InputNumber min={0} max={90} precision={0} className="w-full!" suffix="%" />
                </Form.Item>
              </SettingsSection>
              <SettingsSection
                title="Giá cuối tuần"
                description={
                  <>
                    Cài đặt chung cho mọi hạng phòng. Tính theo đêm ngủ lại: đêm thứ Sáu là từ tối thứ Sáu đến sáng thứ Bảy. Đêm thuộc dịp lễ vẫn
                    dùng giá dịp lễ. Đơn đã đặt giữ nguyên giá.
                    {can('room-type:view') && <OwnWeekendRooms />}
                  </>
                }
              >
                <Form.Item
                  name="weekendDays"
                  label="Đêm tính giá cuối tuần"
                  extra="Không chọn đêm nào = mọi đêm tính giá ngày thường."
                  normalize={sortDays}
                  className="mb-0!"
                >
                  <Checkbox.Group
                    className="flex flex-wrap gap-x-5 gap-y-2"
                    options={WEEKEND_OPTIONS}
                  />
                </Form.Item>
              </SettingsSection>
              <SettingsSection
                title="Trẻ em"
                description="Câu chữ khách đọc khi chọn số người và ở trang Chính sách. Không tự tính thêm hay bớt tiền."
              >
                <div className="grid gap-x-4 sm:grid-cols-2">
                  <Form.Item name="childAgeLimit" label="Tính là trẻ em khi dưới" rules={whole(1, 18)} className="sm:mb-0!">
                    <InputNumber className="w-full!" suffix="tuổi" inputMode="numeric" />
                  </Form.Item>
                  <Form.Item
                    name="childFreeAge"
                    label="Ở miễn phí khi dưới"
                    extra="Dùng chung giường có sẵn. Nhập 0 nếu không miễn phí."
                    dependencies={['childAgeLimit']}
                    rules={[
                      ...whole(0, 18),
                      ({ getFieldValue }) => ({
                        validator: (_, value?: number) =>
                          typeof value === 'number' && value > getFieldValue('childAgeLimit')
                            ? Promise.reject(new Error('Không được lớn hơn tuổi tính là trẻ em'))
                            : Promise.resolve(),
                      }),
                    ]}
                    className="mb-0!"
                  >
                    <InputNumber className="w-full!" suffix="tuổi" inputMode="numeric" />
                  </Form.Item>
                </div>
              </SettingsSection>
                </>
              ),
            },
            {
              key: 'thong-tin',
              label: label('thong-tin'),
              forceRender: true,
              children: (
                <>
              <SettingsSection title="Thông tin homestay" description="Tên, khẩu hiệu và đoạn giới thiệu ở trang chủ.">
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
              </SettingsSection>
              <SettingsSection title="Logo" description="Hiện ở đầu và chân website, trang đăng nhập và góc trên trang quản trị. Không có logo thì dùng chữ cái đầu của tên homestay.">
                <Form.Item name="logoUrl" label="Ảnh logo" className="mb-3!" extra="Ảnh vuông, nền trong suốt là đẹp nhất.">
                  <ImageField aspect="3 / 1" fit="contain" />
                </Form.Item>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="flex items-center gap-3 text-sm text-muted">
                    <Monogram size={32} name={values?.name ?? ''} logoUrl={values?.logoUrl ?? ''} />
                    <span className="font-serif text-[15px] font-bold text-forest">{values?.name}</span>
                    xem trước ở góc trang quản trị
                  </span>
                  {editable && (
                    <Button disabled={!values?.logoUrl} onClick={() => form.setFieldValue('logoUrl', '')}>
                      Bỏ logo
                    </Button>
                  )}
                </div>
              </SettingsSection>
              <SettingsSection title="Liên hệ" description="Hiện ở chân trang, trang Liên hệ và nút gọi nhanh.">
                <div className="grid gap-x-4 sm:grid-cols-2">
                  <PhoneFields custom={customPhone} onCustomChange={setCustomPhone} />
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
              </SettingsSection>
              <SettingsSection title="Số liệu giới thiệu" description="Chỉ ghi số liệu thật — hiển thị ở trang chủ và trang Giới thiệu.">
                <div className="grid gap-x-4 sm:grid-cols-3">
                  <Form.Item name="foundedYear" label="Năm thành lập" rules={[{ required: true, message: 'Nhập số' }]}>
                    <InputNumber min={1900} max={2100} className="w-full!" />
                  </Form.Item>
                  <Form.Item name="roomCount" label="Số phòng" rules={[{ required: true, message: 'Nhập số' }]}>
                    <InputNumber min={1} max={500} className="w-full!" />
                  </Form.Item>
                  <Form.Item name="guestsServed" label="Lượt khách đã phục vụ" rules={required('Nhập số')}>
                    <Input maxLength={20} />
                  </Form.Item>
                  <Form.Item name="rating" label="Điểm đánh giá" rules={[{ required: true, message: 'Nhập số' }]}>
                    <InputNumber min={0} max={5} step={0.1} className="w-full!" suffix="/ 5" />
                  </Form.Item>
                  <Form.Item name="reviewCount" label="Số đánh giá" rules={[{ required: true, message: 'Nhập số' }]}>
                    <InputNumber min={0} className="w-full!" />
                  </Form.Item>
                </div>
              </SettingsSection>
              <SettingsSection title="Mạng xã hội" description="Liên kết ở chân trang website.">
                <div className="grid gap-x-4 sm:grid-cols-3">
                  {(['facebook', 'instagram', 'youtube'] as const).map((key) => (
                    <Form.Item key={key} name={['social', key]} label={{ facebook: 'Facebook', instagram: 'Instagram', youtube: 'YouTube' }[key]} rules={[{ required: true, message: 'Nhập liên kết hoặc #' }]}>
                      <Input maxLength={200} placeholder="https://…" />
                    </Form.Item>
                  ))}
                </div>
              </SettingsSection>
                </>
              ),
            },
            {
              key: 'du-lieu-khach',
              label: label('du-lieu-khach'),
              forceRender: true,
              children: (
                <>
              <SettingsSection
                title="Thông tin liên hệ của khách"
                description="Quá số ngày này kể từ khi đơn kết thúc, hệ thống xoá tên, số điện thoại và email khách khỏi đơn. Đã xoá thì không lấy lại được. Hoá đơn đã phát hành và số tiền trong sổ vẫn giữ."
              >
                <Form.Item
                  name="contactRetentionDays"
                  label="Giữ thông tin liên hệ trong"
                  extra="Nhập 0 để không tự xoá."
                  rules={whole(0, 3650)}
                  className="mb-0!"
                >
                  <InputNumber className="w-full! sm:w-48!" suffix="ngày" inputMode="numeric" />
                </Form.Item>
              </SettingsSection>
              <SettingsSection
                title="Giấy tờ khách lưu trú"
                description="Quá số ngày này kể từ khi khách trả phòng hoặc huỷ, hệ thống xoá hẳn tên, địa chỉ và số giấy tờ khách đã nhập cho đơn đó. Giảm số ngày thì đêm nay đã xoá theo số mới."
              >
                <Form.Item
                  name="guestDocumentRetentionDays"
                  label="Giữ giấy tờ trong"
                  rules={[{ required: true, type: 'integer', min: 30, max: 3650, message: 'Nhập số ngày từ 30 đến 3.650' }]}
                  className="mb-0!"
                >
                  <InputNumber className="w-full! sm:w-48!" suffix="ngày" inputMode="numeric" />
                </Form.Item>
              </SettingsSection>
                </>
              ),
            },
            { key: 'danh-muc', label: label('danh-muc'), children: <LookupManager editable={editable} /> },
          ]}
        />
      </Form>
      <Modal
        open={blocker.state === 'blocked'}
        title="Rời trang mà chưa lưu?"
        okText="Rời trang, bỏ thay đổi"
        okButtonProps={{ danger: true }}
        cancelText="Ở lại"
        onOk={() => blocker.proceed?.()}
        onCancel={() => blocker.reset?.()}
      >
        Các thay đổi trong Cài đặt chưa được lưu.
      </Modal>
    </>
  )
}

export default function SettingsPage() {
  useDocumentTitle('Cài đặt homestay')
  const query = useSettings()
  if (query.data) return <SettingsForm data={query.data} />
  return (
    <>
      <PageHeader title="Cài đặt homestay" />
      {query.isError ? <QueryError error={query.error} onRetry={() => query.refetch()} /> : <Skeleton active paragraph={{ rows: 10 }} />}
    </>
  )
}
