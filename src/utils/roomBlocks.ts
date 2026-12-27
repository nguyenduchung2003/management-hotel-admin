import type { RoomBlock } from '@/types/reservation'
import { formatDate } from '@/utils/stay'

type Range = Pick<RoomBlock, 'startDate' | 'endDate'>

/** Khoá có đêm chung với kỳ ở [from, to), `to` là ngày trả phòng. */
export const blockOverlaps = (block: Range, from: string, to: string) => from < to && block.startDate < to && block.endDate >= from

/** "đêm 28/12/2026" hoặc "đêm 28/12/2026 đến đêm 30/12/2026". */
export const blockRange = ({ startDate, endDate }: Range) =>
  startDate === endDate ? `đêm ${formatDate(startDate)}` : `đêm ${formatDate(startDate)} đến đêm ${formatDate(endDate)}`
