export type UserRole = 'ADMIN' | 'STAFF' | 'CUSTOMER';
export type FeedbackType = 'RATING' | 'COMPLAINT';

export interface UserDto {
  id: number;
  fullName: string;
  email?: string;
  phone: string;
  buildingBlock?: string;
  apartmentCode?: string;
  role: UserRole;
  isActive: boolean;
  createdAt?: string;
}

export interface AuthResponse {
  accessToken: string;
  user: UserDto;
}

export interface PricingRuleDto {
  id: number;
  ruleName: string;
  sizeTier: 'SMALL' | 'MEDIUM' | 'LARGE' | 'OVERSIZE';
  baseHandlingFee: number;
  dailyRate: number;
  lateFeePerDay: number;
  freeGraceHours: number;
  isActive: boolean;
}

export interface StorageLocationDto {
  id: number;
  locationCode: string;
  zoneName: string;
  floor: string;
  maxWeightKg: number;
  status: 'AVAILABLE' | 'OCCUPIED' | 'MAINTENANCE';
}

export interface TimeSlotDto {
  id: number;
  slotLabel: string;
  startTime: string;
  endTime: string;
  maxCapacity: number;
  isActive: boolean;
}

export interface TimeSlotAvailabilityDto {
  slotId: number;
  slotLabel: string;
  startTime: string;
  endTime: string;
  bookedCount: number;
  maxCapacity: number;
  remaining: number;
  isFull: boolean;
}

export interface FeeBreakdownDto {
  billedDays: number;
  overdueDays: number;
  baseFee: number;
  storageFee: number;
  lateFee: number;
  doorDeliveryFee: number;
  extraFee: number;
  codReimbursement: number;
  totalAmount: number;
}

export interface StorageItemDto {
  id: number;
  itemCode: string;
  itemName: string;
  quantity: number;
  weightKg?: number;
  conditionOnReceive?: string;
  pricingRuleId: number;
  ruleName: string;
  locationId?: number;
  locationCode?: string;
  zoneName?: string;
  floor?: string;
  snapshotBaseFee: number;
  snapshotDailyRate: number;
  snapshotLateFeeRate: number;
  snapshotGraceHours: number;
}

export interface AppointmentSummaryDto {
  id: number;
  orderId: number;
  orderCode: string;
  recipientName: string;
  recipientPhone: string;
  apartmentCode: string;
  appointmentType: 'DROP_OFF' | 'PICK_UP';
  appointmentDate: string;
  slotId: number;
  slotLabel: string;
  status: 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
  note?: string;
  orderStatus: string;
  locationCode?: string;
}

export interface InvoiceDto {
  id: number;
  invoiceCode: string;
  orderId: number;
  orderCode: string;
  billedDays: number;
  overdueDays: number;
  baseFee: number;
  storageFee: number;
  lateFee: number;
  doorDeliveryFee: number;
  extraFee: number;
  codReimbursement: number;
  totalAmount: number;
  paymentMethod?: 'CASH' | 'BANK_TRANSFER' | 'QR_CODE';
  paymentStatus: 'UNPAID' | 'PAID' | 'REFUNDED';
  paidAt?: string;
  createdAt: string;
}

export interface UrgentRequestViewDto {
  id: number;
  orderId: number;
  orderCode: string;
  apartmentCode: string;
  recipientName: string;
  requestedByName: string;
  requestedByRole: string;
  requestType: string;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  handledByAdminName?: string;
  adminNote?: string;
  handledAt?: string;
  createdAt: string;
}

export interface WarehouseMovementDto {
  id: number;
  orderId: number;
  orderCode: string;
  recipientName: string;
  apartmentCode: string;
  movementType: 'INBOUND' | 'OUTBOUND_COUNTER' | 'OUTBOUND_HOME_DELIVERY';
  handledByStaffId: number;
  handledByStaffName: string;
  locationCode?: string;
  trackingCode?: string;
  quantity: number;
  note?: string;
  createdAt: string;
}

export interface OrderStatusLogDto {
  id: number;
  orderId: number;
  orderCode: string;
  changedByName: string;
  fromStatus?: string;
  toStatus: string;
  reason?: string;
  createdAt: string;
}

export interface StorageOrderDto {
  id: number;
  orderCode: string;
  trackingCode?: string;
  carrierName?: string;
  customerId?: number;
  assignedStaffId?: number;
  assignedStaffName?: string;
  recipientPhone: string;
  recipientName?: string;
  apartmentCode: string;
  shipperPhone?: string;
  pickupPin: string;
  deliveryMode: 'COUNTER_PICKUP' | 'HOME_DELIVERY';
  deliveryAddress?: string;
  deliveryTimeWindow?: string;
  doorDeliveryFee: number;
  isCod: boolean;
  codAmount: number;
  codPaidByHub: boolean;
  status:
    | 'PENDING_DROP_OFF'
    | 'STORED'
    | 'PICKUP_SCHEDULED'
    | 'DELIVERY_REQUESTED'
    | 'OUT_FOR_DELIVERY'
    | 'RESCHEDULE_REQUESTED'
    | 'REJECTED_HIGH_COD'
    | 'COMPLETED'
    | 'OVERDUE'
    | 'CANCELLED';
  expectedPickupDate: string;
  actualCheckInAt?: string;
  actualCheckOutAt?: string;
  receivePhotoUrl?: string;
  customerNote?: string;
  staffNote?: string;
  createdAt: string;
  items: StorageItemDto[];
  estimatedFee: FeeBreakdownDto;
  appointments: AppointmentSummaryDto[];
  latestInvoice?: InvoiceDto;
  urgentRequests: UrgentRequestViewDto[];
  statusLogs?: OrderStatusLogDto[];
}

export interface StaffAssignedOrderBriefDto {
  orderId: number;
  orderCode: string;
  recipientName: string;
  apartmentCode: string;
  status: string;
  deliveryMode: string;
  expectedPickupDate: string;
  locationCode?: string;
}

export interface StaffWorkloadDto {
  staffId: number;
  fullName: string;
  email?: string;
  phone: string;
  isActive: boolean;
  activeAssignedCount: number;
  pendingDropOffCount: number;
  storedCount: number;
  homeDeliveryTasksCount: number;
  completedCount: number;
  inboundMovementsCount: number;
  outboundMovementsCount: number;
  assignedOrders: StaffAssignedOrderBriefDto[];
}

export interface StaffRankingDto {
  staffId: number;
  fullName: string;
  email?: string;
  phone: string;
  totalOrders: number;
  completedOrders: number;
  completionRate: number;
  averageRating: number;
  totalReviews: number;
  complaintCount: number;
  rankTier: 'S' | 'A' | 'B' | 'C' | string;
}

export interface StaffReviewDto {
  id: number;
  orderId: number;
  orderCode: string;
  customerId: number;
  customerName: string;
  customerPhone: string;
  staffId: number;
  staffName: string;
  rating: number;
  feedbackType: FeedbackType;
  comment: string;
  adminReply?: string;
  isResolved: boolean;
  createdAt: string;
}

export interface DailyRevenuePointDto {
  label: string;
  storageAndBaseFee: number;
  lateFee: number;
  doorDeliveryFee: number;
}

export interface ZoneOccupancyDto {
  zoneName: string;
  occupied: number;
  total: number;
  percentage: number;
}

export interface IncomeBreakdownDto {
  totalRevenue: number;
  baseFeeTotal: number;
  storageFeeTotal: number;
  lateFeeTotal: number;
  doorDeliveryFeeTotal: number;
  extraFeeTotal: number;
  codReimbursedTotal: number;
  totalPaidInvoices: number;
}

export interface DashboardSummaryDto {
  activeStoredOrders: number;
  newOrdersToday: number;
  todayAppointmentsTotal: number;
  todayDropOffCount: number;
  todayPickUpCount: number;
  homeDeliveryPendingCount: number;
  pendingUrgentRequestsCount: number;
  fullSlotsCount: number;
  todayRevenue: number;
  totalRevenue7Days: number;
  overdueOrdersCount: number;
  occupancyPercentage: number;
  incomeBreakdown: IncomeBreakdownDto;
  weeklyRevenueChart: DailyRevenuePointDto[];
  todayTimeSlots: TimeSlotAvailabilityDto[];
  zoneOccupancies: ZoneOccupancyDto[];
  recentActionableOrders: StorageOrderDto[];
}
