import type { GymData } from '../types/gym';

export const emptyGymData: GymData = {
  members: [],
  plans: [],
  payments: [],
  attendance: [],
  staff: [],
  workouts: [],
  expenses: [],
  settings: {
    gymName: '',
    phone: '',
    email: '',
    address: '',
    ownerName: '',
    ownerEmail: '',
    currency: 'PKR',
    currencySymbol: 'Rs.',
    renewalReminder: false,
    paymentReminder: false,
    attendanceAlerts: false,
    staffCanManageMembers: false,
    staffCanRecordPayments: false,
  },
};
