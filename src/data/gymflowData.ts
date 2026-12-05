export type ModalMode =
  | 'get-started'
  | 'login'
  | 'about'
  | 'contact'
  | 'privacy'
  | 'terms'
  | null;

export interface MemberRecord {
  id: string;
  name: string;
  phone: string;
  plan: 'Monthly' | 'Quarterly' | '6-Month' | 'Yearly';
  fee: number;
  paid: number;
  due: number;
  status: 'Active' | 'Expiring' | 'Overdue';
  joinedDate: string;
  expiryDate: string;
  trainer: string;
  lastCheckIn: string;
}

export interface MembershipPlan {
  id: string;
  name: string;
  duration: string;
  price: number;
  activeMembers: number;
  facilities: string[];
}

export interface PaymentRecord {
  id: string;
  receiptNo: string;
  memberName: string;
  plan: string;
  amount: number;
  method: 'Cash' | 'Bank Transfer' | 'JazzCash / EasyPaisa';
  date: string;
  status: 'Paid' | 'Partial' | 'Pending';
}

export interface AttendanceRecord {
  id: string;
  memberName: string;
  plan: string;
  checkInTime: string;
  trainer: string;
  sessionType: string;
}

export interface RevenuePoint {
  month: string;
  revenue: number;
  expenses: number;
  members: number;
}

export const HERO_REVENUE_SERIES_6M: RevenuePoint[] = [
  { month: 'Jul', revenue: 310000, expenses: 145000, members: 184 },
  { month: 'Aug', revenue: 338000, expenses: 152000, members: 198 },
  { month: 'Sep', revenue: 362000, expenses: 150000, members: 212 },
  { month: 'Oct', revenue: 385000, expenses: 158000, members: 224 },
  { month: 'Nov', revenue: 404000, expenses: 162000, members: 236 },
  { month: 'Dec', revenue: 425000, expenses: 164000, members: 248 },
];

export const HERO_REVENUE_SERIES_1Y: RevenuePoint[] = [
  { month: 'Jan', revenue: 215000, expenses: 128000, members: 132 },
  { month: 'Feb', revenue: 228000, expenses: 130000, members: 141 },
  { month: 'Mar', revenue: 246000, expenses: 135000, members: 150 },
  { month: 'Apr', revenue: 268000, expenses: 138000, members: 162 },
  { month: 'May', revenue: 284000, expenses: 142000, members: 171 },
  { month: 'Jun', revenue: 298000, expenses: 144000, members: 178 },
  ...HERO_REVENUE_SERIES_6M,
];

export const SAMPLE_MEMBERS: MemberRecord[] = [
  {
    id: 'GF-1042',
    name: 'Hamza Tariq',
    phone: '0301-4829104',
    plan: 'Yearly',
    fee: 48000,
    paid: 48000,
    due: 0,
    status: 'Active',
    joinedDate: '04 Dec 2026',
    expiryDate: '04 Dec 2027',
    trainer: 'Bilal Raza',
    lastCheckIn: 'Today, 06:45 AM',
  },
  {
    id: 'GF-1041',
    name: 'Ayesha Siddiqui',
    phone: '0322-9104821',
    plan: 'Quarterly',
    fee: 14500,
    paid: 14500,
    due: 0,
    status: 'Active',
    joinedDate: '03 Dec 2026',
    expiryDate: '03 Mar 2027',
    trainer: 'Sana Khan',
    lastCheckIn: 'Today, 07:15 AM',
  },
  {
    id: 'GF-1039',
    name: 'Usman Farooq',
    phone: '0333-5128490',
    plan: 'Monthly',
    fee: 5500,
    paid: 3000,
    due: 2500,
    status: 'Overdue',
    joinedDate: '02 Nov 2026',
    expiryDate: '02 Dec 2026',
    trainer: 'Bilal Raza',
    lastCheckIn: 'Yesterday, 06:10 PM',
  },
  {
    id: 'GF-1038',
    name: 'Zainab Mansoor',
    phone: '0300-7482019',
    plan: '6-Month',
    fee: 27000,
    paid: 27000,
    due: 0,
    status: 'Expiring',
    joinedDate: '08 Jun 2026',
    expiryDate: '08 Dec 2026',
    trainer: 'Sana Khan',
    lastCheckIn: 'Today, 08:05 AM',
  },
  {
    id: 'GF-1037',
    name: 'Saad Mahmood',
    phone: '0345-8192043',
    plan: 'Monthly',
    fee: 5500,
    paid: 0,
    due: 5500,
    status: 'Overdue',
    joinedDate: '01 Nov 2026',
    expiryDate: '01 Dec 2026',
    trainer: 'Kamran Ali',
    lastCheckIn: '03 Dec 2026',
  },
  {
    id: 'GF-1036',
    name: 'Danish Qureshi',
    phone: '0312-6391820',
    plan: 'Quarterly',
    fee: 14500,
    paid: 14500,
    due: 0,
    status: 'Expiring',
    joinedDate: '09 Sep 2026',
    expiryDate: '09 Dec 2026',
    trainer: 'Kamran Ali',
    lastCheckIn: 'Yesterday, 07:40 PM',
  },
  {
    id: 'GF-1035',
    name: 'Hira Nawaz',
    phone: '0321-4091283',
    plan: '6-Month',
    fee: 27000,
    paid: 20000,
    due: 7000,
    status: 'Active',
    joinedDate: '18 Nov 2026',
    expiryDate: '18 May 2027',
    trainer: 'Sana Khan',
    lastCheckIn: 'Today, 09:00 AM',
  },
];

export const MEMBERSHIP_PLANS: MembershipPlan[] = [
  {
    id: 'plan-monthly',
    name: 'Standard Monthly',
    duration: '1 Month',
    price: 5500,
    activeMembers: 84,
    facilities: ['Gym Floor & Free Weights', 'Cardio Zone', 'Locker Access'],
  },
  {
    id: 'plan-quarterly',
    name: 'Quarterly Transformation',
    duration: '3 Months',
    price: 14500,
    activeMembers: 58,
    facilities: ['All Floor Equipment', 'Body Composition Check', 'Starter Workout Plan'],
  },
  {
    id: 'plan-halfyear',
    name: 'Six-Month Performance',
    duration: '6 Months',
    price: 27000,
    activeMembers: 34,
    facilities: ['Full Access', 'Trainer Check-ins', 'Progress Tracking'],
  },
  {
    id: 'plan-yearly',
    name: 'Annual Pro Membership',
    duration: '12 Months',
    price: 48000,
    activeMembers: 20,
    facilities: ['Priority Access', 'Dedicated Coach Review', 'Nutrition & Workout Logs'],
  },
];

export const PAYMENT_RECORDS: PaymentRecord[] = [
  {
    id: 'pay-1',
    receiptNo: 'RCP-4821',
    memberName: 'Hamza Tariq',
    plan: 'Yearly',
    amount: 48000,
    method: 'Bank Transfer',
    date: '04 Dec 2026',
    status: 'Paid',
  },
  {
    id: 'pay-2',
    receiptNo: 'RCP-4820',
    memberName: 'Ayesha Siddiqui',
    plan: 'Quarterly',
    amount: 14500,
    method: 'JazzCash / EasyPaisa',
    date: '03 Dec 2026',
    status: 'Paid',
  },
  {
    id: 'pay-3',
    receiptNo: 'RCP-4819',
    memberName: 'Hira Nawaz',
    plan: '6-Month',
    amount: 20000,
    method: 'Cash',
    date: '02 Dec 2026',
    status: 'Partial',
  },
  {
    id: 'pay-4',
    receiptNo: 'RCP-4818',
    memberName: 'Usman Farooq',
    plan: 'Monthly',
    amount: 2500,
    method: 'Cash',
    date: 'Due 02 Dec',
    status: 'Pending',
  },
  {
    id: 'pay-5',
    receiptNo: 'RCP-4817',
    memberName: 'Saad Mahmood',
    plan: 'Monthly',
    amount: 5500,
    method: 'Bank Transfer',
    date: 'Due 01 Dec',
    status: 'Pending',
  },
];

export const ATTENDANCE_RECORDS: AttendanceRecord[] = [
  {
    id: 'att-1',
    memberName: 'Hira Nawaz',
    plan: '6-Month',
    checkInTime: '09:00 AM',
    trainer: 'Sana Khan',
    sessionType: 'Strength & Conditioning',
  },
  {
    id: 'att-2',
    memberName: 'Zainab Mansoor',
    plan: '6-Month',
    checkInTime: '08:05 AM',
    trainer: 'Sana Khan',
    sessionType: 'Functional Mobility',
  },
  {
    id: 'att-3',
    memberName: 'Ayesha Siddiqui',
    plan: 'Quarterly',
    checkInTime: '07:15 AM',
    trainer: 'Sana Khan',
    sessionType: 'Cardio & Core',
  },
  {
    id: 'att-4',
    memberName: 'Hamza Tariq',
    plan: 'Yearly',
    checkInTime: '06:45 AM',
    trainer: 'Bilal Raza',
    sessionType: 'Upper Body Hypertrophy',
  },
];

export const EXPIRING_ALERTS = [
  {
    id: 'exp-1',
    member: 'Zainab Mansoor',
    plan: '6-Month Plan',
    detail: 'Expires in 3 days',
    amount: 'Rs. 27,000',
    urgency: 'Expiring' as const,
  },
  {
    id: 'exp-2',
    member: 'Saad Mahmood',
    plan: 'Monthly Plan',
    detail: 'Overdue by 4 days',
    amount: 'Rs. 5,500',
    urgency: 'Overdue' as const,
  },
  {
    id: 'exp-3',
    member: 'Usman Farooq',
    plan: 'Monthly Plan',
    detail: 'Balance remaining',
    amount: 'Rs. 2,500',
    urgency: 'Overdue' as const,
  },
];

export const TRADITIONAL_PAIN_POINTS = [
  'Manual payment records.',
  'Forgotten membership renewals.',
  'Untracked outstanding dues.',
  'Paper-based attendance.',
  'Difficult revenue calculations.',
  'Disorganized member information.',
];

export const GYMFLOW_SOLUTIONS = [
  'Centralized member database.',
  'Automated renewal tracking.',
  'Clear pending dues overview.',
  'Easy attendance monitoring.',
  'Real-time business analytics.',
  'Organized member profiles.',
];

export const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Set Up Your Gym',
    description:
      'Add your gym information, create membership plans and configure your pricing.',
  },
  {
    step: '02',
    title: 'Add Your Members',
    description:
      'Register members, assign plans and record their payments.',
  },
  {
    step: '03',
    title: 'Manage Everything',
    description:
      "Track attendance, monitor dues, manage renewals and analyze your gym's performance.",
  },
];

export const PRICING_TIERS = [
  {
    id: 'starter',
    name: 'Starter',
    audience: 'For single-location independent gyms',
    badge: null,
    recommended: false,
    features: [
      'Member management',
      'Membership plans',
      'Basic payment tracking',
      'Attendance records',
      'Basic reports',
    ],
  },
  {
    id: 'professional',
    name: 'Professional',
    audience: 'For growing gyms & fitness studios',
    badge: 'Recommended',
    recommended: true,
    features: [
      'Everything in Starter',
      'Advanced dues management',
      'Automated renewal reminders',
      'Revenue and expense tracking',
      'Trainer management',
      'Advanced reports',
    ],
  },
  {
    id: 'business',
    name: 'Business',
    audience: 'For multi-branch fitness centers',
    badge: null,
    recommended: false,
    features: [
      'Everything in Professional',
      'Multiple branches',
      'Advanced analytics',
      'Staff access and permissions',
      'Priority support',
    ],
  },
];

export const FAQ_ITEMS = [
  {
    question: 'What is GymFlow?',
    answer:
      'GymFlow is an all-in-one gym management platform built for gym owners, fitness studios, and training centers. It brings member registration, membership plans, dues collection, attendance tracking, trainer management, and financial reporting into one centralized dashboard.',
  },
  {
    question: 'Is GymFlow suitable for small gyms?',
    answer:
      'Yes. GymFlow is designed to be simple enough for a single-room neighborhood gym or boutique fitness studio to set up in minutes, while giving you the structure to grow without outgrowing your tools.',
  },
  {
    question: 'Can I create my own membership plans?',
    answer:
      'Yes. You can create unlimited custom membership plans with your own pricing, durations (monthly, quarterly, six-month, yearly, or custom), included facilities, and access rules.',
  },
  {
    question: 'Can I track unpaid membership fees?',
    answer:
      'Yes. GymFlow tracks paid, partially paid, and unpaid memberships automatically. You can view total pending dues at a glance, check individual member balances, and send timely payment reminders.',
  },
  {
    question: 'Can I manage monthly and yearly memberships?',
    answer:
      'Yes. Whether your members pay month-to-month, quarterly, semi-annually, or annually, GymFlow tracks every subscription cycle, calculates expiration dates automatically, and alerts you ahead of renewals.',
  },
  {
    question: 'Can I track daily attendance?',
    answer:
      'Yes. You can log daily member check-ins, review individual attendance history, and see peak gym hours so you know how busy your facility is throughout the day.',
  },
  {
    question: 'Can I manage multiple gym branches?',
    answer:
      'Yes. With our Business tier, gym owners operating multiple locations can switch between branches, compare revenue and active memberships across sites, and assign branch-specific staff permissions.',
  },
  {
    question: "Is my gym's data secure?",
    answer:
      'Yes. GymFlow is engineered with strict access controls, role-based staff permissions, encrypted connections, and isolated workspace records so your member profiles and financial figures stay protected.',
  },
];

export function formatRs(amount: number): string {
  return `Rs. ${amount.toLocaleString('en-PK')}`;
}
