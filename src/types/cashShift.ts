import type { LedgerMethod } from '@/types/reservation'

export type MovementKind = 'expense' | 'withdraw' | 'deposit'

export const MOVEMENT_KIND_LABELS: Record<MovementKind, string> = {
  expense: 'Chi vặt',
  withdraw: 'Nộp quỹ / rút tiền',
  deposit: 'Bỏ thêm tiền vào két',
}

/** Tiền mặt ra vào két (không gồm dòng sửa sổ của ca trước). */
export interface CashFigures {
  cashIn: number
  cashRefund: number
  expense: number
  withdraw: number
  deposit: number
}

export interface CashShift {
  id: number
  status: 'open' | 'closed'
  openedAt: string
  openedBy: string
  openingCash: number
  /** Tiền phải có lúc mở ca; null = ca đầu tiên. */
  openingExpected: number | null
  openingNote: string | null
  closedAt: string | null
  closedBy: string | null
  figures: CashFigures
  expectedCash: number
  countedCash: number | null
  /** đếm được − phải có; null khi ca đang mở. */
  difference: number | null
  closingNote: string | null
}

export interface ShiftLine {
  at: string
  type: 'payment' | 'refund' | MovementKind
  method: LedgerMethod
  reservationCode: string | null
  /** Mã trong danh mục loại chi phí. */
  category: string | null
  signedAmount: number
  note: string | null
  actor: string
  /** Đảo khoản đã nằm ở ca trước: chỉ sửa sổ, tiền trong két không đổi. */
  adjustment: boolean
  voided: boolean
}

export interface ShiftMethodTotal {
  method: LedgerMethod
  moneyIn: number
  moneyOut: number
  net: number
  count: number
}

export interface ShiftDetail {
  shift: CashShift
  byMethod: ShiftMethodTotal[]
  lines: ShiftLine[]
  /** Khoản ghi lúc chưa mở ca; tiền mặt đã nằm trong tiền đầu ca. */
  outsideLines: ShiftLine[]
  outsideCash: number
}

export interface CurrentShift {
  /** null = chưa mở ca. */
  shift: ShiftDetail | null
  outsideLines: ShiftLine[]
  outsideCash: number
  openingExpected: number | null
  lastClosedAt: string | null
  lastClosedBy: string | null
}

export interface ShiftPage {
  items: CashShift[]
  total: number
  page: number
  pageSize: number
}

export interface CashMovement {
  id: number
  createdAt: string
  date: string
  kind: MovementKind
  /** Mã trong danh mục loại chi phí. */
  category: string | null
  amount: number
  content: string
  actor: string
  shiftId: number | null
  outsideShift: boolean
  voidedAt: string | null
  voidedBy: string | null
  voidReason: string | null
  voidable: boolean
}

export interface CashMovements {
  from: string
  to: string
  items: CashMovement[]
  expense: number
  withdraw: number
  deposit: number
}

export interface MovementInput {
  kind: MovementKind
  category?: string
  amount: number
  content: string
  date: string
  requestId: string
}
