import { PlusOutlined } from '@ant-design/icons'
import { Modal } from 'antd'
import { useState } from 'react'
import { Link } from 'react-router'
import { StatusTag } from '@/components/Tags'
import { useGridNav } from '@/hooks/useGridNav'
import type { CalendarData, CalendarRoomRow } from '@/types/reservation'
import { cn } from '@/utils/cn'
import { pickNight, stayText, type NightSelection } from '@/utils/newStay'
import { blockRange } from '@/utils/roomBlocks'
import { formatDate, formatStayDate } from '@/utils/stay'
import { CreateStayButton } from './CreateStayButton'
import { DateHeader } from './DateHeader'

type Cell = CalendarRoomRow['cells'][number]

const lockedIn = (cell: Cell) => new Set(cell.blocked.map((b) => b.roomNumber)).size

interface TypeCalendarProps {
  data: CalendarData
  today: string
  busy: boolean
  canCreate: boolean
  selection: NightSelection | null
  onSelect: (selection: NightSelection | null) => void
}

/** Lịch theo hạng: mỗi ô là số phòng đã bán trên tổng số phòng của hạng. */
export function TypeCalendar({ data, today, busy, canCreate, selection, onSelect }: TypeCalendarProps) {
  const [selected, setSelected] = useState<{ room: CalendarRoomRow; cell: Cell } | null>(null)
  const nav = useGridNav(() => onSelect(null))
  const min = data.days <= 14 ? 64 : 52
  const style = {
    gridTemplateColumns: `var(--name) repeat(${data.days}, minmax(${min}px, 1fr))`,
    minWidth: `calc(var(--name) + ${data.days * min}px)`,
  }
  const totals = data.dates.map((_, i) => ({
    occupied: data.rooms.reduce((sum, room) => sum + room.cells[i].occupied, 0),
    // Phòng bị khoá không bán được nên không tính vào mẫu số
    total: data.rooms.reduce((sum, room) => sum + room.totalUnits - lockedIn(room.cells[i]), 0),
  }))

  const next = (room: CalendarRoomRow, date: string) =>
    pickNight(selection, { key: `t${room.roomId}`, label: room.roomName, roomTypeId: room.roomId }, date, (day) => sellable(room, day))
  const sellable = (room: CalendarRoomRow, date: string) => {
    const cell = room.cells.find((c) => c.date === date)
    return cell !== undefined && date >= today && cell.occupied + lockedIn(cell) < room.totalUnits
  }
  const offer = selected && canCreate && sellable(selected.room, selected.cell.date) ? next(selected.room, selected.cell.date) : null

  return (
    <>
      <div
        {...nav}
        role="grid"
        aria-label="Lịch theo hạng phòng. Dùng phím mũi tên để đi giữa các ô."
        className={cn('overflow-x-auto rounded-[4px] border border-line bg-white text-sm transition-opacity [--name:120px] md:[--name:200px]', busy && 'opacity-60')}
        style={{ scrollPaddingLeft: 'var(--name)' }}
      >
        <div role="row" className="grid" style={style}>
          <DateHeader title="Hạng phòng" dates={data.dates} today={today} />
        </div>
        {data.rooms.map((room) => (
          <div key={room.roomId} role="row" className="grid" style={style}>
            <div role="rowheader" className="sticky left-0 z-10 flex flex-col justify-center border-b border-line bg-white px-3 py-3">
              <span className="font-medium text-ink">{room.roomName}</span>
              <span className="text-xs text-muted">{room.totalUnits} phòng</span>
            </div>
            {room.cells.map((cell) => {
              const locked = lockedIn(cell)
              const empty = cell.occupied === 0 && locked === 0
              const full = !empty && cell.occupied + locked >= room.totalUnits
              const pickable = empty && canCreate && sellable(room, cell.date)
              const chosen = selection?.row.key === `t${room.roomId}` && selection.start <= cell.date && cell.date <= selection.end
              const base = cn(
                'flex size-full flex-col items-center justify-center border-0 py-3 font-semibold lining-nums transition-colors',
                chosen && 'shadow-[inset_0_0_0_2px_var(--color-gold-ink)]',
              )
              return (
                <div key={cell.date} role="gridcell" className={cn('border-b border-l border-line', cell.date === today ? 'bg-[#FFFBF2]' : 'bg-white')}>
                  {empty && !pickable ? (
                    <span className={cn(base, 'font-normal text-muted')}>—</span>
                  ) : (
                    <button
                      type="button"
                      data-nav
                      tabIndex={-1}
                      aria-pressed={empty ? chosen : undefined}
                      aria-label={`${room.roomName}, ${formatStayDate(cell.date)}: ${
                        empty ? 'trống, chọn để tạo đơn' : `${cell.occupied}/${room.totalUnits} phòng có đơn${locked ? `, ${locked} phòng bị khoá` : ''}`
                      }`}
                      onClick={() => (empty ? onSelect(next(room, cell.date)) : setSelected({ room, cell }))}
                      className={cn(
                        base,
                        'group cursor-pointer outline-offset-[-2px]!',
                        empty && 'bg-transparent font-normal text-gold-ink hover:bg-gold-tint',
                        !empty && !full && 'bg-[#FBF1DC] text-[#6E4C17] hover:bg-[#F6E4BC]',
                        full && 'bg-[#F8D9D4] text-[#8F2A1F] hover:bg-[#F2C4BD]',
                      )}
                    >
                      {empty ? (
                        <PlusOutlined aria-hidden="true" className="opacity-45 group-hover:opacity-100 group-focus-visible:opacity-100" />
                      ) : (
                        `${cell.occupied}/${room.totalUnits}`
                      )}
                      {locked > 0 && <span className="block text-xs font-normal">khoá {locked}</span>}
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        ))}
        <div role="row" className="grid" style={style}>
          <div role="rowheader" className="sticky left-0 z-10 bg-[#FAFAF7] px-3 py-3 font-semibold text-ink">
            Tỷ lệ lấp đầy
          </div>
          {totals.map((item, i) => (
            <div key={data.dates[i]} role="gridcell" className="border-l border-line bg-[#FAFAF7] py-3 text-center font-semibold text-ink lining-nums">
              {Math.round((item.occupied / Math.max(1, item.total)) * 100)}%
            </div>
          ))}
        </div>
      </div>

      <ul className="m-0 mt-3 flex list-none flex-wrap gap-x-5 gap-y-1 p-0 text-xs text-muted">
        <li className="flex items-center gap-2">
          <span className="inline-block size-3 rounded-sm bg-white ring-1 ring-line" /> Còn trống
        </li>
        <li className="flex items-center gap-2">
          <span className="inline-block size-3 rounded-sm bg-[#FBF1DC] ring-1 ring-line" /> Còn một phần
        </li>
        <li className="flex items-center gap-2">
          <span className="inline-block size-3 rounded-sm bg-[#F8D9D4] ring-1 ring-line" /> Hết phòng
        </li>
        <li>Chỉ tính đặt phòng đang giữ phòng (chờ thanh toán, đã xác nhận, đang lưu trú, đã trả). “khoá” là phòng bị khoá đêm đó, tạo và gỡ ở Sơ đồ phòng.</li>
      </ul>

      <Modal
        open={selected !== null}
        onCancel={() => setSelected(null)}
        footer={offer && <CreateStayButton stay={offer}>Tạo đơn, {stayText(offer.start, offer.end)}</CreateStayButton>}
        title={selected ? `${selected.room.roomName} · ${formatStayDate(selected.cell.date)}` : ''}
        destroyOnHidden
      >
        <ul className="m-0 flex list-none flex-col divide-y divide-line p-0">
          {selected?.cell.reservations.map((reservation) => (
            <li key={reservation.code} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <Link to={`/dat-phong/${reservation.code}`} onClick={() => setSelected(null)} className="font-medium">
                  {reservation.guestName}
                </Link>
                <div className="text-xs text-muted lining-nums">
                  {reservation.code} · {formatDate(reservation.checkIn)} → {formatDate(reservation.checkOut)}
                </div>
              </div>
              <StatusTag status={reservation.status} />
            </li>
          ))}
          {selected?.cell.blocked.map((block) => (
            <li key={`${block.roomNumber}-${block.startDate}`} className="py-3">
              <div className="font-medium text-ink">Phòng {block.roomNumber} bị khoá</div>
              <div className="text-xs text-muted lining-nums">
                <span className="inline-block first-letter:uppercase">{blockRange(block)}</span> · {block.reason}
              </div>
            </li>
          ))}
        </ul>
      </Modal>
    </>
  )
}
