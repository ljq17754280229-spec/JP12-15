import React, { useEffect, useState } from 'react';
import { Plus, Star, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  JOB_STATUSES,
  PRESET_SKILL_TAGS,
  type JobRole,
  type JobStatus,
} from '../types';
import { normalizeSkillName } from '../utils/skillAnalytics';
import { Modal } from './Modal';

interface JobFormModalProps {
  open: boolean;
  onClose: () => void;
  editingJob?: JobRole | null;
  defaultCompanyId?: string;
}

export function JobFormModal({
  open,
  onClose,
  editingJob,
  defaultCompanyId,
}: JobFormModalProps) {
  const { state, addJob, updateJob } = useApp();

  const [cityId, setCityId] = useState<string>('');
  const [companyId, setCompanyId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [status, setStatus] = useState<JobStatus>('已调研');
  const [rating, setRating] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [salaryRange, setSalaryRange] = useState('');
  const [skills, setSkills] = useState<string[]>(['C++17', 'Linux']);
  const [customSkill, setCustomSkill] = useState('');
  const [jdExcerpt, setJdExcerpt] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingJob) {
      const comp = state.companies.find((c) => c.id === editingJob.companyId);
      setCityId(comp?.cityId ?? state.cities[0]?.id ?? '');
      setCompanyId(editingJob.companyId);
      setTitle(editingJob.title);
      setStatus(editingJob.status);
      setRating(editingJob.rating);
      setSalaryRange(editingJob.salaryRange);
      setSkills(editingJob.skills);
      setJdExcerpt(editingJob.jdExcerpt);
      setNotes(editingJob.notes);
    } else {
      const targetComp =
        state.companies.find((c) => c.id === defaultCompanyId) ?? state.companies[0];
      setCityId(targetComp?.cityId ?? state.cities[0]?.id ?? '');
      setCompanyId(targetComp?.id ?? '');
      setTitle('');
      setStatus('已调研');
      setRating(4);
      setSalaryRange('');
      setSkills(['C++17', 'Linux']);
      setJdExcerpt('');
      setNotes('');
    }
    setCustomSkill('');
  }, [open, editingJob, defaultCompanyId, state.companies, state.cities]);

  const cityCompanies = state.companies.filter((c) => !cityId || c.cityId === cityId);

  const handleCityChange = (nextCityId: string) => {
    setCityId(nextCityId);
    const firstInCity = state.companies.find((c) => c.cityId === nextCityId);
    setCompanyId(firstInCity?.id ?? '');
  };

  const toggleSkill = (raw: string) => {
    const clean = normalizeSkillName(raw);
    if (!clean) return;
    setSkills((prev) =>
      prev.some((s) => s.toLowerCase() === clean.toLowerCase())
        ? prev.filter((s) => s.toLowerCase() !== clean.toLowerCase())
        : [...prev, clean]
    );
  };

  const handleAddCustomSkill = () => {
    const clean = normalizeSkillName(customSkill);
    if (!clean) return;
    if (!skills.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setSkills((prev) => [...prev, clean]);
    }
    setCustomSkill('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId || !title.trim()) return;
    const payload = {
      companyId,
      title: title.trim(),
      skills,
      status,
      rating,
      salaryRange: salaryRange.trim(),
      jdExcerpt: jdExcerpt.trim(),
      notes: notes.trim(),
    };
    if (editingJob) {
      updateJob(editingJob.id, payload);
    } else {
      addJob(payload);
    }
    onClose();
  };

  const inputClass =
    'w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingJob ? '编辑岗位' : '录入新岗位'}
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-[13px] font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              所属城市
            </label>
            <select
              value={cityId}
              onChange={(e) => handleCityChange(e.target.value)}
              className={inputClass}
            >
              {state.cities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[13px] font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              所属公司 *
            </label>
            <select
              required
              value={companyId}
              onChange={(e) => setCompanyId(e.target.value)}
              className={inputClass}
            >
              {cityCompanies.length === 0 ? (
                <option value="">该城市暂无公司</option>
              ) : (
                cityCompanies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}（{c.sector}）
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-[13px] font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              岗位名称 *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="如：嵌入式 Linux C++ 开发工程师"
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-[13px] font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              薪资参考（选填）
            </label>
            <input
              type="text"
              value={salaryRange}
              onChange={(e) => setSalaryRange(e.target.value)}
              placeholder="如：22-30k × 15 薪"
              className={inputClass}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-[13px] font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              状态
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as JobStatus)}
              className={inputClass}
            >
              {JOB_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[13px] font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              心动星级
            </label>
            <div className="flex items-center gap-1 py-1.5">
              {([1, 2, 3, 4, 5] as const).map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className="p-1 rounded-md hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <Star
                    className={`w-5 h-5 ${
                      star <= rating
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-zinc-300 dark:text-zinc-600'
                    }`}
                  />
                </button>
              ))}
              <span className="text-[13px] text-zinc-500 ml-1.5">{rating} 星</span>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-[13px] font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
            JD 技能标签
          </label>
          {skills.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-2.5 p-2.5 rounded-lg bg-slate-50 dark:bg-zinc-800/70 border border-slate-200/80 dark:border-zinc-700">
              {skills.map((s) => (
                <span
                  key={s}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[13px] font-medium bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200"
                >
                  {s}
                  <button
                    type="button"
                    onClick={() => toggleSkill(s)}
                    className="text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
          <div className="flex gap-2 mb-2.5">
            <input
              type="text"
              value={customSkill}
              onChange={(e) => setCustomSkill(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCustomSkill();
                }
              }}
              placeholder="自定义技能如 SOME/IP、Protobuf，回车添加"
              className={inputClass}
            />
            <button
              type="button"
              onClick={handleAddCustomSkill}
              className="px-3.5 py-2 rounded-lg text-sm font-medium border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800 flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              添加
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PRESET_SKILL_TAGS.map((tag) => {
              const selected = skills.some((s) => s.toLowerCase() === tag.toLowerCase());
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleSkill(tag)}
                  className={`px-2.5 py-1 rounded-md text-[13px] border transition-colors cursor-pointer ${
                    selected
                      ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                      : 'border-slate-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:border-zinc-400'
                  }`}
                >
                  {selected ? '✓ ' : '+ '}
                  {tag}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-[13px] font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
            JD 核心摘录
          </label>
          <textarea
            rows={3}
            value={jdExcerpt}
            onChange={(e) => setJdExcerpt(e.target.value)}
            placeholder="粘贴职责与任职要求..."
            className={inputClass}
          />
        </div>

        <div>
          <label className="block text-[13px] font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
            个人备注
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="如：WLB 口碑、算法要求..."
            className={inputClass}
          />
        </div>

        <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-zinc-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm font-medium border border-slate-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800 cursor-pointer"
          >
            取消
          </button>
          <button
            type="submit"
            disabled={!companyId || !title.trim()}
            className="px-4 py-2 rounded-lg text-sm font-medium bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white disabled:opacity-50 cursor-pointer"
          >
            {editingJob ? '保存修改' : '确认录入'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
