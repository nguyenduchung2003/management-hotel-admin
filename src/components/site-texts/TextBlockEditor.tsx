import { Alert, App, Button, Form, Modal, Switch } from 'antd'
import { useEffect, useRef, useState } from 'react'
import { useBlocker } from 'react-router'
import { ApiError } from '@/api/client'
import { useSaveSiteText } from '@/api/siteTexts'
import { useCan } from '@/hooks/useCan'
import type { TextBlock, TextBody, TextVariable } from '@/types/siteText'
import { fieldPath, valuesOf, withSectionIds } from '@/utils/siteText'
import type { TextBlockConfig } from './blocks'
import { ACCEPTS_VARIABLES, TextFields } from './TextFields'
import { TextPreview } from './TextPreview'

const SITE_URL: string = import.meta.env.VITE_SITE_URL ?? 'http://localhost:3000'

interface FormValues {
  enabled: boolean
  body: TextBody
}

/** Sửa một khối. Component được dựng lại (key) khi đổi khối hoặc tải bản mới, nên giữ `block` lúc mở làm gốc. */
export function TextBlockEditor({ config, block, variables, onReload }: {
  config: TextBlockConfig
  block: TextBlock
  variables: TextVariable[]
  onReload: () => void
}) {
  const { message } = App.useApp()
  const canEdit = useCan()('content:update')
  const [form] = Form.useForm<FormValues>()
  const [base, setBase] = useState(block)
  const [dirty, setDirty] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [conflict, setConflict] = useState(false)
  const save = useSaveSiteText()
  const target = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null)
  const current = Form.useWatch([], form) as FormValues | undefined
  const enabled = current?.enabled ?? base.enabled

  // Chuyển khối, tab hoặc trang khác khi chưa lưu thì hỏi lại; đóng trình duyệt thì trình duyệt hỏi.
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && currentLocation.pathname + currentLocation.search !== nextLocation.pathname + nextLocation.search)
  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  function insertVariable(name: string) {
    const input = target.current
    if (!input?.isConnected) {
      void message.info('Bấm vào ô chữ cần chèn trước, rồi chọn biến.')
      return
    }
    input.focus()
    input.setRangeText(`{${name}}`, input.selectionStart ?? input.value.length, input.selectionEnd ?? input.value.length, 'end')
    input.dispatchEvent(new Event('input', { bubbles: true })) // React chỉ nhận thay đổi qua sự kiện input
  }

  async function submit(values: FormValues) {
    setFormError(null)
    try {
      const saved = await save.mutateAsync({ key: base.key, enabled: base.required || values.enabled, version: base.version, body: withSectionIds(values.body ?? {}) })
      setBase(saved)
      form.setFieldsValue({ enabled: saved.enabled, body: saved.body })
      setDirty(false)
      void message.success(saved.enabled ? 'Đã lưu. Website hiện ngay chữ mới.' : 'Đã lưu. Khối này đang tắt trên website.')
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setConflict(true)
        return
      }
      const errors = error instanceof ApiError ? (error.data as { errors?: Record<string, string> } | undefined)?.errors : undefined
      const known = Object.entries(errors ?? {}).filter(([path]) => form.getFieldInstance(['body', ...fieldPath(path)]) || config.fields.some((f) => f.name === path))
      form.setFields(known.map(([path, text]) => ({ name: ['body', ...fieldPath(path)] as never, errors: [text] })))
      if (known.length > 0) form.scrollToField(['body', ...fieldPath(known[0][0])] as never, { focus: true, block: 'center' })
      if (known.length < Object.keys(errors ?? { _: '' }).length) setFormError((error as Error).message)
    }
  }

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <Form<FormValues>
        form={form}
        layout="vertical"
        requiredMark="optional"
        disabled={!canEdit || save.isPending}
        initialValues={{ enabled: base.enabled, body: base.body }}
        onValuesChange={() => setDirty(true)}
        onFinish={submit}
        scrollToFirstError={{ focus: true, block: 'center' }}
        onFocusCapture={(event) => {
          if (event.target.hasAttribute(ACCEPTS_VARIABLES)) target.current = event.target as unknown as HTMLInputElement
        }}
        className="min-w-0 border border-line bg-white px-4 pt-5 md:px-6"
      >
        <h2 className="m-0 text-lg font-semibold text-ink">{config.label}</h2>
        <p className="mt-1 mb-4 max-w-2xl text-sm text-body">
          {config.where}{' '}
          <a href={`${SITE_URL}${config.path}`} target="_blank" rel="noreferrer">
            Xem trang
          </a>
        </p>

        {base.sample && (
          <Alert className="mb-4!" type="warning" showIcon title="Đây là nội dung mẫu" description="Đọc lại từng dòng cho đúng với homestay của bạn, sửa chỗ chưa đúng rồi bấm Lưu." />
        )}
        {!canEdit && <Alert className="mb-4!" type="info" showIcon title="Bạn chỉ có quyền xem. Cần quyền sửa nội dung để thay đổi." />}

        {base.required ? (
          <p className="mt-0 mb-5 text-sm text-muted">Khối này luôn hiện trên website.</p>
        ) : (
          <div className="mb-5">
            <div className="flex items-center gap-3">
              <Form.Item name="enabled" valuePropName="checked" noStyle>
                <Switch id="text-block-enabled" />
              </Form.Item>
              <label htmlFor="text-block-enabled" className="font-semibold text-ink">
                {enabled ? 'Đang hiện trên website' : 'Đang tắt'}
              </label>
            </div>
            {!enabled && config.off && <p className="mt-1.5 mb-0 text-sm text-muted">{config.off}</p>}
          </div>
        )}

        <TextFields fields={config.fields} base={['body']} path={['body']} />

        <div className="sticky bottom-0 z-10 -mx-4 flex flex-col gap-3 border-t border-line bg-white px-4 py-3 md:-mx-6 md:px-6">
          {conflict && (
            <Alert
              type="error"
              showIcon
              title="Nội dung này vừa được người khác sửa"
              description="Tải bản mới sẽ bỏ phần bạn đang sửa. Chép lại chữ cần giữ trước khi tải."
              action={<Button size="small" disabled={false} onClick={onReload}>Tải bản mới</Button>}
            />
          )}
          {formError && <Alert type="error" showIcon title={formError} role="alert" />}
          {canEdit && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm text-muted" role="status">
                {dirty ? 'Có thay đổi chưa lưu' : base.sample ? 'Nội dung mẫu, chưa xác nhận' : 'Đã lưu'}
              </span>
              <span className="flex gap-2">
                <Button onClick={() => { form.resetFields(); form.setFieldsValue({ enabled: base.enabled, body: base.body }); setDirty(false); setFormError(null) }} disabled={!dirty || save.isPending}>
                  Bỏ thay đổi
                </Button>
                <Button type="primary" htmlType="submit" loading={save.isPending} disabled={!dirty && !base.sample}>
                  {base.sample && !dirty ? 'Xác nhận và lưu' : 'Lưu'}
                </Button>
              </span>
            </div>
          )}
        </div>
      </Form>

      <aside className="flex min-w-0 flex-col gap-5 xl:sticky xl:top-20 xl:max-h-[calc(100vh-6rem)] xl:overflow-y-auto">
        {canEdit && (
          <section aria-label="Số liệu chèn vào chữ" className="border border-line bg-white p-4">
            <h3 className="mt-0 mb-1 text-[15px] font-semibold text-ink">Chèn số liệu tự cập nhật</h3>
            <p className="mt-0 mb-3 text-sm text-muted">Bấm vào ô chữ rồi chọn số liệu. Đổi Cài đặt hay gói giá thì website đổi theo.</p>
            <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {variables.map((variable) => (
                <li key={variable.name}>
                  <Button
                    size="small"
                    title={variable.value || 'Đang trống: dòng dùng số liệu này sẽ không hiện'}
                    // Giữ con trỏ ở ô chữ đang nhập
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => insertVariable(variable.name)}
                  >
                    {variable.label}
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section aria-label="Xem trước" className="border border-line bg-white p-4">
          <h3 className="mt-0 mb-1 text-[15px] font-semibold text-ink">Khách sẽ đọc</h3>
          <p className="mt-0 mb-3 text-xs text-muted">Biến đã thay bằng số liệu đang dùng.</p>
          <TextPreview fields={config.fields} body={current?.body ?? base.body} variables={variables} values={valuesOf(variables)} />
        </section>
      </aside>

      <Modal
        open={blocker.state === 'blocked'}
        title="Bỏ thay đổi chưa lưu?"
        okText="Bỏ thay đổi"
        okButtonProps={{ danger: true }}
        cancelText="Ở lại sửa tiếp"
        onOk={() => blocker.proceed?.()}
        onCancel={() => blocker.reset?.()}
      >
        Khối “{config.label}” có thay đổi chưa lưu. Rời đi bây giờ thì phần vừa sửa sẽ mất.
      </Modal>
    </div>
  )
}
