import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Edit3,
  ExternalLink,
  MapPin,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type {
  City,
  CityStage,
  Company,
  CompanyFocusTrack,
  CompanySector,
  FocusTrackFilter,
  SectorFilter,
} from '../types';
import { Modal } from '../components/Modal';
import { SectorSwitch } from '../components/SectorSwitch';
import { JobFormModal } from '../components/JobFormModal';

interface CitiesCompaniesViewProps {
  sectorFilter: SectorFilter;
  onSectorFilterChange: (next: SectorFilter) => void;
  selectedCityId: string | null;
  onSelectCity: (cityId: string | null) => void;
  onViewCompanyJobs: (companyId: string, cityId: string) => void;
}

const CITY_SWATCH: Record<City['color'], string> = {
  indigo: 'bg-indigo-600',
  emerald: 'bg-emerald-600',
  amber: 'bg-amber-500',
  rose: 'bg-rose-500',
  sky: 'bg-sky-500',
  violet: 'bg-violet-600',
};

const STAGE_STYLES: Record<CityStage, string> = {
  正在调研: 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900',
  待开始: 'bg-slate-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300',
  已完成: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
};

export function CitiesCompaniesView({
  sectorFilter,
  onSectorFilterChange,
  selectedCityId,
  onSelectCity,
  onViewCompanyJobs,
}: CitiesCompaniesViewProps) {
  const { state, addCity, updateCity, deleteCity, addCompany, updateCompany, deleteCompany } =
    useApp();

  const [searchText, setSearchText] = useState('');
  const [focusFilter, setFocusFilter] = useState<FocusTrackFilter>('全部');
  const [industryFilter, setIndustryFilter] = useState('全部行业');
  const [onlyUnsurveyed, setOnlyUnsurveyed] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [cityModalOpen, setCityModalOpen] = useState(false);
  const [editingCity, setEditingCity] = useState<City | null>(null);
  const [cityName, setCityName] = useState('');
  const [cityTier, setCityTier] = useState('备选扩展城市');
  const [cityStage, setCityStage] = useState<CityStage>('待开始');
  const [cityColor, setCityColor] = useState<City['color']>('sky');
  const [cityPros, setCityPros] = useState('');

  const [compModalOpen, setCompModalOpen] = useState(false);
  const [editingComp, setEditingComp] = useState<Company | null>(null);
  const [compName, setCompName] = useState('');
  const [compSector, setCompSector] = useState<CompanySector>('非消费电子');
  const [compFocusTrack, setCompFocusTrack] = useState<CompanyFocusTrack>('机器人 / ROS2');
  const [compIndustry, setCompIndustry] = useState('');
  const [compUrl, setCompUrl] = useState('');
  const [compKeywords, setCompKeywords] = useState('');
  const [compNotes, setCompNotes] = useState('');

  const [jobModalOpen, setJobModalOpen] = useState(false);
  const [jobModalCompanyId, setJobModalCompanyId] = useState<string | undefined>(undefined);

  const selectedCity = state.cities.find((c) => c.id === selectedCityId) ?? null;

  const globalCounts = useMemo(
    () => ({
      nonConsumer: state.companies.filter((c) => c.sector === '非消费电子').length,
      consumer: state.companies.filter((c) => c.sector === '消费电子').length,
      all: state.companies.length,
    }),
    [state.companies]
  );

  const cityCounts = useMemo(() => {
    if (!selectedCity) return globalCounts;
    const list = state.companies.filter((c) => c.cityId === selectedCity.id);
    return {
      nonConsumer: list.filter((c) => c.sector === '非消费电子').length,
      consumer: list.filter((c) => c.sector === '消费电子').length,
      all: list.length,
    };
  }, [selectedCity, state.companies, globalCounts]);

  const openCreateCity = () => {
    setEditingCity(null);
    setCityName('');
    setCityTier('备选城市');
    setCityStage('待开始');
    setCityColor('sky');
    setCityPros('');
    setCityModalOpen(true);
  };

  const openEditCity = (city: City, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingCity(city);
    setCityName(city.name);
    setCityTier(city.tierTag);
    setCityStage(city.stage);
    setCityColor(city.color);
    setCityPros(city.pros);
    setCityModalOpen(true);
  };

  const submitCity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cityName.trim()) return;
    if (editingCity) {
      updateCity(editingCity.id, {
        name: cityName.trim(),
        tierTag: cityTier.trim() || '目标城市',
        stage: cityStage,
        color: cityColor,
        pros: cityPros.trim(),
      });
    } else {
      const created = addCity({
        name: cityName.trim(),
        tierTag: cityTier.trim() || '备选城市',
        stage: cityStage,
        color: cityColor,
        pros: cityPros.trim(),
      });
      onSelectCity(created.id);
    }
    setCityModalOpen(false);
  };

  const handleDeleteCity = (city: City, e: React.MouseEvent) => {
    e.stopPropagation();
    const count = state.companies.filter((c) => c.cityId === city.id).length;
    if (
      window.confirm(
        `确认删除城市「${city.name}」吗？将同时移除该城市下的 ${count} 家公司及关联岗位。`
      )
    ) {
      if (selectedCityId === city.id) onSelectCity(null);
      deleteCity(city.id);
    }
  };

  const openCreateCompany = () => {
    const defaultTrack: CompanyFocusTrack =
      focusFilter === 'Linux C++ / 智驾' ? 'Linux C++ / 智驾' : '机器人 / ROS2';
    setEditingComp(null);
    setCompName('');
    setCompSector(sectorFilter === '消费电子' ? '消费电子' : '非消费电子');
    setCompFocusTrack(defaultTrack);
    setCompIndustry('');
    setCompUrl('');
    setCompKeywords(
      defaultTrack === '机器人 / ROS2' ? 'C++ / Linux / ROS2' : '嵌入式Linux / C++ / 多线程'
    );
    setCompNotes('');
    setCompModalOpen(true);
  };

  const openEditCompany = (comp: Company) => {
    setEditingComp(comp);
    setCompName(comp.name);
    setCompSector(comp.sector);
    setCompFocusTrack(comp.focusTrack ?? 'Linux C++ / 智驾');
    setCompIndustry(comp.industry);
    setCompUrl(comp.careerUrl);
    setCompKeywords(comp.searchKeywords);
    setCompNotes(comp.notes);
    setCompModalOpen(true);
  };

  const submitCompany = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCity || !compName.trim()) return;
    if (editingComp) {
      updateCompany(editingComp.id, {
        name: compName.trim(),
        sector: compSector,
        focusTrack: compFocusTrack,
        industry: compIndustry.trim() || '硬科技研发',
        careerUrl: compUrl.trim(),
        searchKeywords: compKeywords.trim(),
        notes: compNotes.trim(),
      });
    } else {
      addCompany({
        cityId: selectedCity.id,
        sector: compSector,
        focusTrack: compFocusTrack,
        name: compName.trim(),
        industry: compIndustry.trim() || '硬科技研发',
        careerUrl: compUrl.trim(),
        searchKeywords: compKeywords.trim(),
        notes: compNotes.trim(),
        surveyed: false,
      });
    }
    setCompModalOpen(false);
  };

  const handleCopyKeywords = (comp: Company) => {
    if (!comp.searchKeywords) return;
    navigator.clipboard?.writeText(comp.searchKeywords).catch(() => {});
    setCopiedId(comp.id);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  const getTrack = (c: Company): CompanyFocusTrack => c.focusTrack ?? 'Linux C++ / 智驾';

  const globalTrackCounts = useMemo(() => {
    const scoped = state.companies.filter(
      (c) => sectorFilter === '全部' || c.sector === sectorFilter
    );
    return {
      all: scoped.length,
      robotics: scoped.filter((c) => getTrack(c) === '机器人 / ROS2').length,
      linux: scoped.filter((c) => getTrack(c) === 'Linux C++ / 智驾').length,
    };
  }, [state.companies, sectorFilter]);

  const cityAllSectorCompanies = useMemo(() => {
    if (!selectedCity) return [];
    return state.companies.filter(
      (c) =>
        c.cityId === selectedCity.id &&
        (sectorFilter === '全部' || c.sector === sectorFilter)
    );
  }, [selectedCity, state.companies, sectorFilter]);

  const cityTrackCounts = useMemo(
    () => ({
      all: cityAllSectorCompanies.length,
      robotics: cityAllSectorCompanies.filter((c) => getTrack(c) === '机器人 / ROS2').length,
      linux: cityAllSectorCompanies.filter((c) => getTrack(c) === 'Linux C++ / 智驾').length,
    }),
    [cityAllSectorCompanies]
  );

  const availableIndustries = useMemo(() => {
    const set = new Set(cityAllSectorCompanies.map((c) => c.industry));
    return ['全部行业', ...Array.from(set)];
  }, [cityAllSectorCompanies]);

  const filteredCompanies = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return cityAllSectorCompanies.filter((c) => {
      if (focusFilter !== '全部' && getTrack(c) !== focusFilter) return false;
      if (industryFilter !== '全部行业' && c.industry !== industryFilter) return false;
      if (onlyUnsurveyed && c.surveyed) return false;
      if (
        q &&
        !c.name.toLowerCase().includes(q) &&
        !c.industry.toLowerCase().includes(q) &&
        !c.notes.toLowerCase().includes(q) &&
        !c.searchKeywords.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [cityAllSectorCompanies, focusFilter, industryFilter, onlyUnsurveyed, searchText]);

  const citySurveyedCount = cityAllSectorCompanies.filter((c) => c.surveyed).length;
  const cityPct =
    cityAllSectorCompanies.length > 0
      ? Math.round((citySurveyedCount / cityAllSectorCompanies.length) * 100)
      : 0;

  const inputClass =
    'w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:border-zinc-400 transition-colors';

  return (
    <div className="space-y-6">
      {!selectedCity ? (
        <>
          {/* Clean Header Strip */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <SectorSwitch
                value={sectorFilter}
                onChange={onSectorFilterChange}
                counts={globalCounts}
              />
              <button
                type="button"
                onClick={openCreateCity}
                className="px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white text-sm font-medium flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
              >
                <Plus className="w-4 h-4" />
                添加城市
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {([
                { key: '全部' as const, label: '全部路线', count: globalTrackCounts.all },
                { key: '机器人 / ROS2' as const, label: '机器人 / ROS2', count: globalTrackCounts.robotics },
                { key: 'Linux C++ / 智驾' as const, label: 'Linux C++ / 智驾', count: globalTrackCounts.linux },
              ]).map((item) => {
                const active = focusFilter === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setFocusFilter(item.key)}
                    className={`px-3 py-1.5 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                        : 'bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:border-zinc-400'
                    }`}
                  >
                    {item.label}{' '}
                    <span className="font-mono tabular-nums opacity-75">{item.count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* City Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {state.cities.map((city) => {
              const allInCity = state.companies.filter((c) => c.cityId === city.id);
              const sectorScoped = allInCity.filter(
                (c) => sectorFilter === '全部' || c.sector === sectorFilter
              );
              const scoped = sectorScoped.filter(
                (c) => focusFilter === '全部' || getTrack(c) === focusFilter
              );
              const surveyed = scoped.filter((c) => c.surveyed).length;
              const pct = scoped.length > 0 ? Math.round((surveyed / scoped.length) * 100) : 0;
              const roboticsCount = sectorScoped.filter(
                (c) => getTrack(c) === '机器人 / ROS2'
              ).length;
              const linuxCount = sectorScoped.filter(
                (c) => getTrack(c) === 'Linux C++ / 智驾'
              ).length;
              const companyIds = new Set(scoped.map((c) => c.id));
              const jobsCount = state.jobs.filter((j) => companyIds.has(j.companyId)).length;

              return (
                <div
                  key={city.id}
                  onClick={() => {
                    setIndustryFilter('全部行业');
                    setSearchText('');
                    setOnlyUnsurveyed(false);
                    onSelectCity(city.id);
                  }}
                  className="group rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 transition-[border-color,box-shadow] cursor-pointer shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none hover:border-zinc-400 dark:hover:border-zinc-600 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 flex items-center justify-center font-bold text-base shrink-0">
                          {city.name.slice(0, 2)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">
                              {city.name}
                            </h4>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[13px] font-medium ${STAGE_STYLES[city.stage]}`}
                            >
                              {city.stage}
                            </span>
                          </div>
                          <p className="text-[13px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                            {city.tierTag}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => openEditCity(city, e)}
                          className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-slate-100 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                          title="编辑城市信息"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteCity(city, e)}
                          className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                          title="删除城市"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed line-clamp-2">
                      {city.pros || '点击编辑补充城市产业特点。'}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-zinc-500 dark:text-zinc-400">
                      <span>机器人/ROS2 <strong className="font-mono text-indigo-700 dark:text-indigo-300">{roboticsCount}</strong></span>
                      <span>Linux/智驾 <strong className="font-mono text-zinc-800 dark:text-zinc-200">{linuxCount}</strong></span>
                      <span>岗位 <strong className="font-mono text-zinc-800 dark:text-zinc-200">{jobsCount}</strong></span>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-100 dark:border-zinc-800 space-y-2.5">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="text-zinc-500 dark:text-zinc-400">
                        调研进度（{focusFilter === '全部' ? sectorFilter : focusFilter}）
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-zinc-800 dark:text-zinc-200">
                        {surveyed} / {scoped.length} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-indigo-600/80 dark:bg-indigo-400/80 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Add City Placeholder */}
            <button
              type="button"
              onClick={openCreateCity}
              className="rounded-xl border border-dashed border-slate-300 dark:border-zinc-700 hover:border-zinc-500 dark:hover:border-zinc-500 bg-white/50 dark:bg-zinc-900/40 p-6 flex flex-col items-center justify-center text-center gap-2 transition-colors min-h-[200px] cursor-pointer"
            >
              <MapPin className="w-6 h-6 text-zinc-400" />
              <div className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
                添加新城市
              </div>
              <p className="text-[13px] text-zinc-400">
                可自由扩展上海、芜湖、青岛、深圳等
              </p>
            </button>
          </div>
        </>
      ) : (
        /* ==================== Single-City Focus Mode ==================== */
        <>
          <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => onSelectCity(null)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800 text-sm font-medium text-zinc-700 dark:text-zinc-200 flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <ArrowLeft className="w-4 h-4 shrink-0" />
                  全部城市
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h3 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">
                      {selectedCity.name}
                    </h3>
                    <select
                      value={selectedCity.stage}
                      onChange={(e) =>
                        updateCity(selectedCity.id, { stage: e.target.value as CityStage })
                      }
                      className="rounded-full text-[13px] font-medium px-2.5 py-0.5 border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 cursor-pointer"
                    >
                      <option value="正在调研">正在调研</option>
                      <option value="待开始">待开始</option>
                      <option value="已完成">已完成</option>
                    </select>
                  </div>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                    {selectedCity.pros}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={openCreateCompany}
                className="px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white text-sm font-medium flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap self-start"
              >
                <Plus className="w-4 h-4 shrink-0" />
                新增公司
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-zinc-500 dark:text-zinc-400">
                  {selectedCity.name}（{sectorFilter}）调研进度
                </span>
                <span className="font-mono font-semibold tabular-nums text-zinc-800 dark:text-zinc-200">
                  {citySurveyedCount} / {cityAllSectorCompanies.length} ({cityPct}%)
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-indigo-600/80 dark:bg-indigo-400/80 transition-all duration-300"
                  style={{ width: `${cityPct}%` }}
                />
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-end justify-between gap-4">
              <SectorSwitch
                value={sectorFilter}
                onChange={(next) => {
                  onSectorFilterChange(next);
                  setIndustryFilter('全部行业');
                }}
                counts={cityCounts}
              />

              <div className="flex flex-wrap items-center gap-2">
                {([
                  { key: '全部' as const, label: '全部', count: cityTrackCounts.all },
                  { key: '机器人 / ROS2' as const, label: '机器人 / ROS2', count: cityTrackCounts.robotics },
                  { key: 'Linux C++ / 智驾' as const, label: 'Linux C++ / 智驾', count: cityTrackCounts.linux },
                ]).map((item) => {
                  const active = focusFilter === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setFocusFilter(item.key)}
                      className={`px-2.5 py-1.5 rounded-lg text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                          : 'border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:border-zinc-400'
                      }`}
                    >
                      {item.label}{' '}
                      <span className="font-mono tabular-nums opacity-75">{item.count}</span>
                    </button>
                  );
                })}

                <select
                  value={industryFilter}
                  onChange={(e) => setIndustryFilter(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-1.5 text-[13px] text-zinc-700 dark:text-zinc-200"
                >
                  {availableIndustries.map((ind) => (
                    <option key={ind} value={ind}>
                      {ind}
                    </option>
                  ))}
                </select>

                <label className="inline-flex items-center gap-1.5 text-[13px] text-zinc-600 dark:text-zinc-300 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={onlyUnsurveyed}
                    onChange={(e) => setOnlyUnsurveyed(e.target.checked)}
                    className="accent-zinc-900 dark:accent-zinc-100"
                  />
                  仅看未调研
                </label>

                <div className="relative">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder="搜索公司/关键词..."
                    className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-[13px] w-48 focus:border-zinc-400"
                  />
                </div>
              </div>
            </div>
          </div>

          {filteredCompanies.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-12 text-center space-y-2">
              <Building2 className="w-8 h-8 text-zinc-300 dark:text-zinc-600 mx-auto" />
              <p className="text-sm font-medium text-zinc-600 dark:text-zinc-300">
                当前筛选下暂无公司
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredCompanies.map((comp) => {
                const jobCount = state.jobs.filter((j) => j.companyId === comp.id).length;
                return (
                  <div
                    key={comp.id}
                    className={`rounded-xl border bg-white dark:bg-zinc-900 p-5 transition-colors flex flex-col justify-between gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none ${
                      comp.surveyed
                        ? 'border-emerald-200/80 dark:border-emerald-900/60'
                        : 'border-slate-200/80 dark:border-zinc-800'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                              {comp.name}
                            </h4>
                            {getTrack(comp) === '机器人 / ROS2' && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[13px] font-medium bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                                机器人 / ROS2
                              </span>
                            )}
                            {comp.sector === '消费电子' && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[13px] font-medium bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                                消费电子
                              </span>
                            )}
                          </div>
                          <p className="text-[13px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                            {comp.industry}
                          </p>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              updateCompany(comp.id, { surveyed: !comp.surveyed })
                            }
                            className={`px-2.5 py-1 rounded-full text-[13px] font-medium flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                              comp.surveyed
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                                : 'bg-slate-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300 hover:bg-slate-200/80 dark:hover:bg-zinc-700'
                            }`}
                          >
                            {comp.surveyed ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : (
                              <Circle className="w-3.5 h-3.5" />
                            )}
                            {comp.surveyed ? '已看' : '未看'}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditCompany(comp)}
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-slate-100 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                            title="编辑公司"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `确认删除「${comp.name}」及其关联的 ${jobCount} 个岗位吗？`
                                )
                              ) {
                                deleteCompany(comp.id);
                              }
                            }}
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                            title="删除公司"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {comp.searchKeywords && (
                        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 dark:bg-zinc-800/60 border border-slate-100 dark:border-zinc-800">
                          <span className="text-[13px] text-zinc-600 dark:text-zinc-300 truncate">
                            {comp.searchKeywords}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyKeywords(comp)}
                            className="text-[13px] text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 flex items-center gap-1 shrink-0 cursor-pointer"
                          >
                            {copiedId === comp.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600" /> 已复制
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" /> 复制
                              </>
                            )}
                          </button>
                        </div>
                      )}

                      {comp.notes && (
                        <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                          {comp.notes}
                        </p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
                      {comp.careerUrl ? (
                        <a
                          href={comp.careerUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white underline-offset-4 hover:underline"
                        >
                          校招官网
                          <ExternalLink className="w-3.5 h-3.5 text-zinc-400" />
                        </a>
                      ) : (
                        <span className="text-[13px] text-zinc-400">
                          Boss / 公众号搜索
                        </span>
                      )}

                      <div className="flex items-center gap-2">
                        {jobCount > 0 && (
                          <button
                            type="button"
                            onClick={() => onViewCompanyJobs(comp.id, comp.cityId)}
                            className="px-3 py-1.5 rounded-lg text-[13px] font-medium border border-slate-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800 cursor-pointer"
                          >
                            岗位 ({jobCount})
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setJobModalCompanyId(comp.id);
                            setJobModalOpen(true);
                          }}
                          className="px-3 py-1.5 rounded-lg text-[13px] font-medium bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:text-zinc-900 flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          录岗位
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* City Modal */}
      <Modal
        open={cityModalOpen}
        onClose={() => setCityModalOpen(false)}
        title={editingCity ? `编辑城市：${editingCity.name}` : '添加新城市'}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={submitCity} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[13px] font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                城市名称 *
              </label>
              <input
                type="text"
                required
                value={cityName}
                onChange={(e) => setCityName(e.target.value)}
                placeholder="如：上海 / 芜湖 / 青岛"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                调研阶段
              </label>
              <select
                value={cityStage}
                onChange={(e) => setCityStage(e.target.value as CityStage)}
                className={inputClass}
              >
                <option value="正在调研">正在调研</option>
                <option value="待开始">待开始</option>
                <option value="已完成">已完成</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[13px] font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                定位标签
              </label>
              <input
                type="text"
                value={cityTier}
                onChange={(e) => setCityTier(e.target.value)}
                placeholder="如：通信与车企研发"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                标识色
              </label>
              <div className="flex items-center gap-2 py-2">
                {(['indigo', 'emerald', 'sky', 'amber', 'rose', 'violet'] as const).map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setCityColor(col)}
                    className={`w-6 h-6 rounded-full ${CITY_SWATCH[col]} cursor-pointer ${
                      cityColor === col ? 'ring-2 ring-offset-2 ring-zinc-900 dark:ring-white dark:ring-offset-zinc-900' : ''
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              产业特点
            </label>
            <textarea
              rows={3}
              value={cityPros}
              onChange={(e) => setCityPros(e.target.value)}
              placeholder="记录核心产业、生活成本或 WLB 特点..."
              className={inputClass}
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setCityModalOpen(false)}
              className="px-4 py-2 rounded-lg text-sm font-medium border border-slate-200 dark:border-zinc-700 cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-sm font-medium bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 cursor-pointer"
            >
              {editingCity ? '保存修改' : '添加城市'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Company Modal */}
      <Modal
        open={compModalOpen}
        onClose={() => setCompModalOpen(false)}
        title={editingComp ? `编辑公司：${editingComp.name}` : `向「${selectedCity?.name ?? ''}」新增公司`}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={submitCompany} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[13px] font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                路线分类 *
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['机器人 / ROS2', 'Linux C++ / 智驾'] as const).map((tr) => (
                  <button
                    key={tr}
                    type="button"
                    onClick={() => setCompFocusTrack(tr)}
                    className={`py-2 px-2 rounded-lg text-[13px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                      compFocusTrack === tr
                        ? 'bg-indigo-600 text-white border-indigo-600 dark:bg-indigo-500 dark:border-indigo-500'
                        : 'border-slate-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                    }`}
                  >
                    {tr === '机器人 / ROS2' ? '机器人/ROS2' : 'Linux/智驾'}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-[13px] font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                赛道大类 *
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['非消费电子', '消费电子'] as const).map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setCompSector(sec)}
                    className={`py-2 rounded-lg text-[13px] font-medium border transition-colors cursor-pointer ${
                      compSector === sec
                        ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100'
                        : 'border-slate-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                    }`}
                  >
                    {sec}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[13px] font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                公司名称 *
              </label>
              <input
                type="text"
                required
                value={compName}
                onChange={(e) => setCompName(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                细分行业
              </label>
              <input
                type="text"
                value={compIndustry}
                onChange={(e) => setCompIndustry(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              校招官网链接
            </label>
            <input
              type="url"
              value={compUrl}
              onChange={(e) => setCompUrl(e.target.value)}
              placeholder="https://..."
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-[13px] font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              搜索关键词
            </label>
            <input
              type="text"
              value={compKeywords}
              onChange={(e) => setCompKeywords(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-[13px] font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              备注
            </label>
            <textarea
              rows={2}
              value={compNotes}
              onChange={(e) => setCompNotes(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setCompModalOpen(false)}
              className="px-4 py-2 rounded-lg text-sm font-medium border border-slate-200 dark:border-zinc-700 cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-sm font-medium bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 cursor-pointer"
            >
              {editingComp ? '保存修改' : '新增公司'}
            </button>
          </div>
        </form>
      </Modal>

      <JobFormModal
        open={jobModalOpen}
        onClose={() => setJobModalOpen(false)}
        defaultCompanyId={jobModalCompanyId}
      />
    </div>
  );
}
