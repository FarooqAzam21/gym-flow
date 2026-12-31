export type ModalMode =
  | 'get-started'
  | 'login'
  | 'about'
  | 'contact'
  | 'privacy'
  | 'terms'
  | null;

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
  'Membership and payment records.',
  'Outstanding dues overview.',
  'Attendance check-in history.',
  'Operational reports from stored records.',
  'Organized member information.',
];

export const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Set Up Your Gym',
    description: 'Create your gym workspace and add membership plans.',
  },
  {
    step: '02',
    title: 'Add Your Members',
    description: 'Register members, assign memberships and record payments.',
  },
  {
    step: '03',
    title: 'Manage Everything',
    description: 'Track attendance, review dues and view reports from your records.',
  },
];

export const FAQ_ITEMS = [
  {
    question: 'What is GymFlow?',
    answer: 'GymFlow is a gym operations workspace for member profiles, membership plans and assignments, payment records, attendance, training, staff operations and reports.',
  },
  {
    question: 'How do I start?',
    answer: 'Create a workspace with your gym and owner details. It opens empty so you can enter your own records.',
  },
  {
    question: 'Can I create my own membership plans?',
    answer: 'Yes. Workspace staff can create plans with their own duration, price, registration fee and included features.',
  },
  {
    question: 'Can I track payments and dues?',
    answer: 'Yes. Record payments and refunds and review outstanding membership balances in the workspace.',
  },
  {
    question: 'Can I track attendance?',
    answer: 'Yes. Authorized workspace users can check eligible members in and out and review attendance history.',
  },
  {
    question: 'Does GymFlow charge a subscription?',
    answer: 'Subscription checkout and billing are not configured in this MVP.',
  },
];
