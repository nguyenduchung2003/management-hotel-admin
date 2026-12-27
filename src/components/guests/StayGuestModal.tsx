import { useQueryClient } from '@tanstack/react-query'
import { Alert, App, AutoComplete, DatePicker, Form, Input, Modal, Radio } from 'antd'
import dayjs from 'dayjs'
import { useRef, useState } from 'react'
import { ApiError } from '@/api/client'
import { keys } from '@/api/queries'
import { saveStayGuest, stayGuestKeys } from '@/api/stayGuests'
import { GENDER_LABELS, ID_TYPE_LABELS, type Gender, type IdType, type StayGuest } from '@/types/stayGuest'
import { newRequestId } from '@/utils/cashier'
import { fromPicker, toPicker } from '@/utils/datePicker'

interface Values {
  fullName: string
  birthDate?: string
  gender?: Gender
  nationality: string
  idType: IdType | 'none'
  idNumber?: string
  address?: string
}

/** Khớp luật của máy chủ (StayGuestService). */
const NUMBER: Record<IdType, { pattern: RegExp; message: string; placeholder: string }> = {
  cccd: { pattern: /^\d{12}$/, message: 'Số CCCD phải đủ 12 chữ số', placeholder: '12 chữ số' },
  passport: { pattern: /^[A-Z0-9]{6,9}$/, message: 'Số hộ chiếu gồm 6–9 chữ cái và số', placeholder: '6–9 chữ cái và số' },
  other: { pattern: /^[A-Z0-9/-]{4,30}$/, message: 'Gồm 4–30 chữ không dấu, số, gạch ngang hoặc gạch chéo', placeholder: 'Số trên giấy tờ' },
}
const clean = (value?: string) => (value ?? '').replace(/[\s.]/g, '').toUpperCase()

const NATIONALITIES = ['Việt Nam', 'Hàn Quốc', 'Trung Quốc', 'Nhật Bản', 'Hoa Kỳ', 'Pháp', 'Anh', 'Đức', 'Úc', 'Nga', 'Ấn Độ', 'Thái Lan', 'Singapore', 'Malaysia', 'Đài Loan']
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase()

/** Thêm / sửa một khách lưu trú. Cha đặt `key` mới mỗi lần mở. */
export function StayGuestModal({
  code,
  guest,
  suggested,
  open,
  onClose,
}: {
  code: string
  /** null = thêm mới. */
  guest: StayGuest | null
  suggested?: { fullName?: string; nationality?: string }
  open: boolean
  onClose: () => void
}) {
  const [form] = Form.useForm<Values>()
  const queryClient = useQueryClient()
  const { message } = App.useApp()
  const [requestId] = useState(newRequestId)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const busy = useRef(false)
  const idType = Form.useWatch('idType', form) ?? guest?.idType ?? 'cccd'
  /** Đang giữ số cũ: cùng loại giấy tờ và đã có số. */
  const keeps = guest !== null && guest.idLast4 !== null && guest.idType === idType

  async function submit(values: Values) {
    if (busy.current) return
    busy.current = true
    setPending(true)
    setError(null)
    try {
      const hasId = values.idType !== 'none'
      const saved = await saveStayGuest(code, guest?.id ?? null, {
        fullName: values.fullName.trim(),
        birthDate: values.birthDate,
        gender: values.gender,
        nationality: values.nationality.trim(),
        idType: values.idType === 'none' ? undefined : values.idType,
        idNumber: hasId ? clean(values.idNumber) || undefined : undefined,
        address: values.address?.trim() || undefined,
        requestId: guest ? undefined : requestId,
      })
      queryClient.setQueryData(stayGuestKeys.list(code), saved)
      void queryClient.invalidateQueries({ queryKey: stayGuestKeys.declaration })
      void queryClient.invalidateQueries({ queryKey: [...keys.reservations, 'stay-guests'] })
      void message.success(guest ? 'Đã lưu khách.' : 'Đã thêm khách.')
      onClose()
    } catch (e) {
      const fields = e instanceof ApiError ? (e.data as { errors?: Partial<Record<keyof Values, string>> } | undefined)?.errors : undefined
      const known = Object.entries(fields ?? {}).filter(([name]) => form.getFieldInstance(name as keyof Values) !== undefined)
      if (known.length > 0) form.setFields(known.map(([name, text]) => ({ name: name as keyof Values, errors: [text] })))
      else setError((e as Error).message)
    } finally {
      busy.current = false
      setPending(false)
    }
  }

  return (
    <Modal
      open={open}
      title={guest ? 'Sửa khách lưu trú' : 'Thêm khách lưu trú'}
      okText={guest ? 'Lưu' : 'Thêm khách'}
      cancelText="Đóng"
      confirmLoading={pending}
      cancelButtonProps={{ disabled: pending }}
      closable={!pending}
      keyboard={!pending}
      mask={{ closable: false }}
      onOk={() => form.submit()}
      onCancel={() => !busy.current && onClose()}
      destroyOnHidden
    >
      {error && <Alert type="error" showIcon role="alert" className="mb-4" title={error} />}
      <Form<Values>
        form={form}
        layout="vertical"
        disabled={pending}
        autoComplete="off"
        onFinish={(values) => void submit(values)}
        initialValues={{
          fullName: guest?.fullName ?? suggested?.fullName,
          birthDate: guest?.birthDate ?? undefined,
          gender: guest?.gender ?? undefined,
          nationality: guest?.nationality ?? suggested?.nationality ?? 'Việt Nam',
          idType: guest ? (guest.idType ?? 'none') : 'cccd',
          address: guest?.address ?? undefined,
        }}
      >
        <Form.Item name="fullName" label="Họ và tên theo giấy tờ" rules={[{ required: true, whitespace: true, message: 'Nhập họ tên' }]}>
          <Input maxLength={80} />
        </Form.Item>
        <Form.Item name="idType" label="Giấy tờ">
          <Radio.Group
            className="flex flex-wrap gap-x-4 gap-y-1"
            onChange={() => {
              form.setFieldValue('idNumber', undefined)
              form.setFields([{ name: 'idNumber', errors: [] }])
            }}
            options={[...(Object.keys(ID_TYPE_LABELS) as IdType[]).map((value) => ({ value, label: ID_TYPE_LABELS[value] })), { value: 'none', label: 'Chưa có' }]}
          />
        </Form.Item>
        {idType !== 'none' && (
          <Form.Item
            name="idNumber"
            label="Số giấy tờ"
            required={!keeps}
            extra={keeps ? `Đang lưu số kết thúc bằng ${guest.idLast4}. Để trống nếu không đổi.` : 'Lưu dạng mã hoá, màn hình chỉ hiện 4 số cuối.'}
            rules={[
              {
                validator: (_, value?: string) => {
                  const number = clean(value)
                  if (!number) return keeps ? Promise.resolve() : Promise.reject(new Error('Nhập số giấy tờ, hoặc chọn “Chưa có”'))
                  return NUMBER[idType].pattern.test(number) ? Promise.resolve() : Promise.reject(new Error(NUMBER[idType].message))
                },
              },
            ]}
          >
            <Input
              maxLength={40}
              autoComplete="off"
              spellCheck={false}
              inputMode={idType === 'cccd' ? 'numeric' : 'text'}
              placeholder={keeps ? `•••• ${guest.idLast4}` : NUMBER[idType].placeholder}
            />
          </Form.Item>
        )}
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Form.Item name="birthDate" label="Ngày sinh" getValueProps={toPicker} normalize={fromPicker}>
            <DatePicker
              format={['DD/MM/YYYY', 'DDMMYYYY', 'D/M/YYYY']}
              placeholder="Ngày/tháng/năm"
              className="w-full"
              defaultPickerValue={dayjs().subtract(30, 'year')}
              disabledDate={(d) => d.isAfter(dayjs(), 'day') || d.year() < 1900}
            />
          </Form.Item>
          <Form.Item name="nationality" label="Quốc tịch" rules={[{ required: true, whitespace: true, message: 'Nhập quốc tịch' }]}>
            <AutoComplete
              maxLength={60}
              options={NATIONALITIES.map((value) => ({ value }))}
              showSearch={{ filterOption: (input, option) => plain(option?.value ?? '').includes(plain(input)) }}
            />
          </Form.Item>
        </div>
        <Form.Item name="gender" label="Giới tính">
          <Radio.Group options={(Object.keys(GENDER_LABELS) as Gender[]).map((value) => ({ value, label: GENDER_LABELS[value] }))} />
        </Form.Item>
        <Form.Item name="address" label="Địa chỉ thường trú" className="mb-0!">
          <Input.TextArea rows={2} maxLength={200} />
        </Form.Item>
      </Form>
    </Modal>
  )
}
