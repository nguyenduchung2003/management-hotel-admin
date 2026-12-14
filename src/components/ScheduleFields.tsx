import { DatePicker, Form, Switch } from 'antd'
import { fromPicker, toPicker } from '@/utils/datePicker'

/** Bật/tắt + khoảng ngày hiển thị. Form lưu `startsAt`/`endsAt` dạng YYYY-MM-DD. */
export function ScheduleFields() {
  return (
    <div className="grid gap-x-4 sm:grid-cols-[auto_1fr]">
      <Form.Item name="active" label="Hiển thị trên website" valuePropName="checked">
        <Switch checkedChildren="Bật" unCheckedChildren="Tắt" />
      </Form.Item>
      <Form.Item
        label="Khoảng ngày hiển thị"
        extra="Bỏ trống = hiển thị liên tục. Dùng để chuẩn bị trước nội dung cho dịp lễ — tự bật/tắt đúng ngày."
      >
        <div className="flex gap-2">
          <Form.Item name="startsAt" noStyle getValueProps={toPicker} normalize={fromPicker}>
            <DatePicker format="DD/MM/YYYY" placeholder="Từ ngày" className="w-full" aria-label="Từ ngày" />
          </Form.Item>
          <Form.Item
            name="endsAt"
            noStyle
            getValueProps={toPicker}
            normalize={fromPicker}
            dependencies={['startsAt']}
            rules={[
              ({ getFieldValue }) => ({
                validator: (_, value?: string) => {
                  const start = getFieldValue('startsAt') as string | undefined
                  return !value || !start || value >= start
                    ? Promise.resolve()
                    : Promise.reject(new Error('Ngày kết thúc phải sau ngày bắt đầu'))
                },
              }),
            ]}
          >
            <DatePicker format="DD/MM/YYYY" placeholder="Đến ngày" className="w-full" aria-label="Đến ngày" />
          </Form.Item>
        </div>
      </Form.Item>
    </div>
  )
}
