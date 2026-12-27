import { DeleteOutlined } from '@ant-design/icons'
import { Button, Popconfirm } from 'antd'
import type { ReactNode } from 'react'

/**
 * Nút xoá kèm giải thích hậu quả. Lỗi (ví dụ 409 "còn đơn đang mở") do mutation báo bằng thông báo của máy chủ.
 */
export function DeleteConfirm({
  title,
  description,
  label,
  onConfirm,
  disabled,
}: {
  title: string
  description: ReactNode
  /** Nhãn đọc màn hình cho nút chỉ có icon. */
  label: string
  onConfirm: () => Promise<unknown>
  disabled?: boolean
}) {
  return (
    <Popconfirm
      title={title}
      description={<span className="block max-w-72">{description}</span>}
      okText="Xoá"
      okButtonProps={{ danger: true }}
      cancelText="Đóng"
      disabled={disabled}
      onConfirm={() => onConfirm().catch(() => undefined)}
    >
      <Button size="small" type="text" danger icon={<DeleteOutlined />} aria-label={label} disabled={disabled} />
    </Popconfirm>
  )
}
