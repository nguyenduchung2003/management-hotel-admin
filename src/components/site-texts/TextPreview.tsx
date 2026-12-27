import type { TextBody, TextVariable } from '@/types/siteText'
import { emptyVariableIn, fillText, type Values } from '@/utils/siteText'
import type { TextField } from './blocks'

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== ''

/** Chữ sau khi thay biến. Dòng nhắc tới quy định homestay không có thì báo là website sẽ bỏ. */
function Line({ text, values, labels, className }: { text: string; values: Values; labels: Map<string, string>; className?: string }) {
  const empty = emptyVariableIn(text, values)
  return empty ? <Dropped label={labels.get(empty) ?? empty} /> : <span className={className}>{fillText(text, values)}</span>
}

const Dropped = ({ label }: { label: string }) => (
  <span className="text-sm text-warning">Dòng này không hiện: “{label}” đang để 0 hoặc trống trong Cài đặt.</span>
)

function Fields({ fields, body, values, labels, nested = false }: {
  fields: TextField[]
  body: TextBody
  values: Values
  labels: Map<string, string>
  nested?: boolean
}) {
  return fields.map((field) => {
    const value = body[field.name]
    if (field.kind === 'text' && isText(value)) {
      const lead = nested && field === fields.find((f) => f.kind === 'text')
      return (
        <p key={field.name} className="m-0">
          {!nested && <span className="block text-xs text-muted">{field.label}</span>}
          <Line text={value} values={values} labels={labels} className={lead ? 'font-semibold text-ink' : 'whitespace-pre-line'} />
        </p>
      )
    }
    if ((field.kind === 'lines' || field.kind === 'list') && Array.isArray(value) && value.length > 0) {
      const items = value as unknown[]
      return (
        <ul key={field.name} className={field.kind === 'lines' ? 'm-0 flex list-disc flex-col gap-1.5 pl-5' : 'm-0 flex list-none flex-col gap-3 p-0'}>
          {items.map((item, index) => {
            if (field.kind === 'lines') return isText(item) && <li key={index}><Line text={item} values={values} labels={labels} /></li>
            const row = (item ?? {}) as TextBody
            // Một ô trong dòng nhắc tới quy định không có thì website bỏ cả dòng.
            const empty = Object.values(row).filter(isText).map((text) => emptyVariableIn(text, values)).find(Boolean)
            return (
              <li key={index} className="flex flex-col gap-1">
                {empty ? <Dropped label={labels.get(empty) ?? empty} /> : <Fields fields={field.fields} body={row} values={values} labels={labels} nested />}
              </li>
            )
          })}
        </ul>
      )
    }
    return null
  })
}

export function TextPreview({ fields, body, variables, values }: { fields: TextField[]; body: TextBody; variables: TextVariable[]; values: Values }) {
  const labels = new Map(variables.map((v) => [v.name, v.label]))
  const hasText = fields.some((f) => (Array.isArray(body[f.name]) ? (body[f.name] as unknown[]).length > 0 : isText(body[f.name])))
  if (!hasText) return <p className="m-0 text-sm text-muted">Chưa có chữ nào.</p>
  return (
    <div className="flex flex-col gap-3 text-sm leading-relaxed wrap-anywhere">
      <Fields fields={fields} body={body} values={values} labels={labels} />
    </div>
  )
}
