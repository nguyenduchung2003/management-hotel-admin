import { Select, type SelectProps } from 'antd'
import { useLookupLabel, useLookups } from '@/api/lookups'
import type { LookupType } from '@/types/lookup'

/** Ô chọn theo danh mục: chỉ mục đang bật, cộng mục bản ghi đang giữ dù đã tắt. Dùng trong Form.Item. */
export function LookupSelect({ type, ...props }: { type: LookupType } & Omit<SelectProps<string>, 'options' | 'loading'>) {
  const query = useLookups(type)
  const options = (query.data ?? [])
    .filter((item) => item.active || item.code === props.value)
    .map((item) => ({ value: item.code, label: item.active ? item.label : `${item.label} (đã tắt)` }))
  return (
    <Select
      {...props}
      options={options}
      loading={query.isPending}
      notFoundContent={query.isError ? `Không tải được danh mục. ${query.error.message}` : query.isPending ? 'Đang tải…' : 'Danh mục trống'}
      onOpenChange={(open) => {
        if (open && query.isError) void query.refetch()
      }}
    />
  )
}

export function LookupLabel({ type, code }: { type: LookupType; code: string }) {
  return useLookupLabel(type)(code)
}
