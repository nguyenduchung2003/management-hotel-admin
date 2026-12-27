import { useQuery } from '@tanstack/react-query'
import type { CashMovement, CashMovements, CurrentShift, MovementInput, ShiftDetail, ShiftPage } from '@/types/cashShift'
import { http } from './client'
import { keys } from './queries'

// Mọi khoá nằm dưới keys.cashBook: ghi tiền ở bất kỳ đâu (invalidateMoney) là số của ca được làm mới theo.

export const useCurrentShift = (enabled = true) =>
  useQuery({
    queryKey: [...keys.cashBook, 'shift-current'],
    queryFn: () => http.get<CurrentShift>('/admin/cash-shifts/current').then((r) => r.data),
    enabled,
    refetchInterval: 60_000,
  })

export const useShifts = (page: number, pageSize: number) =>
  useQuery({
    queryKey: [...keys.cashBook, 'shifts', page, pageSize],
    queryFn: () => http.get<ShiftPage>('/admin/cash-shifts', { params: { page, pageSize } }).then((r) => r.data),
  })

export const useShift = (id: number | null) =>
  useQuery({
    queryKey: [...keys.cashBook, 'shift', id],
    queryFn: () => http.get<ShiftDetail>(`/admin/cash-shifts/${id}`).then((r) => r.data),
    enabled: id !== null,
  })

export const useCashMovements = (from: string, to: string) =>
  useQuery({
    queryKey: [...keys.cashBook, 'movements', from, to],
    queryFn: () => http.get<CashMovements>('/admin/cash-movements', { params: { from, to } }).then((r) => r.data),
  })

export const openShift = (input: { openingCash: number; note?: string; requestId: string }) =>
  http.post<CurrentShift>('/admin/cash-shifts/open', input).then((r) => r.data)

export const closeShift = (id: number, input: { countedCash: number; expectedCash: number; note?: string; requestId: string }) =>
  http.post<ShiftDetail>(`/admin/cash-shifts/${id}/close`, input).then((r) => r.data)

export const recordMovement = (input: MovementInput) => http.post<CashMovement>('/admin/cash-movements', input).then((r) => r.data)

export const voidMovement = (id: number, reason: string) =>
  http.post<CashMovement>(`/admin/cash-movements/${id}/void`, { reason }).then((r) => r.data)
