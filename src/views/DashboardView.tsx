import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  Building2,
  CalendarCheck,
  CheckCircle2,
  MapPin,
  Plus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  JOB_STATUSES,
  SKILL_MASTERIES,
  type SectorFilter,
  type SkillMastery,
} from '../types';
import { computeCheckInStats } from '../utils/checkInAnalytics';
import { computeSkillGaps, getJobsByFilter } from '../utils/skillAnalytics';
import { SectorSwitch } from '../components/SectorSwitch';

interface DashboardViewProps {
  sectorFilter: SectorFilter;
  onSectorFilterChange: (next: SectorFilter) => void;
  onOpenCity: (cityId: string) => void;
  onGoToStudy: () => void;
  onGoToJobs: () => void;
}

function getMasteryBadge(score: number): { dot: string; pill: string } {
  if (score >= 3) {
    return {
      dot: 'bg-emerald-500/80',
      pill: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300',
    };
  }
  if (score >= 1) {
    return {
      dot: 'bg-amber-500/80',
      pill: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300',
    };
  }
  return {
    dot: 'bg-rose-500/80',
    pill: 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400',
  };
}

export function DashboardView({
  sectorFilter,
  onSectorFilterChange,
  onOpenCity,
  onGoToStudy,
  onGoToJobs,
}: DashboardViewProps) {
  const { state, upsertSkillMastery, setTargetPoolSize, addAlgoLog, quickCheckInToday } = useApp();
  const [highPriorityOnly, setHighPriorityOnly] = useState(true);
  const [editingPoolTarget, setEditingPoolTarget] = useState(false);
  const [poolInput, setPoolInput] = useState(String(state.targetPoolSize));

  const [quickProblem, setQuickProblem] = useState('');
  const [quickSource, setQuickSource] = useState<'代码随想录' | 'Hot 100' | '其他'>('代码随想录');

  const companyCounts = useMemo(
    () => ({
      nonConsumer: state.companies.filter((c) => c.sector === '非消费电子').length,
      consumer: state.companies.filter((c) => c.sector === '消费电子').length,
      all: state.companies.length,
    }),
    [state.companies]
  );

  const scopedCompanies = useMemo(
    () =>
      state.companies.filter(
        (c) => sectorFilter === '全部' || c.sector === sectorFilter
      ),
    [state.companies, sectorFilter]
  );

  const scopedJobs = useMemo(
    () => getJobsByFilter(state, sectorFilter),
    [state, sectorFilter]
  );

  const highRatingJobsCount = scopedJobs.filter(
    (j) => j.rating >= 4 && j.status !== '已放弃'
  ).length;

  const skillGaps = useMemo(
    () => computeSkillGaps(state, { sectorFilter, highPriorityOnly }),
    [state, sectorFilter, highPriorityOnly]
  );

  const topFrequencySkills = skillGaps.slice(0, 10);
  const maxFreq = Math.max(1, ...topFrequencySkills.map((s) => s.jobCount));

  const urgentGaps = useMemo(
    () =>
      [...skillGaps]
        .filter((s) => s.masteryScore <= 2)
        .sort((a, b) => b.gapScore - a.gapScore)
        .slice(0, 8),
    [skillGaps]
  );

  const totalTasks = state.studyTasks.length;
  const doneTasks = state.studyTasks.filter((t) => t.done).length;
  const checkInStats = useMemo(() => computeCheckInStats(state.checkIn), [state.checkIn]);
  const totalAlgoDone = state.algoTracker.carlDone + state.algoTracker.hot100Done;
  const taskPct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

  const totalMilestoneTasks = state.projectMilestones.reduce(
    (acc, m) => acc + m.tasks.length,
    0
  );
  const doneMilestoneTasks = state.projectMilestones.reduce(
    (acc, m) => acc + m.tasks.filter((t) => t.done).length,
    0
  );
  const milestonePct =
    totalMilestoneTasks > 0
      ? Math.round((doneMilestoneTasks / totalMilestoneTasks) * 100)
      : 0;

  const activeCity =
    state.cities.find((c) => c.stage === '正在调研') ?? state.cities[0] ?? null;

  const poolPct = Math.min(
    100,
    Math.round((state.companies.length / Math.max(1, state.targetPoolSize)) * 100)
  );

  const handleQuickAlgo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickProblem.trim()) return;
    addAlgoLog({
      problem: quickProblem.trim(),
      source: quickSource,
      difficulty: '简单',
      note: '首页快捷打卡',
    });
    setQuickProblem('');
  };

  return (
    <div className="space-y-6">
      {/* Clean Borderless Header Strip: Underline Tabs + Single Primary CTA */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectorSwitch
          value={sectorFilter}
          onChange={onSectorFilterChange}
          counts={companyCounts}
        />
        {activeCity && (
          <button
            type="button"
            onClick={() => onOpenCity(activeCity.id)}
            className="px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white text-sm font-medium flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            继续查看「{activeCity.name}」
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1 */}
        <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none">
          <div className="flex items-center justify-between text-sm text-zinc-500 dark:text-zinc-400">
            <span>目标城市</span>
            <MapPin className="w-4 h-4 text-zinc-400 dark:text-zinc-500" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-[30px] leading-none font-bold font-mono tabular-nums tracking-tight text-zinc-900 dark:text-zinc-50">
              {state.cities.length}
            </span>
            <span className="text-sm font-normal text-zinc-400">座</span>
          </div>
          <div className="text-[13px] text-zinc-500 dark:text-zinc-400">
            主攻「{activeCity?.name ?? '未设定'}」· 已看{' '}
            {scopedCompanies.filter((c) => c.surveyed).length}/{scopedCompanies.length}
          </div>
        </div>

        {/* KPI 2 */}
        <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none">
          <div className="flex items-center justify-between text-sm text-zinc-500 dark:text-zinc-400">
            <span>目标企业池</span>
            <Building2 className="w-4 h-4 text-zinc-400 dark:text-zinc-500" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-[30px] leading-none font-bold font-mono tabular-nums tracking-tight text-zinc-900 dark:text-zinc-50">
                {state.companies.length}
              </span>
              <span className="text-sm font-normal text-zinc-400 font-mono">
                / {state.targetPoolSize} 家
              </span>
            </div>
            {editingPoolTarget ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const num = Number(poolInput);
                  if (!Number.isNaN(num)) setTargetPoolSize(num);
                  setEditingPoolTarget(false);
                }}
                className="flex items-center gap-1"
              >
                <input
                  type="number"
                  min={10}
                  max={500}
                  value={poolInput}
                  onChange={(e) => setPoolInput(e.target.value)}
                  className="w-14 px-1.5 py-0.5 text-[13px] rounded border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-800"
                />
                <button
                  type="submit"
                  className="text-[13px] text-zinc-900 dark:text-zinc-100 font-medium cursor-pointer"
                >
                  定
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setPoolInput(String(state.targetPoolSize));
                  setEditingPoolTarget(true);
                }}
                className="text-[13px] text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors cursor-pointer"
              >
                改目标
              </button>
            )}
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-indigo-600/80 dark:bg-indigo-400/80 transition-all"
              style={{ width: `${poolPct}%` }}
            />
          </div>
        </div>

        {/* KPI 3 */}
        <div
          onClick={onGoToJobs}
          className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-3 cursor-pointer hover:border-zinc-400 dark:hover:border-zinc-600 transition-[border-color] shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none"
        >
          <div className="flex items-center justify-between text-sm text-zinc-500 dark:text-zinc-400">
            <span>已录岗位</span>
            <Briefcase className="w-4 h-4 text-zinc-400 dark:text-zinc-500" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-[30px] leading-none font-bold font-mono tabular-nums tracking-tight text-zinc-900 dark:text-zinc-50">
              {scopedJobs.length}
            </span>
            <span className="text-sm font-normal text-zinc-400">个</span>
          </div>
          <div className="text-[13px] text-zinc-500 dark:text-zinc-400">
            4~5★ 重点 {highRatingJobsCount} 个
          </div>
        </div>

        {/* KPI 4 */}
        <div
          onClick={onGoToStudy}
          className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-3 cursor-pointer hover:border-zinc-400 dark:hover:border-zinc-600 transition-[border-color] shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none"
        >
          <div className="flex items-center justify-between text-sm text-zinc-500 dark:text-zinc-400">
            <span>今日打卡与刷题</span>
            <CalendarCheck className="w-4 h-4 text-zinc-400 dark:text-zinc-500" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-[30px] leading-none font-bold font-mono tabular-nums tracking-tight text-zinc-900 dark:text-zinc-50">
                {checkInStats.currentStreak}
              </span>
              <span className="text-sm font-normal text-zinc-400">天连续</span>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[13px] text-zinc-500 dark:text-zinc-400">
              <span
                className={`w-2 h-2 rounded-full ${
                  checkInStats.todayCheckedIn
                    ? 'bg-indigo-500'
                    : 'bg-slate-300 dark:bg-zinc-600'
                }`}
              />
              {checkInStats.todayCheckedIn ? '已打卡' : '待打卡'}
            </span>
          </div>
          <div className="text-[13px] text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
            本周 {checkInStats.weekCheckedDays}/{checkInStats.weeklyGoalDays} 天 · 已刷{' '}
            {totalAlgoDone} 题 · 路线 {taskPct}%
          </div>
        </div>
      </div>

      {/* Main Analytics Panel: Skill Frequency & Hairline Skill Gap List */}
      <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
            技能需求与缺口
          </h3>
          <div className="inline-flex rounded-lg bg-slate-100/90 dark:bg-zinc-800/80 p-1 text-[13px]">
            <button
              type="button"
              onClick={() => setHighPriorityOnly(true)}
              className={`px-3 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                highPriorityOnly
                  ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-50 shadow-xs'
                  : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
              }`}
            >
              仅看 4~5★
            </button>
            <button
              type="button"
              onClick={() => setHighPriorityOnly(false)}
              className={`px-3 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                !highPriorityOnly
                  ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-50 shadow-xs'
                  : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
              }`}
            >
              全部岗位
            </button>
          </div>
        </div>

        {topFrequencySkills.length === 0 ? (
          <div className="py-12 text-center text-sm text-zinc-400">
            暂无岗位技能数据
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
            {/* Left: Unified Single-Color Slim Progress Bars */}
            <div className="space-y-4">
              <div className="text-[13px] font-medium text-zinc-500 dark:text-zinc-400 pb-1 border-b border-slate-100 dark:border-zinc-800">
                高频招聘技能
              </div>
              <div className="space-y-4 pt-1">
                {topFrequencySkills.map((item) => {
                  const widthPct = Math.round((item.jobCount / maxFreq) * 100);
                  const badge = getMasteryBadge(item.masteryScore);
                  return (
                    <div key={item.skillName} className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-zinc-800 dark:text-zinc-100 truncate">
                          {item.skillName}
                        </span>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <span className="text-[13px] text-zinc-400 font-mono tabular-nums">
                            {item.jobCount} 岗 / {item.companyCount} 企
                          </span>
                          <span
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[13px] font-medium ${badge.pill}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                            {item.mastery}
                          </span>
                        </div>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-indigo-600/80 dark:bg-indigo-400/80 transition-all duration-300"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Flat Hairline-Divided Skill Gap List (Zero Nested Cards) */}
            <div className="space-y-2">
              <div className="text-[13px] font-medium text-zinc-500 dark:text-zinc-400 pb-3 border-b border-slate-100 dark:border-zinc-800">
                优先待攻克缺口
              </div>
              {urgentGaps.length === 0 ? (
                <div className="py-6 text-sm text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  高频技能均已达到「熟练掌握」以上
                </div>
              ) : (
                <div className="divide-y divide-[#F1F5F9] dark:divide-zinc-800/80">
                  {urgentGaps.map((gap) => {
                    const isHigh = gap.priority === '高优先缺口';
                    return (
                      <div
                        key={gap.skillName}
                        className="flex items-center justify-between gap-4 py-3 px-2 -mx-2 rounded-lg hover:bg-slate-50/90 dark:hover:bg-zinc-800/40 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                isHigh ? 'bg-rose-500/80' : 'bg-amber-500/80'
                              }`}
                            />
                            <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                              {gap.skillName}
                            </span>
                            <span className="text-[13px] text-zinc-400">
                              {isHigh ? '高优先' : '需巩固'}
                            </span>
                          </div>
                          <div className="text-[13px] text-zinc-400 pl-3.5 mt-0.5 font-mono tabular-nums">
                            提及 {gap.jobCount} 次 · 缺口分 {gap.gapScore}
                          </div>
                        </div>

                        <select
                          value={gap.mastery}
                          onChange={(e) =>
                            upsertSkillMastery(
                              gap.skillName,
                              e.target.value as SkillMastery
                            )
                          }
                          className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-[13px] text-zinc-700 dark:text-zinc-200 cursor-pointer shrink-0 hover:border-zinc-400 transition-colors"
                          aria-label={`修改 ${gap.skillName} 掌握度`}
                        >
                          {SKILL_MASTERIES.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Row: Funnel + Snowball Project & Quick Algo */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none">
          <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
            秋招状态漏斗
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {JOB_STATUSES.filter((s) => s !== '已放弃').map((st) => {
              const count = scopedJobs.filter((j) => j.status === st).length;
              return (
                <div
                  key={st}
                  className="py-3 px-2 border-b border-slate-100 dark:border-zinc-800 text-center"
                >
                  <div className="text-[13px] text-zinc-500 dark:text-zinc-400">{st}</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-zinc-900 dark:text-zinc-50 mt-1">
                    {count}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none">
          {/* Today's Check-in quick strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-zinc-800">
            <div className="flex items-center gap-2 text-sm">
              <span
                className={`w-2 h-2 rounded-full ${
                  checkInStats.todayCheckedIn
                    ? 'bg-indigo-500'
                    : 'bg-slate-300 dark:bg-zinc-600'
                }`}
              />
              <span className="font-semibold text-zinc-900 dark:text-zinc-50">
                今日打卡
              </span>
              <span className="text-[13px] text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                {checkInStats.todayCheckedIn
                  ? `已打卡 · 连续 ${checkInStats.currentStreak} 天`
                  : `未打卡 · 连续 ${checkInStats.currentStreak} 天`}
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              {!checkInStats.todayCheckedIn && (
                <button
                  type="button"
                  onClick={() => quickCheckInToday()}
                  className="px-3 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white text-[13px] font-medium cursor-pointer transition-colors"
                >
                  一键保底打卡
                </button>
              )}
              <button
                type="button"
                onClick={onGoToStudy}
                className="text-[13px] text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
              >
                去打卡详情 →
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                滚雪球项目进度
              </h3>
              <span className="font-mono text-[13px] font-semibold tabular-nums text-zinc-700 dark:text-zinc-300">
                {doneMilestoneTasks} / {totalMilestoneTasks} ({milestonePct}%)
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-indigo-600/80 dark:bg-indigo-400/80 transition-all"
                style={{ width: `${milestonePct}%` }}
              />
            </div>
            <div className="text-[13px] text-zinc-500 dark:text-zinc-400">
              v0.1 → v0.5 总进度
            </div>
          </div>

          <form
            onSubmit={handleQuickAlgo}
            className="pt-4 border-t border-slate-100 dark:border-zinc-800 flex flex-wrap sm:flex-nowrap gap-2"
          >
            <select
              value={quickSource}
              onChange={(e) =>
                setQuickSource(e.target.value as '代码随想录' | 'Hot 100' | '其他')
              }
              className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2.5 py-2 text-[13px] text-zinc-700 dark:text-zinc-200"
            >
              <option value="代码随想录">代码随想录</option>
              <option value="Hot 100">Hot 100</option>
              <option value="其他">其他</option>
            </select>
            <input
              type="text"
              value={quickProblem}
              onChange={(e) => setQuickProblem(e.target.value)}
              placeholder="快捷打卡：如 704 二分查找"
              className="flex-1 min-w-[140px] rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-sm focus:border-zinc-400"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:text-zinc-900 text-sm font-medium flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              打卡
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
