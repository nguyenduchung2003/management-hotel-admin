import { ArrowDownOutlined, ArrowUpOutlined, DeleteOutlined, PlusOutlined } from '@ant-design/icons'
import { AutoComplete, Button, Form, Input, Select, Switch, Tooltip } from 'antd'
import type { ReactNode } from 'react'
import { SITE_PAGES, TEXT_ICONS, type TextField } from './blocks'

/** Ô có thuộc tính này nhận được biến bấm chèn. */
export const ACCEPTS_VARIABLES = 'data-variables'

type Path = (string | number)[]

const textRules = (max: number, required: boolean | undefined, message: string) => [
  ...(required ? [{ required: true, whitespace: true, message }] : []),
  { max, message: `Tối đa ${max} ký tự` },
]

function TextInput({ max, rows, ...props }: { max: number; rows?: number; placeholder?: string; 'aria-label'?: string }) {
  const shared = { ...props, maxLength: max, showCount: max >= 200, [ACCEPTS_VARIABLES]: '' }
  return rows ? <Input.TextArea {...shared} autoSize={{ minRows: rows, maxRows: 12 }} /> : <Input {...shared} />
}

function RowButtons({ index, count, noun, locked, onMove, onRemove }: {
  index: number
  count: number
  noun: string
  locked?: string | null
  onMove: (to: number) => void
  onRemove: () => void
}) {
  const name = `${noun} ${index + 1}`
  return (
    <span className="flex shrink-0">
      <Button type="text" icon={<ArrowUpOutlined />} disabled={index === 0} onClick={() => onMove(index - 1)} aria-label={`Đưa ${name} lên trên`} />
      <Button type="text" icon={<ArrowDownOutlined />} disabled={index === count - 1} onClick={() => onMove(index + 1)} aria-label={`Đưa ${name} xuống dưới`} />
      <Tooltip title={locked}>
        <Button type="text" danger icon={<DeleteOutlined />} disabled={Boolean(locked)} onClick={onRemove} aria-label={locked ? `Không xoá được ${name}. ${locked}` : `Xoá ${name}`} />
      </Tooltip>
    </span>
  )
}

/** Danh sách thêm, xoá, đổi thứ tự bằng nút. */
function Rows({ name, path, label, noun, max, blank, locked, children }: {
  name: Path
  /** Đường dẫn đầy đủ trong form (Form.List lồng nhau dùng tên tương đối). */
  path: Path
  label: string
  noun: string
  max: number
  blank: unknown
  locked?: (item: Record<string, unknown>) => string | null
  children: (index: number, buttons: ReactNode, path: Path) => ReactNode
}) {
  const form = Form.useFormInstance()
  return (
    <Form.List name={name}>
      {(rows, { add, remove, move }, { errors }) => (
        <div role="group" aria-label={label} className="mb-6">
          <p className="mt-0 mb-2 text-sm">
            {label} <span className="text-muted">({rows.length}/{max})</span>
          </p>
          <div className="flex flex-col gap-3">
            {rows.map((row, index) => (
              <div key={row.key}>
                {children(
                  row.name,
                  <RowButtons
                    index={index}
                    count={rows.length}
                    noun={noun}
                    locked={locked?.((form.getFieldValue([...path, row.name]) ?? {}) as Record<string, unknown>)}
                    onMove={(to) => move(index, to)}
                    onRemove={() => remove(row.name)}
                  />,
                  [...path, row.name],
                )}
              </div>
            ))}
            <div>
              <Button icon={<PlusOutlined />} onClick={() => add(blank)} disabled={rows.length >= max}>
                Thêm {noun}
              </Button>
            </div>
            <Form.ErrorList errors={errors} />
          </div>
        </div>
      )}
    </Form.List>
  )
}

/** Dựng ô nhập theo khai báo khối. `base` là tên tương đối trong Form.List, `path` là đường dẫn đầy đủ. */
export function TextFields({ fields, base, path }: { fields: TextField[]; base: Path; path: Path }) {
  return fields.map((field) => {
    const name = [...base, field.name]
    const full = [...path, field.name]
    switch (field.kind) {
      case 'text':
        return (
          <Form.Item key={field.name} name={name} label={field.label} extra={field.extra} rules={textRules(field.max, field.required, `Nhập ${field.label.toLowerCase()}`)}>
            <TextInput max={field.max} rows={field.rows} placeholder={field.placeholder} />
          </Form.Item>
        )
      case 'link':
        return (
          <Form.Item
            key={field.name}
            name={name}
            label={field.label}
            extra={field.extra ?? 'Chọn trang trên website hoặc dán địa chỉ bắt đầu bằng https://'}
            rules={field.required ? [{ required: true, message: 'Nhập liên kết' }] : undefined}
          >
            <AutoComplete options={SITE_PAGES} />
          </Form.Item>
        )
      case 'switch':
        return (
          <Form.Item key={field.name} name={name} label={field.label} extra={field.extra} valuePropName="checked">
            <Switch />
          </Form.Item>
        )
      case 'icon':
        return (
          <Form.Item key={field.name} name={name} label="Biểu tượng" rules={[{ required: true, message: 'Chọn biểu tượng' }]}>
            <Select options={TEXT_ICONS} showSearch={{ optionFilterProp: 'label' }} className="max-w-60" />
          </Form.Item>
        )
      case 'hidden':
        return (
          <Form.Item key={field.name} name={name} hidden>
            <Input />
          </Form.Item>
        )
      case 'lines':
        return (
          <Rows key={field.name} name={name} path={full} label={field.label} noun={field.noun} max={field.max} blank="">
            {(index, buttons) => (
              <div className="flex items-start gap-1">
                <Form.Item name={index} rules={textRules(field.lineMax, true, 'Nhập nội dung hoặc xoá dòng này')} className="mb-0! min-w-0 flex-1">
                  <TextInput max={field.lineMax} rows={field.rows} aria-label={`${field.label}, ${field.noun} ${index + 1}`} />
                </Form.Item>
                {buttons}
              </div>
            )}
          </Rows>
        )
      case 'list':
        return (
          <Rows
            key={field.name}
            name={name}
            path={full}
            label={field.label}
            noun={field.noun}
            max={field.max}
            blank={field.fields.some((f) => f.kind === 'icon') ? { icon: 'check' } : {}}
            locked={field.locked}
          >
            {(index, buttons, rowPath) => (
              <div role="group" aria-label={`${field.noun} ${index + 1}`} className="border border-line px-4 pt-2 pb-0">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="text-sm text-muted first-letter:uppercase">
                    {field.noun} {index + 1}
                  </span>
                  {buttons}
                </div>
                <TextFields fields={field.fields} base={[index]} path={rowPath} />
              </div>
            )}
          </Rows>
        )
    }
  })
}
