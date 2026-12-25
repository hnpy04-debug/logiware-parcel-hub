import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, formatVnd, todayIsoDate } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';
import { PromoShowcase } from '../components/PromoShowcase';
import type { FeedbackType, StorageOrderDto, UserDto } from '../types';
import {
  CalendarClock,
  CheckCircle2,
  Clock,
  Home,
  MapPin,
  MessageSquareWarning,
  Package,
  PlusCircle,
  ReceiptText,
  Star,
  Truck,
  UserCheck,
  X,
} from 'lucide-react';

type ToastState = { type: 'success' | 'error'; msg: string } | null;

function getProgressStep(o: StorageOrderDto): number {
  switch (o.status) {
    case 'PENDING_DROP_OFF':
      return 1;
    case 'STORED':
    case 'OVERDUE':
      return 2;
    case 'PICKUP_SCHEDULED':
    case 'DELIVERY_REQUESTED':
    case 'RESCHEDULE_REQUESTED':
      return 3;
    case 'OUT_FOR_DELIVERY':
      return 4;
    case 'COMPLETED':
      return 5;
    default:
      return 1;
  }
}

export function CustomerPortal({ currentUser }: { currentUser: UserDto }) {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'parcels' | 'online' | 'reviews' | 'invoices'>('parcels');
  const [pickupOrder, setPickupOrder] = useState<StorageOrderDto | null>(null);
  const [homeDeliveryOrder, setHomeDeliveryOrder] = useState<StorageOrderDto | null>(null);
  const [trackingOrder, setTrackingOrder] = useState<StorageOrderDto | null>(null);
  const [reviewOrder, setReviewOrder] = useState<StorageOrderDto | null>(null);
  const [reviewForm, setReviewForm] = useState<{ rating: number; feedbackType: FeedbackType; comment: string }>({
    rating: 5,
    feedbackType: 'RATING',
    comment: '',
  });
  const [pickupDate, setPickupDate] = useState(todayIsoDate());
  const [selectedSlotId, setSelectedSlotId] = useState<number>(0);
  const [toast, setToast] = useState<ToastState>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitCooldown, setSubmitCooldown] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const defaultApt = [currentUser.buildingBlock, currentUser.apartmentCode].filter(Boolean).join(' - ') || 'Căn hộ của tôi';

  const [deliveryForm, setDeliveryForm] = useState({
    deliveryAddress: `Tòa ${defaultApt} (Giao tận cửa)`,
    deliveryTimeWindow: '17:30 - 19:00 hôm nay',
    isUrgent: false,
    urgentReason: '',
    note: '',
  });

  const notify = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ type, msg });
    setTimeout(() => setToast((cur) => (cur?.msg === msg ? null : cur)), 4500);
  };

  const ordersQ = useQuery({ queryKey: ['my-orders'], queryFn: api.getMyOrders });
  const myReviewsQ = useQuery({ queryKey: ['my-reviews'], queryFn: api.getMyReviews });
  const invoicesQ = useQuery({ queryKey: ['my-invoices'], queryFn: api.getMyInvoices, enabled: tab === 'invoices' });
  const rulesQ = useQuery({ queryKey: ['public-pricing'], queryFn: api.getPublicPricingRules });
  const slotsQ = useQuery({
    queryKey: ['slot-avail', pickupDate],
    queryFn: () => api.getSlotAvailability(pickupDate),
  });

  const [onlineForm, setOnlineForm] = useState({
    trackingCode: '',
    carrierName: 'SPX Express',
    itemName: '',
    pricingRuleId: 0,
    isCod: false,
    codAmount: 0,
    isUrgent: false,
    urgentReason: '',
    customerNote: 'Nhờ shipper đưa tới kho giữ giúp, chiều 17h30 mình nhận',
  });

  const createOnlineMut = useMutation({
    mutationFn: () => {
      const idemKey = typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      return api.createOnlineOrder({
        trackingCode: onlineForm.trackingCode.trim() || undefined,
        carrierName: onlineForm.carrierName,
        isCod: onlineForm.isCod,
        codAmount: onlineForm.isCod ? Number(onlineForm.codAmount) : 0,
        expectedPickupDate: todayIsoDate(),
        customerNote: onlineForm.customerNote.trim() || undefined,
        isUrgent: onlineForm.isUrgent,
        urgentReason: onlineForm.isUrgent ? onlineForm.urgentReason.trim() : undefined,
        items: [
          {
            pricingRuleId: onlineForm.pricingRuleId || rulesQ.data?.[0]?.id,
            itemName: onlineForm.itemName.trim(),
            quantity: 1,
          },
        ],
      }, idemKey);
    },
    onSuccess: (created) => {
      setFormError(null);
      setSubmitCooldown(true);
      setTimeout(() => setSubmitCooldown(false), 3000);
      qc.invalidateQueries({ queryKey: ['my-orders'] });
      setTab('parcels');
      setOnlineForm({ ...onlineForm, trackingCode: '', itemName: '', isUrgent: false, urgentReason: '' });
      notify(
        `Đã gửi đơn online ${created.orderCode}! Hệ thống tự động phân công NV ${created.assignedStaffName || 'kho'} phụ trách nhận hàng từ shipper.`
      );
    },
    onError: (e: Error) => {
      setFormError(e.message);
      notify(e.message, 'error');
    },
  });

  const handleCreateOnline = () => {
    setFormError(null);
    if (!onlineForm.itemName.trim()) {
      setFormError('Vui lòng nhập tên kiện hàng.');
      return;
    }
    if (onlineForm.trackingCode.trim() && !/^[a-zA-Z0-9\-_]{3,60}$/.test(onlineForm.trackingCode.trim())) {
      setFormError('Mã vận đơn chỉ gồm chữ, số, dấu - hoặc _ (từ 3 đến 60 ký tự).');
      return;
    }
    if (onlineForm.isCod) {
      const cod = Number(onlineForm.codAmount);
      if (!Number.isFinite(cod) || cod < 0 || cod > 50_000_000) {
        setFormError('Số tiền COD phải nằm trong khoảng 0 đến 50.000.000 đ.');
        return;
      }
    }
    if (onlineForm.isUrgent && !onlineForm.urgentReason.trim()) {
      setFormError('Vui lòng nhập lý do cần xử lý khẩn.');
      return;
    }
    if (submitCooldown || createOnlineMut.isPending) return;
    createOnlineMut.mutate();
  };

  const scheduleMut = useMutation({
    mutationFn: () => {
      if (!pickupOrder) throw new Error('Chưa chọn đơn');
      return api.schedulePickup(pickupOrder.id, {
        slotId: selectedSlotId,
        appointmentDate: pickupDate,
        note: 'Hẹn xuống kho lấy sau giờ tan làm',
      });
    },
    onSuccess: () => {
      setModalError(null);
      qc.invalidateQueries({ queryKey: ['my-orders'] });
      qc.invalidateQueries({ queryKey: ['slot-avail', pickupDate] });
      setPickupOrder(null);
      notify('Đã đặt khung giờ xuống kho lấy hàng thành công!');
    },
    onError: (e: Error) => {
      setModalError(e.message);
      notify(e.message, 'error');
    },
  });

  const homeDeliveryMut = useMutation({
    mutationFn: () => {
      if (!homeDeliveryOrder) throw new Error('Chưa chọn đơn');
      return api.requestHomeDelivery(homeDeliveryOrder.id, {
        deliveryAddress: deliveryForm.deliveryAddress,
        deliveryTimeWindow: deliveryForm.deliveryTimeWindow,
        isUrgent: deliveryForm.isUrgent,
        urgentReason: deliveryForm.isUrgent ? deliveryForm.urgentReason : undefined,
        note: deliveryForm.note || undefined,
      });
    },
    onSuccess: (updated) => {
      setModalError(null);
      qc.invalidateQueries({ queryKey: ['my-orders'] });
      setHomeDeliveryOrder(null);
      notify(
        `Đã gửi yêu cầu GIAO TẬN CỬA cho đơn ${updated.orderCode} (phí giao cửa ${formatVnd(updated.doorDeliveryFee)}). NV ${updated.assignedStaffName || 'kho'} sẽ mang lên phòng bạn!`
      );
    },
    onError: (e: Error) => {
      setModalError(e.message);
      notify(e.message, 'error');
    },
  });

  const submitReviewMut = useMutation({
    mutationFn: () => {
      if (!reviewOrder) throw new Error('Chưa chọn đơn');
      return api.createReview({
        orderId: reviewOrder.id,
        rating: reviewForm.rating,
        feedbackType: reviewForm.feedbackType,
        comment: reviewForm.comment.trim(),
      });
    },
    onSuccess: () => {
      setModalError(null);
      qc.invalidateQueries({ queryKey: ['my-reviews'] });
      setReviewOrder(null);
      notify(
        reviewForm.feedbackType === 'RATING'
          ? 'Cảm ơn bạn đã đánh giá nhân viên phụ trách!'
          : 'Đã gửi phản ánh lên Admin. Chúng tôi sẽ phản hồi sớm nhất!'
      );
    },
    onError: (e: Error) => {
      setModalError(e.message);
      notify(e.message, 'error');
    },
  });

  const openReviewModal = (order: StorageOrderDto, feedbackType: FeedbackType) => {
    setModalError(null);
    setReviewForm({
      rating: feedbackType === 'RATING' ? 5 : 2,
      feedbackType,
      comment: '',
    });
    setReviewOrder(order);
  };

  const reviewsByOrder = (orderId: number) =>
    (myReviewsQ.data ?? []).filter((r) => r.orderId === orderId);

  return (
    <div className="space-y-6">
      {toast && (
        <div
          className={`px-4 py-3 rounded-xl text-sm font-medium shadow flex justify-between items-center ${
            toast.type === 'error' ? 'bg-rose-600 text-white' : 'bg-emerald-700 text-white'
          }`}
        >
          <span>{toast.msg}</span>
          <button onClick={() => setToast(null)} className="underline text-xs ml-4">Đóng</button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Xin chào, {currentUser.fullName}</h1>
          <p className="text-sm text-slate-500">
            Theo dõi trạng thái đến kho (Tầng / Khu / Kệ), hành trình giao hàng &amp; đánh giá nhân viên phụ trách
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setTab('parcels')} className={`px-3.5 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 ${tab === 'parcels' ? 'bg-navy-900 text-white' : 'bg-white border text-slate-700'}`}>
            <Package className="w-4 h-4" /> Kiện Của Tôi
          </button>
          <button onClick={() => setTab('online')} className={`px-3.5 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 ${tab === 'online' ? 'bg-emerald-600 text-white' : 'bg-white border text-slate-700'}`}>
            <PlusCircle className="w-4 h-4" /> Gửi Online (Shipper Đưa Tới Kho)
          </button>
          <button onClick={() => setTab('reviews')} className={`px-3.5 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 ${tab === 'reviews' ? 'bg-amber-500 text-white' : 'bg-white border text-slate-700'}`}>
            <Star className="w-4 h-4" /> Đánh Giá &amp; Phản Ánh ({myReviewsQ.data?.length ?? 0})
          </button>
          <button onClick={() => setTab('invoices')} className={`px-3.5 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 ${tab === 'invoices' ? 'bg-navy-900 text-white' : 'bg-white border text-slate-700'}`}>
            <ReceiptText className="w-4 h-4" /> Hóa Đơn
          </button>
        </div>
      </div>

      {tab === 'parcels' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {ordersQ.data?.length === 0 && (
            <div className="md:col-span-2 bg-white rounded-2xl border p-8 text-center text-slate-500 text-sm">
              Bạn chưa có kiện hàng nào. Hãy bấm <strong>Gửi Online</strong> để khai báo đơn chờ shipper đưa tới kho!
            </div>
          )}
          {ordersQ.data?.map((o) => {
            const firstItem = o.items[0];
            const arrivedAtWarehouse = Boolean(o.actualCheckInAt) || o.status !== 'PENDING_DROP_OFF';
            const step = getProgressStep(o);
            const orderReviews = reviewsByOrder(o.id);
            const existingRating = orderReviews.find((r) => r.feedbackType === 'RATING');

            return (
              <div key={o.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-mono text-slate-500">{o.orderCode} • {o.carrierName || 'Tự gửi'}</div>
                      <h3 className="text-base font-bold text-slate-900 mt-0.5">{o.items.map((i) => i.itemName).join(', ')}</h3>
                    </div>
                    <StatusBadge status={o.status} />
                  </div>

                  {/* Thông tin đến kho + Tầng / Khu / Kệ + Nhân viên phụ trách */}
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                        <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                        {o.status === 'PENDING_DROP_OFF'
                          ? 'Hàng chưa đến kho (Đang chờ shipper giao)'
                          : o.status === 'REJECTED_HIGH_COD'
                          ? 'Đơn đã bị từ chối do COD ≥ 999.000đ'
                          : 'Đã đến kho lưu trữ'}
                      </span>
                      {o.actualCheckInAt && (
                        <span className="text-[11px] text-slate-500">
                          Nhập kho: {new Date(o.actualCheckInAt).toLocaleString('vi-VN')}
                        </span>
                      )}
                    </div>

                    {arrivedAtWarehouse && firstItem?.locationCode && (
                      <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-200">
                        <div className="bg-white rounded-lg p-2 border">
                          <div className="text-[10px] text-slate-400 uppercase">Tầng</div>
                          <div className="font-bold text-sky-900">{firstItem.floor || 'Tầng 1'}</div>
                        </div>
                        <div className="bg-white rounded-lg p-2 border">
                          <div className="text-[10px] text-slate-400 uppercase">Khu vực</div>
                          <div className="font-bold text-slate-800 truncate" title={firstItem.zoneName}>{firstItem.zoneName || 'Khu tiêu chuẩn'}</div>
                        </div>
                        <div className="bg-white rounded-lg p-2 border">
                          <div className="text-[10px] text-slate-400 uppercase">Mã kệ</div>
                          <div className="font-mono font-bold text-navy-900">{firstItem.locationCode}</div>
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-sky-800 inline-flex items-center gap-1.5 font-medium">
                        <UserCheck className="w-3.5 h-3.5" /> Nhân viên phụ trách: <strong>{o.assignedStaffName || 'Đang phân công'}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setTrackingOrder(o)}
                        className="text-navy-900 font-bold hover:underline inline-flex items-center gap-1"
                      >
                        <Clock className="w-3.5 h-3.5" /> Hành trình ({o.statusLogs?.length ?? 0})
                      </button>
                    </div>
                  </div>

                  {/* Thanh tiến trình giao hàng trực quan */}
                  {o.status !== 'CANCELLED' && o.status !== 'REJECTED_HIGH_COD' && (
                    <div className="px-1">
                      <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500 mb-1.5">
                        <span className={step >= 1 ? 'text-navy-900' : ''}>1. Chờ shipper</span>
                        <span className={step >= 2 ? 'text-emerald-700' : ''}>2. Đã đến kho</span>
                        <span className={step >= 3 ? 'text-sky-700' : ''}>3. Hẹn lấy / Giao</span>
                        <span className={step >= 4 ? 'text-indigo-700' : ''}>4. Đang giao</span>
                        <span className={step >= 5 ? 'text-emerald-700 font-bold' : ''}>5. Hoàn tất</span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${step === 5 ? 'bg-emerald-500' : 'bg-navy-800'}`}
                          style={{ width: `${(step / 5) * 100}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Cảnh báo hẹn giao lại hoặc từ chối COD */}
                  {o.status === 'RESCHEDULE_REQUESTED' && (
                    <div className="bg-orange-50 border border-orange-200 rounded-xl p-3 text-xs text-orange-900">
                      <strong>📅 Nhân viên hẹn giao lại ngày {o.expectedPickupDate}:</strong> {o.staffNote || 'Vui lòng liên hệ nhân viên phụ trách.'}
                    </div>
                  )}
                  {o.status === 'REJECTED_HIGH_COD' && (
                    <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-900">
                      <strong>🚫 Đơn COD quá lớn ({formatVnd(o.codAmount)}):</strong> {o.staffNote || 'Nhân viên đã từ chối nhận/giao đơn này.'}
                    </div>
                  )}

                  {o.status !== 'COMPLETED' && o.status !== 'CANCELLED' && o.status !== 'REJECTED_HIGH_COD' && (
                    <div className="bg-slate-900 text-white rounded-xl p-3.5 flex items-center justify-between">
                      <div>
                        <div className="text-[11px] uppercase tracking-wider text-slate-400">Mã PIN Xác Thực Nhận Hàng</div>
                        <div className="text-2xl font-mono font-bold tracking-[0.25em] text-amber-400 mt-0.5">{o.pickupPin}</div>
                      </div>
                      <div className="text-right text-xs">
                        <div className="text-slate-400">Vị trí kệ</div>
                        <div className="font-mono font-bold text-base">{firstItem?.locationCode || 'Chờ shipper'}</div>
                      </div>
                    </div>
                  )}

                  {o.deliveryMode === 'HOME_DELIVERY' && (
                    <div className="bg-purple-50 border border-purple-200 rounded-xl p-3 text-xs text-purple-900 flex items-start gap-2">
                      <Truck className="w-4 h-4 shrink-0 mt-0.5 text-purple-700" />
                      <div>
                        <strong>Giao tận cửa:</strong> {o.deliveryAddress} ({o.deliveryTimeWindow}) — Phí giao cửa: <strong>{formatVnd(o.doorDeliveryFee)}</strong>
                        {o.status === 'OUT_FOR_DELIVERY' && (
                          <div className="text-indigo-700 font-bold mt-0.5">🚀 Nhân viên {o.assignedStaffName} đang mang hàng lên căn hộ của bạn!</div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Thông báo hoàn tất đơn -> mời đánh giá nhân viên */}
                  {o.status === 'COMPLETED' && (
                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-900 space-y-2">
                      <div className="flex items-center gap-1.5 font-bold">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        Đơn hàng đã hoàn tất! {existingRating ? 'Cảm ơn bạn đã đánh giá.' : 'Bạn có thể đánh giá nhân viên phụ trách ngay.'}
                      </div>
                      {existingRating && (
                        <div className="bg-white rounded-lg p-2 border border-emerald-200 text-slate-700">
                          <span className="text-amber-500 font-bold">{'★'.repeat(existingRating.rating)}</span> — “{existingRating.comment}”
                          {existingRating.adminReply && (
                            <div className="text-emerald-800 mt-1"><strong>Admin phản hồi:</strong> {existingRating.adminReply}</div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-xl border">
                    <div>
                      <span className="text-slate-500">Tổng phí tạm tính:</span>
                      <div className="font-bold text-sm text-navy-900">{formatVnd(o.estimatedFee.totalAmount)}</div>
                    </div>
                    <div>
                      <span className="text-slate-500">Hạn lấy / giao dự kiến:</span>
                      <div className="font-semibold text-sm">{o.expectedPickupDate}</div>
                    </div>
                  </div>
                </div>

                {/* Nút thao tác theo trạng thái */}
                <div className="space-y-2">
                  {(o.status === 'STORED' || o.status === 'OVERDUE' || o.status === 'PICKUP_SCHEDULED') && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        onClick={() => {
                          setModalError(null);
                          setHomeDeliveryOrder(o);
                          setDeliveryForm({
                            deliveryAddress: `Tòa ${o.apartmentCode} (Giao tận cửa)`,
                            deliveryTimeWindow: '17:30 - 19:00 hôm nay',
                            isUrgent: false,
                            urgentReason: '',
                            note: '',
                          });
                        }}
                        className="bg-purple-600 hover:bg-purple-700 text-white py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 shadow-sm"
                      >
                        <Home className="w-4 h-4" /> Lấy Hàng Tại Nhà
                      </button>
                      <button
                        onClick={() => {
                          setModalError(null);
                          setPickupOrder(o);
                          const firstAvail = slotsQ.data?.find((s) => !s.isFull);
                          setSelectedSlotId(firstAvail?.slotId || 0);
                        }}
                        className="bg-navy-900 hover:bg-navy-800 text-white py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5"
                      >
                        <CalendarClock className="w-4 h-4" /> Hẹn Xuống Kho (17h)
                      </button>
                    </div>
                  )}

                  {o.assignedStaffId && (
                    <div className="grid grid-cols-2 gap-2">
                      {!existingRating && (
                        <button
                          onClick={() => openReviewModal(o, 'RATING')}
                          className={`py-2 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition ${
                            o.status === 'COMPLETED'
                              ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-sm'
                              : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200'
                          }`}
                        >
                          <Star className="w-3.5 h-3.5" /> Đánh Giá Nhân Viên
                        </button>
                      )}
                      <button
                        onClick={() => openReviewModal(o, 'COMPLAINT')}
                        className={`py-2 px-3 rounded-xl text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 inline-flex items-center justify-center gap-1.5 ${
                          existingRating ? 'col-span-2' : ''
                        }`}
                      >
                        <MessageSquareWarning className="w-3.5 h-3.5" /> Gửi Phản Ánh
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB GỬI ONLINE */}
      {tab === 'online' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">Gửi Hàng Online — Nhờ Shipper Đưa Tới Kho</h2>
            <p className="text-xs text-slate-500">
              Khai báo mã vận đơn trước khi shipper giao. Hệ thống tự động chia đều cho nhân viên kho tiếp nhận và chịu trách nhiệm kiện hàng của bạn.
            </p>
            <div className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Tên kiện hàng *</label>
                <input className="w-full border rounded-xl px-3 py-2" placeholder="VD: Hộp giày / Thực phẩm / Đồ gia dụng" value={onlineForm.itemName} onChange={(e) => setOnlineForm({ ...onlineForm, itemName: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Mã vận đơn</label>
                  <input className="w-full border rounded-xl px-3 py-2" placeholder="SPXVN..." value={onlineForm.trackingCode} onChange={(e) => setOnlineForm({ ...onlineForm, trackingCode: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Đơn vị vận chuyển</label>
                  <select className="w-full border rounded-xl px-3 py-2 bg-white" value={onlineForm.carrierName} onChange={(e) => setOnlineForm({ ...onlineForm, carrierName: e.target.value })}>
                    <option>SPX Express</option><option>GHN</option><option>GHTK</option><option>J&amp;T Express</option><option>GrabExpress</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Loại kích thước &amp; biểu phí</label>
                <select className="w-full border rounded-xl px-3 py-2 bg-white" value={onlineForm.pricingRuleId || rulesQ.data?.[0]?.id || 0} onChange={(e) => setOnlineForm({ ...onlineForm, pricingRuleId: Number(e.target.value) })}>
                  {rulesQ.data?.map((r) => (
                    <option key={r.id} value={r.id}>{r.ruleName} — Phí giữ trong ngày: {formatVnd(r.baseHandlingFee)}</option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2 font-medium">
                <input type="checkbox" checked={onlineForm.isCod} onChange={(e) => setOnlineForm({ ...onlineForm, isCod: e.target.checked })} />
                Nhờ trạm ứng hộ tiền thu hộ COD cho shipper
              </label>
              {onlineForm.isCod && (
                <div className="space-y-1">
                  <input type="number" className="w-full border rounded-xl px-3 py-2" placeholder="Số tiền COD (VNĐ)" value={onlineForm.codAmount} onChange={(e) => setOnlineForm({ ...onlineForm, codAmount: Number(e.target.value) })} />
                  {Number(onlineForm.codAmount) >= 999000 && (
                    <p className="text-xs text-amber-700">⚠ Lưu ý: Đơn có tiền COD từ 999.000 đ trở lên có thể bị nhân viên từ chối nếu vượt hạn mức ứng tiền mặt tại quầy.</p>
                  )}
                </div>
              )}
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 space-y-2">
                <label className="flex items-center gap-2 font-semibold text-amber-900">
                  <input type="checkbox" checked={onlineForm.isUrgent} onChange={(e) => setOnlineForm({ ...onlineForm, isUrgent: e.target.checked })} />
                  Gửi yêu cầu xử lý khẩn lên Admin (hàng đông lạnh / dễ vỡ đặc biệt)
                </label>
                {onlineForm.isUrgent && (
                  <input className="w-full border rounded-lg px-3 py-1.5 bg-white text-sm" placeholder="Nhập lý do cần xử lý khẩn..." value={onlineForm.urgentReason} onChange={(e) => setOnlineForm({ ...onlineForm, urgentReason: e.target.value })} />
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Ghi chú cho nhân viên kho</label>
                <textarea className="w-full border rounded-xl px-3 py-2" rows={2} value={onlineForm.customerNote} onChange={(e) => setOnlineForm({ ...onlineForm, customerNote: e.target.value })} />
              </div>
              {formError && (
                <div className="bg-rose-50 border border-rose-300 text-rose-700 px-3.5 py-2.5 rounded-xl text-sm font-medium">
                  {formError}
                </div>
              )}
              <button
                type="button"
                onClick={handleCreateOnline}
                disabled={createOnlineMut.isPending || submitCooldown}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl font-bold disabled:opacity-50 transition"
              >
                {createOnlineMut.isPending
                  ? 'Đang gửi...'
                  : submitCooldown
                    ? 'Vui lòng chờ 3 giây...'
                    : 'Gửi Đơn Online Cho Kho Tiếp Nhận'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <PromoShowcase />
          </div>
        </div>
      )}

      {/* TAB ĐÁNH GIÁ & PHẢN ÁNH CỦA TÔI */}
      {tab === 'reviews' && (
        <div className="space-y-3">
          {myReviewsQ.data?.length === 0 && (
            <div className="bg-white rounded-2xl border p-8 text-center text-sm text-slate-500">
              Bạn chưa gửi đánh giá hay phản ánh nào. Hãy bấm <strong>Đánh Giá Nhân Viên</strong> ngay trên thẻ đơn hàng của bạn!
            </div>
          )}
          {myReviewsQ.data?.map((rv) => (
            <div key={rv.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <StatusBadge status={rv.feedbackType} />
                  <span className="font-bold text-navy-900">{rv.orderCode}</span>
                  <span className="text-amber-500 font-bold text-sm">{'★'.repeat(rv.rating)}{'☆'.repeat(5 - rv.rating)}</span>
                </div>
                <span className="text-xs text-slate-400">{new Date(rv.createdAt).toLocaleString('vi-VN')}</span>
              </div>
              <div className="text-xs text-slate-500">Nhân viên phụ trách: <strong className="text-sky-800">{rv.staffName}</strong></div>
              <div className="bg-slate-50 border rounded-xl p-3 text-sm text-slate-800">“{rv.comment}”</div>
              {rv.adminReply ? (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-900">
                  <strong>Phản hồi từ Quản trị viên:</strong> {rv.adminReply}
                </div>
              ) : (
                <div className="text-xs text-slate-400 italic">Đang chờ Quản trị viên ghi nhận phản hồi.</div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'invoices' && (
        <div className="bg-white rounded-2xl border border-slate-200 max-h-[calc(100vh-240px)] min-h-[300px] overflow-auto shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b text-left text-xs uppercase text-slate-500 sticky top-0 z-10">
              <tr><th className="p-3">Mã HĐ</th><th className="p-3">Mã đơn</th><th className="p-3">Giữ hộ</th><th className="p-3">Lưu/Phạt</th><th className="p-3">Giao tận cửa</th><th className="p-3">Hoàn COD</th><th className="p-3">Tổng cộng</th></tr>
            </thead>
            <tbody className="divide-y">
              {invoicesQ.data?.length === 0 && (
                <tr><td colSpan={7} className="p-6 text-center text-slate-500">Chưa có hóa đơn nào.</td></tr>
              )}
              {invoicesQ.data?.map((inv) => (
                <tr key={inv.id}>
                  <td className="p-3 font-mono font-semibold">{inv.invoiceCode}</td>
                  <td className="p-3">{inv.orderCode}</td>
                  <td className="p-3">{formatVnd(inv.baseFee)}</td>
                  <td className="p-3">{formatVnd(inv.storageFee + inv.lateFee)}</td>
                  <td className="p-3 text-purple-700">{formatVnd(inv.doorDeliveryFee)}</td>
                  <td className="p-3">{formatVnd(inv.codReimbursement)}</td>
                  <td className="p-3 font-bold text-navy-900">{formatVnd(inv.totalAmount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* MODAL HÀNH TRÌNH CHI TIẾT ĐƠN HÀNG */}
      {trackingOrder && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 max-h-[85vh] overflow-y-auto shadow-xl">
            <div className="flex items-start justify-between border-b pb-3">
              <div>
                <div className="text-xs font-mono text-slate-500">{trackingOrder.orderCode}</div>
                <h2 className="text-lg font-bold text-slate-900">Hành Trình Đơn Hàng &amp; Vị Trí Kho</h2>
              </div>
              <button onClick={() => setTrackingOrder(null)} className="text-slate-400 hover:text-slate-700"><X className="w-5 h-5" /></button>
            </div>

            <div className="bg-slate-50 border rounded-xl p-3.5 text-xs space-y-1">
              <div>Nhân viên phụ trách: <strong className="text-sky-900">{trackingOrder.assignedStaffName || 'Đang phân công'}</strong></div>
              <div>
                Vị trí lưu kho: <strong>{trackingOrder.items[0]?.floor || 'Chưa xếp'}</strong> • <strong>{trackingOrder.items[0]?.zoneName || '—'}</strong> • Kệ <strong className="font-mono">{trackingOrder.items[0]?.locationCode || '—'}</strong>
              </div>
              {trackingOrder.deliveryMode === 'HOME_DELIVERY' && (
                <div>Giao tận cửa tới: <strong>{trackingOrder.deliveryAddress}</strong> ({trackingOrder.deliveryTimeWindow})</div>
              )}
            </div>

            <div className="space-y-3">
              {(!trackingOrder.statusLogs || trackingOrder.statusLogs.length === 0) ? (
                <div className="text-sm text-slate-500 text-center py-4">Chưa có mốc hành trình nào.</div>
              ) : (
                trackingOrder.statusLogs.map((log, idx) => (
                  <div key={log.id} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <span className={`w-3 h-3 rounded-full mt-1 ${idx === 0 ? 'bg-emerald-500 ring-4 ring-emerald-100' : 'bg-slate-300'}`} />
                      {idx < (trackingOrder.statusLogs?.length ?? 0) - 1 && <span className="w-0.5 flex-1 bg-slate-200 my-1" />}
                    </div>
                    <div className="pb-3 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <StatusBadge status={log.toStatus} />
                        <span className="text-[11px] text-slate-400">{new Date(log.createdAt).toLocaleString('vi-VN')}</span>
                      </div>
                      <div className="text-xs text-slate-700 mt-1">{log.reason}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">Cập nhật bởi: {log.changedByName}</div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="flex justify-end">
              <button onClick={() => setTrackingOrder(null)} className="bg-navy-900 text-white px-5 py-2 rounded-lg text-sm font-semibold">Đóng</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ĐÁNH GIÁ / PHẢN ÁNH NHÂN VIÊN PHỤ TRÁCH */}
      {reviewOrder && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-lg font-bold text-slate-900">
                {reviewForm.feedbackType === 'RATING' ? 'Đánh Giá Nhân Viên Phụ Trách' : 'Gửi Phản Ánh / Khiếu Nại'}
              </h2>
              <button onClick={() => setReviewOrder(null)} className="text-slate-400 hover:text-slate-700"><X className="w-5 h-5" /></button>
            </div>

            <div className="text-xs bg-slate-50 border rounded-xl p-3 space-y-1">
              <div>Đơn hàng: <strong className="text-navy-900">{reviewOrder.orderCode}</strong></div>
              <div>Nhân viên phụ trách: <strong className="text-sky-800">{reviewOrder.assignedStaffName}</strong></div>
            </div>

            <div className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Mức độ hài lòng (1 - 5 sao)</label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewForm({ ...reviewForm, rating: star })}
                      className={`px-3 py-1.5 rounded-lg border font-bold text-sm transition ${
                        reviewForm.rating >= star
                          ? 'bg-amber-400 border-amber-500 text-navy-900'
                          : 'bg-slate-50 border-slate-200 text-slate-400'
                      }`}
                    >
                      {star} ★
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {reviewForm.feedbackType === 'RATING' ? 'Nhận xét về thái độ & tốc độ phục vụ *' : 'Nội dung phản ánh / khiếu nại *'}
                </label>
                <textarea
                  rows={3}
                  className="w-full border rounded-xl p-3 text-sm"
                  placeholder={
                    reviewForm.feedbackType === 'RATING'
                      ? 'VD: Nhân viên giao rất nhanh, thân thiện, giữ hàng cẩn thận...'
                      : 'VD: Giao trễ so với khung giờ hẹn, thái độ chưa tốt...'
                  }
                  value={reviewForm.comment}
                  onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
                />
              </div>
            </div>

            {modalError && (
              <div className="bg-rose-50 border border-rose-300 text-rose-700 px-3 py-2 rounded-xl text-xs font-medium">
                {modalError}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button onClick={() => setReviewOrder(null)} className="px-4 py-2 rounded-lg border text-sm">Hủy</button>
              <button
                onClick={() => submitReviewMut.mutate()}
                disabled={!reviewForm.comment.trim() || submitReviewMut.isPending}
                className={`px-5 py-2 rounded-lg text-sm font-bold text-white disabled:opacity-50 ${
                  reviewForm.feedbackType === 'RATING' ? 'bg-amber-500 hover:bg-amber-600' : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {submitReviewMut.isPending ? 'Đang gửi...' : 'Gửi Ngay'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL LẤY HÀNG TẠI NHÀ */}
      {homeDeliveryOrder && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Home className="w-5 h-5 text-purple-600" /> Lấy Hàng Tại Nhà — {homeDeliveryOrder.orderCode}
            </h2>
            <p className="text-xs text-slate-500">
              Nhân viên kho sẽ mang kiện hàng lên giao tận cửa căn hộ của bạn (phụ phí giao tận cửa: <strong>10.000 đ</strong>).
            </p>
            <div className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Địa chỉ giao tận cửa *</label>
                <input className="w-full border rounded-xl px-3 py-2" value={deliveryForm.deliveryAddress} onChange={(e) => setDeliveryForm({ ...deliveryForm, deliveryAddress: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Khung giờ muốn nhận tại nhà</label>
                <select className="w-full border rounded-xl px-3 py-2 bg-white" value={deliveryForm.deliveryTimeWindow} onChange={(e) => setDeliveryForm({ ...deliveryForm, deliveryTimeWindow: e.target.value })}>
                  <option>Giao ngay trong 30 phút</option>
                  <option>17:30 - 18:30 hôm nay</option>
                  <option>18:30 - 19:30 hôm nay</option>
                  <option>19:30 - 20:30 hôm nay</option>
                </select>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 space-y-2">
                <label className="flex items-center gap-2 font-semibold text-amber-900 text-xs">
                  <input type="checkbox" checked={deliveryForm.isUrgent} onChange={(e) => setDeliveryForm({ ...deliveryForm, isUrgent: e.target.checked })} />
                  Yêu cầu xử lý khẩn (gửi Admin duyệt ưu tiên giao ngay)
                </label>
                {deliveryForm.isUrgent && (
                  <input className="w-full border rounded-lg px-3 py-1.5 bg-white text-xs" placeholder="Lý do cần giao khẩn..." value={deliveryForm.urgentReason} onChange={(e) => setDeliveryForm({ ...deliveryForm, urgentReason: e.target.value })} />
                )}
              </div>
            </div>
            {modalError && (
              <div className="bg-rose-50 border border-rose-300 text-rose-700 px-3 py-2 rounded-xl text-xs font-medium">
                {modalError}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button onClick={() => setHomeDeliveryOrder(null)} className="px-4 py-2 rounded-lg border text-sm">Hủy</button>
              <button
                onClick={() => homeDeliveryMut.mutate()}
                disabled={!deliveryForm.deliveryAddress.trim() || homeDeliveryMut.isPending}
                className="bg-purple-600 hover:bg-purple-700 text-white px-5 py-2 rounded-lg text-sm font-bold"
              >
                {homeDeliveryMut.isPending ? 'Đang gửi...' : 'Xác Nhận Giao Tận Cửa'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ĐẶT KHUNG GIỜ XUỐNG KHO LẤY */}
      {pickupOrder && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">Hẹn Xuống Kho Lấy — {pickupOrder.orderCode}</h2>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Ngày đến lấy</label>
              <input type="date" className="w-full border rounded-lg px-3 py-2 text-sm" value={pickupDate} onChange={(e) => setPickupDate(e.target.value)} />
            </div>
            <div className="space-y-2">
              {slotsQ.data?.map((s) => (
                <button
                  key={s.slotId}
                  disabled={s.isFull}
                  onClick={() => setSelectedSlotId(s.slotId)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-sm flex items-center justify-between ${
                    selectedSlotId === s.slotId ? 'border-navy-900 bg-blue-50 font-semibold' : 'border-slate-200 hover:bg-slate-50'
                  } ${s.isFull ? 'opacity-50 cursor-not-allowed bg-slate-100' : ''}`}
                >
                  <span>{s.slotLabel}</span>
                  <span className={`text-xs font-semibold ${s.isFull ? 'text-rose-600' : 'text-emerald-700'}`}>
                    {s.isFull ? 'ĐẦY CHỖ' : `Còn ${s.remaining}/${s.maxCapacity}`}
                  </span>
                </button>
              ))}
            </div>
            {modalError && (
              <div className="bg-rose-50 border border-rose-300 text-rose-700 px-3 py-2 rounded-xl text-xs font-medium">
                {modalError}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button onClick={() => setPickupOrder(null)} className="px-4 py-2 rounded-lg border text-sm">Hủy</button>
              <button onClick={() => scheduleMut.mutate()} disabled={!selectedSlotId || scheduleMut.isPending} className="bg-navy-900 text-white px-5 py-2 rounded-lg text-sm font-semibold">
                Xác Nhận Khung Giờ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
