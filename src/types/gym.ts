export type MembershipStatus = 'Active' | 'Inactive' | 'Expired' | 'Pending';
export type PaymentStatus = 'Paid' | 'Partial' | 'Unpaid' | 'Overdue';
export type PaymentMethod = 'Cash' | 'Bank Transfer' | 'Card' | 'Other';
export type GymMemberStatus = 'active' | 'inactive' | 'archived';
export type MemberGender = 'female' | 'male' | 'other' | 'prefer_not_to_say';

export interface GymMember {
  id: string;
  member_code: string;
  full_name: string;
  email: string | null;
  phone: string;
  gender: MemberGender | null;
  date_of_birth: string | null;
  address: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  profile_image_url: string | null;
  notes: string | null;
  status: GymMemberStatus;
  joined_at: string;
  created_at: string;
  updated_at: string;
}

export interface GymMemberInput {
  full_name: string;
  phone: string;
  email?: string | null;
  gender?: MemberGender | null;
  date_of_birth?: string | null;
  address?: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
  notes?: string | null;
  status?: Exclude<GymMemberStatus, 'archived'>;
}

export interface GymMemberList {
  members: GymMember[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface GymMemberStats {
  total_members: number;
  active_members: number;
  inactive_members: number;
  archived_members: number;
  new_members_this_month: number;
}

export interface Member {
  id: string;
  name: string;
  phone: string;
  email: string;
  gender: string;
  dateOfBirth: string;
  address: string;
  emergencyContact: string;
  emergencyContactName?: string;
  notes?: string;
  planId: string;
  startDate: string;
  expiryDate: string;
  duration: string;
  totalFee: number;
  discount: number;
  initialPayment: number;
  paymentStatus: PaymentStatus;
  status: MembershipStatus;
}

export interface MembershipPlan {
  id: string;
  name: string;
  description: string;
  duration: string;
  price: number;
  registrationFee: number;
  facilities: string;
  restrictions: string;
  active: boolean;
}

export type MembershipPlanDurationUnit = 'days' | 'weeks' | 'months' | 'years';
export type MembershipPlanStatus = 'active' | 'inactive';

export interface ApiMembershipPlan {
  id: string;
  name: string;
  description: string | null;
  duration_value: number;
  duration_unit: MembershipPlanDurationUnit;
  duration_days: number;
  price: string;
  registration_fee: string;
  currency: string;
  included_features: string[];
  access_restrictions: string | null;
  status: MembershipPlanStatus;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
}

export interface ApiMembershipPlanInput {
  name: string;
  description: string | null;
  duration_value: number;
  duration_unit: MembershipPlanDurationUnit;
  price: string;
  registration_fee: string;
  included_features: string[];
  access_restrictions: string | null;
}

export interface ApiMembershipPlanList {
  plans: ApiMembershipPlan[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface ApiMembershipPlanStats {
  total_plans: number;
  active_plans: number;
  inactive_plans: number;
  archived_plans: number;
  most_recently_created_plan: ApiMembershipPlan | null;
}

export type ApiMembershipStatus = 'active' | 'expired' | 'paused' | 'cancelled';

export interface ApiMembership {
  id: string;
  gym_id: string;
  member_id: string;
  plan_id: string | null;
  plan_name_snapshot: string;
  duration_value_snapshot: number;
  duration_unit_snapshot: MembershipPlanDurationUnit;
  features_snapshot: string[];
  start_date: string;
  end_date: string;
  agreed_price: string;
  registration_fee: string;
  discount_amount: string;
  total_amount: string;
  currency_snapshot: string;
  status: ApiMembershipStatus;
  paused_at: string | null;
  pause_reason: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  member_full_name: string;
  member_phone: string;
  member_code: string;
}

export interface ApiMembershipList {
  memberships: ApiMembership[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface ApiMembershipStats {
  total_memberships: number;
  active_memberships: number;
  expiring_memberships: number;
  expired_memberships: number;
  paused_memberships: number;
  cancelled_memberships: number;
}

export interface ApiMembershipInput {
  member_id: string;
  plan_id: string;
  start_date?: string;
  agreed_price?: string;
  registration_fee?: string;
  discount_amount?: string;
  notes?: string | null;
}

export interface Payment {
  id: string;
  memberId: string;
  amount: number;
  paidAmount: number;
  method: PaymentMethod;
  date: string;
  status: PaymentStatus;
  history?: PaymentReceipt[];
}

export interface PaymentReceipt {
  id: string;
  amount: number;
  method: PaymentMethod;
  date: string;
}

export type ApiPaymentMethod = 'cash' | 'bank_transfer' | 'card' | 'online' | 'cheque' | 'other';
export type ApiPaymentType = 'membership_fee' | 'registration_fee' | 'renewal' | 'other';
export type ApiPaymentStatus = 'completed' | 'pending' | 'failed' | 'refunded' | 'partially_refunded';
export type ApiPaymentProgressStatus = 'unpaid' | 'partially_paid' | 'paid';

export interface ApiPayment {
  id: string;
  membership_id: string;
  member_id: string;
  payment_reference: string;
  amount: string;
  currency: string;
  payment_method: ApiPaymentMethod;
  payment_type: ApiPaymentType;
  status: ApiPaymentStatus;
  transaction_date: string;
  received_by: string;
  external_reference: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  member_full_name: string;
  member_phone: string;
  plan_name: string;
  refunded_amount: string;
  net_amount: string;
}

export interface ApiPaymentRefund {
  id: string;
  refund_reference: string;
  payment_id: string;
  amount: string;
  transaction_date: string;
  refunded_by: string;
  reason: string | null;
  created_at: string;
}

export interface ApiPaymentDetail extends ApiPayment {
  refunds: ApiPaymentRefund[];
}

export interface ApiPaymentList {
  payments: ApiPayment[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface ApiPaymentBalance {
  membership_id: string;
  member_id: string;
  member_full_name: string;
  member_phone: string;
  plan_name: string;
  currency: string;
  membership_status: ApiMembershipStatus;
  start_date: string;
  end_date: string;
  total_charge: string;
  completed_payments: string;
  refunds: string;
  outstanding_balance: string;
  payment_progress_percent: string;
  payment_status: ApiPaymentProgressStatus;
}

export interface ApiPaymentBalanceList {
  memberships: ApiPaymentBalance[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface ApiPaymentHistory {
  payments: ApiPayment[];
  memberships: ApiPaymentBalance[];
}

export interface ApiPaymentMethodSummary {
  payment_method: ApiPaymentMethod;
  gross_collected: string;
  refunded: string;
  net_collected: string;
}

export interface ApiPaymentSummary {
  currency: string;
  total_collected: string;
  today_collected: string;
  month_collected: string;
  total_outstanding: string;
  unpaid_memberships: number;
  partially_paid_memberships: number;
  overdue_memberships: number;
  daily_method_breakdown: ApiPaymentMethodSummary[];
}

export interface ApiDailyPaymentSummary {
  transaction_date: string;
  currency: string;
  gross_collected: string;
  refunds: string;
  net_collected: string;
  methods: ApiPaymentMethodSummary[];
}

export interface ApiMonthlyPaymentSummary {
  year: number;
  month: number;
  currency: string;
  gross_collected: string;
  refunds: string;
  net_collected: string;
  methods: ApiPaymentMethodSummary[];
}

export interface AttendanceRecord {
  id: string;
  memberId: string;
  date: string;
  checkIn: string;
  checkOut: string;
}

export type ApiAttendanceMethod = 'manual' | 'qr_code' | 'barcode' | 'other';
export type ApiAttendanceStatus = 'checked_in' | 'checked_out';

export interface ApiAttendanceRecord {
  id: string;
  gym_id: string;
  member_id: string;
  membership_id: string;
  member_full_name: string;
  member_phone: string;
  member_code: string;
  membership_name: string;
  membership_status: ApiMembershipStatus;
  membership_start_date: string;
  membership_end_date: string;
  check_in_at: string;
  check_out_at: string | null;
  check_in_method: ApiAttendanceMethod;
  check_out_method: ApiAttendanceMethod | null;
  status: ApiAttendanceStatus;
  notes: string | null;
  checked_in_by: string;
  checked_out_by: string | null;
  created_at: string;
  updated_at: string;
  gym_timezone: string;
}

export interface ApiAttendanceList {
  records: ApiAttendanceRecord[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface ApiAttendanceEligibility {
  member_id: string;
  member_full_name: string;
  member_phone: string;
  member_code: string;
  member_status: GymMemberStatus;
  eligible: boolean;
  reason: string | null;
  membership_id: string | null;
  membership_name: string | null;
  membership_status: ApiMembershipStatus | null;
  membership_start_date: string | null;
  membership_end_date: string | null;
  already_checked_in: boolean;
  gym_timezone: string;
}

export interface ApiAttendanceTrendPoint {
  date: string;
  check_ins: number;
  unique_members: number;
}

export interface ApiAttendancePeakHour {
  hour: number;
  check_ins: number;
}

export interface ApiAttendanceNoVisitMember {
  member_id: string;
  member_full_name: string;
  member_phone: string;
  member_code: string;
  last_check_in_at: string | null;
}

export interface ApiAttendanceStats {
  gym_timezone: string;
  no_attendance_days: number;
  today_total_check_ins: number;
  currently_checked_in: number;
  unique_members_present_today: number;
  average_daily_attendance: string;
  weekly_attendance_trend: ApiAttendanceTrendPoint[];
  monthly_attendance_trend: ApiAttendanceTrendPoint[];
  peak_attendance_hours: ApiAttendancePeakHour[];
  members_with_no_attendance: ApiAttendanceNoVisitMember[];
  members_with_no_attendance_total: number;
}

export interface ApiAttendancePeriodSummary {
  gym_timezone: string;
  period_start: string;
  period_end: string;
  total_check_ins: number;
  unique_members: number;
  daily_trend: ApiAttendanceTrendPoint[];
}

export interface ApiAttendanceMemberHistory {
  member_id: string;
  member_full_name: string;
  member_phone: string;
  member_code: string;
  attendance_percentage: string;
  eligible_membership_days: number;
  records: ApiAttendanceRecord[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  gym_timezone: string;
}

export interface StaffMember {
  id: string;
  name: string;
  role: string;
  phone: string;
  email: string;
  status: 'Active' | 'On leave' | 'Inactive';
  assignedMembers: number;
  salary: number;
}

export interface ApiStaffMember {
  id: string;
  gym_id: string;
  linked_user_id: string | null;
  staff_code: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string;
  gender: string | null;
  date_of_birth: string | null;
  address: string | null;
  profile_image_url: string | null;
  designation: string;
  department: string;
  employment_type: string;
  hire_date: string;
  employment_status: string;
  compensation_type: string;
  compensation_amount: string;
  notes: string | null;
  specializations: string[];
  availability: Record<string, unknown>;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApiStaffList {
  staff: ApiStaffMember[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface ApiAssignment {
  id: string;
  gym_id: string;
  trainer_id: string;
  member_id: string;
  start_date: string;
  end_date: string | null;
  status: 'active' | 'ended';
  notes: string | null;
  created_at: string;
  trainer_name: string;
  member_name: string;
  member_code: string;
}

export interface ApiExpense {
  id: string;
  gym_id: string;
  category: string;
  title: string;
  description: string | null;
  amount: string;
  currency: string;
  expense_date: string;
  payment_method: string;
  vendor_payee: string | null;
  reference_number: string | null;
  receipt_metadata: Record<string, unknown> | null;
  recurring: boolean;
  recurrence_frequency: string | null;
  notes: string | null;
  status: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
}

export interface ApiExpenseList {
  expenses: ApiExpense[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface ApiPayrollEntry {
  id: string;
  period_id: string;
  staff_id: string;
  employee_name: string;
  employee_code: string;
  designation: string;
  compensation_type: string;
  base_salary: string;
  allowances: string;
  bonuses: string;
  overtime: string;
  deductions: string;
  deduction_descriptions: string | null;
  gross_salary: string;
  net_salary: string;
  currency: string;
  payment_status: string;
  payment_reference: string | null;
  payment_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApiPayrollPeriod {
  id: string;
  start_date: string;
  end_date: string;
  payment_date: string | null;
  status: 'draft' | 'approved' | 'paid' | 'cancelled';
  created_by: string;
  created_at: string;
  updated_at: string;
  entries: ApiPayrollEntry[];
  gross_salary: string;
  net_salary: string;
}

export interface ApiPayrollList {
  periods: ApiPayrollPeriod[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface ApiNotification {
  id: string;
  recipient_user_id: string | null;
  notification_type: string;
  title: string;
  message: string;
  related_entity_type: string | null;
  related_entity_id: string | null;
  idempotency_key: string;
  read_at: string | null;
  created_at: string;
}

export interface ApiNotificationList {
  notifications: ApiNotification[];
  unread_count: number;
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface WorkoutPlan {
  id: string;
  name: string;
  memberId: string;
  coach: string;
  focus: string;
  exercises: string;
  progress: number;
}

export interface ApiExercise {
  id: string;
  gym_id: string | null;
  name: string;
  description: string | null;
  instructions: string | null;
  primary_muscle_group: string;
  secondary_muscle_groups: string[];
  equipment: string;
  exercise_category: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  exercise_type: string;
  video_url: string | null;
  image_url: string | null;
  media_metadata: Record<string, unknown> | null;
  safety_instructions: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
}

export interface ApiExerciseList {
  exercises: ApiExercise[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface ApiWorkoutExercise {
  id: string;
  exercise_id: string;
  exercise_order: number;
  sets: number | null;
  repetitions: number | null;
  weight_target: string | null;
  weight_unit: string | null;
  duration_seconds: number | null;
  distance: string | null;
  distance_unit: string | null;
  rest_seconds: number | null;
  target_rpe: string | null;
  notes: string | null;
}

export interface ApiWorkoutDay {
  id: string;
  gym_id: string;
  plan_id: string;
  week_number: number;
  day_of_week: string;
  title: string | null;
  is_rest_day: boolean;
  notes: string | null;
  exercises: ApiWorkoutExercise[];
}

export interface ApiWorkoutPlan {
  id: string;
  gym_id: string;
  member_id: string;
  trainer_id: string;
  member_name: string;
  trainer_name: string;
  plan_name: string;
  description: string | null;
  goal: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  duration_weeks: number;
  start_date: string;
  end_date: string;
  status: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
  schedule: ApiWorkoutDay[];
}

export interface ApiWorkoutPlanList {
  plans: ApiWorkoutPlan[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface ApiTrainingSession {
  id: string;
  gym_id: string;
  member_id: string;
  trainer_id: string;
  plan_id: string | null;
  member_name: string;
  trainer_name: string;
  session_title: string;
  description: string | null;
  scheduled_date: string;
  start_time: string;
  end_time: string;
  status: string;
  trainer_notes: string | null;
  member_feedback: string | null;
  cancellation_reason: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  exercise_logs: unknown[];
}

export interface ApiTrainingSessionList {
  sessions: ApiTrainingSession[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface ApiProgressRecord {
  id: string;
  gym_id: string;
  member_id: string;
  member_name: string;
  recorded_date: string;
  weight: string | null;
  height: string | null;
  bmi: string | null;
  body_fat_percentage: string | null;
  chest: string | null;
  waist: string | null;
  hip: string | null;
  arm: string | null;
  thigh: string | null;
  calf: string | null;
  weight_unit: string | null;
  measurement_unit: string | null;
  fitness_goal: string | null;
  notes: string | null;
  recorded_by: string;
  created_at: string;
}

export interface Expense {
  id: string;
  title: string;
  category: string;
  amount: number;
  date: string;
  notes: string;
}

export interface GymSettings {
  gymName: string;
  logoDataUrl?: string;
  phone: string;
  email: string;
  address: string;
  ownerName: string;
  ownerEmail: string;
  currency: string;
  currencySymbol: string;
  renewalReminder: boolean;
  paymentReminder: boolean;
  attendanceAlerts: boolean;
  staffCanManageMembers: boolean;
  staffCanRecordPayments: boolean;
}

export interface GymData {
  members: Member[];
  plans: MembershipPlan[];
  payments: Payment[];
  attendance: AttendanceRecord[];
  staff: StaffMember[];
  workouts: WorkoutPlan[];
  expenses: Expense[];
  settings: GymSettings;
}
