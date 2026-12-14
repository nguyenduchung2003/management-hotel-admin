import { App } from 'antd'
import { useState } from 'react'
import { uploadImage } from '@/api/admin'

export const ACCEPT = 'image/jpeg,image/png,image/webp,image/gif'
export const MAX_MB = 5

/** Kiểm tra file trước khi tải; trả về thông báo lỗi hoặc null. */
function fileError(file: File): string | null {
  if (!ACCEPT.split(',').includes(file.type)) return 'Chỉ nhận ảnh JPG, PNG, WEBP hoặc GIF.'
  if (file.size > MAX_MB * 1024 * 1024) return `Ảnh tối đa ${MAX_MB} MB.`
  return null
}

export function useImageUpload() {
  const { message } = App.useApp()
  const [uploading, setUploading] = useState(false)

  async function upload(file: File): Promise<string | null> {
    const error = fileError(file)
    if (error) {
      void message.error(error)
      return null
    }
    setUploading(true)
    try {
      return await uploadImage(file)
    } catch (err) {
      void message.error((err as Error).message)
      return null
    } finally {
      setUploading(false)
    }
  }

  return { upload, uploading }
}

