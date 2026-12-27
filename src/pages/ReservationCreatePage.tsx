import { useQueryClient } from '@tanstack/react-query'
import { Alert, App, Button, Card, DatePicker, Form, Input, InputNumber, Radio, Select, Skeleton, Tag } from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import { useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { useDeskCreate } from '@/api/desk'
import { useCreateReservation } from '@/api/mutations'
import { fetchQuote } from '@/api/admin'
import { freshGroupTotal, useCreateGroup, useGroupQuote } from '@/api/groups'
import { ApiError } from '@/api/client'
import { keys, useAddons, useHomestayInfo, useQuote, useRatePlans, useRoomBoard, useRooms } from '@/api/queries'
import { AddonPicker, type AddonPick } from '@/components/AddonPicker'
import { PromoCodeInput } from '@/components/desk/PromoCodeInput'
import { ReturningGuestHint } from '@/components/desk/ReturningGuestHint'
import { RoomTypePicker } from '@/components/desk/RoomTypePicker'
import { GroupQuotePanel, GroupRoomsFields } from '@/components/GroupRoomsFields'
import { GuestFields } from '@/components/GuestFields'
import { CounterMethodFields, MoneyInput, MoneyReview } from '@/components/MoneyFields'
import { OtaFields } from '@/components/OtaFields'
import { NightlyPrices } from '@/components/NightlyPrices'
import { PageHeader } from '@/components/PageHeader'
import { QueryError } from '@/components/QueryError'
import { QuoteSummary } from '@/components/QuoteSummary'
import { useCan } from '@/hooks/useCan'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useUnsavedGuard } from '@/hooks/useUnsavedGuard'
import type { ReturningGuest } from '@/types/desk'
import type { RatePlan, Room } from '@/types/homestay'
import type { Addon, CounterCollectMethod, GuestDetails, QuoteRequest, ReservationSource } from '@/types/reservation'
import { amountRules, COUNTER_METHOD_LABELS, newRequestId, referenceDetail, sharedFlag } from '@/utils/cashier'
import { type CreatePrefill, readCreateParams } from '@/utils/createParams'
import { freeUnits } from '@/utils/freeUnits'
import { GROUP_ROOMS_MAX, groupIncomplete, groupProblemText, groupRooms, type GroupFormValues } from '@/utils/groupRooms'
import { formatVND } from '@/utils/money'
import { toOtaInput, type OtaValues } from '@/utils/ota'
import { COUNTRIES, SOURCE_LABELS } from '@/utils/reservationLabels'
import { HOUSEKEEPING_LABELS } from '@/utils/roomLabels'
import { ADDON_LINES_MAX, ADDON_UNITS_MAX, isAddonUnits, NIGHT_ENDS_HOUR } from '@/utils/reservationRules'
import { DATE_FORMAT, nowHour, todayISO } from '@/utils/stay'

interface FormValues extends GroupFormValues {
  guest: GuestDetails
  dates: [Dayjs, Dayjs]
  adults: number
  children: number
  roomId: string
  ratePlanId: string
  addons: AddonPick[]
  promoCode?: string
  paymentStatus: 'unpaid' | 'deposit' | 'paid'
  /** Khi "Đặt cọc": số tiền khách trả trước. */
  depositAmount?: number
  source: ReservationSource
  ota?: OtaValues
  internalNote?: string
  /** Phòng nhận ngay; bỏ trống = máy chủ tự xếp. */
  unitId?: string
  /** Khi "Đã thu đủ" / "Đặt cọc": lễ tân đã thu bằng gì + mã giao dịch. */
  collectMethod?: CounterCollectMethod
  paymentReference?: string
  sharedReference?: boolean
  /** Gói không hoàn huỷ chưa thu tiền: giữ phòng bao nhiêu giờ rồi tự huỷ. */
  holdHours?: number
}

const SOURCES: ReservationSource[] = ['phone', 'walk_in', 'ota']
/** Máy chủ nhận 1–72 giờ, mặc định 24. */
const HOLD_HOURS = [2, 6, 12, 24, 48, 72]
const HOLD_HOURS_DEFAULT = 24

/** 409 "mã yêu cầu đã dùng cho đơn khác nội dung": máy chủ kèm mã đơn đã tạo trong `errors.reservationCode`. */
function createdReservation(error: unknown): string | null {
  if (!(error instanceof ApiError) || error.status !== 409) return null
  return (error.data as { errors?: { reservationCode?: string } } | undefined)?.errors?.reservationCode ?? null
}

/** 409 trùng mã giao dịch với đơn khác: máy chủ kèm mã các đơn đó trong `errors.sharedReference`. */
const isReferenceTaken = (error: unknown) =>
  error instanceof ApiError &&
  error.status === 409 &&
  Boolean((error.data as { errors?: { sharedReference?: unknown } } | undefined)?.errors?.sharedReference)

/** 409 trùng mã OTA: máy chủ kèm mã các đơn đã nhập trong `errors.otaReference`. */
const otaDuplicate = (error: unknown): string | null =>
  error instanceof ApiError && error.status === 409
    ? ((error.data as { errors?: { otaReference?: string } } | undefined)?.errors?.otaReference ?? null)
    : null

/** Khách đứng ở quầy là khách tới hôm nay; đặt cho ngày sau thường là gọi điện. */
const usualSource = (checkIn: string): ReservationSource => (checkIn <= todayISO() ? 'walk_in' : 'phone')

const validAddons = (picks: AddonPick[]) => picks.length <= ADDON_LINES_MAX && picks.every((item) => isAddonUnits(item.quantity))

function toQuoteRequest(values?: Partial<FormValues>): QuoteRequest | null {
  const checkIn = values?.dates?.[0]
  const checkOut = values?.dates?.[1]
  if (!values?.roomId || !values.ratePlanId || !checkIn || !checkOut || !values.adults) return null
  if (!checkOut.isAfter(checkIn, 'day')) return null
  // Giá OTA là giá trọn: không trộn dịch vụ thêm, mã ưu đãi (thêm vào đơn sau khi tạo)
  const isOta = values.source === 'ota'
  const picks = isOta ? [] : (values.addons ?? [])
  if (!validAddons(picks)) return null

  const promo = isOta ? undefined : values.promoCode?.trim().toUpperCase()
  return {
    roomId: values.roomId,
    ratePlanId: values.ratePlanId,
    checkIn: checkIn.format(DATE_FORMAT),
    checkOut: checkOut.format(DATE_FORMAT),
    adults: values.adults,
    children: values.children ?? 0,
    addons: picks.map((item) => ({ addonId: item.addonId, quantity: item.quantity ?? 1 })),
    ...(promo ? { promoCode: promo } : {}),
  }
}

/** Đơn OTA: tiền theo số đã chốt, kèm giá bảng để lễ tân nhận ra khi gõ nhầm. */
function OtaTotal({ total, catalogTotal, commission }: { total?: number; catalogTotal: number; commission?: number }) {
  // Lệch quá nửa so với bảng giá thường là gõ thiếu / thừa số 0
  const unusual = total !== undefined && catalogTotal > 0 && (total < catalogTotal / 2 || total > catalogTotal * 2)
  return (
    <div className="text-sm">
      <dl className="m-0 grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 lining-nums tabular-nums">
        <dt className="text-muted">Giá bảng của homestay</dt>
        <dd className="m-0 text-right text-muted">{formatVND(catalogTotal)}</dd>
        {commission ? (
          <>
            <dt>Hoa hồng OTA</dt>
            <dd className="m-0 text-right">{formatVND(commission)}</dd>
          </>
        ) : null}
      </dl>
      <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
        <span className="font-semibold text-ink">Giá chốt với OTA</span>
        <span className="text-xl font-bold text-gold-dark">{total ? formatVND(total) : '—'}</span>
      </div>
      {unusual && <Alert type="warning" showIcon className="mt-3" title="Giá OTA lệch nhiều so với giá bảng. Kiểm tra lại số tiền." />}
    </div>
  )
}

function CreateForm({ rooms, ratePlans, addons, prefill }: { rooms: Room[]; ratePlans: RatePlan[]; addons: Addon[]; prefill: CreatePrefill }) {
  const navigate = useNavigate()
  const [form] = Form.useForm<FormValues>()
  const values = Form.useWatch([], form) as Partial<FormValues> | undefined
  const create = useCreateReservation()
  const deskCreate = useDeskCreate()
  const createGroup = useCreateGroup()
  const board = useRoomBoard()
  const can = useCan()
  const queryClient = useQueryClient()
  const { message, modal } = App.useApp()
  // Chặn bấm đúp ở đây (ref, không chờ render lại); thêm requestId cố định cho form để server bỏ qua lần gửi lặp
  const submitting = useRef(false)
  // Khoá nút + hiện đang gửi từ lúc bấm tới khi chuyển sang trang đơn (gồm cả lúc tải lại báo giá sau 409)
  const [sending, setSending] = useState(false)
  const requestId = useRef(newRequestId())
  // Nút vừa bấm là "Tạo và nhận phòng ngay" hay "Tạo đặt phòng"; Enter trong ô nhập luôn là tạo thường
  const checkInNow = useRef(false)
  const sourcePicked = useRef(false)
  const [dirty, setDirty] = useState(false)
  const guard = useUnsavedGuard(dirty)

  const request = toQuoteRequest(values)
  const quote = useQuote(request)
  const ratePlan = ratePlans.find((item) => item.id === values?.ratePlanId)
  // Đơn OTA nhập từng phòng một theo mã đặt của kênh
  const isOta = values?.source === 'ota'
  const group = isOta ? null : groupRooms(request, values)
  const groupQuote = useGroupQuote(group ?? [])
  const result = quote.data
  const stayIn = values?.dates?.[0]
  const stayOut = values?.dates?.[1]
  const stayQuery =
    stayIn && stayOut?.isAfter(stayIn, 'day') && values?.adults && values.ratePlanId
      ? {
          checkIn: stayIn.format(DATE_FORMAT),
          checkOut: stayOut.format(DATE_FORMAT),
          adults: values.adults,
          children: values.children ?? 0,
          ratePlanId: values.ratePlanId,
        }
      : null
  // Báo giá của lựa chọn trước còn hiện trong lúc tính lại: không cho tạo đơn theo số cũ
  const quoteReady = group ? groupQuote.ready : quote.isSuccess && !quote.isPlaceholderData
  const otaTotal = isOta ? values?.ota?.total : undefined
  const otaCollected = isOta && values?.ota?.collected === true
  const deposit = !otaCollected && values?.paymentStatus === 'deposit'
  const total = isOta ? otaTotal : group ? groupQuote.total : result?.quote.total
  const prepaid = group
    ? group.some((item) => ratePlans.some((plan) => plan.id === item.ratePlanId && !plan.refundable))
    : !isOta && ratePlan !== undefined && !ratePlan.refundable
  const needsHold = values?.paymentStatus === 'unpaid' && prepaid
  const arrivesNow = request !== null && request.checkIn <= todayISO()
  const units = freeUnits(board.data, values?.roomId, request?.checkOut)
  const pickedUnit = units.free.find((u) => u.unit.id === values?.unitId)
  const unitGone = board.isSuccess && Boolean(values?.unitId) && !pickedUnit
  const linkedUnit = prefill.unitId ? board.data?.units.find((u) => u.unit.id === prefill.unitId) : undefined
  /** Vì sao chưa nhận phòng ngay được; undefined = không áp dụng (chưa tới ngày, thiếu quyền). */
  const nowBlocker =
    !arrivesNow || !can('reservation:check-in')
      ? undefined
      : group
        ? 'Đơn nhiều phòng: tạo đơn trước, rồi nhận phòng ở từng đơn.'
        : needsHold
          ? 'Gói không hoàn huỷ phải thu đủ hoặc đặt cọc rồi mới nhận phòng.'
          : board.isSuccess && values?.roomId && units.free.length === 0
            ? 'Hạng này chưa có phòng trống để nhận ngay. Kiểm tra khách phải đi hôm nay.'
            : null
  // Trước trưa vẫn tính là đêm hôm trước: nhận khách tới sau nửa đêm
  const lateNight = nowHour() < NIGHT_ENDS_HOUR
  const homestay = useHomestayInfo().data
  const room = rooms.find((item) => item.id === values?.roomId)
  const promoEntered = !isOta && Boolean(values?.promoCode?.trim())
  const promoError = promoEntered ? result?.promotionError : null

  const blocker = !isOta && !validAddons(values?.addons ?? [])
    ? 'Kiểm tra lại số lượng dịch vụ thêm.'
    : !request
      ? 'Chọn hạng phòng, ngày và số khách để xem báo giá.'
      : !isOta && groupIncomplete(values)
        ? 'Chọn đủ hạng, gói và số khách ở các dòng phòng thêm.'
        : group
          ? group.length > GROUP_ROOMS_MAX
            ? `Mỗi đoàn tối đa ${GROUP_ROOMS_MAX} phòng.`
            : groupProblemText(groupQuote.problem, rooms)
          : !result
            ? null
            : result.availableUnits < 1
              ? 'Hạng phòng đã hết trong thời gian này.'
              : !result.fitsGuests
                ? 'Số khách vượt quá sức chứa của hạng phòng.'
                : promoError
                  ? promoError
                  : null
  const depositBlocker = deposit && group ? 'Đơn nhiều phòng chưa nhận cọc ở đây: chọn “Chưa thu”, tạo xong thì thu ở từng đơn.' : null

  /** `expectedTotal` = tổng lễ tân đang thấy lúc bấm; máy chủ tính ra số khác thì từ chối và phải hỏi lại. */
  async function send(
    formValues: FormValues,
    body: QuoteRequest,
    expectedTotal: number,
    groupBody: QuoteRequest[] | null = group,
    allowDuplicateOta = false,
    now = false,
  ) {
    if (submitting.current) return
    submitting.current = true
    setSending(true)
    try {
      const ota = formValues.source === 'ota' ? toOtaInput(formValues.ota) : undefined
      const paid = !ota?.collected && formValues.paymentStatus === 'paid'
      const common = {
        expectedTotal,
        guest: {
          ...formValues.guest,
          fullName: formValues.guest.fullName.trim(),
          phone: formValues.guest.phone.trim(),
          email: formValues.guest.email?.trim() ?? '', // không bắt buộc: khách vãng lai / đặt qua điện thoại
        },
        paymentStatus: paid ? ('paid' as const) : ('unpaid' as const),
        source: formValues.source,
        ota: ota && { ...ota, allowDuplicate: allowDuplicateOta },
        internalNote: formValues.internalNote?.trim() || undefined,
        requestId: requestId.current,
        ...(paid
          ? {
              collectMethod: formValues.collectMethod,
              paymentReference: formValues.paymentReference?.trim() || undefined,
              sharedReference: sharedFlag(formValues.collectMethod, formValues.sharedReference),
            }
          : prepaid
            ? { holdHours: formValues.holdHours ?? HOLD_HOURS_DEFAULT }
            : {}),
      }
      const order = { ...body, ...common, paymentMethod: 'pay_at_property' as const }
      const withDeposit = !ota?.collected && formValues.paymentStatus === 'deposit'
      const code = groupBody
        ? (await createGroup.mutateAsync({ ...common, rooms: groupBody })).orders[0].code
        : withDeposit || now
          ? (
              await deskCreate.mutateAsync({
                order,
                deposit: withDeposit
                  ? {
                      method: formValues.collectMethod ?? 'cash',
                      amount: formValues.depositAmount ?? 0,
                      reference: formValues.paymentReference?.trim() || undefined,
                      sharedReference: sharedFlag(formValues.collectMethod, formValues.sharedReference),
                    }
                  : undefined,
                checkIn: now,
                unitId: now ? pickedUnit?.unit.id : undefined,
              })
            ).code
          : (await create.mutateAsync(order)).code
      // Thành công: giữ khoá, trang này sắp đóng
      guard.release()
      navigate(`/dat-phong/${code}`, { state: { created: true } })
      return
    } catch (error) {
      const created = createdReservation(error)
      if (created) {
        showCreated((error as Error).message, created)
        unlock()
        return
      }
      const sameOta = otaDuplicate(error)
      if (sameOta) {
        confirmSameOta(formValues, body, expectedTotal, (error as Error).message, now)
        unlock()
        return
      }
      if (isReferenceTaken(error)) {
        form.setFields([{ name: 'paymentReference', errors: [(error as Error).message] }])
        form.scrollToField('paymentReference', { block: 'center', focus: true })
        unlock()
        return
      }
      // Giữ form để sửa. 409 có thể do giá đổi, hết phòng hoặc trùng mã giao dịch: tải lại báo giá mới biết là trường hợp nào.
      const newTotal =
        error instanceof ApiError && error.status === 409 && formValues.source !== 'ota' ? await changedTotal(body, expectedTotal, groupBody) : null
      if (newTotal === null) void message.error((error as Error).message)
      else confirmNewPrice(formValues, body, expectedTotal, newTotal, groupBody, now)
      if (now) void board.refetch()
      unlock()
    }
  }

  function unlock() {
    submitting.current = false
    setSending(false)
  }

  /** Mã OTA đã nhập: thường là nhập trùng, trừ khi khách đặt nhiều phòng trong một mã. */
  function confirmSameOta(formValues: FormValues, body: QuoteRequest, expectedTotal: number, text: string, now: boolean) {
    modal.confirm({
      title: 'Mã OTA này đã được nhập',
      width: 480,
      content: `${text} Chỉ tạo thêm khi khách đặt nhiều phòng trong cùng một mã, mỗi phòng một đơn.`,
      okText: 'Tạo thêm một phòng',
      cancelText: 'Xem lại',
      focusable: { autoFocusButton: 'cancel' },
      onOk: () => send(formValues, body, expectedTotal, null, true, now),
    })
  }

  /** Lần gửi trước đã tạo đơn nhưng trả lời không về tới, sau đó form bị sửa: mở đơn đó, không tự gửi lại. */
  function showCreated(text: string, code: string) {
    modal.confirm({
      title: `Đơn ${code} đã được tạo`,
      width: 480,
      content: text,
      okText: `Mở đơn ${code}`,
      cancelText: 'Đóng',
      onOk: () => {
        guard.release()
        navigate(`/dat-phong/${code}`)
      },
    })
  }

  /** Tổng mới nếu đơn vẫn đặt được và chỉ khác giá; null = lỗi khác. */
  async function changedTotal(body: QuoteRequest, oldTotal: number, groupBody: QuoteRequest[] | null): Promise<number | null> {
    try {
      if (groupBody) {
        const newTotal = await freshGroupTotal(queryClient, groupBody)
        return newTotal === oldTotal ? null : newTotal
      }
      const fresh = await queryClient.fetchQuery({ queryKey: keys.quote(body), queryFn: () => fetchQuote(body), staleTime: 0 })
      const bookable = fresh.availableUnits > 0 && fresh.fitsGuests && !fresh.promotionError
      return bookable && fresh.quote.total !== oldTotal ? fresh.quote.total : null
    } catch {
      return null
    }
  }

  /** Giá đổi trong lúc điền form: chỉ gửi lại khi lễ tân đồng ý tổng mới. */
  function confirmNewPrice(
    formValues: FormValues,
    body: QuoteRequest,
    oldTotal: number,
    newTotal: number,
    groupBody: QuoteRequest[] | null,
    now: boolean,
  ) {
    const paid = formValues.paymentStatus === 'paid'
    modal.confirm({
      title: 'Giá đã thay đổi',
      width: 480,
      content: (
        <div className="flex flex-col gap-3">
          <p className="m-0">Giá vừa được cập nhật trong lúc bạn điền thông tin. Đơn chưa được tạo.</p>
          <dl className="m-0 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 lining-nums tabular-nums">
            <dt>Tổng tiền trước đó</dt>
            <dd className="m-0 text-right">{formatVND(oldTotal)}</dd>
            <dt className="font-semibold text-ink">Tổng tiền mới</dt>
            <dd className="m-0 text-right font-semibold text-ink">{formatVND(newTotal)}</dd>
          </dl>
          {paid && (
            <Alert
              type="warning"
              showIcon
              title={`Đơn đang chọn “Đã thu đủ”: sổ sẽ ghi thu ${formatVND(newTotal)}.`}
              description={
                newTotal > oldTotal
                  ? `Thu thêm của khách ${formatVND(newTotal - oldTotal)} cho đủ số mới rồi mới bấm đồng ý.`
                  : `Trả lại khách ${formatVND(oldTotal - newTotal)} nếu đã thu theo số cũ rồi mới bấm đồng ý.`
              }
            />
          )}
        </div>
      ),
      okText: paid ? `Đã thu ${formatVND(newTotal)}, tạo đơn` : 'Tạo đơn với giá mới',
      cancelText: 'Xem lại',
      // Đang gõ Enter để gửi form thì Enter đó không được đồng ý luôn giá mới
      focusable: { autoFocusButton: 'cancel' },
      onOk: () => send(formValues, body, newTotal, groupBody, false, now),
    })
  }

  function submit(formValues: FormValues) {
    const now = checkInNow.current
    checkInNow.current = false
    const body = toQuoteRequest(formValues)
    const ota = formValues.source === 'ota' ? toOtaInput(formValues.ota) : undefined
    if (!body || total === undefined || !quoteReady || submitting.current || (now && nowBlocker !== null)) return
    if (formValues.paymentStatus === 'unpaid' || ota?.collected) {
      void send(formValues, body, total, group, false, now)
      return
    }
    // Có thu tiền = ghi một dòng vào sổ → xem lại số tiền trước khi tạo
    const partial = formValues.paymentStatus === 'deposit'
    const amount = partial ? (formValues.depositAmount ?? 0) : total
    const room = pickedUnit ? ` ${pickedUnit.unit.number}` : ''
    const method = formValues.collectMethod ?? 'cash'
    modal.confirm({
      title: now ? 'Tạo đơn, ghi thu và nhận phòng?' : 'Tạo đơn và ghi đã thu?',
      width: 480,
      icon: null,
      content: (
        <MoneyReview
          action={`${partial ? 'Khách đặt cọc' : 'Thu của khách'} · ${COUNTER_METHOD_LABELS[method]} · ${group ? `đoàn ${group.length} phòng` : 'đơn mới'}`}
          amount={amount}
          details={[
            { label: 'Khách', value: formValues.guest.fullName.trim() },
            ...(partial
              ? [
                  { label: 'Tổng đơn', value: formatVND(total) },
                  { label: 'Còn phải thu', value: formatVND(total - amount) },
                ]
              : []),
            ...(now ? [{ label: 'Nhận phòng', value: room ? `Phòng${room}` : 'Hệ thống tự xếp phòng trống' }] : []),
            ...referenceDetail(method, formValues.paymentReference, formValues.sharedReference),
            ...(group ? [{ label: 'Chia cho', value: `${group.length} đơn, mỗi đơn đúng tổng tiền phòng đó` }] : []),
          ]}
          note="Chỉ ghi khi đã cầm tiền hoặc thấy tiền về tài khoản."
        />
      ),
      okText: `${partial ? 'Ghi cọc' : 'Ghi thu'} ${formatVND(amount)} & ${now ? 'nhận phòng' : 'tạo đơn'}`,
      cancelText: 'Sửa lại',
      onOk: () => send(formValues, body, total, group, false, now),
    })
  }

  function fillGuest(guest: ReturningGuest) {
    const current = form.getFieldValue('guest') as GuestDetails
    form.setFieldsValue({
      guest: {
        ...current,
        title: guest.title ?? current.title,
        fullName: guest.fullName,
        email: guest.email ?? current.email,
        country: guest.country && COUNTRIES.includes(guest.country) ? guest.country : current.country,
      },
    })
    setDirty(true)
    void form.validateFields([['guest', 'fullName'], ['guest', 'email']]).catch(() => undefined)
  }

  return (
    <Form<FormValues>
      form={form}
      layout="vertical"
      requiredMark={false}
      disabled={sending}
      initialValues={{
        guest: { title: 'mr', country: 'Việt Nam', arrivalTime: 'Chưa xác định' },
        dates: [dayjs(prefill.checkIn), dayjs(prefill.checkOut)],
        roomId: rooms.some((item) => item.id === prefill.roomId) ? prefill.roomId : undefined,
        unitId: prefill.unitId ?? '',
        adults: 2,
        children: 0,
        ratePlanId: ratePlans[0]?.id,
        roomCount: 1,
        extraRooms: [],
        addons: [],
        paymentStatus: 'unpaid',
        collectMethod: 'cash',
        holdHours: HOLD_HOURS_DEFAULT,
        source: usualSource(prefill.checkIn),
      }}
      onValuesChange={(changed: Partial<FormValues>) => {
        setDirty(true)
        if (changed.dates?.[0] && !sourcePicked.current) form.setFieldValue('source', usualSource(changed.dates[0].format(DATE_FORMAT)))
        if (changed.roomId) form.setFieldValue('unitId', '')
      }}
      onFinish={submit}
      onFinishFailed={() => {
        checkInNow.current = false
      }}
      // `center`: ô lỗi không bị thanh trên cùng che
      scrollToFirstError={{ block: 'center', focus: true }}
      className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_380px]"
    >
      <div className="flex flex-col gap-4">
        <Card title="1. Nguồn đặt & khách">
          <Form.Item name="source" label="Khách đặt qua">
            <Radio.Group
              onChange={() => {
                sourcePicked.current = true
              }}
              optionType="button" buttonStyle="solid" options={SOURCES.map((value) => ({ value, label: SOURCE_LABELS[value] }))} />
          </Form.Item>
          {isOta && <OtaFields />}
          <GuestFields hint={<ReturningGuestHint phone={values?.guest?.phone} onPick={fillGuest} />} />
        </Card>

        <Card title="2. Lưu trú & phòng">
          <Form.Item
            name="dates"
            label="Nhận phòng — Trả phòng"
            extra={
              lateNight
                ? `Khách tới sau nửa đêm: trước ${NIGHT_ENDS_HOUR} giờ trưa chọn được ngày nhận phòng là hôm qua.`
                : undefined
            }
            rules={[
              { required: true, message: 'Vui lòng chọn ngày lưu trú' },
              {
                validator: (_, value: [Dayjs, Dayjs] | undefined) =>
                  value && value[1].isAfter(value[0], 'day')
                    ? Promise.resolve()
                    : Promise.reject(new Error('Ngày trả phòng phải sau ngày nhận phòng')),
              },
            ]}
          >
            <DatePicker.RangePicker
              format="DD/MM/YYYY"
              allowClear={false}
              disabledDate={(date, { from }) =>
                date.isBefore(dayjs().startOf('day').subtract(lateNight ? 1 : 0, 'day')) ||
                Boolean(from && homestay && Math.abs(date.startOf('day').diff(from.startOf('day'), 'day')) > homestay.maxNights)
              }
              className="w-full md:w-96"
            />
          </Form.Item>

          <div className="grid gap-x-4 md:grid-cols-2">
            <Form.Item name="adults" label="Người lớn" rules={[{ required: true, message: 'Nhập số người lớn' }]}>
              <InputNumber min={1} max={8} className="w-full" />
            </Form.Item>
            <Form.Item name="children" label="Trẻ em" extra={homestay && `Dưới ${homestay.childAgeLimit} tuổi`}>
              <InputNumber min={0} max={room?.maxChildren ?? 6} className="w-full" />
            </Form.Item>
          </div>

          <Form.Item name="roomId" label="Hạng phòng" rules={[{ required: true, message: 'Vui lòng chọn hạng phòng' }]}>
            <RoomTypePicker rooms={rooms} query={stayQuery} disabled={sending} />
          </Form.Item>

          <Form.Item
            name="ratePlanId"
            label="Gói giá"
            extra={isOta ? 'Chọn gói có điều kiện huỷ và bữa sáng giống đơn trên OTA. Giá tính theo số đã chốt với OTA.' : undefined}
            rules={[{ required: true, message: 'Vui lòng chọn gói giá' }]}
          >
            <Radio.Group className="flex flex-col gap-2">
              {ratePlans.map((plan) => (
                <Radio key={plan.id} value={plan.id}>
                  {plan.name} <span className="text-muted">— {plan.description}</span>
                </Radio>
              ))}
            </Radio.Group>
          </Form.Item>

          {!isOta && (
            <>
              <GroupRoomsFields
                rooms={rooms}
                ratePlans={ratePlans}
                seed={() => ({ ratePlanId: form.getFieldValue('ratePlanId') as string | undefined, adults: 2, children: 0, count: 1 })}
              />

              <Form.Item
                name="addons"
                label="Dịch vụ thêm"
                extra={group ? 'Tính một lần cho cả đoàn, ghi ở đơn của phòng đầu. Cần thêm cho phòng khác thì thêm ở đơn đó.' : undefined}
                rules={[
                  {
                    validator: (_, picks: AddonPick[] = []) =>
                      picks.length > ADDON_LINES_MAX
                        ? Promise.reject(new Error(`Mỗi đơn chọn tối đa ${ADDON_LINES_MAX} dịch vụ`))
                        : picks.every((item) => isAddonUnits(item.quantity))
                          ? Promise.resolve()
                          : Promise.reject(new Error(`Số lượng mỗi dịch vụ từ 1 đến ${ADDON_UNITS_MAX}`)),
                  },
                ]}
              >
                <AddonPicker addons={addons} />
              </Form.Item>

              <Form.Item
                name="promoCode"
                label="Mã ưu đãi"
                normalize={(value: string | undefined) => value?.toUpperCase()}
                validateStatus={promoError ? 'error' : undefined}
                help={promoError ?? (group && promoEntered ? 'Mã áp cho từng phòng, mỗi phòng tính một lượt dùng.' : undefined)}
                className="mb-0! md:max-w-xs"
              >
                <PromoCodeInput query={request} disabled={sending} />
              </Form.Item>
            </>
          )}
        </Card>

        <Card title="3. Thanh toán">
          <div className="grid gap-x-4 md:grid-cols-2">
            {otaCollected ? (
              <p className="mt-0 mb-4 text-sm text-body md:col-span-2">
                Khách đã trả cho OTA{otaTotal ? <span className="font-semibold text-ink lining-nums"> {formatVND(otaTotal)}</span> : null}. Sổ ghi “OTA thu hộ”, không tính vào tiền trong két.
              </p>
            ) : (
              <Form.Item
                name="paymentStatus"
                label="Tiền khách trả lúc này"
                extra={
                  values?.paymentStatus === 'unpaid'
                    ? group
                      ? 'Đơn nhiều phòng: khách đặt cọc thì tạo xong thu ở từng đơn.'
                      : undefined
                    : undefined
                }
              >
                <Radio.Group
                  optionType="button"
                  buttonStyle="solid"
                  options={[
                    { value: 'unpaid', label: 'Chưa thu' },
                    ...(can('reservation:confirm-payment') ? [{ value: 'deposit', label: 'Đặt cọc', disabled: group !== null }] : []),
                    { value: 'paid', label: 'Đã thu đủ' },
                  ]}
                />
              </Form.Item>
            )}
            {deposit && (
              <div className="rounded-[4px] bg-mist px-4 pt-4 pb-1 md:col-span-2">
                <Form.Item
                  name="depositAmount"
                  label="Số tiền cọc"
                  rules={total === undefined ? [{ required: true, message: 'Nhập số tiền cọc' }] : amountRules(total - 1, 'Tiền cọc phải nhỏ hơn tổng tiền, tối đa')}
                  extra={
                    total !== undefined && values?.depositAmount && values.depositAmount < total
                      ? `Còn phải thu ${formatVND(total - values.depositAmount)}.`
                      : undefined
                  }
                >
                  <MoneyInput />
                </Form.Item>
                <CounterMethodFields kind="payment" methodName="collectMethod" referenceName="paymentReference" />
              </div>
            )}
            {!otaCollected && values?.paymentStatus === 'paid' && (
              <div className="rounded-[4px] bg-mist px-4 pt-4 pb-1 md:col-span-2">
                <p className="mt-0 mb-3 text-sm text-body">
                  Đã thu <span className="font-semibold text-ink lining-nums tabular-nums">{total === undefined ? '—' : formatVND(total)}</span>{' '}
                  của khách bằng gì?
                </p>
                <CounterMethodFields kind="payment" methodName="collectMethod" referenceName="paymentReference" />
              </div>
            )}
            {needsHold && (
              <Form.Item
                name="holdHours"
                label="Giữ phòng chờ thanh toán"
                extra="Gói không hoàn huỷ phải trả trước. Hết hạn giữ mà chưa thu tiền hay đặt cọc, hệ thống tự huỷ đơn và nhả phòng."
              >
                <Select options={HOLD_HOURS.map((value) => ({ value, label: `${value} giờ` }))} />
              </Form.Item>
            )}
          </div>
          <Form.Item name="internalNote" label="Ghi chú nội bộ" className="mb-0!">
            <Input.TextArea rows={2} maxLength={1000} showCount placeholder="Khách không nhìn thấy ghi chú này" />
          </Form.Item>
        </Card>
      </div>

      <div>
        <Card title="Báo giá" className="xl:sticky xl:top-20">
          {!request ? (
            <p className="m-0 text-sm text-muted">{blocker}</p>
          ) : group ? (
            <GroupQuotePanel
              quote={groupQuote}
              blocker={blocker}
              rooms={rooms}
              ratePlans={ratePlans}
              roomCount={group.length}
              addonCount={request.addons.length}
            />
          ) : quote.isError ? (
            <QueryError error={quote.error} onRetry={() => quote.refetch()} />
          ) : !result ? (
            <Skeleton active paragraph={{ rows: 4 }} title={false} />
          ) : (
            <div className={quote.isFetching ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm text-muted">Phòng trống</span>
                <Tag color={result.availableUnits === 0 ? 'red' : result.availableUnits <= 1 ? 'orange' : 'green'}>
                  {result.availableUnits}/{result.totalUnits} phòng
                </Tag>
              </div>
              {blocker && <Alert type="warning" showIcon title={blocker} className="mb-3" />}
              {isOta ? (
                <OtaTotal total={otaTotal} catalogTotal={result.quote.total} commission={toOtaInput(values?.ota)?.commission} />
              ) : (
                <QuoteSummary quote={result.quote} />
              )}
              {!isOta && result.quote.nightly.length > 1 && (
                <details className="mt-3 text-sm">
                  <summary className="cursor-pointer text-gold-dark">Xem giá từng đêm</summary>
                  <NightlyPrices nights={result.quote.nightly} className="mt-1" />
                </details>
              )}
            </div>
          )}

          {depositBlocker && <Alert type="warning" showIcon title={depositBlocker} className="mt-4" />}
          {nowBlocker !== undefined && (
            <div className="mt-5 border-t border-line pt-4">
              {nowBlocker === null ? (
                <Form.Item name="unitId" label="Phòng nhận ngay"
                  validateStatus={unitGone ? 'error' : undefined}
                  help={unitGone ? 'Phòng này không còn trống. Chọn phòng khác hoặc để tự xếp.' : undefined}
                  className="mb-3!">
                  <Select
                    options={[
                      { value: '', label: 'Tự xếp, ưu tiên phòng đã dọn' },
                      ...units.free.map(({ unit }) => ({ value: unit.id, label: `Phòng ${unit.number} · ${HOUSEKEEPING_LABELS[unit.housekeeping]}` })),
                      // Phòng ở link mà không còn trống: vẫn hiện tên thay vì mã số
                      ...(unitGone ? [{ value: values?.unitId ?? '', label: `Phòng ${linkedUnit?.unit.number ?? 'đã chọn'}`, disabled: true }] : []),
                    ]}
                  />
                </Form.Item>
              ) : (
                <p className="mt-0 mb-3 text-sm text-body">{nowBlocker}</p>
              )}
              <Button
                type="primary"
                size="large"
                block
                loading={sending}
                disabled={sending || !request || !quoteReady || Boolean(blocker) || Boolean(depositBlocker) || nowBlocker !== null || unitGone}
                onClick={() => {
                  checkInNow.current = true
                  form.submit()
                }}
              >
                Tạo và nhận phòng ngay
              </Button>
            </div>
          )}
          {!arrivesNow && linkedUnit && linkedUnit.unit.roomId === values?.roomId && (
            <p className="mt-4 mb-0 text-sm text-body">Phòng {linkedUnit.unit.number} chưa giữ trước được: phòng cụ thể xếp lúc khách nhận phòng.</p>
          )}
          <Button
            type={nowBlocker === null ? 'default' : 'primary'}
            htmlType="submit"
            size="large"
            block
            className={nowBlocker === null ? 'mt-2' : 'mt-5'}
            loading={sending}
            disabled={sending || !request || !quoteReady || Boolean(blocker) || Boolean(depositBlocker)}
          >
            {group ? `Tạo đoàn ${group.length} phòng` : 'Tạo đặt phòng'}
          </Button>
          <Button block className="mt-2" onClick={() => navigate('/dat-phong')} disabled={sending}>
            Huỷ
          </Button>
        </Card>
      </div>
      {guard.modal}
    </Form>
  )
}

export default function ReservationCreatePage() {
  useDocumentTitle('Tạo đặt phòng')
  const rooms = useRooms()
  const ratePlans = useRatePlans()
  const addons = useAddons()
  const [params] = useSearchParams()
  const [prefill] = useState(() => readCreateParams(params))
  // Link chỉ có phòng vật lý: suy ra hạng từ sơ đồ phòng; không tải được sơ đồ thì bỏ qua
  const board = useRoomBoard()
  const waiting = prefill.unitId !== undefined && prefill.roomId === undefined && board.isPending
  const linkedRoomId = prefill.roomId ?? board.data?.units.find((u) => u.unit.id === prefill.unitId)?.unit.roomId

  const error = rooms.error ?? ratePlans.error ?? addons.error

  return (
    <>
      <PageHeader
        title="Tạo đặt phòng"
        subtitle="Cho khách gọi điện, vãng lai hoặc đặt qua OTA"
        backTo="/dat-phong"
        backLabel="Về danh sách đặt phòng"
      />
      {error ? (
        <QueryError error={error} onRetry={() => void Promise.all([rooms.refetch(), ratePlans.refetch(), addons.refetch()])} />
      ) : rooms.data && ratePlans.data && addons.data && !waiting ? (
        // Chỉ bán hạng phòng / gói giá / dịch vụ đang bật — máy chủ cũng từ chối mục đã tắt.
        <CreateForm
          rooms={rooms.data.filter((item) => item.active)}
          ratePlans={ratePlans.data.filter((item) => item.active)}
          addons={addons.data.filter((item) => item.active)}
          prefill={{ ...prefill, roomId: linkedRoomId }}
        />
      ) : (
        <Skeleton active paragraph={{ rows: 12 }} />
      )}
    </>
  )
}
