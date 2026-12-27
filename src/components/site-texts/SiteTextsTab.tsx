import { Select, Skeleton } from 'antd'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useSiteTexts } from '@/api/siteTexts'
import { QueryError } from '@/components/QueryError'
import type { TextBlock } from '@/types/siteText'
import { cn } from '@/utils/cn'
import { BLOCK_GROUPS, BLOCKS } from './blocks'
import { TextBlockEditor } from './TextBlockEditor'

/** Chỉ báo trạng thái cần để ý; khối đã đọc lại và đang hiện thì không ghi gì. */
function stateOf(block: TextBlock | undefined): string | null {
  if (!block?.enabled) return 'Đang tắt'
  return block.sample ? 'Nội dung mẫu' : null
}

export function SiteTextsTab() {
  const [params, setParams] = useSearchParams()
  const query = useSiteTexts()
  const [reloads, setReloads] = useState(0)

  if (query.isError && !query.data) return <QueryError error={query.error} onRetry={() => query.refetch()} />
  if (!query.data) return <Skeleton active paragraph={{ rows: 10 }} />

  const { blocks, variables } = query.data
  const byKey = new Map(blocks.map((block) => [block.key, block]))
  const config = BLOCKS.find((item) => item.key === params.get('block')) ?? BLOCKS[0]
  const block = byKey.get(config.key)
  const samples = blocks.filter((item) => item.sample && item.enabled).length

  return (
    <>
      <p className="mt-0 mb-4 max-w-2xl text-[15px] text-body">
        Mọi câu chữ khách đọc trên website, chia theo nơi hiển thị.
        {samples > 0 && ` Còn ${samples} khối đang hiện nội dung mẫu, hãy đọc lại và lưu từng khối.`}
      </p>
      <div className="grid items-start gap-6 lg:grid-cols-[190px_minmax(0,1fr)]">
        <Select
          className="w-full lg:hidden!"
          aria-label="Chọn khối chữ"
          value={config.key}
          onChange={(key) => setParams({ tab: 'texts', block: key })}
          options={BLOCK_GROUPS.map((group) => ({
            label: group.title,
            options: group.blocks.map((item) => {
              const state = stateOf(byKey.get(item.key))
              return { value: item.key, label: state ? `${item.label} · ${state}` : item.label }
            }),
          }))}
        />
        <nav aria-label="Các khối chữ" className="hidden flex-col gap-4 lg:flex">
          {BLOCK_GROUPS.map((group) => (
            <div key={group.title}>
              <h3 className="mt-0 mb-1 px-3 text-xs font-normal text-muted">{group.title}</h3>
              <ul className="m-0 list-none p-0">
                {group.blocks.map((item) => {
                  const active = item.key === config.key
                  const state = stateOf(byKey.get(item.key))
                  return (
                    <li key={item.key}>
                      <Link
                        to={{ search: `?tab=texts&block=${item.key}` }}
                        aria-current={active ? 'page' : undefined}
                        className={cn('flex flex-col px-3 py-1.5 text-sm text-ink hover:bg-gold-tint', active && 'bg-gold-tint font-semibold')}
                      >
                        {item.label}
                        {state && <span className={cn('text-xs font-normal', state === 'Đang tắt' ? 'text-muted' : 'text-gold-ink')}>{state}</span>}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </nav>
        {block ? (
          <TextBlockEditor
            key={`${config.key}-${reloads}`}
            config={config}
            block={block}
            variables={variables}
            onReload={() => void query.refetch().then(() => setReloads((n) => n + 1))}
          />
        ) : (
          <p className="text-sm text-muted">Máy chủ chưa hỗ trợ khối này.</p>
        )}
      </div>
    </>
  )
}
