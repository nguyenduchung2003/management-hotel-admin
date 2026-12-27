import { useQueryClient } from '@tanstack/react-query'
import { App, Checkbox, Form, Input, InputNumber, Radio, Select } from 'antd'
import { useEffect, useState } from 'react'
import { createEventOrder, useRefreshSync } from '@/api/calendarSync'
import { ApiError } from '@/api/client'
import { invalidateMoney } from '@/api/mutations'
import { useRatePlans } from '@/api/queries'
import { GuestFields } from '@/components/GuestFields'
import { MoneyInput, MoneyReview } from '@/components/MoneyFields'
import { MoneyModal } from '@/components/MoneyModal'
import { QueryError } from '@/components/QueryError'
import type { SyncEvent } from '@/types/calendarSync'
import type { GuestDetails } from '@/types/reservation'
import { formatVND } from '@/utils/money'
import { commissionOf } from '@/utils/ota'
import { formatDate, guestLabel, nightsBetween } from '@/utils/stay'

interface Values {
  ratePlanId: string
  adults: number
  children: number
  reference: string
  total: number
  commissionRate?: number
  collected: boolean
  allowDuplicate?: boolean
  guest: GuestDetails
}

/** Nhập đơn OTA từ chỗ đang giữ: hạng, kênh và ngày lấy từ lịch, nhân viên điền phần lịch không có. Cha đặt `key` mới mỗi lần mở. */
export function EventOrderModal({ event, open, onClose }: { event: SyncEvent; open: boolean; onClose: () => void }) {
  const [form] = Form.useForm<Values>()
  const queryClient = useQueryClient()
  const { message } = App.useApp()
  const refresh = useRefreshSync()
  const plans = useRatePlans()
  const [sameReference, setSameReference] = useState(false)
  const total = Form.useWatch('total', form)
  const rate = Form.useWatch('commissionRate', form)
  const commission = commissionOf(total, rate)
  const nights = nightsBetween(event.checkIn, event.checkOut)
  const active = plans.data?.filter((p) => p.active) ?? []
  const defaultPlan = active[0]?.id
  // Gói giá có thể tải xong sau khi hộp thoại đã mở
  useEffect(() => {
    if (defaultPlan && !form.getFieldValue('ratePlanId')) form.setFieldValue('ratePlanId', defaultPlan)
  }, [defaultPlan, form])

  async function submit(v: Values, requestId: string) {
    try {
      const order = await createEventOrder(event.id, {
        ratePlanId: Number(v.ratePlanId),
        adults: v.adults,
        children: v.children ?? 0,
        guest: { ...v.guest, fullName: v.guest.fullName.trim(), phone: v.guest.phone.trim(), email: v.guest.email?.trim() ?? '' },
        reference: v.reference.trim(),
        total: v.total,
        collected: v.collected,
        commission: commissionOf(v.total, v.commissionRate),
        allowDuplicate: sameReference && v.allowDuplicate === true,
        requestId,
      })
      invalidateMoney(queryClient)
      void refresh()
      void message.success(`Đã nhập đơn ${order.code}.`)
    } catch (e) {
      const errors = e instanceof ApiError && e.status === 409 ? (e.data as { errors?: { otaReference?: string } } | undefined)?.errors : undefined
      if (errors?.otaReference) setSameReference(true)
      throw e
    }
  }

  return (
    <MoneyModal<Values>
      open={open}
      title={`Nhập đơn từ ${event.channelName}`}
      width={640}
      form={form}
      canProceed={active.length > 0}
      initialValues={{
        ratePlanId: defaultPlan,
        adults: 2,
        children: 0,
        reference: event.reference ?? '',
        guest: { title: 'mr', country: 'Việt Nam', arrivalTime: 'Chưa xác định' } as GuestDetails,
      }}
      onClose={onClose}
      onSubmit={submit}
      confirmText="Tạo đơn"
      review={(v) => (
        <MoneyReview
          action={v.collected ? 'Tạo đơn, tiền do OTA thu hộ' : 'Tạo đơn, khách trả tại homestay'}
          amount={v.total}
          details={[
            { label: 'Khách', value: v.guest.fullName },
            { label: 'Hạng phòng', value: event.roomTypeName },
            { label: 'Kỳ ở', value: `${formatDate(event.checkIn)} đến ${formatDate(event.checkOut)}, ${nights} đêm` },
            { label: 'Số khách', value: guestLabel(v.adults, v.children ?? 0) },
            { label: 'Mã OTA', value: v.reference.trim() },
          ]}
        />
      )}
    >
      <p className="mt-0 mb-4 rounded-[4px] bg-mist px-3 py-2 text-sm text-ink">
        {event.roomTypeName}, nhận {formatDate(event.checkIn)}, trả {formatDate(event.checkOut)} ({nights} đêm). Lịch của kênh không có tên khách và số tiền, xem ở trang quản lý của{' '}
        {event.channelName}.
      </p>
      {plans.isError && <QueryError error={plans.error} onRetry={() => plans.refetch()} />}
      <div className="grid gap-x-4 sm:grid-cols-2">
        <Form.Item name="reference" label="Mã đặt phòng bên OTA" rules={[{ required: true, whitespace: true, message: 'Nhập mã đặt phòng bên OTA' }]}>
          <Input maxLength={60} autoComplete="off" spellCheck={false} />
        </Form.Item>
        <Form.Item name="ratePlanId" label="Gói giá" rules={[{ required: true, message: 'Chọn gói giá' }]}>
          <Select loading={plans.isPending} options={active.map((p) => ({ value: p.id, label: p.name }))} />
        </Form.Item>
        <Form.Item
          name="total"
          label="Tổng tiền khách trả trên OTA"
          extra="Cả kỳ ở, chưa trừ hoa hồng."
          rules={[
            { required: true, message: 'Nhập tổng tiền đã chốt' },
            {
              validator: (_, value?: number | null) =>
                value && value < 1000 ? Promise.reject(new Error('Tổng tiền phải từ 1.000đ')) : Promise.resolve(),
            },
          ]}
        >
          <MoneyInput />
        </Form.Item>
        <Form.Item name="commissionRate" label="Hoa hồng OTA (không bắt buộc)" extra={commission ? `= ${formatVND(commission)}` : 'Chỉ để đối chiếu với OTA.'}>
          <InputNumber min={0} max={50} precision={2} suffix="%" className="w-full!" />
        </Form.Item>
        <Form.Item name="adults" label="Người lớn" rules={[{ required: true, message: 'Nhập số người lớn' }]}>
          <InputNumber min={1} max={8} precision={0} className="w-full!" />
        </Form.Item>
        <Form.Item name="children" label="Trẻ em">
          <InputNumber min={0} max={6} precision={0} className="w-full!" />
        </Form.Item>
      </div>
      {sameReference && (
        <Form.Item name="allowDuplicate" valuePropName="checked">
          <Checkbox>Vẫn nhập: khách đặt nhiều phòng trong cùng một mã, mỗi phòng một đơn</Checkbox>
        </Form.Item>
      )}
      <Form.Item name="collected" label="Khách trả tiền ở đâu?" rules={[{ required: true, message: 'Chọn nơi khách trả tiền' }]}>
        <Radio.Group
          className="flex! flex-col gap-2"
          options={[
            { value: true, label: 'OTA đã thu của khách, sẽ chuyển lại cho homestay' },
            { value: false, label: 'Khách trả tại homestay' },
          ]}
        />
      </Form.Item>
      <GuestFields />
    </MoneyModal>
  )
}
