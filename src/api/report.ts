import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { Report, ReportRange } from '@/types/report'
import { ApiError, http } from './client'

// GET /api/admin/reports?from&to (report:view)
export const useReport = (range: ReportRange) =>
  useQuery({
    queryKey: ['report', range.from, range.to],
    queryFn: () => http.get<Report>('/admin/reports', { params: range, timeout: 60_000 }).then((r) => r.data),
    placeholderData: keepPreviousData,
  })

/** GET /api/admin/reports.csv: tải qua http để gửi kèm Authorization, giữ nguyên byte (có BOM) cho Excel. */
export async function downloadReportCsv(range: ReportRange): Promise<void> {
  let blob: Blob
  try {
    blob = (await http.get<Blob>('/admin/reports.csv', { params: range, responseType: 'blob', timeout: 60_000 })).data
  } catch (error) {
    // Lỗi trả JSON nhưng nhận dưới dạng blob: đọc lại để hiện đúng thông báo của máy chủ
    if (error instanceof ApiError && error.data instanceof Blob) {
      const body = await error.data.text().then((text) => JSON.parse(text) as { message?: string }).catch(() => null)
      throw new ApiError(error.status, body?.message ?? error.message)
    }
    throw error
  }
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `bao-cao-${range.from}_${range.to}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
