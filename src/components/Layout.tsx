import React, { useEffect, useRef, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  ChevronDown,
  Compass,
  Download,
  FileSpreadsheet,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  MapPin,
  Menu,
  Moon,
  RotateCcw,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  parseAndValidateImportJson,
  triggerExcelDownload,
  triggerJsonDownload,
} from '../utils/io';

export type NavTab = 'dashboard' | 'cities' | 'jobs' | 'study';

interface LayoutProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: {
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: '总览与缺口看板', icon: LayoutDashboard },
  { id: 'cities', label: '逐城攻克 · 企业库', icon: MapPin },
  { id: 'jobs', label: '岗位与 JD 技能库', icon: Briefcase },
  { id: 'study', label: '学习进度中心', icon: GraduationCap },
];

export function Layout({ activeTab, onSelectTab, children }: LayoutProps) {
  const { state, theme, toggleTheme, replaceAllState, resetToSeed } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dataMenuOpen, setDataMenuOpen] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dataMenuRef = useRef<HTMLDivElement>(null);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    if (!dataMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (dataMenuRef.current && !dataMenuRef.current.contains(e.target as Node)) {
        setDataMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDataMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [dataMenuOpen]);

  // Countdown from grad school start (2026-09-01) to 2028 Autumn Recruiting Early Batch (2028-08-01)
  const startDate = new Date('2026-09-01T00:00:00').getTime();
  const targetDate = new Date('2028-08-01T00:00:00').getTime();
  const now = Date.now();
  const diffDays = Math.max(0, Math.ceil((targetDate - now) / (1000 * 60 * 60 * 24)));
  const elapsedPct = Math.min(
    100,
    Math.max(4, Math.round(((now - startDate) / Math.max(1, targetDate - startDate)) * 100))
  );

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const validated = parseAndValidateImportJson(text);
      replaceAllState(validated);
      showToast('ok', `已恢复备份（${validated.cities.length} 城 · ${validated.companies.length} 家）`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : '导入失败');
    } finally {
      e.target.value = '';
    }
  };

  const handleReset = () => {
    setDataMenuOpen(false);
    if (
      window.confirm(
        '确认重置为默认初始数据吗？你手动新增的城市、岗位和刷题记录将被覆盖（建议先备份 JSON）。'
      )
    ) {
      resetToSeed();
      showToast('ok', '已重置为初始示例数据');
    }
  };

  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab)!;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F8FAFC] dark:bg-[#09090B] text-zinc-900 dark:text-zinc-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 border-r border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-950">
        <div className="h-16 px-5 border-b border-slate-200/70 dark:border-zinc-800/80 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-zinc-900 dark:bg-zinc-100 flex items-center justify-center text-white dark:text-zinc-900 shrink-0">
            <Compass className="w-4 h-4" />
          </div>
          <span className="text-[15px] font-bold tracking-tight truncate">
            2028 秋招指挥台
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full text-left px-3.5 py-2.5 rounded-lg flex items-center gap-3 text-[15px] transition-colors cursor-pointer ${
                  active
                    ? 'bg-zinc-100 dark:bg-zinc-800/80 text-zinc-900 dark:text-zinc-50 font-semibold'
                    : 'text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100/60 dark:hover:bg-zinc-900 hover:text-zinc-900 dark:hover:text-zinc-100 font-medium'
                }`}
              >
                <Icon className={`w-[18px] h-[18px] shrink-0 ${active ? 'text-zinc-900 dark:text-zinc-100' : 'text-zinc-400 dark:text-zinc-500'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Minimal Bottom-Left Countdown ONLY */}
        <div className="px-5 py-5 border-t border-slate-200/70 dark:border-zinc-800/80 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-[13px] text-zinc-500 dark:text-zinc-400">
            <span>
              距 2028 提前批 ·{' '}
              <span className="font-semibold font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                {diffDays}
              </span>{' '}
              天
            </span>
            <span
              className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 cursor-help inline-flex shrink-0"
              title="数据自动保存在当前浏览器本地，换电脑前可在右上角「数据管理」导出 JSON 备份"
              aria-label="数据保存说明"
            >
              <HelpCircle className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="w-full h-1 rounded-full bg-slate-200/80 dark:bg-zinc-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-zinc-900 dark:bg-zinc-200 transition-all"
              style={{ width: `${elapsedPct}%` }}
            />
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 lg:pl-60 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 px-5 sm:px-8 border-b border-slate-200/70 dark:border-zinc-800/80 bg-[#F8FAFC]/85 dark:bg-[#09090B]/85 backdrop-blur-md flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300"
              aria-label="切换导航"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
            <h2 className="text-lg font-bold tracking-tight truncate text-zinc-900 dark:text-zinc-100">
              {currentNav.label}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleImportJson}
            />

            {/* Unified Data Management Dropdown */}
            <div ref={dataMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setDataMenuOpen((v) => !v)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-sm font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                aria-expanded={dataMenuOpen}
                aria-haspopup="menu"
              >
                <span>数据管理</span>
                <ChevronDown className={`w-3.5 h-3.5 text-zinc-400 transition-transform ${dataMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {dataMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-1.5 w-48 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-lg py-1.5 z-50"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setDataMenuOpen(false);
                      triggerJsonDownload(state);
                      showToast('ok', '已导出 JSON 备份文件');
                    }}
                    className="w-full px-3.5 py-2 text-left text-sm text-zinc-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-zinc-400" />
                    备份 JSON
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setDataMenuOpen(false);
                      fileInputRef.current?.click();
                    }}
                    className="w-full px-3.5 py-2 text-left text-sm text-zinc-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Upload className="w-4 h-4 text-zinc-400" />
                    导入 JSON
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setDataMenuOpen(false);
                      triggerExcelDownload(state);
                      showToast('ok', '已导出 Excel (.xlsx) 文件');
                    }}
                    className="w-full px-3.5 py-2 text-left text-sm text-zinc-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800 flex items-center gap-2.5 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-zinc-400" />
                    导出 Excel (.xlsx)
                  </button>
                  <div className="my-1 border-t border-slate-100 dark:border-zinc-800" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleReset}
                    className="w-full px-3.5 py-2 text-left text-sm text-rose-600 dark:text-rose-400 hover:bg-rose-50/70 dark:hover:bg-rose-950/30 flex items-center gap-2.5 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    重置示例数据
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-zinc-500 dark:text-zinc-300 transition-colors cursor-pointer"
              aria-label="切换浅色深色主题"
              title={theme === 'light' ? '切换深色主题' : '切换浅色主题'}
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-b border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-4 py-3 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2.5 rounded-lg flex items-center gap-3 text-sm ${
                    active
                      ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-50 font-semibold'
                      : 'text-zinc-500 dark:text-zinc-400 font-medium'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Toast feedback */}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50">
            <div
              className={`px-4 py-2.5 rounded-xl shadow-lg border text-sm font-medium flex items-center gap-2 ${
                toast.type === 'ok'
                  ? 'bg-zinc-900 text-white border-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-200'
                  : 'bg-rose-600 text-white border-rose-500'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{toast.text}</span>
            </div>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 px-5 py-6 sm:px-8 sm:py-7 max-w-[1280px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
