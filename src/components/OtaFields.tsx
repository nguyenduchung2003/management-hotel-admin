import { Form, Input, InputNumber, Radio } from 'antd'
import { LookupSelect } from '@/components/LookupSelect'
import { MoneyInput } from '@/components/MoneyFields'
import { formatVND } from '@/utils/money'
import { commissionOf } from '@/utils/ota'

/** Thông tin đơn nhận từ Booking.com, Agoda…: giá đã chốt với OTA thay cho bảng giá. Nằm trong form tạo đơn, tên trường `ota.*`. */
export function OtaFields() {
  const form = Form.useFormInstance()
  const total = Form.useWatch(['ota', 'total'], form) as number | undefined
  const rate = Form.useWatch(['ota', 'commissionRate'], form) as number | undefined
  const commission = commissionOf(total, rate)

  return (
    <div className="mb-4 rounded-[4px] bg-mist px-4 pt-4 pb-1">
      <div className="grid gap-x-4 md:grid-cols-2">
        <Form.Item name={['ota', 'channel']} label="Trang đặt phòng" rules={[{ required: true, message: 'Chọn trang đặt phòng' }]}>
          <LookupSelect type="ota_channel" placeholder="Chọn trang" />
        </Form.Item>
        <Form.Item
          name={['ota', 'reference']}
          label="Mã đặt phòng bên OTA"
          rules={[{ required: true, whitespace: true, message: 'Nhập mã đặt phòng bên OTA' }]}
        >
          <Input maxLength={60} autoComplete="off" spellCheck={false} placeholder="Ví dụ: 4021839574" />
        </Form.Item>
        <Form.Item
          name={['ota', 'total']}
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
        <Form.Item
          name={['ota', 'commissionRate']}
          label="Hoa hồng OTA (không bắt buộc)"
          extra={commission ? `= ${formatVND(commission)}, chỉ để đối chiếu với OTA.` : 'Chỉ để đối chiếu với OTA.'}
        >
          <InputNumber min={0} max={50} precision={2} suffix="%" className="w-full!" />
        </Form.Item>
      </div>
      <Form.Item name={['ota', 'collected']} label="Khách trả tiền ở đâu?" rules={[{ required: true, message: 'Chọn nơi khách trả tiền' }]}>
        <Radio.Group
          className="flex! flex-col gap-2"
          options={[
            { value: true, label: 'OTA đã thu của khách, sẽ chuyển lại cho homestay' },
            { value: false, label: 'Khách trả tại homestay' },
          ]}
        />
      </Form.Item>
    </div>
  )
}
