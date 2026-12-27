import type { ReservationStatus } from '@/types/reservation'

export type IdType = 'cccd' | 'passport' | 'other'
export type Gender = 'male' | 'female' | 'other'

export const ID_TYPE_LABELS: Record<IdType, string> = { cccd: 'CCCD', passport: 'Hộ chiếu', other: 'Giấy tờ khác' }
export const GENDER_LABELS: Record<Gender, string> = { male: 'Nam', female: 'Nữ', other: 'Khác' }

export interface StayGuest {
  id: number
  fullName: string
  birthDate: string | null
  gender: Gender | null
  nationality: string
  idType: IdType | null
  /** Chỉ 4 ký tự cuối; xem đầy đủ phải gọi revealGuestId (có quyền riêng, có nhật ký). */
  idLast4: string | null
  address: string | null
  /** Có giấy tờ, hoặc trẻ dưới 14 tuổi. */
  complete: boolean
  updatedBy: string
  updatedAt: string
}

export interface StayGuests {
  items: StayGuest[]
  required: number
  missing: number
}

export interface StayGuestInput {
  fullName: string
  birthDate?: string
  gender?: Gender
  nationality: string
  idType?: IdType
  /** Bỏ trống khi sửa = giữ số đang lưu. */
  idNumber?: string
  address?: string
  requestId?: string
}

export interface GuestDocumentLog {
  at: string
  action: 'create' | 'update' | 'delete' | 'reveal' | 'export' | 'purge'
  guestName: string | null
  detail: string | null
  actor: string
}

export interface DeclarationStay {
  code: string
  reservationStatus: ReservationStatus
  roomNumber: string | null
  roomTypeName: string
  bookerName: string
  checkIn: string
  checkOut: string
  guests: StayGuest[]
  required: number
  missing: number
}

export interface StayDeclaration {
  date: string
  stays: DeclarationStay[]
  /** Chỉ tính khách đã nhận phòng. */
  people: number
  missing: number
}
