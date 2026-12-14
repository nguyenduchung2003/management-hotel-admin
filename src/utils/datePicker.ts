import dayjs, { type Dayjs } from 'dayjs'
import { DATE_FORMAT } from './stay'

/** Chuyển giá trị Form (YYYY-MM-DD) ↔ DatePicker (Dayjs). Dùng với getValueProps / normalize. */
export const toPicker = (value?: string) => ({ value: value ? dayjs(value) : null })
export const fromPicker = (value: Dayjs | null) => (value ? value.format(DATE_FORMAT) : undefined)
