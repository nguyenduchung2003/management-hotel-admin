import { AutoComplete, Form, Input, Select } from 'antd'
import type { ReactNode } from 'react'
import { ARRIVAL_TIMES, COUNTRIES } from '@/utils/reservationLabels'

/** Khớp be_admin (PhoneNumbers): số Việt Nam 0… / +84…, hoặc số nước ngoài có mã quốc gia. */
const PHONE_PATTERN = /^(?:(?:\+84|0)\d{9,10}|\+(?!84)[1-9]\d{7,14})$/

/** Nhóm ô nhập thông tin khách, dùng chung cho form tạo đặt phòng và hộp thoại sửa. Tên trường: guest.*. `hint` hiện ngay dưới ô số điện thoại. */
export function GuestFields({ hint }: { hint?: ReactNode }) {
  return (
    <>
      <div className="grid gap-x-4 md:grid-cols-[120px_1fr]">
        <Form.Item name={['guest', 'title']} label="Danh xưng">
          <Select options={[{ value: 'mr', label: 'Ông' }, { value: 'ms', label: 'Bà' }]} />
        </Form.Item>
        <Form.Item
          name={['guest', 'fullName']}
          label="Họ và tên"
          rules={[{ required: true, whitespace: true, message: 'Vui lòng nhập họ tên' }]}
        >
          <Input autoComplete="off" maxLength={80} placeholder="Nguyễn Văn A" />
        </Form.Item>
      </div>
      <div className="grid gap-x-4 md:grid-cols-2">
        <Form.Item
          name={['guest', 'email']}
          label="Email (không bắt buộc)"
          rules={[{ type: 'email', message: 'Email chưa đúng định dạng' }]}
        >
          <Input autoComplete="off" inputMode="email" placeholder="email@domain.com" />
        </Form.Item>
        <Form.Item
          name={['guest', 'phone']}
          label="Số điện thoại"
          rules={[
            { required: true, message: 'Vui lòng nhập số điện thoại' },
            {
              validator: (_, value?: string) =>
                !value || PHONE_PATTERN.test(value.replace(/[\s.()-]/g, ''))
                  ? Promise.resolve()
                  : Promise.reject(new Error('Số điện thoại chưa hợp lệ. Số nước ngoài nhập kèm mã quốc gia, ví dụ +82 10 1234 5678')),
            },
          ]}
        >
          <Input autoComplete="off" inputMode="tel" placeholder="0912 345 678" />
        </Form.Item>
        {hint && <div className="md:col-span-2">{hint}</div>}
        <Form.Item name={['guest', 'country']} label="Quốc gia">
          <AutoComplete options={COUNTRIES.map((value) => ({ value }))} showSearch={{ filterOption: false }} maxLength={60} placeholder="Chọn hoặc gõ" />
        </Form.Item>
        <Form.Item name={['guest', 'arrivalTime']} label="Giờ đến dự kiến">
          <AutoComplete options={ARRIVAL_TIMES.map((value) => ({ value }))} showSearch={{ filterOption: false }} maxLength={40} placeholder="Chọn hoặc gõ, ví dụ 16:30" />
        </Form.Item>
      </div>
      <Form.Item name={['guest', 'specialRequest']} label="Yêu cầu đặc biệt của khách" className="mb-0!">
        <Input.TextArea rows={3} maxLength={500} showCount placeholder="Ví dụ: phòng tầng cao, giường phụ…" />
      </Form.Item>
    </>
  )
}
