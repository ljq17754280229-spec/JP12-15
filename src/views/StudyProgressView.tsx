import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarCheck,
  Check,
  CheckSquare,
  Code2,
  ExternalLink,
  Flame,
  Layers,
  ListChecks,
  PlayCircle,
  Plus,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { GITHUB_ROADMAP_ITEMS } from '../data/githubRoadmaps';
import {
  REPO_STUDY_STATUSES,
  ROADMAP_TRACKS,
  SKILL_CATEGORIES,
  SKILL_MASTERIES,
  type RepoStudyStatus,
  type RoadmapTrack,
  type SkillCategory,
  type SkillMastery,
} from '../types';
import {
  buildHeatmapWeeks,
  computeCheckInStats,
  getLocalDateKey,
  isCheckedIn,
} from '../utils/checkInAnalytics';
import { findSkillRecord, normalizeSkillName } from '../utils/skillAnalytics';

type StudySubTab = 'checkin' | 'github' | 'algo' | 'project' | 'roadmap' | 'skills';

const DURATION_PRESETS = [
  { minutes: 15, label: '15m 保底' },
  { minutes: 30, label: '30m 常规' },
  { minutes: 60, label: '60m 专注' },
  { minutes: 120, label: '120m+ 深度' },
];

const WEEKDAY_LABELS = ['一', '二', '三', '四', '五', '六', '日'];

const HEATMAP_LEVEL_CLASSES: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'bg-slate-100 dark:bg-zinc-800/80',
  1: 'bg-indigo-200 dark:bg-indigo-950',
  2: 'bg-indigo-400 dark:bg-indigo-800',
  3: 'bg-indigo-600 dark:bg-indigo-600',
  4: 'bg-indigo-800 dark:bg-indigo-400',
};

function getRepoStatusStyle(status: RepoStudyStatus): string {
  switch (status) {
    case '已看完':
      return 'border-emerald-200 dark:border-emerald-800/80 text-emerald-700 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/30';
    case '在看':
      return 'border-indigo-200 dark:border-indigo-800/80 text-indigo-700 dark:text-indigo-300 bg-indigo-50/70 dark:bg-indigo-950/30';
    case '已收藏':
      return 'border-slate-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 bg-slate-50 dark:bg-zinc-800/70';
    default:
      return 'border-slate-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 bg-white dark:bg-zinc-900';
  }
}

export function StudyProgressView() {
  const {
    state,
    addAlgoLog,
    deleteAlgoLog,
    updateAlgoCounts,
    toggleMilestoneTask,
    addMilestoneTask,
    deleteMilestoneTask,
    toggleStudyTask,
    addStudyTask,
    deleteStudyTask,
    upsertSkillMastery,
    deleteSkill,
    saveCheckIn,
    deleteCheckIn,
    quickCheckInToday,
    setWeeklyCheckInGoal,
    addHabitItem,
    deleteHabitItem,
    setGithubRepoStatus,
    addCustomGithubRepo,
    deleteCustomGithubRepo,
  } = useApp();

  const [subTab, setSubTab] = useState<StudySubTab>('checkin');

  // Check-in state
  const todayKey = getLocalDateKey();
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const selectedRecord = state.checkIn.records[selectedDate];
  const [draftHabitIds, setDraftHabitIds] = useState<string[]>(selectedRecord?.habitIds ?? []);
  const [draftMinutes, setDraftMinutes] = useState<number>(selectedRecord?.minutes ?? 30);
  const [draftNote, setDraftNote] = useState<string>(selectedRecord?.note ?? '');
  const [saveFeedback, setSaveFeedback] = useState<string>('');
  const [addingHabit, setAddingHabit] = useState(false);
  const [newHabitLabel, setNewHabitLabel] = useState('');
  const [newHabitHint, setNewHabitHint] = useState('');
  const [editingHabits, setEditingHabits] = useState(false);

  useEffect(() => {
    const rec = state.checkIn.records[selectedDate];
    setDraftHabitIds(rec?.habitIds ?? []);
    setDraftMinutes(rec?.minutes ?? 30);
    setDraftNote(rec?.note ?? '');
  }, [selectedDate, state.checkIn.records]);

  const checkInStats = useMemo(
    () => computeCheckInStats(state.checkIn, todayKey),
    [state.checkIn, todayKey]
  );

  const heatmapWeeks = useMemo(
    () => buildHeatmapWeeks(state.checkIn, 12, todayKey),
    [state.checkIn, todayKey]
  );

  const habitLabelMap = useMemo(
    () => new Map(state.checkIn.habits.map((h) => [h.id, h.label])),
    [state.checkIn.habits]
  );

  const recentCheckIns = useMemo(
    () =>
      Object.values(state.checkIn.records)
        .filter((r) => isCheckedIn(r) || r.note.trim().length > 0)
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 20),
    [state.checkIn.records]
  );

  const weekPct = Math.min(
    100,
    Math.round((checkInStats.weekCheckedDays / Math.max(1, checkInStats.weeklyGoalDays)) * 100)
  );

  // GitHub Roadmaps state
  const [trackFilter, setTrackFilter] = useState<'全部' | RoadmapTrack>('全部');
  const [showAddRepo, setShowAddRepo] = useState(false);
  const [repoTrack, setRepoTrack] = useState<RoadmapTrack>('机器人软件');
  const [repoTitle, setRepoTitle] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [repoFocus, setRepoFocus] = useState('');

  const allGithubRepos = useMemo(
    () => [...state.customGithubRepos, ...GITHUB_ROADMAP_ITEMS],
    [state.customGithubRepos]
  );

  const repoStatusCounts = useMemo(() => {
    let starred = 0;
    let learning = 0;
    let mastered = 0;
    for (const item of allGithubRepos) {
      const st = state.githubRepoStatus[item.id] ?? '未开始';
      if (st === '已收藏') starred += 1;
      else if (st === '在看') learning += 1;
      else if (st === '已看完') mastered += 1;
    }
    return { starred, learning, mastered };
  }, [allGithubRepos, state.githubRepoStatus]);

  const visibleTracks = useMemo(
    () => (trackFilter === '全部' ? ROADMAP_TRACKS : [trackFilter]),
    [trackFilter]
  );

  // Existing tabs state

  const [problem, setProblem] = useState('');
  const [source, setSource] = useState<'代码随想录' | 'Hot 100' | '其他'>('代码随想录');
  const [difficulty, setDifficulty] = useState<'简单' | '中等' | '困难'>('简单');
  const [algoNote, setAlgoNote] = useState('');

  const [milestoneInputs, setMilestoneInputs] = useState<Record<string, string>>({});

  const [newTaskPhase, setNewTaskPhase] = useState('第 1 站 · C++ 补课（≤ 1 个月）');
  const [newTaskTitle, setNewTaskTitle] = useState('');

  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillCat, setNewSkillCat] = useState<SkillCategory>('C++核心');
  const [newSkillMastery, setNewSkillMastery] = useState<SkillMastery>('了解概念');

  const phases = useMemo(() => {
    const order = [
      '第 1 站 · C++ 补课（≤ 1 个月）',
      '第 2 站 · CMake 与工程起步',
      '第 3 站 · Linux 网络与排错',
      '第 4 站 · ROS2 进阶与合流',
      '第 5 站 · 算法副线与秋招冲刺',
    ];
    const extras = Array.from(new Set(state.studyTasks.map((t) => t.phase))).filter(
      (p) => !order.includes(p)
    );
    return [...order, ...extras];
  }, [state.studyTasks]);

  const discoveredFromJds = useMemo(() => {
    const missing = new Set<string>();
    for (const job of state.jobs) {
      for (const tag of job.skills) {
        const norm = normalizeSkillName(tag);
        if (norm && !findSkillRecord(state.skills, norm)) {
          missing.add(norm);
        }
      }
    }
    return Array.from(missing);
  }, [state.jobs, state.skills]);

  const handleAddAlgo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!problem.trim()) return;
    addAlgoLog({
      problem: problem.trim(),
      source,
      difficulty,
      note: algoNote.trim(),
    });
    setProblem('');
    setAlgoNote('');
  };

  const handleAddRoadmapTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    addStudyTask(newTaskPhase, newTaskTitle.trim());
    setNewTaskTitle('');
  };

  const handleAddSkill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSkillName.trim()) return;
    upsertSkillMastery(newSkillName.trim(), newSkillMastery, newSkillCat);
    setNewSkillName('');
  };

  const handleToggleDraftHabit = (habitId: string) => {
    setDraftHabitIds((prev) =>
      prev.includes(habitId) ? prev.filter((id) => id !== habitId) : [...prev, habitId]
    );
  };

  const handleSaveCheckIn = (e: React.FormEvent) => {
    e.preventDefault();
    saveCheckIn(selectedDate, {
      habitIds: draftHabitIds,
      minutes: draftMinutes,
      note: draftNote,
    });
    setSaveFeedback(selectedDate === todayKey ? '今日打卡已保存' : `已更新 ${selectedDate}`);
    window.setTimeout(() => setSaveFeedback(''), 2400);
  };

  const handleAddHabit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHabitLabel.trim()) return;
    addHabitItem(newHabitLabel, newHabitHint);
    setNewHabitLabel('');
    setNewHabitHint('');
    setAddingHabit(false);
  };

  const handleAddCustomRepo = (e: React.FormEvent) => {
    e.preventDefault();
    const rawUrl = repoUrl.trim();
    const normalizedUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    if (!repoTitle.trim() || !rawUrl) return;
    const isBili = /bilibili\.com/i.test(normalizedUrl);
    addCustomGithubRepo({
      track: repoTrack,
      repo: isBili ? 'B站 · 自定义' : '自定义课程',
      title: repoTitle.trim(),
      url: normalizedUrl,
      summary: '手动添加的视频课程或学习入口',
      focus: repoFocus.trim() || '按需跟看重点章节',
      skip: '',
    });
    setRepoTitle('');
    setRepoUrl('');
    setRepoFocus('');
    setShowAddRepo(false);
  };

  const carlPct = Math.min(
    100,
    Math.round((state.algoTracker.carlDone / Math.max(1, state.algoTracker.carlTarget)) * 100)
  );
  const hotPct = Math.min(
    100,
    Math.round(
      (state.algoTracker.hot100Done / Math.max(1, state.algoTracker.hot100Target)) * 100
    )
  );

  const inputClass =
    'rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:border-zinc-400';

  return (
    <div className="space-y-6">
      {/* Clean Underline Sub-Tabs */}
      <div className="flex flex-wrap gap-6 border-b border-slate-200 dark:border-zinc-800">
        {[
          { id: 'checkin' as const, label: '每日打卡', icon: CalendarCheck },
          { id: 'github' as const, label: '视频课程', icon: PlayCircle },
          { id: 'algo' as const, label: '刷题打卡', icon: Code2 },
          { id: 'project' as const, label: '滚雪球项目', icon: Layers },
          { id: 'roadmap' as const, label: '路线清单', icon: ListChecks },
          { id: 'skills' as const, label: '技能掌握度', icon: Sparkles },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`pb-3 -mb-px text-sm border-b-2 transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                active
                  ? 'border-zinc-900 dark:border-zinc-100 text-zinc-900 dark:text-zinc-50 font-semibold'
                  : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 font-medium'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: DAILY CHECK-IN */}
      {subTab === 'checkin' && (
        <div className="space-y-5">
          {/* 4-card summary strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none">
              <div className="flex items-center justify-between text-sm text-zinc-500 dark:text-zinc-400">
                <span>今日状态</span>
                <span
                  className={`w-2 h-2 rounded-full ${
                    checkInStats.todayCheckedIn ? 'bg-indigo-500' : 'bg-slate-300 dark:bg-zinc-600'
                  }`}
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[26px] leading-none font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                  {checkInStats.todayCheckedIn ? '已打卡' : '未打卡'}
                </span>
                {!checkInStats.todayCheckedIn && (
                  <button
                    type="button"
                    onClick={() => {
                      quickCheckInToday();
                      setSelectedDate(todayKey);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white text-[13px] font-medium cursor-pointer shrink-0 transition-colors"
                  >
                    保底打卡 (15m)
                  </button>
                )}
              </div>
              <div className="text-[13px] text-zinc-500 dark:text-zinc-400">
                {checkInStats.todayCheckedIn
                  ? `今日已投入 ${state.checkIn.records[todayKey]?.minutes ?? 0} 分钟`
                  : '哪怕 15 分钟保底也算数'}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none">
              <div className="flex items-center justify-between text-sm text-zinc-500 dark:text-zinc-400">
                <span>当前连续</span>
                <Flame className="w-4 h-4 text-zinc-400 dark:text-zinc-500" />
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-[30px] leading-none font-bold font-mono tabular-nums tracking-tight text-zinc-900 dark:text-zinc-50">
                  {checkInStats.currentStreak}
                </span>
                <span className="text-sm font-normal text-zinc-400">天</span>
              </div>
              <div className="text-[13px] text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                最长 {checkInStats.longestStreak} 天
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none">
              <div className="flex items-center justify-between gap-2 text-sm text-zinc-500 dark:text-zinc-400">
                <span>本周节奏</span>
                <select
                  value={checkInStats.weeklyGoalDays}
                  onChange={(e) => setWeeklyCheckInGoal(Number(e.target.value))}
                  className="text-[13px] rounded-md border border-slate-200 dark:border-zinc-700 bg-transparent px-1.5 py-0.5 text-zinc-600 dark:text-zinc-300 cursor-pointer"
                  aria-label="设置每周弹性目标天数"
                >
                  {[3, 4, 5, 6, 7].map((d) => (
                    <option key={d} value={d} className="bg-white dark:bg-zinc-900">
                      目标 {d} 天/周
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-[30px] leading-none font-bold font-mono tabular-nums tracking-tight text-zinc-900 dark:text-zinc-50">
                    {checkInStats.weekCheckedDays}
                  </span>
                  <span className="text-sm font-normal text-zinc-400 font-mono">
                    / {checkInStats.weeklyGoalDays} 天
                  </span>
                </div>
                {checkInStats.weeklyGoalMet && (
                  <span className="text-[13px] text-indigo-600 dark:text-indigo-400 font-medium">
                    本周达标
                  </span>
                )}
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-indigo-600/80 dark:bg-indigo-400/80 transition-all"
                  style={{ width: `${weekPct}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none">
              <div className="flex items-center justify-between text-sm text-zinc-500 dark:text-zinc-400">
                <span>累计坚持</span>
                <CalendarCheck className="w-4 h-4 text-zinc-400 dark:text-zinc-500" />
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-[30px] leading-none font-bold font-mono tabular-nums tracking-tight text-zinc-900 dark:text-zinc-50">
                  {checkInStats.totalDays}
                </span>
                <span className="text-sm font-normal text-zinc-400">天</span>
              </div>
              <div className="text-[13px] text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                累计 {(checkInStats.totalMinutes / 60).toFixed(1)} 小时
              </div>
            </div>
          </div>

          {/* Selected Day Editor */}
          <form
            onSubmit={handleSaveCheckIn}
            className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h4 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                  {selectedDate === todayKey ? '今日打卡' : `补卡 / 编辑 · ${selectedDate}`}
                </h4>
                <span className="font-mono text-[13px] text-zinc-400">{selectedDate}</span>
                {selectedDate !== todayKey && (
                  <button
                    type="button"
                    onClick={() => setSelectedDate(todayKey)}
                    className="text-[13px] text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    回到今天
                  </button>
                )}
              </div>
              <div className="flex items-center gap-3 text-[13px]">
                <button
                  type="button"
                  onClick={() => setEditingHabits((v) => !v)}
                  className="text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                >
                  {editingHabits ? '完成管理' : '管理习惯'}
                </button>
                <button
                  type="button"
                  onClick={() => setAddingHabit((v) => !v)}
                  className="text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  自定义习惯
                </button>
              </div>
            </div>

            {addingHabit && (
              <div className="flex flex-wrap gap-2 pb-4 border-b border-slate-100 dark:border-zinc-800">
                <input
                  type="text"
                  value={newHabitLabel}
                  onChange={(e) => setNewHabitLabel(e.target.value)}
                  placeholder="习惯名称，如：读 1 篇 C++ 笔记"
                  className={`flex-1 min-w-[160px] ${inputClass}`}
                />
                <input
                  type="text"
                  value={newHabitHint}
                  onChange={(e) => setNewHabitHint(e.target.value)}
                  placeholder="简短说明（选填）"
                  className={`flex-1 min-w-[160px] ${inputClass}`}
                />
                <button
                  type="button"
                  onClick={handleAddHabit}
                  className="px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:text-zinc-900 text-sm font-medium cursor-pointer shrink-0"
                >
                  添加
                </button>
                <button
                  type="button"
                  onClick={() => setAddingHabit(false)}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 text-sm text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer shrink-0"
                >
                  取消
                </button>
              </div>
            )}

            {/* Habit toggle chips */}
            <div className="space-y-2.5">
              <div className="text-[13px] font-medium text-zinc-500 dark:text-zinc-400">
                今天做了什么（点选即可）
              </div>
              <div className="flex flex-wrap gap-2.5">
                {state.checkIn.habits.map((habit) => {
                  const selected = draftHabitIds.includes(habit.id);
                  return (
                    <div key={habit.id} className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleToggleDraftHabit(habit.id)}
                        title={habit.hint || habit.label}
                        className={`px-3.5 py-2 rounded-lg border text-sm font-medium flex items-center gap-2 transition-colors cursor-pointer ${
                          selected
                            ? 'border-indigo-500/80 bg-indigo-50/90 text-indigo-700 dark:border-indigo-500/70 dark:bg-indigo-950/50 dark:text-indigo-200'
                            : 'border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-zinc-500'
                        }`}
                      >
                        <span
                          className={`w-4 h-4 rounded-sm flex items-center justify-center shrink-0 border ${
                            selected
                              ? 'border-indigo-600 bg-indigo-600 text-white dark:border-indigo-400 dark:bg-indigo-500'
                              : 'border-slate-300 dark:border-zinc-600'
                          }`}
                        >
                          {selected && <Check className="w-3 h-3" />}
                        </span>
                        <span>{habit.label}</span>
                      </button>
                      {editingHabits && (
                        <button
                          type="button"
                          onClick={() => {
                            deleteHabitItem(habit.id);
                            setDraftHabitIds((prev) => prev.filter((id) => id !== habit.id));
                          }}
                          className="p-1.5 rounded-md text-zinc-400 hover:text-rose-500 cursor-pointer"
                          aria-label={`删除习惯 ${habit.label}`}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Duration pills */}
            <div className="space-y-2.5">
              <div className="text-[13px] font-medium text-zinc-500 dark:text-zinc-400">
                投入时长
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {DURATION_PRESETS.map((preset) => {
                  const active =
                    preset.minutes === 120
                      ? draftMinutes >= 120
                      : draftMinutes === preset.minutes;
                  return (
                    <button
                      key={preset.minutes}
                      type="button"
                      onClick={() => setDraftMinutes(preset.minutes)}
                      className={`px-3 py-1.5 rounded-lg border text-[13px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                          : 'border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:border-zinc-400'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
                <div className="flex items-center gap-1.5 ml-1">
                  <input
                    type="number"
                    min={0}
                    max={960}
                    step={5}
                    value={draftMinutes}
                    onChange={(e) => setDraftMinutes(Math.max(0, Number(e.target.value) || 0))}
                    className={`w-20 font-mono tabular-nums ${inputClass}`}
                    aria-label="自定义分钟数"
                  />
                  <span className="text-[13px] text-zinc-400">分钟</span>
                </div>
              </div>
            </div>

            {/* Note + Save */}
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 pt-1">
              <input
                type="text"
                value={draftNote}
                onChange={(e) => setDraftNote(e.target.value)}
                placeholder="一句话记录今天学了什么或踩了什么坑（选填）"
                className={`flex-1 min-w-[200px] ${inputClass}`}
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white text-sm font-medium cursor-pointer shrink-0 transition-colors"
              >
                保存打卡
              </button>
              {selectedRecord && (
                <button
                  type="button"
                  onClick={() => {
                    deleteCheckIn(selectedDate);
                    setSaveFeedback('已清除该日记录');
                    window.setTimeout(() => setSaveFeedback(''), 2000);
                  }}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 text-sm text-zinc-500 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-200 dark:hover:border-rose-800 cursor-pointer shrink-0 transition-colors"
                >
                  清除当天
                </button>
              )}
            </div>
            {saveFeedback && (
              <div className="text-[13px] text-indigo-600 dark:text-indigo-400 font-medium">
                {saveFeedback}
              </div>
            )}
          </form>

          {/* 12-Week GitHub-Style Heatmap */}
          <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                近 12 周打卡热力图
              </h4>
              <span className="text-[13px] text-zinc-400">
                点击任意方块可查看或补卡
              </span>
            </div>

            <div className="overflow-x-auto pb-1">
              <div className="inline-flex flex-col gap-1.5 min-w-max">
                {/* Month labels */}
                <div className="flex items-center gap-1.5 pl-8">
                  {heatmapWeeks.map((week, idx) => (
                    <div
                      key={idx}
                      className="w-7 text-[13px] text-zinc-400 font-medium leading-none truncate"
                    >
                      {week.monthLabel}
                    </div>
                  ))}
                </div>

                {/* Grid rows (Mon..Sun) */}
                <div className="flex gap-2">
                  <div className="flex flex-col gap-1.5 pr-1">
                    {WEEKDAY_LABELS.map((label, rowIdx) => (
                      <div
                        key={label}
                        className="h-7 flex items-center text-[13px] text-zinc-400 leading-none"
                      >
                        {rowIdx === 0 || rowIdx === 2 || rowIdx === 4 ? label : ''}
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-1.5">
                    {heatmapWeeks.map((week, wIdx) => (
                      <div key={wIdx} className="flex flex-col gap-1.5">
                        {week.days.map((day) => {
                          const isSelected = day.dateKey === selectedDate;
                          const habitNames =
                            day.record?.habitIds
                              .map((id) => habitLabelMap.get(id) ?? id)
                              .join('、') ?? '';
                          const titleParts = [day.dateKey];
                          if (day.isFuture) {
                            titleParts.push('未来日期');
                          } else if (day.record && isCheckedIn(day.record)) {
                            titleParts.push(`${day.record.minutes} 分钟`);
                            if (habitNames) titleParts.push(habitNames);
                            if (day.record.note) titleParts.push(day.record.note);
                          } else {
                            titleParts.push('未打卡');
                          }

                          return (
                            <button
                              key={day.dateKey}
                              type="button"
                              disabled={day.isFuture}
                              onClick={() => setSelectedDate(day.dateKey)}
                              title={titleParts.join(' · ')}
                              aria-label={titleParts.join(' ')}
                              className={`w-7 h-7 rounded-[6px] transition-colors ${
                                day.isFuture
                                  ? 'border border-dashed border-slate-200 dark:border-zinc-800 bg-transparent cursor-default'
                                  : `${HEATMAP_LEVEL_CLASSES[day.level]} cursor-pointer hover:opacity-85`
                              } ${
                                isSelected
                                  ? 'ring-2 ring-zinc-900 dark:ring-zinc-100 ring-offset-2 ring-offset-white dark:ring-offset-zinc-900'
                                  : day.isToday && !day.isFuture
                                  ? 'ring-1 ring-indigo-500/60'
                                  : ''
                              }`}
                            />
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1 text-[13px] text-zinc-400">
              <span>少</span>
              {([0, 1, 2, 3, 4] as const).map((lvl) => (
                <span
                  key={lvl}
                  className={`w-3.5 h-3.5 rounded-[4px] ${HEATMAP_LEVEL_CLASSES[lvl]}`}
                />
              ))}
              <span>多</span>
            </div>
          </div>

          {/* Recent Check-in Log */}
          <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none">
            <h4 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 pb-2 border-b border-slate-100 dark:border-zinc-800">
              最近打卡记录 ({recentCheckIns.length})
            </h4>
            {recentCheckIns.length === 0 ? (
              <p className="text-sm text-zinc-400 py-6 text-center">
                还没有打卡记录，点击上方「保底打卡」或保存今天第一条记录吧
              </p>
            ) : (
              <div className="divide-y divide-[#F1F5F9] dark:divide-zinc-800/80">
                {recentCheckIns.map((rec) => (
                  <div
                    key={rec.date}
                    className="py-3 flex items-center justify-between gap-3 text-sm hover:bg-slate-50/70 dark:hover:bg-zinc-800/30 px-2 -mx-2 rounded-lg transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono tabular-nums text-[13px] text-zinc-500 dark:text-zinc-400">
                          {rec.date}
                        </span>
                        <span className="font-mono tabular-nums text-[13px] font-medium text-indigo-700 dark:text-indigo-300">
                          {rec.minutes} 分钟
                        </span>
                        {rec.habitIds.map((hid) => (
                          <span
                            key={hid}
                            className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 text-[13px]"
                          >
                            {habitLabelMap.get(hid) ?? hid}
                          </span>
                        ))}
                      </div>
                      {rec.note && (
                        <p className="text-[13px] text-zinc-500 dark:text-zinc-400">{rec.note}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setSelectedDate(rec.date)}
                        className="text-[13px] text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                      >
                        编辑
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteCheckIn(rec.date)}
                        className="p-1.5 text-zinc-400 hover:text-rose-500 cursor-pointer"
                        aria-label={`删除 ${rec.date} 打卡记录`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: CURATED GITHUB ROADMAPS */}
      {subTab === 'github' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {(['全部', ...ROADMAP_TRACKS] as const).map((track) => {
                const count =
                  track === '全部'
                    ? allGithubRepos.length
                    : allGithubRepos.filter((r) => r.track === track).length;
                const active = trackFilter === track;
                return (
                  <button
                    key={track}
                    type="button"
                    onClick={() => setTrackFilter(track)}
                    className={`px-3 py-1.5 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                        : 'bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:border-zinc-400'
                    }`}
                  >
                    {track}{' '}
                    <span className="font-mono tabular-nums opacity-70">{count}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-3 text-[13px] text-zinc-500 dark:text-zinc-400">
              <span className="font-mono tabular-nums">
                已收藏 {repoStatusCounts.starred} · 在看 {repoStatusCounts.learning} · 已看完{' '}
                {repoStatusCounts.mastered}
              </span>
              <button
                type="button"
                onClick={() => setShowAddRepo((v) => !v)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 font-medium flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                收藏课程
              </button>
            </div>
          </div>

          {showAddRepo && (
            <form
              onSubmit={handleAddCustomRepo}
              className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none"
            >
              <div className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                添加自定义视频课程
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <select
                  value={repoTrack}
                  onChange={(e) => setRepoTrack(e.target.value as RoadmapTrack)}
                  className={inputClass}
                >
                  {ROADMAP_TRACKS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  value={repoTitle}
                  onChange={(e) => setRepoTitle(e.target.value)}
                  placeholder="课程名，如：B站 ROS2 导航实战"
                  className={inputClass}
                />
                <input
                  type="text"
                  required
                  value={repoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                  placeholder="https://www.bilibili.com/video/..."
                  className={inputClass}
                />
              </div>
              <div className="flex flex-wrap sm:flex-nowrap gap-2">
                <input
                  type="text"
                  value={repoFocus}
                  onChange={(e) => setRepoFocus(e.target.value)}
                  placeholder="重点看哪块（选填）"
                  className={`flex-1 ${inputClass}`}
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:text-zinc-900 text-sm font-medium cursor-pointer shrink-0"
                >
                  添加
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddRepo(false)}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 text-sm text-zinc-500 cursor-pointer shrink-0"
                >
                  取消
                </button>
              </div>
            </form>
          )}

          {visibleTracks.map((track) => {
            const items = allGithubRepos.filter((r) => r.track === track);
            if (items.length === 0) return null;
            return (
              <div
                key={track}
                className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-1 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none"
              >
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
                  <h4 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                    {track}
                  </h4>
                  <span className="text-[13px] font-mono tabular-nums text-zinc-400">
                    {items.length} 门课程
                  </span>
                </div>

                <div className="divide-y divide-[#F1F5F9] dark:divide-zinc-800/80">
                  {items.map((item) => {
                    const status = state.githubRepoStatus[item.id] ?? '未开始';
                    return (
                      <div
                        key={item.id}
                        className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-zinc-800/30 px-2 -mx-2 rounded-lg transition-colors"
                      >
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[15px] font-semibold text-zinc-900 dark:text-zinc-50 hover:text-indigo-600 dark:hover:text-indigo-400 inline-flex items-center gap-1.5"
                            >
                              <PlayCircle className="w-4 h-4 shrink-0 text-indigo-600/80 dark:text-indigo-400/80" />
                              <span>{item.title}</span>
                              <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-60" />
                            </a>
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 text-[13px]">
                              {item.repo}
                            </span>
                            {item.starter && (
                              <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 text-[13px] font-medium">
                                研一先看
                              </span>
                            )}
                          </div>
                          {item.summary && (
                            <div className="text-sm text-zinc-600 dark:text-zinc-300">
                              {item.summary}
                            </div>
                          )}
                          <div className="text-[13px] space-y-0.5 pt-0.5">
                            {item.focus && (
                              <div className="text-zinc-600 dark:text-zinc-300">
                                <span className="text-zinc-400">重点看：</span>
                                {item.focus}
                              </div>
                            )}
                            {item.skip && (
                              <div className="text-zinc-500 dark:text-zinc-400">
                                <span className="text-zinc-400">跳过：</span>
                                {item.skip}
                              </div>
                            )}
                            {item.companionUrl && (
                              <div className="pt-1">
                                <a
                                  href={item.companionUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[13px] text-zinc-500 hover:text-indigo-600 dark:text-zinc-400 dark:hover:text-indigo-400"
                                >
                                  <BookOpen className="w-3.5 h-3.5 shrink-0" />
                                  <span>配套文档/代码：{item.companionLabel ?? '查看资料'}</span>
                                  <ExternalLink className="w-3 h-3 shrink-0 opacity-60" />
                                </a>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <select
                            value={status}
                            onChange={(e) =>
                              setGithubRepoStatus(item.id, e.target.value as RepoStudyStatus)
                            }
                            aria-label={`更新 ${item.title} 学习状态`}
                            className={`rounded-lg border px-2.5 py-1.5 text-[13px] font-medium cursor-pointer transition-colors ${getRepoStatusStyle(
                              status
                            )}`}
                          >
                            {REPO_STUDY_STATUSES.map((st) => (
                              <option
                                key={st}
                                value={st}
                                className="bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                              >
                                {st}
                              </option>
                            ))}
                          </select>
                          {item.custom && (
                            <button
                              type="button"
                              onClick={() => deleteCustomGithubRepo(item.id)}
                              className="p-1.5 text-zinc-400 hover:text-rose-500 cursor-pointer"
                              aria-label={`删除 ${item.title}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: ALGO TRACKER */}
      {subTab === 'algo' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-zinc-700 dark:text-zinc-200">
                  代码随想录（一刷）
                </h4>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      updateAlgoCounts({
                        carlDone: Math.max(0, state.algoTracker.carlDone - 1),
                      })
                    }
                    className="w-8 h-8 rounded-lg border border-slate-200 dark:border-zinc-700 text-sm hover:bg-slate-50 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    -1
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateAlgoCounts({ carlDone: state.algoTracker.carlDone + 1 })
                    }
                    className="w-8 h-8 rounded-lg bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 text-sm font-medium hover:bg-zinc-800 cursor-pointer"
                  >
                    +1
                  </button>
                </div>
              </div>
              <div className="flex items-baseline justify-between font-mono">
                <span className="text-3xl font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                  {state.algoTracker.carlDone}
                  <span className="text-sm font-normal text-zinc-400">
                    {' '}
                    / {state.algoTracker.carlTarget} 题
                  </span>
                </span>
                <span className="text-sm text-zinc-500">{carlPct}%</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-indigo-600/80 dark:bg-indigo-400/80 transition-all"
                  style={{ width: `${carlPct}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-zinc-700 dark:text-zinc-200">
                  LeetCode Hot 100（二刷）
                </h4>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      updateAlgoCounts({
                        hot100Done: Math.max(0, state.algoTracker.hot100Done - 1),
                      })
                    }
                    className="w-8 h-8 rounded-lg border border-slate-200 dark:border-zinc-700 text-sm hover:bg-slate-50 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    -1
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateAlgoCounts({ hot100Done: state.algoTracker.hot100Done + 1 })
                    }
                    className="w-8 h-8 rounded-lg bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 text-sm font-medium hover:bg-zinc-800 cursor-pointer"
                  >
                    +1
                  </button>
                </div>
              </div>
              <div className="flex items-baseline justify-between font-mono">
                <span className="text-3xl font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                  {state.algoTracker.hot100Done}
                  <span className="text-sm font-normal text-zinc-400">
                    {' '}
                    / {state.algoTracker.hot100Target} 题
                  </span>
                </span>
                <span className="text-sm text-zinc-500">{hotPct}%</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-indigo-600/80 dark:bg-indigo-400/80 transition-all"
                  style={{ width: `${hotPct}%` }}
                />
              </div>
            </div>
          </div>

          <form
            onSubmit={handleAddAlgo}
            className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none"
          >
            <h4 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">新增打卡</h4>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <input
                type="text"
                required
                value={problem}
                onChange={(e) => setProblem(e.target.value)}
                placeholder="题号与题名，如：704 二分查找"
                className={`sm:col-span-2 ${inputClass}`}
              />
              <select
                value={source}
                onChange={(e) =>
                  setSource(e.target.value as '代码随想录' | 'Hot 100' | '其他')
                }
                className={inputClass}
              >
                <option value="代码随想录">代码随想录</option>
                <option value="Hot 100">Hot 100</option>
                <option value="其他">其他</option>
              </select>
              <select
                value={difficulty}
                onChange={(e) =>
                  setDifficulty(e.target.value as '简单' | '中等' | '困难')
                }
                className={inputClass}
              >
                <option value="简单">简单</option>
                <option value="中等">中等</option>
                <option value="困难">困难</option>
              </select>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={algoNote}
                onChange={(e) => setAlgoNote(e.target.value)}
                placeholder="一句话复盘（选填）"
                className={`flex-1 ${inputClass}`}
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:text-zinc-900 text-sm font-medium flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                记录
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none">
            <h4 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 pb-2 border-b border-slate-100 dark:border-zinc-800">
              历史记录 ({state.algoTracker.logs.length})
            </h4>
            {state.algoTracker.logs.length === 0 ? (
              <p className="text-sm text-zinc-400 py-6 text-center">
                暂无记录
              </p>
            ) : (
              <div className="divide-y divide-[#F1F5F9] dark:divide-zinc-800/80">
                {state.algoTracker.logs.map((log) => (
                  <div
                    key={log.id}
                    className="py-3 flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-mono text-[13px] text-zinc-400">{log.date}</span>
                        <span className="font-medium text-zinc-900 dark:text-zinc-100">{log.problem}</span>
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 text-[13px]">
                          {log.source}
                        </span>
                        <span className="text-[13px] text-zinc-500">{log.difficulty}</span>
                      </div>
                      {log.note && (
                        <p className="text-[13px] text-zinc-500 mt-0.5">{log.note}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteAlgoLog(log.id)}
                      className="p-1.5 text-zinc-400 hover:text-rose-500 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: SNOWBALL PROJECT */}
      {subTab === 'project' && (
        <div className="space-y-4">
          {state.projectMilestones.map((m) => {
            const done = m.tasks.filter((t) => t.done).length;
            const pct = m.tasks.length > 0 ? Math.round((done / m.tasks.length) * 100) : 0;
            const draft = milestoneInputs[m.id] ?? '';

            return (
              <div
                key={m.id}
                className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="px-2 py-0.5 rounded-md bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 text-[13px] font-mono font-semibold">
                        {m.version}
                      </span>
                      <h4 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                        {m.title}
                      </h4>
                    </div>
                    <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
                      {m.summary}
                    </p>
                  </div>
                  <span className="text-sm font-mono font-semibold tabular-nums text-zinc-700 dark:text-zinc-300">
                    {done} / {m.tasks.length} ({pct}%)
                  </span>
                </div>

                <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-indigo-600/80 dark:bg-indigo-400/80 transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="divide-y divide-[#F1F5F9] dark:divide-zinc-800/80">
                  {m.tasks.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-2 py-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => toggleMilestoneTask(m.id, t.id)}
                        className="flex items-center gap-3 text-left text-sm flex-1 cursor-pointer"
                      >
                        {t.done ? (
                          <CheckSquare className="w-4 h-4 text-zinc-900 dark:text-zinc-100 shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-zinc-300 dark:text-zinc-600 shrink-0" />
                        )}
                        <span className={t.done ? 'line-through text-zinc-400' : 'text-zinc-800 dark:text-zinc-200'}>
                          {t.text}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMilestoneTask(m.id, t.id)}
                        className="p-1 text-zinc-300 hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!draft.trim()) return;
                    addMilestoneTask(m.id, draft);
                    setMilestoneInputs((prev) => ({ ...prev, [m.id]: '' }));
                  }}
                  className="flex gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800"
                >
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) =>
                      setMilestoneInputs((prev) => ({ ...prev, [m.id]: e.target.value }))
                    }
                    placeholder={`追加 ${m.version} 子任务...`}
                    className={`flex-1 ${inputClass}`}
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800 text-sm font-medium cursor-pointer"
                  >
                    + 添加
                  </button>
                </form>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: ROADMAP CHECKLIST */}
      {subTab === 'roadmap' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddRoadmapTask}
            className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 flex flex-wrap gap-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none"
          >
            <select
              value={newTaskPhase}
              onChange={(e) => setNewTaskPhase(e.target.value)}
              className={inputClass}
            >
              {phases.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="新增阶段待办..."
              className={`flex-1 min-w-[200px] ${inputClass}`}
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:text-zinc-900 text-sm font-medium cursor-pointer"
            >
              + 添加
            </button>
          </form>

          {phases.map((phase) => {
            const list = state.studyTasks.filter((t) => t.phase === phase);
            if (list.length === 0) return null;
            const done = list.filter((t) => t.done).length;
            return (
              <div
                key={phase}
                className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none"
              >
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-zinc-800">
                  <h4 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                    {phase}
                  </h4>
                  <span className="text-sm font-mono tabular-nums text-zinc-500">
                    {done} / {list.length}
                  </span>
                </div>
                <div className="divide-y divide-[#F1F5F9] dark:divide-zinc-800/80">
                  {list.map((task) => (
                    <div
                      key={task.id}
                      className="flex items-center justify-between gap-2 py-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => toggleStudyTask(task.id)}
                        className="flex items-center gap-3 text-left text-sm flex-1 cursor-pointer"
                      >
                        {task.done ? (
                          <CheckSquare className="w-4 h-4 text-zinc-900 dark:text-zinc-100 shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-zinc-300 dark:text-zinc-600 shrink-0" />
                        )}
                        <span className={task.done ? 'line-through text-zinc-400' : 'text-zinc-800 dark:text-zinc-200'}>
                          {task.title}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteStudyTask(task.id)}
                        className="p-1 text-zinc-300 hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 4: SKILL MATRIX */}
      {subTab === 'skills' && (
        <div className="space-y-4">
          {discoveredFromJds.length > 0 && (
            <div className="rounded-xl border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-950/20 p-4 space-y-2.5">
              <div className="text-sm font-medium text-amber-800 dark:text-amber-300">
                来自 JD 的新技能（点击纳入）
              </div>
              <div className="flex flex-wrap gap-2">
                {discoveredFromJds.map((sk) => (
                  <button
                    key={sk}
                    type="button"
                    onClick={() => upsertSkillMastery(sk, '未开始', '其他', '来自官网 JD 技能要求')}
                    className="px-3 py-1 rounded-full text-[13px] bg-white dark:bg-zinc-900 border border-amber-300/80 dark:border-amber-700 text-amber-800 dark:text-amber-300 hover:bg-amber-50 cursor-pointer"
                  >
                    + {sk}
                  </button>
                ))}
              </div>
            </div>
          )}

          <form
            onSubmit={handleAddSkill}
            className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 flex flex-wrap gap-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none"
          >
            <input
              type="text"
              value={newSkillName}
              onChange={(e) => setNewSkillName(e.target.value)}
              placeholder="新增技能名称..."
              className={`flex-1 min-w-[180px] ${inputClass}`}
            />
            <select
              value={newSkillCat}
              onChange={(e) => setNewSkillCat(e.target.value as SkillCategory)}
              className={inputClass}
            >
              {SKILL_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={newSkillMastery}
              onChange={(e) => setNewSkillMastery(e.target.value as SkillMastery)}
              className={inputClass}
            >
              {SKILL_MASTERIES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:text-zinc-900 text-sm font-medium cursor-pointer"
            >
              + 添加
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {SKILL_CATEGORIES.map((cat) => {
              const items = state.skills.filter((s) => s.category === cat);
              if (items.length === 0) return null;
              return (
                <div
                  key={cat}
                  className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-1 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none"
                >
                  <h4 className="text-[13px] font-semibold text-zinc-500 dark:text-zinc-400 pb-2 border-b border-slate-100 dark:border-zinc-800">
                    {cat} ({items.length})
                  </h4>
                  <div className="divide-y divide-[#F1F5F9] dark:divide-zinc-800/80">
                    {items.map((sk) => (
                      <div
                        key={sk.id}
                        className="flex items-center justify-between gap-3 py-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                            {sk.name}
                          </div>
                          {sk.note && (
                            <div className="text-[13px] text-zinc-400 truncate mt-0.5">
                              {sk.note}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <select
                            value={sk.mastery}
                            onChange={(e) =>
                              upsertSkillMastery(
                                sk.name,
                                e.target.value as SkillMastery,
                                sk.category,
                                sk.note
                              )
                            }
                            className="rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1 text-[13px] text-zinc-700 dark:text-zinc-200 cursor-pointer"
                          >
                            {SKILL_MASTERIES.map((m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => deleteSkill(sk.id)}
                            className="p-1 text-zinc-300 hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
