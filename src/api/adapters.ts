// Lớp chuyển đổi giữa contract của be_admin (Spring Boot) và kiểu dữ liệu màn hình đang dùng (src/types/*).
// be_admin dùng id số (Long) và một số tên trường khác; màn hình giữ id dạng chuỗi (chuỗi của số) để không phải
// sửa từng trang. Mọi chỗ đổi tên trường / đổi kiểu id nằm ở file này.

import type { ContentCollection, ContentCollections, HomestayInfo, HomestaySettings, Schedule } from '@/types/content'
import type {
  AddonItem,
  Amenity,
  AmenityPrice,
  CatalogPrice,
  Floor,
  Issuable,
  PriceCalendar,
  PriceLog,
  PriceSchedule,
  PriceSeason,
  PriceSeasonInput,
  PriceUnit,
  RatePlan,
  Room,
  RoomInput,
  RoomUnit,
  RoomUnitInput,
} from '@/types/homestay'
import type {
  Addon,
  AdminCreateReservationInput,
  AddonLineInput,
  AmenityCharge,
  BoardArrival,
  BoardStay,
  CalendarData,
  NightPrice,
  OtaInfo,
  PaymentMethod,
  PaymentStatus,
  Promotion,
  QuoteRequest,
  QuoteResult,
  Reservation,
  ReservationAction,
  ReservationSource,
  ReservationStats,
  ReservationStatus,
  RoomBlock,
  RoomBoard,
  UnitState,
} from '@/types/reservation'

// ---------------------------------------------------------------- kiểu của be_admin

/** Một mức trong bảng giá (hạng phòng / gói giá / dịch vụ). */
export interface BeCatalogPrice extends Omit<CatalogPrice, 'changedBy'> {
  changedBy: number | string | null
}

/** Phần giá theo ngày trong response danh mục. */
interface BePriceSchedule {
  priceEffectiveFrom?: string | null
  nextPrice?: BeCatalogPrice | null
}

export interface BeRoomType extends BePriceSchedule {
  id: number
  slug: string
  name: string
  category: Room['category']
  summary: string
  description: string[]
  images: string[]
  areaM2: number
  maxAdults: number
  maxChildren: number
  bedType: string
  view: string
  listPrice: number
  basePrice: number
  weekendPrice?: number | null
  weekendDays?: number[] | null
  featured: boolean
  active: boolean
  amenities: string[]
  totalRooms: number
  sellableRooms: number
  used: boolean
  updatedAt: string
}

export interface BeRoom {
  id: number
  number: string
  floor: number
  floorId: number
  floorName: string
  roomTypeId: number
  roomTypeName: string
  housekeepingStatus: RoomUnit['housekeeping']
  outOfService: boolean
  occupied: boolean
  note: string | null
}

export interface BeFloor {
  id: number
  name: string
  level: number
  note: string | null
  roomCount: number
}

export interface BeRatePlan extends Omit<RatePlan, 'id' | keyof PriceSchedule>, BePriceSchedule {
  id: number
}

export interface BeAddon extends Omit<Addon, 'id'>, BePriceSchedule, Issuable {
  id: number
}

export interface BePriceSeason extends Omit<PriceSeason, 'rates'> {
  rates: { roomTypeId: number; price: number }[]
}

export interface BePriceCalendar extends Omit<PriceCalendar, 'rows'> {
  rows: (Omit<PriceCalendar['rows'][number], 'roomTypeId'> & { roomTypeId: number })[]
}

export interface BeAmenityPriceItem {
  id: number
  price: number
  priceUnit: PriceUnit
  effectiveFrom: string
  note: string | null
  changedBy: number | null
  createdAt: string
  current: boolean
}

export interface BeAmenity extends Issuable {
  id: number
  code: string
  name: string
  active: boolean
  roomTypeCount: number
  price: number | null
  priceUnit: PriceUnit | null
  priceEffectiveFrom: string | null
  nextPrice: BeAmenityPriceItem | null
}

export interface BePromotion {
  id: number
  code: string
  label: string
  discountType: Promotion['type']
  value: number
  minNights: number
  startsAt: string | null
  endsAt: string | null
  memberOnly: boolean
  maxUses?: number | null
  usedCount?: number
  maxDiscount?: number | null
  stayFrom?: string | null
  stayTo?: string | null
  active: boolean
  live: boolean
  state: NonNullable<Promotion['state']>
  issuedAt: string | null
  issuedBy: string | null
}

export interface BeSettings {
  name: string
  tagline: string
  intro: string
  address: string
  phone: string
  phoneHref: string
  zaloHref: string
  email: string
  checkInTime: string
  checkOutTime: string
  weekendDays?: number[]
  guestDocumentRetentionDays?: number
  depositPercent?: number
  maxRoomsPerBooking?: number
  maxNights?: number
  paymentHoldMinutes?: number
  childAgeLimit?: number
  childFreeAge?: number
  contactRetentionDays?: number
  logoUrl?: string | null
  foundedYear: number
  roomCount: number
  rating: number
  reviewCount: number
  guestsServed: string
  mapQuery: string
  facebookUrl: string
  instagramUrl: string
  youtubeUrl: string
  updatedAt?: string
}

interface BeQuoteLine {
  label: string
  amount: number
}

type BeNight = Omit<NightPrice, 'charged'> & { charged?: boolean }

export interface BeQuote {
  nights: number
  nightly?: BeNight[]
  pricePerNight: number
  roomSubtotal: number
  addonsTotal: number
  amenitiesTotal: number
  discount: number
  total: number
  lines: BeQuoteLine[]
  amenities: AmenityCharge[]
  availableUnits: number
  totalUnits: number
  fitsGuests: boolean
  promotionError: string | null
}

interface BeGuest {
  title: 'mr' | 'ms' | null
  fullName: string
  phone: string
  email: string | null
  country: string | null
  arrivalTime: string | null
  specialRequest: string | null
}

export interface BeReservationSummary {
  id: number
  code: string
  reservationStatus: ReservationStatus
  paymentStatus: PaymentStatus
  paymentMethod: PaymentMethod
  source: ReservationSource
  roomTypeId: number
  roomTypeName: string
  roomNumber: string | null
  checkIn: string
  checkOut: string
  nights: number
  adults: number
  children: number
  total: number
  netPaid: number
  seen: boolean
  otaChannel?: OtaInfo['channel'] | null
  guestName: string
  guestPhone: string
  createdAt: string
  groupCode?: string | null
}

export interface BeReservationDetail {
  id: number
  code: string
  reservationStatus: ReservationStatus
  paymentStatus: PaymentStatus
  paymentMethod: PaymentMethod
  source: ReservationSource
  roomTypeId: number
  roomTypeName: string
  ratePlanId: number
  ratePlanName: string
  priceFactor: number | null
  basePrice: number | null
  roomId: number | null
  roomNumber: string | null
  checkIn: string
  checkOut: string
  nights: number
  adults: number
  children: number
  refundable: boolean
  freeCancelUntil: string | null
  promoCode: string | null
  promoLabel: string | null
  promoMaxDiscount?: number | null
  includesBreakfast?: boolean | null
  earlyCheckoutFee?: number
  nightly?: BeNight[]
  pricePerNight: number
  roomSubtotal: number
  addonsTotal: number
  amenitiesTotal: number
  discount: number
  total: number
  quoteLines: BeQuoteLine[]
  amenities: AmenityCharge[]
  addons: {
    id: number
    addonId: number
    name: string
    priceUnit: 'per_stay' | 'per_night' | null
    unitPrice: number
    units?: number | null
    quantity: number
    amount: number
    fromDate?: string | null
    toDate?: string | null
    addedBy?: string | null
    voided?: boolean
    voidedBy?: string | null
    voidReason?: string | null
  }[]
  guest: BeGuest
  internalNote: string | null
  cancelReason: string | null
  checkedInAt: string | null
  checkedOutAt: string | null
  userId: number | null
  holdExpiresAt?: string | null
  seen?: boolean
  ota?: { channel: OtaInfo['channel']; reference: string; commission: number | null } | null
  allowedActions: string[]
  history: { at: string; action: ReservationAction; actor: string; userId: number | null; note: string | null }[]
  createdAt: string
  updatedAt: string
  groupCode?: string | null
  depositAmount?: number | null
}

export interface BeStats extends Omit<ReservationStats, 'statusCounts'> {
  statusCounts: Record<string, number>
}

export interface BeCalendar {
  from: string
  days: number
  dates: string[]
  roomTypes: {
    roomTypeId: number
    roomTypeName: string
    totalUnits: number
    cells: CalendarData['rooms'][number]['cells']
  }[]
}

interface BeBoardArrival extends Omit<BoardArrival, 'roomId' | 'roomName' | 'arrivalTime'> {
  roomTypeId: number
  roomTypeName: string
  arrivalTime: string | null
}

export interface BeBoard {
  date: string
  now: string
  checkInTime: string
  checkOutTime: string
  floors: BeFloor[]
  rooms: {
    roomId: number
    number: string
    floor: number
    floorId: number
    floorName: string
    roomTypeId: number
    roomTypeName: string
    housekeepingStatus: RoomUnit['housekeeping']
    outOfService: boolean
    note: string | null
    state: UnitState
    stay: (Omit<BoardStay, 'checkedInAt'> & { checkedInAt: string | null }) | null
    blocks: RoomBlock[]
  }[]
  roomTypes: {
    roomTypeId: number
    roomTypeName: string
    totalUnits: number
    inHouse: number
    vacantNow: number
    availableTonight: number
    arrivalsPending: number
  }[]
  arrivals: BeBoardArrival[]
  unassigned: BeBoardArrival[]
}

export interface BePriceLog extends Omit<PriceLog, 'entityId'> {
  entityId: number
}

/** Phần lịch hiển thị trong response nội dung. */
interface BeSchedule {
  active: boolean
  startsAt: string | null
  endsAt: string | null
  sortOrder: number
  live: boolean
}

export type BeContent = { id: number; schedule: BeSchedule } & Record<string, unknown>

// ---------------------------------------------------------------- tiện ích

const STATUSES: ReservationStatus[] = ['pending_payment', 'confirmed', 'checked_in', 'checked_out', 'cancelled', 'no_show']

/** id chuỗi của màn hình → id số của be_admin; chuỗi không phải số → NaN để máy chủ báo lỗi rõ ràng. */
export const toId = (id: string | number) => Number(id)
const opt = <T>(value: T | null | undefined): T | undefined => (value === null ? undefined : value)
/** "14:00:00" → "14:00". */
const hhmm = (time: string | null | undefined) => (time ?? '').slice(0, 5)

// ---------------------------------------------------------------- danh mục

/** be_admin chỉ trả id người đổi giá (không có tên) — hiển thị theo id. */
const actorText = (by: number | string | null) => (by === null ? 'Hệ thống' : typeof by === 'number' ? `Người dùng #${by}` : by)

export const catalogPriceFromBe = (p: BeCatalogPrice): CatalogPrice => ({
  ...p,
  weekendValue: p.weekendValue ?? null,
  unit: p.unit ?? null,
  changedBy: actorText(p.changedBy),
})

const scheduleOfPrice = (item: BePriceSchedule): PriceSchedule => ({
  priceEffectiveFrom: item.priceEffectiveFrom ?? null,
  nextPrice: item.nextPrice ? catalogPriceFromBe(item.nextPrice) : null,
})

export function roomFromBe(t: BeRoomType): Room {
  return {
    id: String(t.id),
    slug: t.slug,
    name: t.name,
    category: t.category,
    summary: t.summary,
    description: t.description ?? [],
    images: t.images ?? [],
    areaM2: t.areaM2,
    maxAdults: t.maxAdults,
    maxChildren: t.maxChildren,
    bedType: t.bedType,
    view: t.view,
    listPrice: t.listPrice,
    basePrice: t.basePrice,
    weekendPrice: t.weekendPrice ?? null,
    weekendDays: t.weekendDays ?? null,
    ...scheduleOfPrice(t),
    amenityIds: t.amenities ?? [],
    totalUnits: t.sellableRooms,
    featured: t.featured,
    active: t.active,
    used: t.used,
  }
}

export function roomToBe(input: RoomInput) {
  return {
    slug: input.slug,
    name: input.name,
    category: input.category,
    summary: input.summary,
    description: input.description,
    images: input.images,
    areaM2: input.areaM2,
    maxAdults: input.maxAdults,
    maxChildren: input.maxChildren,
    bedType: input.bedType,
    view: input.view,
    listPrice: input.listPrice,
    // Chỉ có khi tạo mới; PUT không đổi giá
    basePrice: input.basePrice,
    weekendPrice: input.weekendPrice,
    amenities: input.amenityIds,
    featured: input.featured,
    active: input.active,
  }
}

export const floorFromBe = (f: BeFloor): Floor => ({ id: f.id, name: f.name, level: f.level, note: opt(f.note), roomCount: f.roomCount })

export function unitFromBe(r: Omit<BeRoom, 'id' | 'occupied' | 'roomTypeName'> & { id: number }): RoomUnit {
  return {
    id: String(r.id),
    number: r.number,
    floorId: r.floorId,
    floorName: r.floorName,
    floor: r.floor,
    roomId: String(r.roomTypeId),
    housekeeping: r.housekeepingStatus,
    outOfService: r.outOfService,
    note: opt(r.note),
  }
}

export const unitToBe = (input: RoomUnitInput) => ({
  number: input.number,
  floorId: input.floorId,
  roomTypeId: toId(input.roomId),
  housekeepingStatus: input.housekeeping,
  outOfService: input.outOfService,
  note: input.note,
  acceptShortage: input.acceptShortage ?? false,
})

export const ratePlanFromBe = (p: BeRatePlan): RatePlan => ({
  ...p,
  ...scheduleOfPrice(p),
  id: String(p.id),
  description: p.description ?? '',
})
export const addonFromBe = (a: BeAddon): AddonItem => ({ ...a, ...scheduleOfPrice(a), id: String(a.id) })

export const priceSeasonFromBe = (s: BePriceSeason): PriceSeason => ({
  ...s,
  rates: s.rates.map((r) => ({ roomTypeId: String(r.roomTypeId), price: r.price })),
})
export const priceSeasonToBe = (s: PriceSeasonInput) => ({
  name: s.name,
  startDate: s.startDate,
  endDate: s.endDate,
  active: s.active,
  rates: s.rates.map((r) => ({ roomTypeId: toId(r.roomTypeId), price: r.price })),
})
export const priceCalendarFromBe = (c: BePriceCalendar): PriceCalendar => ({
  ...c,
  rows: c.rows.map((row) => ({ ...row, roomTypeId: String(row.roomTypeId) })),
})

export function amenityFromBe(a: BeAmenity): Amenity {
  return {
    id: a.id,
    code: a.code,
    name: a.name,
    active: a.active,
    roomTypeCount: a.roomTypeCount,
    price: a.price ?? 0,
    priceUnit: a.priceUnit ?? 'per_night',
    priceEffectiveFrom: a.priceEffectiveFrom,
    nextPrice: a.nextPrice ? { price: a.nextPrice.price, priceUnit: a.nextPrice.priceUnit, effectiveFrom: a.nextPrice.effectiveFrom } : null,
    issuedAt: a.issuedAt,
    issuedBy: a.issuedBy,
  }
}

export const amenityPriceFromBe = (p: BeAmenityPriceItem): AmenityPrice => ({ ...p, changedBy: actorText(p.changedBy) })

export const priceLogFromBe = (l: BePriceLog): PriceLog => ({ ...l, entityId: String(l.entityId) })

export function promotionFromBe(p: BePromotion): Promotion {
  return {
    id: p.id,
    code: p.code,
    label: p.label,
    type: p.discountType,
    value: p.value,
    minNights: p.minNights,
    active: p.active,
    startsAt: opt(p.startsAt),
    endsAt: opt(p.endsAt),
    memberOnly: p.memberOnly,
    maxUses: opt(p.maxUses),
    usedCount: p.usedCount,
    maxDiscount: opt(p.maxDiscount),
    stayFrom: opt(p.stayFrom),
    stayTo: opt(p.stayTo),
    state: p.state,
    issuedAt: opt(p.issuedAt),
    issuedBy: opt(p.issuedBy),
  }
}

export const promotionToBe = (p: Promotion) => ({
  code: p.code,
  label: p.label,
  discountType: p.type,
  value: p.value,
  minNights: p.minNights,
  startsAt: p.startsAt || null,
  endsAt: p.endsAt || null,
  memberOnly: p.memberOnly ?? false,
  maxUses: p.maxUses ?? null,
  maxDiscount: p.type === 'percent' ? (p.maxDiscount ?? null) : null,
  stayFrom: p.stayFrom || null,
  stayTo: p.stayTo || null,
  active: p.active ?? true,
})

export function settingsFromBe(s: BeSettings): HomestaySettings {
  return {
    name: s.name,
    tagline: s.tagline,
    intro: s.intro,
    address: s.address,
    phone: s.phone,
    phoneHref: s.phoneHref,
    zaloHref: s.zaloHref,
    email: s.email,
    checkInTime: hhmm(s.checkInTime),
    checkOutTime: hhmm(s.checkOutTime),
    weekendDays: s.weekendDays ?? [],
    guestDocumentRetentionDays: s.guestDocumentRetentionDays,
    depositPercent: s.depositPercent ?? 0,
    maxRoomsPerBooking: s.maxRoomsPerBooking ?? 5,
    maxNights: s.maxNights ?? 30,
    paymentHoldMinutes: s.paymentHoldMinutes ?? 15,
    childAgeLimit: s.childAgeLimit ?? 12,
    childFreeAge: s.childFreeAge ?? 6,
    contactRetentionDays: s.contactRetentionDays ?? 730,
    logoUrl: s.logoUrl ?? '',
    foundedYear: s.foundedYear,
    roomCount: s.roomCount,
    rating: Number(s.rating),
    reviewCount: s.reviewCount,
    guestsServed: s.guestsServed,
    mapQuery: s.mapQuery,
    social: { facebook: s.facebookUrl, instagram: s.instagramUrl, youtube: s.youtubeUrl },
  }
}

export const homestayInfoFromBe = (s: HomestayInfo): HomestayInfo => ({
  ...s,
  logoUrl: s.logoUrl ?? '',
  checkInTime: hhmm(s.checkInTime),
  checkOutTime: hhmm(s.checkOutTime),
})

export function settingsToBe(s: HomestaySettings) {
  const { social, ...rest } = s
  return { ...rest, facebookUrl: social.facebook, instagramUrl: social.instagram, youtubeUrl: social.youtube }
}

// ---------------------------------------------------------------- nội dung website

const scheduleFromBe = (s: BeSchedule): Schedule => ({ active: s.active, startsAt: opt(s.startsAt), endsAt: opt(s.endsAt) })
const scheduleToBe = (s: Schedule) => ({ active: s.active, startsAt: s.startsAt || null, endsAt: s.endsAt || null })

type Item<C extends ContentCollection> = ContentCollections[C]
type Input<C extends ContentCollection> = Omit<Item<C>, 'id'>

/** Tên trường khác nhau giữa màn hình và be_admin theo từng nhóm nội dung (còn lại giữ nguyên tên). */
export function contentFromBe<C extends ContentCollection>(collection: C, raw: BeContent): Item<C> {
  const { id, schedule, ...rest } = raw
  const base: Record<string, unknown> = { ...rest, ...scheduleFromBe(schedule), id: String(id) }
  if ('imageUrl' in base) {
    base.image = base.imageUrl
    delete base.imageUrl
  }
  if (collection === 'hero-slides') {
    base.cta = { label: base.ctaLabel, href: base.ctaHref }
    delete base.ctaLabel
    delete base.ctaHref
  }
  if (collection === 'services') {
    base.info = base.infos ?? []
    delete base.infos
  }
  if (collection === 'offers') base.promoCode = opt(base.promoCode as string | null)
  return base as unknown as Item<C>
}

export function contentToBe<C extends ContentCollection>(collection: C, input: Input<C>): Record<string, unknown> {
  const { active, startsAt, endsAt, ...rest } = input as Input<C> & Schedule
  const body: Record<string, unknown> = { ...rest, ...scheduleToBe({ active, startsAt, endsAt }) }
  delete body.id
  if ('image' in body) {
    body.imageUrl = body.image
    delete body.image
  }
  if (collection === 'hero-slides') {
    const cta = body.cta as { label: string; href: string } | undefined
    body.ctaLabel = cta?.label
    body.ctaHref = cta?.href
    delete body.cta
  }
  if (collection === 'services') {
    body.infos = body.info
    delete body.info
  }
  if (collection === 'offers' && !body.promoCode) body.promoCode = null
  return body
}

// ---------------------------------------------------------------- báo giá & đặt phòng

export const quoteToBe = (q: QuoteRequest) => ({
  roomTypeId: toId(q.roomId),
  ratePlanId: toId(q.ratePlanId),
  checkIn: q.checkIn,
  checkOut: q.checkOut,
  adults: q.adults,
  children: q.children,
  addons: q.addons.map((a) => ({ addonId: toId(a.addonId), quantity: a.quantity })),
  promoCode: q.promoCode || null,
})

export const addonLineToBe = (input: AddonLineInput) => ({ ...input, addonId: toId(input.addonId) })

const nightlyFromBe = (nights: BeNight[] | undefined): NightPrice[] => (nights ?? []).map((n) => ({ ...n, charged: n.charged ?? true }))

export function quoteFromBe(q: BeQuote): QuoteResult {
  return {
    quote: {
      nights: q.nights,
      pricePerNight: q.pricePerNight,
      nightly: nightlyFromBe(q.nightly),
      roomSubtotal: q.roomSubtotal,
      amenitiesTotal: q.amenitiesTotal,
      amenities: q.amenities ?? [],
      addonsTotal: q.addonsTotal,
      discount: q.discount,
      earlyCheckoutFee: 0,
      total: q.total,
      lines: q.lines ?? [],
    },
    availableUnits: q.availableUnits,
    totalUnits: q.totalUnits,
    fitsGuests: q.fitsGuests,
    promotionError: q.promotionError,
  }
}

export function createReservationToBe(input: AdminCreateReservationInput) {
  const { guest, paymentMethod, paymentStatus, source, internalNote, collectMethod, paymentReference, sharedReference, holdHours, requestId, expectedTotal, ota, ...stay } =
    input
  const paid = paymentStatus === 'paid'
  return {
    stay: quoteToBe(stay),
    expectedTotal,
    guest,
    paymentMethod,
    paymentStatus,
    source,
    internalNote: internalNote || null,
    // Chỉ gửi hình thức thu khi đánh dấu đã thanh toán (máy chủ bắt buộc lúc đó, bỏ qua lúc khác)
    collectMethod: paid ? collectMethod ?? null : null,
    paymentReference: paid ? paymentReference?.trim() || null : null,
    sharedReference: paid && Boolean(sharedReference),
    // Chỉ có nghĩa với gói không hoàn huỷ chưa thu tiền
    holdHours: paid ? null : holdHours ?? null,
    ota: ota ?? null,
    requestId,
  }
}

/** Danh sách chỉ có bản tóm tắt: điền mặc định cho các trường màn hình danh sách không dùng. */
export function reservationFromSummary(s: BeReservationSummary): Reservation {
  return {
    code: s.code,
    status: s.reservationStatus,
    paymentStatus: s.paymentStatus,
    paymentMethod: s.paymentMethod,
    netPaid: s.netPaid,
    groupCode: opt(s.groupCode),
    seen: s.seen,
    source: s.source,
    ota: s.otaChannel ? { channel: s.otaChannel } : undefined,
    roomId: String(s.roomTypeId),
    roomSlug: '',
    roomName: s.roomTypeName,
    roomImage: '',
    ratePlanId: '',
    ratePlanName: '',
    refundable: false,
    freeCancelUntil: null,
    checkIn: s.checkIn,
    checkOut: s.checkOut,
    nights: s.nights,
    adults: s.adults,
    children: s.children,
    addons: [],
    includesBreakfast: null,
    roomTypeName: s.roomTypeName,
    priceFactor: 1,
    basePrice: 0,
    amenities: [],
    amenitiesTotal: 0,
    guest: { title: 'mr', fullName: s.guestName, email: '', phone: s.guestPhone, country: '', arrivalTime: '' },
    quote: {
      nights: s.nights,
      pricePerNight: 0,
      nightly: [],
      roomSubtotal: 0,
      amenitiesTotal: 0,
      amenities: [],
      addonsTotal: 0,
      discount: 0,
      earlyCheckoutFee: 0,
      total: s.total,
      lines: [],
    },
    roomNumber: opt(s.roomNumber),
    history: [],
    createdAt: s.createdAt,
    updatedAt: s.createdAt,
  }
}

export function reservationFromBe(d: BeReservationDetail, roomImage = ''): Reservation {
  return {
    code: d.code,
    status: d.reservationStatus,
    paymentStatus: d.paymentStatus,
    paymentMethod: d.paymentMethod,
    seen: d.seen,
    holdExpiresAt: opt(d.holdExpiresAt),
    groupCode: opt(d.groupCode),
    depositAmount: d.depositAmount ?? undefined,
    source: d.source,
    ota: d.ota ? { ...d.ota, commission: d.ota.commission ?? undefined } : undefined,
    roomId: String(d.roomTypeId),
    roomSlug: '',
    roomName: d.roomTypeName,
    roomImage,
    ratePlanId: String(d.ratePlanId),
    ratePlanName: d.ratePlanName,
    refundable: d.refundable,
    freeCancelUntil: d.freeCancelUntil,
    checkIn: d.checkIn,
    checkOut: d.checkOut,
    nights: d.nights,
    adults: d.adults,
    children: d.children,
    addons: (d.addons ?? []).map((a) => ({
      lineId: a.id,
      addonId: String(a.addonId),
      name: a.name,
      priceUnit: a.priceUnit ?? 'per_stay',
      unitPrice: a.unitPrice,
      units: a.units ?? 1,
      quantity: a.quantity,
      amount: a.amount,
      fromDate: a.fromDate ?? null,
      toDate: a.toDate ?? null,
      addedBy: a.addedBy ?? null,
      voided: a.voided ?? false,
      voidedBy: a.voidedBy ?? null,
      voidReason: a.voidReason ?? null,
    })),
    includesBreakfast: d.includesBreakfast ?? null,
    promoCode: opt(d.promoCode),
    promoMaxDiscount: d.promoMaxDiscount ?? undefined,
    roomTypeName: d.roomTypeName,
    priceFactor: Number(d.priceFactor ?? 1),
    basePrice: d.basePrice ?? 0,
    promoLabel: opt(d.promoLabel),
    amenities: d.amenities ?? [],
    amenitiesTotal: d.amenitiesTotal,
    guest: {
      title: d.guest.title ?? 'mr',
      fullName: d.guest.fullName,
      email: d.guest.email ?? '',
      phone: d.guest.phone,
      country: d.guest.country ?? '',
      arrivalTime: d.guest.arrivalTime ?? '',
      specialRequest: opt(d.guest.specialRequest),
    },
    quote: {
      nights: d.nights,
      pricePerNight: d.pricePerNight,
      nightly: nightlyFromBe(d.nightly),
      roomSubtotal: d.roomSubtotal,
      amenitiesTotal: d.amenitiesTotal,
      amenities: d.amenities ?? [],
      addonsTotal: d.addonsTotal,
      discount: d.discount,
      earlyCheckoutFee: d.earlyCheckoutFee ?? 0,
      total: d.total,
      lines: d.quoteLines ?? [],
    },
    internalNote: opt(d.internalNote),
    cancelReason: opt(d.cancelReason),
    unitId: d.roomId === null ? undefined : String(d.roomId),
    roomNumber: opt(d.roomNumber),
    userId: opt(d.userId),
    checkedInAt: opt(d.checkedInAt),
    checkedOutAt: opt(d.checkedOutAt),
    history: (d.history ?? []).map((e) => ({ at: e.at, action: e.action, actor: e.actor, note: opt(e.note) })),
    allowedActions: d.allowedActions ?? undefined,
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
  }
}

// ---------------------------------------------------------------- tổng quan, lịch, sơ đồ phòng

export function statsFromBe(s: BeStats): ReservationStats {
  const counts = { all: s.statusCounts.all ?? 0 } as ReservationStats['statusCounts']
  for (const status of STATUSES) counts[status] = s.statusCounts[status] ?? 0
  return { ...s, statusCounts: counts }
}

export const calendarFromBe = (c: BeCalendar): CalendarData => ({
  from: c.from,
  days: c.days,
  dates: c.dates,
  rooms: c.roomTypes.map((row) => ({ roomId: String(row.roomTypeId), roomName: row.roomTypeName, totalUnits: row.totalUnits, cells: row.cells })),
})

const arrivalFromBe = (a: BeBoardArrival): BoardArrival => ({
  code: a.code,
  guestName: a.guestName,
  roomId: String(a.roomTypeId),
  roomName: a.roomTypeName,
  status: a.status,
  paymentStatus: a.paymentStatus,
  arrivalTime: a.arrivalTime ?? '',
  adults: a.adults,
  children: a.children,
  nights: a.nights,
  checkIn: a.checkIn,
  checkOut: a.checkOut,
  late: a.late,
  paymentMethod: a.paymentMethod,
  total: a.total,
  netPaid: a.netPaid,
})

export function boardFromBe(b: BeBoard): RoomBoard {
  return {
    date: b.date,
    now: b.now,
    checkInTime: hhmm(b.checkInTime),
    checkOutTime: hhmm(b.checkOutTime),
    floors: b.floors.map(floorFromBe),
    units: b.rooms.map((r) => ({
      unit: unitFromBe({ ...r, id: r.roomId }),
      roomName: r.roomTypeName,
      state: r.state,
      stay: r.stay ? { ...r.stay, checkedInAt: opt(r.stay.checkedInAt) } : undefined,
      blocks: r.blocks,
    })),
    roomTypes: b.roomTypes.map((t) => ({
      roomId: String(t.roomTypeId),
      roomName: t.roomTypeName,
      totalUnits: t.totalUnits,
      inHouse: t.inHouse,
      vacantNow: t.vacantNow,
      availableTonight: t.availableTonight,
      arrivalsPending: t.arrivalsPending,
    })),
    arrivals: b.arrivals.map(arrivalFromBe),
    unassigned: b.unassigned.map(arrivalFromBe),
  }
}
