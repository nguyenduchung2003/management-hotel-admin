import type { ReactNode } from 'react'

/** Một nhóm cài đặt: nhãn + mô tả bên trái, các trường bên phải. */
export function SettingsSection({ title, description, children }: { title: string; description: ReactNode; children: ReactNode }) {
  return (
    <section className="grid gap-4 border-b border-line py-7 last:border-0 lg:grid-cols-[320px_1fr] lg:gap-10">
      <div>
        <h2 className="m-0 text-base font-semibold text-ink">{title}</h2>
        <div className="mt-1 text-sm leading-relaxed text-muted">{description}</div>
      </div>
      <div className="min-w-0 rounded-[4px] bg-white p-5 ring-1 ring-line">{children}</div>
    </section>
  )
}
