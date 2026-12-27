import { DeleteOutlined, InboxOutlined, SendOutlined } from '@ant-design/icons'
import { Button, Popconfirm } from 'antd'
import type { ReactNode } from 'react'
import * as api from '@/api/admin'
import { useSaveMutation } from '@/api/mutations'
import { historyKeys } from '@/api/queries'
import type { HistoryType, IssuableType } from '@/types/homestay'

/** Nháp → đã phát hành. Một chiều nên luôn hỏi lại; `note` nói thêm điều bị khoá sau khi phát hành. */
export function IssueAction({ type, id, name, note }: { type: IssuableType; id: string | number; name: string; note?: ReactNode }) {
  const issue = useSaveMutation({
    mutationFn: () => api.issueCatalogItem(type, id),
    invalidate: historyKeys(type),
    success: `Đã phát hành ${name}.`,
  })
  return (
    <Popconfirm
      title={`Phát hành ${name}?`}
      description={
        <span className="block max-w-72">
          Khách thấy và chọn được ngay. Sau khi phát hành không quay lại nháp và không xoá được, chỉ tắt hoặc đưa vào lịch sử. {note}
        </span>
      }
      okText="Phát hành"
      cancelText="Đóng"
      onConfirm={() => issue.mutateAsync(undefined).catch(() => undefined)}
    >
      <Button size="small" type="primary" ghost icon={<SendOutlined />} loading={issue.isPending}>
        Phát hành
      </Button>
    </Popconfirm>
  )
}

/**
 * Nút cuối dòng của mọi danh mục: chưa phát hành và chưa có đơn dùng (`deletable`) thì Xoá, còn lại thì cất vào Lịch sử.
 * Cả hai đều khôi phục được ở trang Lịch sử. `note` nói hậu quả riêng của loại đó.
 */
export function RemoveAction({
  type,
  id,
  name,
  deletable,
  note,
}: {
  type: HistoryType
  id: string | number
  name: string
  deletable: boolean
  note?: ReactNode
}) {
  const remove = useSaveMutation({
    mutationFn: () => (deletable ? api.deleteCatalogItem(type, id) : api.archiveCatalogItem(type, id)),
    invalidate: historyKeys(type),
    success: deletable ? `Đã xoá ${name}. Khôi phục được ở trang Lịch sử.` : `Đã đưa ${name} vào Lịch sử.`,
  })
  return (
    <Popconfirm
      title={deletable ? `Xoá ${name}?` : `Đưa ${name} vào lịch sử?`}
      description={
        <span className="block max-w-72">
          {deletable
            ? 'Chưa có đơn nào dùng. Mục chuyển sang trang Lịch sử, ở đó khôi phục hoặc xoá vĩnh viễn được.'
            : 'Khách không thấy nữa và danh sách này gọn lại. Đơn và hoá đơn cũ giữ nguyên, khôi phục được ở trang Lịch sử.'}{' '}
          {note}
        </span>
      }
      okText={deletable ? 'Xoá' : 'Đưa vào lịch sử'}
      okButtonProps={{ danger: deletable }}
      cancelText="Đóng"
      onConfirm={() => remove.mutateAsync(undefined).catch(() => undefined)}
    >
      {deletable ? (
        <Button size="small" type="text" danger icon={<DeleteOutlined />} aria-label={`Xoá ${name}`} loading={remove.isPending} />
      ) : (
        <Button
          size="small"
          type="text"
          icon={<InboxOutlined />}
          title="Đưa vào lịch sử"
          aria-label={`Đưa ${name} vào lịch sử`}
          loading={remove.isPending}
        />
      )}
    </Popconfirm>
  )
}
