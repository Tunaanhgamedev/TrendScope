import React, { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bookmark,
  ChevronRight,
  Compass,
  GitFork,
  Globe2,
  LayoutGrid,
  Lightbulb,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PlaySquare,
  Search,
  Settings,
  Sun,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { MARKET_META, MarketCode, useAppContext } from '../../context/AppContext';
import { api } from '../../services/api';
import { ImportCsvModal } from '../modals/ImportCsvModal';
import { PrivacyTermsModal } from '../modals/PrivacyTermsModal';

const EXPLORE_NAV = [
  { to: '/', label: 'Tổng quan', icon: LayoutGrid, end: true },
  { to: '/trends', label: 'Xu hướng', icon: TrendingUp },
  { to: '/keywords', label: 'Từ khóa', icon: Search },
  { to: '/niches', label: 'Bản đồ ngách', icon: GitFork },
  { to: '/videos', label: 'Video', icon: PlaySquare },
  { to: '/channels', label: 'Kênh', icon: Users },
  { to: '/markets', label: 'Thị trường', icon: Globe2 },
];

const PERSONAL_NAV = [
  { to: '/saved', label: 'Đã lưu', icon: Bookmark, showBadge: true },
  { to: '/ideas', label: 'Ý tưởng', icon: Lightbulb },
];

export const AppShell: React.FC = () => {
  const {
    market,
    setMarket,
    dataMode,
    setDataMode,
    theme,
    toggleTheme,
    quota,
    savedCount,
    setIsPrivacyModalOpen,
  } = useAppContext();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');
  const [resolving, setResolving] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  // Ctrl+K / Cmd+K shortcut (PDF p.10)
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const handleGlobalSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = globalQuery.trim();
    if (!q) return;

    // Shortcut (PDF p.4 & p.12): paste @handle or youtube.com channel URL directly
    if (q.startsWith('@') || q.includes('youtube.com/') || (q.startsWith('UC') && q.length >= 16)) {
      setResolving(true);
      try {
        const res = await api.resolveChannel(q, dataMode);
        navigate(`/channels/${encodeURIComponent(res.channel.channel_id)}`);
        setGlobalQuery('');
        return;
      } catch {
        navigate(`/channels?q=${encodeURIComponent(q)}`);
        return;
      } finally {
        setResolving(false);
      }
    }

    navigate(`/keywords?q=${encodeURIComponent(q)}`);
  };

  const searchUsed = quota?.search.used ?? 0;
  const searchLimit = quota?.search.limit ?? 100;
  const quotaLevel = quota?.search.level ?? 'ok';

  const quotaBarColor =
    quotaLevel === 'exhausted'
      ? 'bg-negative'
      : quotaLevel === 'warn90'
      ? 'bg-negative'
      : quotaLevel === 'warn70'
      ? 'bg-warning'
      : 'bg-primary';

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col justify-between">
      <div>
        {/* Brand row */}
        <div className="flex h-16 items-center justify-between border-b border-line px-4">
          <button
            type="button"
            onClick={() => {
              navigate('/');
              if (isMobile) setMobileOpen(false);
            }}
            className="flex cursor-pointer items-center gap-2.5 text-left"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-white shadow-sm">
              <Compass className="h-4 w-4" />
            </div>
            {(!collapsed || isMobile) && (
              <span className="text-base font-bold tracking-tight text-content">TrendScope</span>
            )}
          </button>
          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="cursor-pointer rounded-lg p-1 text-content-muted hover:bg-elevated"
              aria-label="Đóng menu"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Navigation sections */}
        <nav className="space-y-5 p-3" aria-label="Điều hướng chính">
          <div>
            {(!collapsed || isMobile) && (
              <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-content-subtle">
                Khám phá
              </p>
            )}
            <ul className="space-y-0.5">
              {EXPLORE_NAV.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      onClick={() => isMobile && setMobileOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors duration-150 ${
                          isActive
                            ? 'bg-primary-soft text-primary'
                            : 'text-content-muted hover:bg-elevated hover:text-content'
                        }`
                      }
                      title={collapsed && !isMobile ? item.label : undefined}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>

          <div>
            {(!collapsed || isMobile) && (
              <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-content-subtle">
                Cá nhân
              </p>
            )}
            <ul className="space-y-0.5">
              {PERSONAL_NAV.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      onClick={() => isMobile && setMobileOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors duration-150 ${
                          isActive
                            ? 'bg-primary-soft text-primary'
                            : 'text-content-muted hover:bg-elevated hover:text-content'
                        }`
                      }
                      title={collapsed && !isMobile ? item.label : undefined}
                    >
                      <span className="flex items-center gap-3 truncate">
                        <Icon className="h-4 w-4 shrink-0" />
                        {(!collapsed || isMobile) && <span>{item.label}</span>}
                      </span>
                      {(!collapsed || isMobile) && item.showBadge && savedCount > 0 && (
                        <span className="rounded-full bg-primary/20 px-2 py-0.5 text-xs font-semibold text-primary">
                          {savedCount}
                        </span>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        </nav>
      </div>

      {/* Bottom API Quota Card + Settings */}
      <div className="space-y-2 border-t border-line p-3">
        {(!collapsed || isMobile) && (
          <button
            type="button"
            onClick={() => {
              navigate('/settings');
              if (isMobile) setMobileOpen(false);
            }}
            className="w-full cursor-pointer rounded-xl border border-line bg-elevated/70 p-3 text-left transition-colors hover:border-primary/40"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-content">
              <span className="flex items-center gap-1.5">
                <BarChart3 className="h-3.5 w-3.5 text-primary" />
                Hạn mức API
              </span>
              <ChevronRight className="h-3.5 w-3.5 text-content-muted" />
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-line">
              <div
                className={`h-full transition-all ${quotaBarColor}`}
                style={{ width: `${Math.min((searchUsed / Math.max(searchLimit, 1)) * 100, 100)}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-content-muted">
              <strong className="text-content">{searchUsed}</strong> / {searchLimit} lượt tìm kiếm
            </p>
          </button>
        )}

        <NavLink
          to="/settings"
          onClick={() => isMobile && setMobileOpen(false)}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors duration-150 ${
              isActive
                ? 'bg-primary-soft text-primary'
                : 'text-content-muted hover:bg-elevated hover:text-content'
            }`
          }
          title={collapsed && !isMobile ? 'Cài đặt' : undefined}
        >
          <Settings className="h-4 w-4 shrink-0" />
          {(!collapsed || isMobile) && <span>Cài đặt</span>}
        </NavLink>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-app text-content">
      {/* Desktop Sidebar (240px collapsible per PLAN.md §15.1) */}
      <aside
        className={`no-print hidden shrink-0 border-r border-line bg-sidebar transition-all duration-200 lg:block ${
          collapsed ? 'w-[68px]' : 'w-[240px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderSidebarContent(false)}</div>
      </aside>

      {/* Mobile Drawer (390px responsive per PDF p.23) */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div className="w-[250px] border-r border-line bg-sidebar shadow-2xl">
            {renderSidebarContent(true)}
          </div>
          <div
            className="flex-1 bg-black/50"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* 64px Top Header */}
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line bg-sidebar/90 px-4 backdrop-blur-md lg:px-6">
          <div className="flex flex-1 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="cursor-pointer rounded-lg p-2 text-content-muted hover:bg-elevated hover:text-content lg:hidden"
              aria-label="Mở menu điều hướng"
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="hidden cursor-pointer rounded-lg p-2 text-content-muted transition-colors hover:bg-elevated hover:text-content lg:inline-flex"
              aria-label={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>

            {/* Global Search (Enter-only submission to protect YouTube API quota!) */}
            <form onSubmit={handleGlobalSearch} className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-muted" />
              <input
                ref={searchInputRef}
                type="text"
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder={
                  resolving
                    ? 'Đang mở hồ sơ kênh...'
                    : 'Tìm từ khóa, ngách hoặc @kênh...'
                }
                aria-label="Tìm từ khóa, ngách hoặc @kênh"
                className="w-full rounded-xl border border-line bg-elevated py-1.5 pl-9 pr-16 text-xs text-content placeholder:text-content-muted focus:border-primary focus:outline-none"
              />
              <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-line bg-card px-1.5 py-0.5 text-[10px] font-medium text-content-muted sm:inline-block">
                Ctrl K
              </kbd>
            </form>
          </div>

          {/* Right Header Controls: Data Mode + Market + Theme */}
          <div className="flex items-center gap-2">
            {/* Data Mode Pill (Dữ liệu mẫu vs Dữ liệu thật — PDF p.6, p.8) */}
            <div className="relative flex items-center">
              <span
                className={`pointer-events-none absolute left-2.5 h-2 w-2 rounded-full ${
                  dataMode === 'demo' ? 'bg-warning' : 'bg-positive'
                }`}
              />
              <select
                aria-label="Chế độ không gian dữ liệu"
                value={dataMode}
                onChange={(e) => setDataMode(e.target.value as 'demo' | 'live')}
                className="cursor-pointer rounded-xl border border-line bg-elevated py-1.5 pl-6 pr-3 text-xs font-medium text-content focus:border-primary focus:outline-none"
              >
                <option value="demo">Dữ liệu mẫu</option>
                <option value="live">Dữ liệu thật</option>
              </select>
            </div>

            {/* Market Switcher (VN / US / JP) */}
            <select
              aria-label="Chọn thị trường nghiên cứu"
              value={market}
              onChange={(e) => setMarket(e.target.value as MarketCode)}
              className="cursor-pointer rounded-xl border border-line bg-elevated px-3 py-1.5 text-xs font-semibold text-content focus:border-primary focus:outline-none"
            >
              {(Object.keys(MARKET_META) as MarketCode[]).map((code) => (
                <option key={code} value={code}>
                  {MARKET_META[code].badge} · {MARKET_META[code].name}
                </option>
              ))}
            </select>

            {/* Light / Dark Mode Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="cursor-pointer rounded-xl border border-line bg-elevated p-2 text-content-muted transition-colors hover:border-primary/40 hover:text-content"
              aria-label={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
              title={theme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <div
              className="hidden h-8 w-8 items-center justify-center rounded-full bg-primary/20 text-xs font-bold text-primary sm:flex"
              title="Không gian cá nhân TrendScope"
            >
              TS
            </div>
          </div>
        </header>

        {/* Active Page Outlet */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 lg:px-8">
          <Outlet />
        </main>

        {/* Footer Status Bar (PDF p.6, p.8, p.12) */}
        <footer className="no-print flex flex-wrap items-center justify-between gap-2 border-t border-line bg-sidebar/60 px-4 py-3 text-[11px] text-content-muted lg:px-8">
          <span>
            {dataMode === 'demo'
              ? 'TrendScope · Đang xem Dữ liệu mẫu minh họa (chuyển sang Dữ liệu thật khi nhập CSV hoặc dùng API key)'
              : `TrendScope · Không gian Dữ liệu thật · Thị trường ${MARKET_META[market].name} (${market})`}
          </span>
          <div className="flex items-center gap-4">
            <span>
              YouTube Search hôm nay: <strong className="text-content">{searchUsed}/{searchLimit}</strong>
            </span>
            <button
              type="button"
              onClick={() => setIsPrivacyModalOpen(true)}
              className="cursor-pointer font-medium text-content-muted underline-offset-2 hover:text-primary hover:underline"
            >
              Quyền riêng tư & điều khoản
            </button>
          </div>
        </footer>
      </div>

      <ImportCsvModal />
      <PrivacyTermsModal />
    </div>
  );
};
