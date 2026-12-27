import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { SiteTextOverview, TextBlock, TextBody } from '@/types/siteText'
import { http } from './client'

const siteTextsKey = ['site-texts'] as const

export const useSiteTexts = () =>
  useQuery({ queryKey: siteTextsKey, queryFn: () => http.get<SiteTextOverview>('/admin/site-texts').then((r) => r.data) })

/** Lưu một khối. Lỗi do màn hình tự hiện cạnh ô (400) hoặc hỏi tải bản mới (409). */
export function useSaveSiteText() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ key, ...input }: { key: string; enabled: boolean; version: number; body: TextBody }) =>
      http.put<TextBlock>(`/admin/site-texts/${key}`, input).then((r) => r.data),
    onSuccess: (saved) => {
      queryClient.setQueryData<SiteTextOverview>(siteTextsKey, (old) =>
        old && { ...old, blocks: old.blocks.map((block) => (block.key === saved.key ? saved : block)) },
      )
    },
  })
}
