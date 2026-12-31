import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { emptyGymData } from '../data/emptyGymData';
import { authService } from '../services/authService';
import type { GymData } from '../types/gym';

interface GymDataContextValue {
  data: GymData;
  updateData: (update: (current: GymData) => GymData) => void;
}

const GymDataContext = createContext<GymDataContextValue | null>(null);

export function GymDataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<GymData>(emptyGymData);

  useEffect(() => {
    let active = true;
    localStorage.removeItem('gymflow-dashboard-data-v1');
    void authService.me().then((user) => {
      if (!active) return;
      const symbols: Record<string, string> = { PKR: 'Rs.', USD: '$', GBP: '£', EUR: '€', AED: 'د.إ' };
      setData((current) => ({
        ...current,
        settings: {
          ...current.settings,
          gymName: user.gym.name,
          phone: user.gym.phone,
          email: user.gym.email,
          address: user.gym.address ?? '',
          ownerName: user.full_name,
          ownerEmail: user.email,
          currency: user.gym.currency,
          currencySymbol: symbols[user.gym.currency] ?? user.gym.currency,
        },
      }));
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  const value = useMemo(() => ({
    data,
    updateData: (update: (current: GymData) => GymData) => setData(update),
  }), [data]);

  return <GymDataContext.Provider value={value}>{children}</GymDataContext.Provider>;
}

export function useGymData() {
  const context = useContext(GymDataContext);
  if (!context) throw new Error('useGymData must be used inside GymDataProvider.');
  return context;
}

export function useFormatCurrency() {
  const { data } = useGymData();
  return (amount: number | string, currency?: string) => {
    const symbol = currency === 'PKR' ? 'Rs.' : currency ?? data.settings.currencySymbol;
    if (typeof amount === 'number') return `${symbol} ${amount.toLocaleString('en-PK')}`;
    const raw = amount.trim();
    const [wholePart, fractionalPart = ''] = raw.split('.');
    const negative = wholePart.startsWith('-');
    const whole = BigInt(wholePart || '0');
    const formatted = new Intl.NumberFormat('en-PK').format(negative ? -whole : whole);
    return `${symbol} ${formatted}.${fractionalPart.padEnd(2, '0').slice(0, 2)}`;
  };
}
