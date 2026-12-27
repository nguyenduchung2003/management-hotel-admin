import dayjs from 'dayjs'
import { cn } from '@/utils/cn'

/** Hàng ngày ở đầu lịch, dùng chung hai chế độ xem. */
export function DateHeader({ title, dates, today }: { title: string; dates: string[]; today: string }) {
  return (
    <>
      <div role="columnheader" className="sticky left-0 z-10 flex items-center border-b border-line bg-[#FAFAF7] px-3 font-semibold text-ink">
        {title}
      </div>
      {dates.map((date) => {
        const weekday = dayjs(date).day()
        const isToday = date === today
        return (
          <div
            key={date}
            role="columnheader"
            aria-current={isToday ? 'date' : undefined}
            className={cn(
              'border-b border-l border-line px-0.5 py-1.5 text-center leading-tight',
              isToday ? 'bg-gold-ink text-white' : 'bg-[#FAFAF7]',
              !isToday && (weekday === 0 || weekday === 6) && 'text-[#A93226]',
            )}
          >
            <div className="text-xs font-semibold">{dayjs(date).format('dd')}</div>
            <div className="text-[13px] lining-nums">{dayjs(date).format('DD/MM')}</div>
          </div>
        )
      })}
    </>
  )
}
