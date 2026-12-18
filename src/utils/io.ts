import * as XLSX from 'xlsx';
import type { AppState } from '../types';
import { INITIAL_STATE } from '../data/seedData';
import { clampWeeklyGoalDays, getLocalDateKey } from './checkInAnalytics';

export function serializeStateToJson(state: AppState): string {
  return JSON.stringify(state, null, 2);
}

export function parseAndValidateImportJson(jsonText: string): AppState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('JSON 文件格式损坏，无法解析。');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('备份文件内容无效。');
  }

  const candidate = parsed as Partial<AppState>;
  if (!Array.isArray(candidate.cities) || !Array.isArray(candidate.companies) || !Array.isArray(candidate.jobs)) {
    throw new Error('缺少必要的城市、公司或岗位数组字段，请确认这是本网站导出的备份文件。');
  }

  return {
    schemaVersion: candidate.schemaVersion ?? INITIAL_STATE.schemaVersion,
    targetPoolSize:
      typeof candidate.targetPoolSize === 'number' && candidate.targetPoolSize > 0
        ? candidate.targetPoolSize
        : INITIAL_STATE.targetPoolSize,
    cities: candidate.cities,
    companies: candidate.companies.map((c) => ({
      ...c,
      sector: c.sector === '消费电子' ? '消费电子' : '非消费电子',
      focusTrack:
        c.focusTrack === '机器人 / ROS2'
          ? '机器人 / ROS2'
          : c.focusTrack === 'Linux C++ / 智驾'
          ? 'Linux C++ / 智驾'
          : undefined,
      surveyed: Boolean(c.surveyed),
    })),
    jobs: candidate.jobs,
    skills: Array.isArray(candidate.skills) ? candidate.skills : INITIAL_STATE.skills,
    studyTasks: Array.isArray(candidate.studyTasks) ? candidate.studyTasks : INITIAL_STATE.studyTasks,
    projectMilestones: Array.isArray(candidate.projectMilestones)
      ? candidate.projectMilestones
      : INITIAL_STATE.projectMilestones,
    algoTracker: candidate.algoTracker ?? INITIAL_STATE.algoTracker,
    checkIn:
      candidate.checkIn &&
      typeof candidate.checkIn === 'object' &&
      Array.isArray(candidate.checkIn.habits) &&
      candidate.checkIn.records &&
      typeof candidate.checkIn.records === 'object'
        ? {
            weeklyGoalDays: clampWeeklyGoalDays(
              candidate.checkIn.weeklyGoalDays ?? INITIAL_STATE.checkIn.weeklyGoalDays
            ),
            habits:
              candidate.checkIn.habits.length > 0
                ? candidate.checkIn.habits
                : INITIAL_STATE.checkIn.habits,
            records: candidate.checkIn.records,
          }
        : INITIAL_STATE.checkIn,
    githubRepoStatus:
      candidate.githubRepoStatus && typeof candidate.githubRepoStatus === 'object'
        ? Object.fromEntries(
            Object.entries(candidate.githubRepoStatus).map(([k, v]) => {
              const raw = String(v);
              const normalized =
                raw === '已Star' || raw === '已收藏'
                  ? '已收藏'
                  : raw === '在学' || raw === '在看'
                  ? '在看'
                  : raw === '已吃透' || raw === '已看完'
                  ? '已看完'
                  : '未开始';
              return [k, normalized];
            })
          )
        : {},
    customGithubRepos: Array.isArray(candidate.customGithubRepos)
      ? candidate.customGithubRepos
      : [],
  };
}

export function buildExcelWorkbook(state: AppState): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  const cityMap = new Map(state.cities.map((c) => [c.id, c]));
  const companyMap = new Map(state.companies.map((c) => [c.id, c]));

  const cityRows = state.cities.map((city) => {
    const cityCompanies = state.companies.filter((c) => c.cityId === city.id);
    const nonConsumer = cityCompanies.filter((c) => c.sector === '非消费电子').length;
    const consumer = cityCompanies.filter((c) => c.sector === '消费电子').length;
    const surveyedCount = cityCompanies.filter((c) => c.surveyed).length;
    const jobCount = state.jobs.filter((j) => companyMap.get(j.companyId)?.cityId === city.id).length;
    return {
      城市名称: city.name,
      定位标签: city.tierTag,
      调研阶段: city.stage,
      非消费电子公司数: nonConsumer,
      消费电子公司数: consumer,
      已调研公司数: surveyedCount,
      已收录岗位数: jobCount,
      城市产业与特点: city.pros,
    };
  });

  const companyRows = state.companies.map((comp) => ({
    城市: cityMap.get(comp.cityId)?.name ?? '未知',
    赛道大类: comp.sector,
    路线分类: comp.focusTrack ?? 'Linux C++ / 智驾',
    公司名称: comp.name,
    细分行业: comp.industry,
    是否已看官网: comp.surveyed ? '已调研' : '未开始',
    关联岗位数: state.jobs.filter((j) => j.companyId === comp.id).length,
    校招官网: comp.careerUrl,
    建议搜索关键词: comp.searchKeywords,
    备注简评: comp.notes,
  }));

  const jobRows = state.jobs.map((job) => {
    const comp = companyMap.get(job.companyId);
    const city = comp ? cityMap.get(comp.cityId) : undefined;
    return {
      城市: city?.name ?? '未知',
      赛道大类: comp?.sector ?? '',
      公司名称: comp?.name ?? '未知',
      岗位名称: job.title,
      当前状态: job.status,
      心动星级: `${job.rating}星`,
      薪资参考: job.salaryRange,
      招聘技能标签: job.skills.join(' / '),
      JD核心摘录: job.jdExcerpt,
      备注: job.notes,
      更新日期: job.updatedAt,
    };
  });

  const skillRows = state.skills.map((s) => ({
    技能名称: s.name,
    所属分类: s.category,
    当前掌握度: s.mastery,
    学习备注: s.note,
  }));

  const habitMap = new Map(state.checkIn.habits.map((h) => [h.id, h.label]));
  const checkInRows = Object.values(state.checkIn.records)
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((rec) => ({
      日期: rec.date,
      已完成项: rec.habitIds.map((id) => habitMap.get(id) ?? id).join(' / '),
      '学习时长(分钟)': rec.minutes,
      今日复盘: rec.note,
    }));

  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(cityRows), '1_城市总览');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(companyRows), '2_企业清单');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(jobRows), '3_岗位与JD技能');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(skillRows), '4_个人技能进度');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(checkInRows), '5_每日打卡记录');

  return wb;
}

export function triggerJsonDownload(state: AppState): void {
  const content = serializeStateToJson(state);
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStr = getLocalDateKey();
  a.href = url;
  a.download = `2028秋招备份_${dateStr}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function triggerExcelDownload(state: AppState): void {
  const wb = buildExcelWorkbook(state);
  const dateStr = getLocalDateKey();
  XLSX.writeFile(wb, `2028秋招导出_${dateStr}.xlsx`);
}
