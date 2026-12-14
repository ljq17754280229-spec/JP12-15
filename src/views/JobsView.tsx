import { useMemo, useState } from 'react';
import {
  Briefcase,
  ChevronDown,
  ChevronUp,
  Edit3,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  JOB_STATUSES,
  MASTERY_SCORE,
  type JobRole,
  type JobStatus,
  type SectorFilter,
} from '../types';
import { findSkillRecord, normalizeSkillName } from '../utils/skillAnalytics';
import { SectorSwitch } from '../components/SectorSwitch';
import { JobFormModal } from '../components/JobFormModal';

interface JobsViewProps {
  sectorFilter: SectorFilter;
  onSectorFilterChange: (next: SectorFilter) => void;
  initialCityId?: string;
  initialCompanyId?: string;
  onClearInitialScope?: () => void;
}

const STATUS_BADGE: Record<JobStatus, string> = {
  未看JD: 'bg-slate-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300',
  已调研: 'bg-slate-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200',
  重点目标: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300',
  已投递: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  笔试中: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  面试中: 'bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300',
  Offer: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  已放弃: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400',
};

export function JobsView({
  sectorFilter,
  onSectorFilterChange,
  initialCityId = '',
  initialCompanyId = '',
  onClearInitialScope,
}: JobsViewProps) {
  const { state, updateJob, deleteJob } = useApp();

  const [cityFilter, setCityFilter] = useState(initialCityId);
  const [companyFilter, setCompanyFilter] = useState(initialCompanyId);
  const [statusFilter, setStatusFilter] = useState<string>('全部状态');
  const [onlyHighRating, setOnlyHighRating] = useState(false);
  const [skillFilter, setSkillFilter] = useState('');
  const [searchText, setSearchText] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const [modalOpen, setModalOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<JobRole | null>(null);

  const cityMap = useMemo(() => new Map(state.cities.map((c) => [c.id, c])), [state.cities]);
  const companyMap = useMemo(
    () => new Map(state.companies.map((c) => [c.id, c])),
    [state.companies]
  );

  const sectorCounts = useMemo(() => {
    let nonConsumer = 0;
    let consumer = 0;
    for (const j of state.jobs) {
      const comp = companyMap.get(j.companyId);
      if (!comp) continue;
      if (comp.sector === '消费电子') consumer += 1;
      else nonConsumer += 1;
    }
    return { nonConsumer, consumer, all: nonConsumer + consumer };
  }, [state.jobs, companyMap]);

  const companiesInSelectedCity = useMemo(
    () => state.companies.filter((c) => !cityFilter || c.cityId === cityFilter),
    [state.companies, cityFilter]
  );

  const filteredJobs = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return state.jobs.filter((job) => {
      const comp = companyMap.get(job.companyId);
      if (!comp) return false;
      if (sectorFilter !== '全部' && comp.sector !== sectorFilter) return false;
      if (cityFilter && comp.cityId !== cityFilter) return false;
      if (companyFilter && job.companyId !== companyFilter) return false;
      if (statusFilter !== '全部状态' && job.status !== statusFilter) return false;
      if (onlyHighRating && job.rating < 4) return false;
      if (
        skillFilter &&
        !job.skills.some(
          (s) =>
            normalizeSkillName(s).toLowerCase() ===
            normalizeSkillName(skillFilter).toLowerCase()
        )
      ) {
        return false;
      }
      if (q) {
        const cityName = cityMap.get(comp.cityId)?.name ?? '';
        const haystack = [
          job.title,
          comp.name,
          cityName,
          job.jdExcerpt,
          job.notes,
          ...job.skills,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [
    state.jobs,
    companyMap,
    cityMap,
    sectorFilter,
    cityFilter,
    companyFilter,
    statusFilter,
    onlyHighRating,
    skillFilter,
    searchText,
  ]);

  const toggleExpand = (id: string) =>
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <div className="space-y-6">
      {/* Header Strip */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectorSwitch
            value={sectorFilter}
            onChange={onSectorFilterChange}
            counts={sectorCounts}
          />
          <button
            type="button"
            onClick={() => {
              setEditingJob(null);
              setModalOpen(true);
            }}
            className="px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:text-zinc-900 text-sm font-medium flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            录入岗位
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={cityFilter}
            onChange={(e) => {
              setCityFilter(e.target.value);
              setCompanyFilter('');
              onClearInitialScope?.();
            }}
            className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-[13px] text-zinc-700 dark:text-zinc-200"
          >
            <option value="">全部城市</option>
            {state.cities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={companyFilter}
            onChange={(e) => {
              setCompanyFilter(e.target.value);
              onClearInitialScope?.();
            }}
            className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-[13px] text-zinc-700 dark:text-zinc-200 max-w-[220px]"
          >
            <option value="">全部公司</option>
            {companiesInSelectedCity.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-[13px] text-zinc-700 dark:text-zinc-200"
          >
            <option value="全部状态">全部状态</option>
            {JOB_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-1.5 text-[13px] text-zinc-600 dark:text-zinc-300 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={onlyHighRating}
              onChange={(e) => setOnlyHighRating(e.target.checked)}
              className="accent-zinc-900 dark:accent-zinc-100"
            />
            仅看 4~5★
          </label>

          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="搜岗位、公司、JD 或技能..."
              className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[13px] focus:border-zinc-400"
            />
          </div>

          {skillFilter && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[13px] bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 font-medium">
              {skillFilter}
              <button
                type="button"
                onClick={() => setSkillFilter('')}
                className="cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          )}
        </div>
      </div>

      {/* Job Cards */}
      {filteredJobs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-14 text-center space-y-2">
          <Briefcase className="w-8 h-8 text-zinc-300 dark:text-zinc-600 mx-auto" />
          <p className="text-sm font-medium text-zinc-600 dark:text-zinc-300">
            暂无匹配岗位
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredJobs.map((job) => {
            const comp = companyMap.get(job.companyId);
            const city = comp ? cityMap.get(comp.cityId) : undefined;
            const expanded = Boolean(expandedIds[job.id]);

            return (
              <div
                key={job.id}
                className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none hover:border-slate-300 dark:hover:border-zinc-700 transition-colors"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h4 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                        {job.title}
                      </h4>
                      {job.salaryRange && (
                        <span className="px-2 py-0.5 rounded-md text-[13px] font-medium bg-slate-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                          {job.salaryRange}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 flex-wrap text-[13px] text-zinc-500 dark:text-zinc-400">
                      <span className="font-medium text-zinc-800 dark:text-zinc-200">
                        {comp?.name ?? '未知公司'}
                      </span>
                      <span>·</span>
                      <span>{city?.name ?? '未知城市'}</span>
                      {comp && (
                        <span className="text-zinc-400">· {comp.sector}</span>
                      )}
                      <span className="font-mono text-zinc-400">· {job.updatedAt}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <div className="flex items-center gap-0.5">
                      {([1, 2, 3, 4, 5] as const).map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => updateJob(job.id, { rating: star })}
                          className="p-0.5 cursor-pointer"
                        >
                          <Star
                            className={`w-4 h-4 ${
                              star <= job.rating
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-zinc-300 dark:text-zinc-700'
                            }`}
                          />
                        </button>
                      ))}
                    </div>

                    <select
                      value={job.status}
                      onChange={(e) =>
                        updateJob(job.id, { status: e.target.value as JobStatus })
                      }
                      className={`rounded-full px-3 py-1 text-[13px] font-medium border-0 cursor-pointer ${STATUS_BADGE[job.status]}`}
                    >
                      {JOB_STATUSES.map((s) => (
                        <option
                          key={s}
                          value={s}
                          className="bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                        >
                          {s}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingJob(job);
                        setModalOpen(true);
                      }}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-slate-100 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                      title="编辑岗位"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`确认删除岗位「${job.title}」吗？`)) {
                          deleteJob(job.id);
                        }
                      }}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                      title="删除岗位"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Skills with subtle 6px dot */}
                <div className="flex flex-wrap gap-2">
                  {job.skills.map((skill) => {
                    const rec = findSkillRecord(state.skills, skill);
                    const score = rec ? MASTERY_SCORE[rec.mastery] : 0;
                    const dotColor =
                      score >= 3
                        ? 'bg-emerald-500/80'
                        : score >= 1
                        ? 'bg-amber-500/80'
                        : 'bg-rose-500/80';
                    const masteryText = rec ? rec.mastery : '未开始';
                    return (
                      <button
                        key={skill}
                        type="button"
                        onClick={() => setSkillFilter(skill)}
                        title={`掌握度：${masteryText}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[13px] border border-slate-200/80 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-800/60 text-zinc-700 dark:text-zinc-200 hover:border-zinc-400 transition-colors cursor-pointer"
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
                        <span>{skill}</span>
                      </button>
                    );
                  })}
                </div>

                {(job.jdExcerpt || job.notes) && (
                  <div className="pt-2 border-t border-slate-100 dark:border-zinc-800">
                    <button
                      type="button"
                      onClick={() => toggleExpand(job.id)}
                      className="text-[13px] text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 flex items-center gap-1 cursor-pointer"
                    >
                      {expanded ? (
                        <>
                          <ChevronUp className="w-4 h-4" /> 收起 JD 摘录
                        </>
                      ) : (
                        <>
                          <ChevronDown className="w-4 h-4" /> 展开 JD 摘录
                        </>
                      )}
                    </button>
                    {expanded && (
                      <div className="mt-2.5 space-y-2 text-sm text-zinc-600 dark:text-zinc-300 bg-slate-50 dark:bg-zinc-800/50 p-4 rounded-lg leading-relaxed">
                        {job.jdExcerpt && <p className="whitespace-pre-line">{job.jdExcerpt}</p>}
                        {job.notes && (
                          <p className="text-[13px] text-zinc-500 dark:text-zinc-400">
                            备注：{job.notes}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <JobFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        editingJob={editingJob}
        defaultCompanyId={companyFilter || undefined}
      />
    </div>
  );
}
