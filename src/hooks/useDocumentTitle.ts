import { useEffect } from 'react'
import { rememberedHomestayName } from '@/utils/homestayName'

export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = [title, 'Quản trị', rememberedHomestayName()].filter(Boolean).join(' · ')
  }, [title])
}
