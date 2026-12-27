import type { RoomBoard } from '@/types/reservation'
import { blockOverlaps } from '@/utils/roomBlocks'
import { addDays, todayISO } from '@/utils/stay'

/** Phòng vật lý của một hạng nhận khách được ngay hôm nay, và phòng trống nhưng đang bị khoá trong kỳ ở. */
export function freeUnits(board: RoomBoard | undefined, roomId: string | undefined, checkOut?: string) {
  const today = todayISO()
  const until = checkOut && checkOut > today ? checkOut : addDays(today, 1)
  const empty = (board?.units ?? []).filter((u) => u.unit.roomId === roomId && (u.state === 'vacant' || u.state === 'blocked'))
  const blockOf = (u: (typeof empty)[number]) => u.blocks.find((b) => blockOverlaps(b, today, until))
  return {
    free: empty.filter((u) => !blockOf(u)),
    blocked: empty.flatMap((u) => {
      const block = blockOf(u)
      return block ? [{ unit: u.unit, block }] : []
    }),
  }
}
