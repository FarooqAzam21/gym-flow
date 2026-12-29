import type { GymData } from '../types/gym';
import { toLocalDate } from '../utils/date';

const STORAGE_KEY = 'gymflow-dashboard-data-v1';

const dateOffset = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toLocalDate(date);
};

const currentMonthDate = (day: number) => {
  const date = new Date();
  date.setDate(Math.min(day, date.getDate()));
  return toLocalDate(date);
};

export const initialGymData: GymData = {
  plans: [
    { id: 'plan-monthly', name: 'Monthly Membership', description: 'Full gym access for one month.', duration: '1 month', price: 5000, registrationFee: 500, facilities: 'Gym floor, locker room, group classes', restrictions: 'No guest access', active: true },
    { id: 'plan-quarterly', name: 'Quarterly Membership', description: 'Three months of uninterrupted training.', duration: '3 months', price: 13500, registrationFee: 0, facilities: 'Gym floor, locker room, group classes', restrictions: 'No guest access', active: true },
    { id: 'plan-annual', name: 'Annual Membership', description: 'Best value for long-term members.', duration: '12 months', price: 48000, registrationFee: 0, facilities: 'All facilities, classes, one guest pass', restrictions: 'Guest pass subject to availability', active: true },
    { id: 'plan-student', name: 'Student Membership', description: 'Flexible training for verified students.', duration: '1 month', price: 3500, registrationFee: 500, facilities: 'Gym floor, locker room', restrictions: 'Valid student ID required', active: true },
    { id: 'plan-six-month', name: 'Six-Month Membership', description: 'A focused half-year training commitment.', duration: '6 months', price: 27000, registrationFee: 0, facilities: 'Gym floor, group classes', restrictions: 'No guest access', active: true },
  ],
  members: [
    { id: 'GF-1048', name: 'Ayesha Khan', phone: '+92 300 1234567', email: 'ayesha.khan@email.com', gender: 'Female', dateOfBirth: '1997-04-12', address: 'Gulberg, Lahore', emergencyContact: '+92 300 7654321', planId: 'plan-annual', startDate: dateOffset(-360), expiryDate: dateOffset(5), duration: '12 months', totalFee: 48000, discount: 0, initialPayment: 48000, paymentStatus: 'Paid', status: 'Active' },
    { id: 'GF-1047', name: 'Hamza Ali', phone: '+92 321 2345678', email: 'hamza.ali@email.com', gender: 'Male', dateOfBirth: '1994-09-20', address: 'DHA Phase 5, Lahore', emergencyContact: '+92 321 8765432', planId: 'plan-monthly', startDate: dateOffset(-25), expiryDate: dateOffset(5), duration: '1 month', totalFee: 5000, discount: 0, initialPayment: 3000, paymentStatus: 'Partial', status: 'Active' },
    { id: 'GF-1046', name: 'Zara Ahmed', phone: '+92 333 3456789', email: 'zara.ahmed@email.com', gender: 'Female', dateOfBirth: '2000-02-08', address: 'Model Town, Lahore', emergencyContact: '+92 333 9876543', planId: 'plan-quarterly', startDate: dateOffset(-85), expiryDate: dateOffset(2), duration: '3 months', totalFee: 13500, discount: 0, initialPayment: 13500, paymentStatus: 'Paid', status: 'Active' },
    { id: 'GF-1045', name: 'Usman Raza', phone: '+92 312 4567890', email: 'usman.raza@email.com', gender: 'Male', dateOfBirth: '1991-11-03', address: 'Johar Town, Lahore', emergencyContact: '+92 312 9876543', planId: 'plan-six-month', startDate: dateOffset(-180), expiryDate: dateOffset(8), duration: '6 months', totalFee: 27000, discount: 1000, initialPayment: 26000, paymentStatus: 'Paid', status: 'Active' },
    { id: 'GF-1044', name: 'Maham Fatima', phone: '+92 301 5678901', email: 'maham.f@email.com', gender: 'Female', dateOfBirth: '1998-06-18', address: 'Cantt, Lahore', emergencyContact: '+92 301 0987654', planId: 'plan-student', startDate: dateOffset(-15), expiryDate: dateOffset(15), duration: '1 month', totalFee: 3500, discount: 0, initialPayment: 0, paymentStatus: 'Overdue', status: 'Pending' },
    { id: 'GF-1043', name: 'Bilal Sheikh', phone: '+92 345 6789012', email: 'bilal.sheikh@email.com', gender: 'Male', dateOfBirth: '1989-12-01', address: 'Bahria Town, Lahore', emergencyContact: '+92 345 2109876', planId: 'plan-annual', startDate: dateOffset(-380), expiryDate: dateOffset(-12), duration: '12 months', totalFee: 48000, discount: 0, initialPayment: 48000, paymentStatus: 'Paid', status: 'Expired' },
    { id: 'GF-1042', name: 'Noor Malik', phone: '+92 322 7890123', email: 'noor.malik@email.com', gender: 'Female', dateOfBirth: '1996-07-14', address: 'Garden Town, Lahore', emergencyContact: '+92 322 3210987', planId: 'plan-quarterly', startDate: dateOffset(-50), expiryDate: dateOffset(40), duration: '3 months', totalFee: 13500, discount: 500, initialPayment: 13000, paymentStatus: 'Paid', status: 'Active' },
    { id: 'GF-1041', name: 'Daniyal Khan', phone: '+92 334 8901234', email: 'daniyal.k@email.com', gender: 'Male', dateOfBirth: '1995-03-26', address: 'Wapda Town, Lahore', emergencyContact: '+92 334 4321098', planId: 'plan-monthly', startDate: dateOffset(-10), expiryDate: dateOffset(20), duration: '1 month', totalFee: 5000, discount: 0, initialPayment: 5000, paymentStatus: 'Paid', status: 'Active' },
  ],
  payments: [
    { id: 'TXN-2819', memberId: 'GF-1048', amount: 48000, paidAmount: 48000, method: 'Bank Transfer', date: currentMonthDate(8), status: 'Paid' },
    { id: 'TXN-2818', memberId: 'GF-1047', amount: 5000, paidAmount: 3000, method: 'Cash', date: currentMonthDate(7), status: 'Partial' },
    { id: 'TXN-2817', memberId: 'GF-1046', amount: 13500, paidAmount: 13500, method: 'Card', date: currentMonthDate(6), status: 'Paid' },
    { id: 'TXN-2816', memberId: 'GF-1044', amount: 3500, paidAmount: 0, method: 'Other', date: dateOffset(-15), status: 'Overdue' },
    { id: 'TXN-2815', memberId: 'GF-1042', amount: 13000, paidAmount: 13000, method: 'Cash', date: currentMonthDate(3), status: 'Paid' },
    { id: 'TXN-2814', memberId: 'GF-1041', amount: 5000, paidAmount: 5000, method: 'Card', date: currentMonthDate(2), status: 'Paid' },
  ],
  attendance: [
    { id: 'AT-410', memberId: 'GF-1048', date: dateOffset(0), checkIn: '06:42 AM', checkOut: '' },
    { id: 'AT-409', memberId: 'GF-1047', date: dateOffset(0), checkIn: '07:15 AM', checkOut: '' },
    { id: 'AT-408', memberId: 'GF-1042', date: dateOffset(0), checkIn: '08:03 AM', checkOut: '09:18 AM' },
    { id: 'AT-407', memberId: 'GF-1046', date: dateOffset(-1), checkIn: '05:48 PM', checkOut: '07:20 PM' },
    { id: 'AT-406', memberId: 'GF-1041', date: dateOffset(-1), checkIn: '06:12 AM', checkOut: '07:35 AM' },
    { id: 'AT-405', memberId: 'GF-1045', date: dateOffset(-2), checkIn: '07:05 AM', checkOut: '08:40 AM' },
  ],
  staff: [
    { id: 'ST-01', name: 'Hassan Qureshi', role: 'Head Trainer', phone: '+92 300 9876543', email: 'hassan@ironhouse.pk', status: 'Active', assignedMembers: 28, salary: 95000 },
    { id: 'ST-02', name: 'Sara Javed', role: 'Personal Trainer', phone: '+92 321 8765432', email: 'sara@ironhouse.pk', status: 'Active', assignedMembers: 16, salary: 72000 },
    { id: 'ST-03', name: 'Omar Farooq', role: 'Receptionist', phone: '+92 333 7654321', email: 'omar@ironhouse.pk', status: 'Active', assignedMembers: 0, salary: 48000 },
    { id: 'ST-04', name: 'Fatima Noor', role: 'Fitness Coach', phone: '+92 312 6543210', email: 'fatima@ironhouse.pk', status: 'On leave', assignedMembers: 12, salary: 68000 },
  ],
  workouts: [
    { id: 'WK-01', name: 'Strength Foundation', memberId: 'GF-1048', coach: 'Hassan Qureshi', focus: 'Strength', exercises: 'Squat 4×8 · Bench press 4×8 · Row 3×12', progress: 72 },
    { id: 'WK-02', name: 'Balanced Conditioning', memberId: 'GF-1042', coach: 'Sara Javed', focus: 'Conditioning', exercises: 'Deadlift 3×8 · Cycling 20 min · Plank 3×45 sec', progress: 48 },
    { id: 'WK-03', name: 'Beginner Mobility', memberId: 'GF-1047', coach: 'Hassan Qureshi', focus: 'Mobility', exercises: 'Goblet squat 3×10 · Stretch flow 15 min', progress: 30 },
  ],
  expenses: [
    { id: 'EX-301', title: 'Monthly lease payment', category: 'Rent', amount: 150000, date: currentMonthDate(1), notes: 'Gym premises' },
    { id: 'EX-302', title: 'Electricity bill', category: 'Electricity', amount: 38600, date: currentMonthDate(3), notes: 'Main meter' },
    { id: 'EX-303', title: 'Treadmill servicing', category: 'Maintenance', amount: 12500, date: currentMonthDate(5), notes: 'Preventive maintenance' },
    { id: 'EX-304', title: 'Social media campaign', category: 'Marketing', amount: 18000, date: currentMonthDate(7), notes: 'Monthly campaign' },
  ],
  settings: {
    gymName: 'Iron House Fitness',
    phone: '+92 42 3578 9012',
    email: 'hello@ironhouse.pk',
    address: '24-B, Gulberg III, Lahore, Pakistan',
    ownerName: 'Admin Khan',
    ownerEmail: 'admin@ironhouse.pk',
    currency: 'PKR',
    currencySymbol: 'Rs.',
    renewalReminder: true,
    paymentReminder: true,
    attendanceAlerts: false,
    staffCanManageMembers: true,
    staffCanRecordPayments: false,
  },
};

export function loadGymData(): GymData {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? { ...initialGymData, ...JSON.parse(saved) as Partial<GymData> } : initialGymData;
  } catch (error) {
    console.error('Unable to load saved GymFlow data.', error);
    return initialGymData;
  }
}

export function saveGymData(data: GymData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (error) {
    console.error('Unable to save GymFlow data.', error);
  }
}
