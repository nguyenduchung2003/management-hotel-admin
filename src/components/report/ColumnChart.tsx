import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'

export interface ChartSeries {
  name: string
  color: string
}

export interface ChartColumn {
  /** Nhãn ngắn dưới trục. */
  label: string
  /** Tên đầy đủ trong ô chú thích. */
  title: string
  /** Một giá trị cho mỗi series, xếp chồng từ dưới lên. null = không có số liệu. */
  values: (number | null)[]
}

interface ColumnChartProps {
  title: string
  note: string
  series: ChartSeries[]
  columns: ChartColumn[]
  format: (value: number) => string
  formatTick: (value: number) => string
  /** Trần cố định của trục (ví dụ 100%). */
  max?: number
}

const HEIGHT = 208
const TOP = 10
const BOTTOM = 24
const LEFT = 52

/** Bước tròn 1 / 2 / 2,5 / 5 × 10ⁿ để trục có khoảng 4 vạch. */
function ticks(low: number, high: number): number[] {
  const raw = (high - low) / 4
  const unit = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * unit).find((s) => s >= raw) ?? raw
  const result: number[] = []
  for (let i = Math.floor(low / step); i <= Math.ceil(high / step); i++) result.push(i * step)
  return result
}

/** Cột có đầu bo nhẹ ở phía giá trị, vuông ở đường 0. */
function bar(x: number, width: number, zero: number, end: number, round: boolean): string {
  const r = round ? Math.min(3, width / 2, Math.abs(end - zero)) : 0
  const s = end < zero ? 1 : -1
  return `M${x},${zero}V${end + s * r}Q${x},${end} ${x + r},${end}H${x + width - r}Q${x + width},${end} ${x + width},${end + s * r}V${zero}Z`
}

/** Biểu đồ cột một trục, vẽ bằng SVG. Rê chuột, chạm hoặc dùng phím mũi tên để đọc từng cột; bảng số nằm riêng trên trang. */
export function ColumnChart({ title, note, series, columns, format, formatTick, max }: ColumnChartProps) {
  const box = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const [width, setWidth] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const active = picked !== null && picked < columns.length ? picked : null

  useEffect(() => {
    const element = box.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const totals = columns.map((c) => c.values.reduce<number>((sum, v) => sum + (v ?? 0), 0))
  const empty = totals.every((v) => v === 0)
  const scale = empty ? [0] : max !== undefined ? [0, 1, 2, 3, 4].map((i) => (max * i) / 4) : ticks(Math.min(0, ...totals), Math.max(0, ...totals))
  const low = scale[0]
  const high = Math.max(scale[scale.length - 1], low + 1)
  const plot = HEIGHT - TOP - BOTTOM
  const y = (value: number) => TOP + plot - ((value - low) / (high - low)) * plot
  const slot = Math.max(0, width - LEFT) / Math.max(1, columns.length)
  const thick = Math.max(1, Math.min(24, slot - Math.max(2, slot * 0.28)))
  const center = (i: number) => LEFT + slot * (i + 0.5)
  const every = Math.max(1, Math.ceil(40 / Math.max(1, slot)))

  const move = (event: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
    if (step) {
      event.preventDefault()
      setPicked(Math.max(0, Math.min(columns.length - 1, active === null ? (step > 0 ? 0 : columns.length - 1) : active + step)))
    } else if (event.key === 'Escape') setPicked(null)
  }

  const current = active === null ? null : columns[active]
  return (
    <figure className="m-0 min-w-0">
      <figcaption className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span>
          <span id={titleId} className="block text-[15px] font-semibold text-ink">
            {title}
          </span>
          <span className="text-xs text-muted">{note}</span>
        </span>
        {series.length > 1 && (
          <span className="flex gap-4 text-xs text-body">
            {series.map((s) => (
              <span key={s.name} className="flex items-center gap-1.5">
                <span aria-hidden="true" className="size-2" style={{ background: s.color }} />
                {s.name}
              </span>
            ))}
          </span>
        )}
      </figcaption>
      <div
        ref={box}
        role="group"
        tabIndex={empty ? undefined : 0}
        aria-labelledby={titleId}
        aria-roledescription="biểu đồ cột, dùng phím mũi tên trái phải để đọc"
        className="relative"
        style={{ height: HEIGHT }}
        onKeyDown={move}
        onBlur={() => setPicked(null)}
        onPointerMove={(event) => {
          if (empty || !slot) return
          const index = Math.floor((event.clientX - event.currentTarget.getBoundingClientRect().left - LEFT) / slot)
          setPicked(index >= 0 && index < columns.length ? index : null)
        }}
        onPointerLeave={(event) => event.pointerType === 'mouse' && setPicked(null)}
      >
        {width > 0 && (
          <svg width={width} height={HEIGHT} aria-hidden="true" className="absolute inset-0 block">
            {active !== null && <rect x={LEFT + slot * active} y={TOP} width={slot} height={plot} className="fill-mist" />}
            {scale.map((t) => (
              <g key={t}>
                <line x1={LEFT} x2={width} y1={y(t)} y2={y(t)} className={t === 0 ? 'stroke-muted' : 'stroke-line'} />
                <text x={LEFT - 8} y={y(t) + 4} textAnchor="end" className="fill-muted text-[11px]">
                  {formatTick(t)}
                </text>
              </g>
            ))}
            {columns.map((c, i) => {
              let base = 0
              const last = c.values.reduce<number>((top, v, s) => (v ? s : top), 0)
              return c.values.map((v, s) => {
                if (!v) return null
                const start = y(base) - (base > 0 ? 2 : 0)
                base += v
                const end = y(base)
                if (v > 0 ? end > start - 0.5 : end < start + 0.5) return null
                return <path key={series[s].name} d={bar(center(i) - thick / 2, thick, start, end, s === last)} fill={series[s].color} />
              })
            })}
            {columns.map(
              (c, i) =>
                i % every === 0 && (
                  <text
                    key={c.title}
                    x={center(i) + 17 > width ? width : center(i)}
                    y={HEIGHT - 7}
                    textAnchor={center(i) + 17 > width ? 'end' : 'middle'}
                    className="fill-muted text-[11px]"
                  >
                    {c.label}
                  </text>
                ),
            )}
          </svg>
        )}
        {empty && width > 0 && (
          <p className="absolute inset-x-0 top-[40%] m-0 text-center text-sm text-muted">Chưa có số liệu trong kỳ này.</p>
        )}
        <div
          role="status"
          className={current ? 'pointer-events-none absolute top-0 z-10 w-max max-w-[208px] border border-line bg-white px-3 py-2 text-xs shadow-sm' : 'sr-only'}
          style={
            current && active !== null
              ? center(active) > width / 2
                ? { right: Math.min(width - center(active) + slot / 2 + 6, width - 208) }
                : { left: Math.min(center(active) + slot / 2 + 6, width - 208) }
              : undefined
          }
        >
          {current && (
            <>
              <div className="font-semibold text-ink">{current.title}</div>
              {current.values.map((v, i) => (
                <div key={series[i].name} className="mt-1 flex items-center justify-between gap-4 text-body">
                  <span className="flex items-center gap-1.5">
                    <span aria-hidden="true" className="size-2" style={{ background: series[i].color }} />
                    {series[i].name}
                  </span>
                  <b className="text-ink">{v === null ? 'Chưa có' : format(v)}</b>
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    </figure>
  )
}
