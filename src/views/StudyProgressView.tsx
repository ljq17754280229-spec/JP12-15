import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  Code2,
  Layers,
  ListChecks,
  Plus,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  SKILL_CATEGORIES,
  SKILL_MASTERIES,
  type SkillCategory,
  type SkillMastery,
} from '../types';
import { findSkillRecord, normalizeSkillName } from '../utils/skillAnalytics';

type StudySubTab = 'algo' | 'project' | 'roadmap' | 'skills';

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
  } = useApp();

  const [subTab, setSubTab] = useState<StudySubTab>('algo');

  const [problem, setProblem] = useState('');
  const [source, setSource] = useState<'代码随想录' | 'Hot 100' | '其他'>('代码随想录');
  const [difficulty, setDifficulty] = useState<'简单' | '中等' | '困难'>('简单');
  const [algoNote, setAlgoNote] = useState('');

  const [milestoneInputs, setMilestoneInputs] = useState<Record<string, string>>({});

  const [newTaskPhase, setNewTaskPhase] = useState('Phase 1 两周热身');
  const [newTaskTitle, setNewTaskTitle] = useState('');

  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillCat, setNewSkillCat] = useState<SkillCategory>('C++核心');
  const [newSkillMastery, setNewSkillMastery] = useState<SkillMastery>('了解概念');

  const phases = useMemo(() => {
    const order = [
      'Phase 0 缓冲起步',
      'Phase 1 两周热身',
      'Phase 2 核心发力',
      'Phase 3 研二实习',
      'Phase 4 秋招冲刺',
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

      {/* TAB 1: ALGO TRACKER */}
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
