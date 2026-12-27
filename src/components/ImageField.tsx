import { DeleteOutlined, PictureOutlined, UploadOutlined } from '@ant-design/icons'
import { Button, Input, Upload } from 'antd'
import { useState } from 'react'
import { ACCEPT, MAX_MB, useImageUpload } from '@/hooks/useImageUpload'
import { cn } from '@/utils/cn'

interface ImageFieldProps {
  value?: string
  onChange?: (value: string) => void
  /** Tỉ lệ khung xem trước (CSS aspect-ratio), mặc định 16/9. */
  aspect?: string
  /** Logo cần thấy trọn ảnh: `contain`. */
  fit?: 'cover' | 'contain'
  id?: string
  'aria-describedby'?: string
}

/** Control dùng trong Form.Item: dán URL ảnh hoặc tải ảnh từ máy lên, có xem trước. */
export function ImageField({ value, onChange, aspect = '16 / 9', fit = 'cover', id, ...rest }: ImageFieldProps) {
  const { upload, uploading } = useImageUpload()
  const [broken, setBroken] = useState<string | null>(null)
  const showPreview = Boolean(value) && broken !== value

  return (
    <div className="flex flex-col gap-2">
      <div
        className={cn('relative flex w-full max-w-md items-center justify-center overflow-hidden bg-mist')}
        style={{ aspectRatio: aspect }}
      >
        {showPreview ? (
          <img src={value} alt="Xem trước" className={cn('size-full', fit === 'cover' ? 'object-cover' : 'object-contain')} onError={() => setBroken(value ?? null)} />
        ) : (
          <span className="flex flex-col items-center gap-1 text-sm text-muted">
            <PictureOutlined className="text-2xl" />
            {value ? 'Không tải được ảnh từ URL này' : 'Chưa có ảnh'}
          </span>
        )}
      </div>
      <div className="flex max-w-md gap-2">
        <Input
          id={id}
          value={value}
          onChange={(event) => onChange?.(event.target.value.trim())}
          placeholder="https://… hoặc tải ảnh lên"
          allowClear
          aria-describedby={rest['aria-describedby']}
        />
        <Upload
          accept={ACCEPT}
          showUploadList={false}
          beforeUpload={async (file) => {
            const url = await upload(file)
            if (url) onChange?.(url)
            return Upload.LIST_IGNORE
          }}
        >
          <Button icon={<UploadOutlined />} loading={uploading}>
            Tải ảnh
          </Button>
        </Upload>
      </div>
      <span className="text-xs text-muted">JPG, PNG, WEBP hoặc GIF, tối đa {MAX_MB} MB.</span>
    </div>
  )
}

/** Danh sách ảnh (ảnh đầu tiên là ảnh đại diện). */
export function ImageListField({ value = [], onChange }: { value?: string[]; onChange?: (value: string[]) => void }) {
  const { upload, uploading } = useImageUpload()
  const [url, setUrl] = useState('')

  const add = (next: string) => {
    if (!next) return
    onChange?.([...value, next])
    setUrl('')
  }
  const move = (from: number, to: number) => {
    const next = [...value]
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item)
    onChange?.(next)
  }

  return (
    <div className="flex flex-col gap-3">
      <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3">
        {value.map((src, index) => (
          <li key={`${src}-${index}`} className="flex flex-col gap-1">
            <div className="relative aspect-[3/2] overflow-hidden bg-mist">
              <img src={src} alt={`Ảnh ${index + 1}`} className="size-full object-cover" />
              {index === 0 && (
                <span className="absolute top-1.5 left-1.5 bg-forest px-1.5 py-0.5 text-[11px] text-white">Ảnh đại diện</span>
              )}
            </div>
            <div className="flex items-center gap-1">
              {index > 0 && (
                <Button size="small" type="text" onClick={() => move(index, 0)}>
                  Đặt làm đại diện
                </Button>
              )}
              <Button
                size="small"
                type="text"
                danger
                className="ml-auto"
                icon={<DeleteOutlined />}
                aria-label={`Xoá ảnh ${index + 1}`}
                onClick={() => onChange?.(value.filter((_, i) => i !== index))}
              />
            </div>
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <Input value={url} onChange={(e) => setUrl(e.target.value.trim())} placeholder="Dán URL ảnh" onPressEnter={(e) => { e.preventDefault(); add(url) }} />
        <Button onClick={() => add(url)} disabled={!url}>
          Thêm
        </Button>
        <Upload
          accept={ACCEPT}
          multiple
          showUploadList={false}
          beforeUpload={async (file) => {
            const uploaded = await upload(file)
            if (uploaded) onChange?.([...value, uploaded])
            return Upload.LIST_IGNORE
          }}
        >
          <Button icon={<UploadOutlined />} loading={uploading}>
            Tải ảnh
          </Button>
        </Upload>
      </div>
    </div>
  )
}
