import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, AppSettingsData, QuotaSummary } from '../services/api';

export type MarketCode = 'US' | 'VN' | 'JP';
export type TimeframeCode = '7d' | '30d' | '90d' | '12m';
export type DataMode = 'demo' | 'live';

interface AppContextValue {
  market: MarketCode;
  setMarket: (m: MarketCode) => void;
  timeframe: TimeframeCode;
  setTimeframe: (t: TimeframeCode) => void;
  dataMode: DataMode;
  setDataMode: (mode: DataMode) => void;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  quota: QuotaSummary | null;
  savedCount: number;
  settings: AppSettingsData | null;
  refreshGlobal: () => Promise<void>;
  isCsvModalOpen: boolean;
  setIsCsvModalOpen: (open: boolean) => void;
  isPrivacyModalOpen: boolean;
  setIsPrivacyModalOpen: (open: boolean) => void;
  dataVersion: number;
  bumpDataVersion: () => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export const MARKET_META: Record<MarketCode, { name: string; badge: string; lang: string }> = {
  US: { name: 'Hoa Kỳ', badge: 'US', lang: 'EN' },
  VN: { name: 'Việt Nam', badge: 'VN', lang: 'VI' },
  JP: { name: 'Nhật Bản', badge: 'JP', lang: 'JA' },
};

export const TIMEFRAME_META: { code: TimeframeCode; label: string }[] = [
  { code: '7d', label: '7 ngày' },
  { code: '30d', label: '30 ngày' },
  { code: '90d', label: '90 ngày' },
  { code: '12m', label: '12 tháng' },
];

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [market, setMarketState] = useState<MarketCode>('US');
  const [timeframe, setTimeframeState] = useState<TimeframeCode>('7d');
  const [dataMode, setDataModeState] = useState<DataMode>('demo');
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('trendscope_theme');
    return saved === 'light' ? 'light' : 'dark';
  });
  const [quota, setQuota] = useState<QuotaSummary | null>(null);
  const [savedCount, setSavedCount] = useState<number>(0);
  const [settings, setSettings] = useState<AppSettingsData | null>(null);
  const [isCsvModalOpen, setIsCsvModalOpen] = useState(false);
  const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState(false);
  const [dataVersion, setDataVersion] = useState(0);

  const bumpDataVersion = useCallback(() => {
    setDataVersion((v) => v + 1);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('trendscope_theme', theme);
  }, [theme]);

  const refreshGlobal = useCallback(async () => {
    try {
      const [cfg, q, saved] = await Promise.all([
        api.getSettings(),
        api.getQuota(),
        api.getSavedItems({ market }),
      ]);
      setSettings(cfg);
      setQuota(q);
      setSavedCount(saved.total);
    } catch {
      // ignore initial offline error
    }
  }, [market]);

  useEffect(() => {
    api
      .getSettings()
      .then((cfg) => {
        setSettings(cfg);
        if (cfg.active_market === 'VN' || cfg.active_market === 'US' || cfg.active_market === 'JP') {
          setMarketState(cfg.active_market);
        }
        if (cfg.data_mode === 'live' || cfg.data_mode === 'demo') {
          setDataModeState(cfg.data_mode);
        }
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    refreshGlobal();
  }, [refreshGlobal, dataVersion]);

  const setMarket = (m: MarketCode) => {
    setMarketState(m);
    api.updateSettings({ active_market: m }).catch(() => undefined);
  };

  const setTimeframe = (t: TimeframeCode) => {
    setTimeframeState(t);
    api.updateSettings({ active_timeframe: t }).catch(() => undefined);
  };

  const setDataMode = (mode: DataMode) => {
    setDataModeState(mode);
    api.updateSettings({ data_mode: mode }).catch(() => undefined);
  };

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    api.updateSettings({ theme: next }).catch(() => undefined);
  };

  return (
    <AppContext.Provider
      value={{
        market,
        setMarket,
        timeframe,
        setTimeframe,
        dataMode,
        setDataMode,
        theme,
        toggleTheme,
        quota,
        savedCount,
        settings,
        refreshGlobal,
        isCsvModalOpen,
        setIsCsvModalOpen,
        isPrivacyModalOpen,
        setIsPrivacyModalOpen,
        dataVersion,
        bumpDataVersion,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppContext must be used inside AppProvider');
  return ctx;
}
