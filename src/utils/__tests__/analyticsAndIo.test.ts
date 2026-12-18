import { describe, expect, it } from 'vitest';
import {
  INITIAL_STATE,
  REMOVED_DEFENSE_COMPANY_IDS,
  REMOVED_MCU_COMPANY_IDS,
} from '../../data/seedData';
import { GITHUB_ROADMAP_ITEMS } from '../../data/githubRoadmaps';
import { migrateStoredState } from '../../context/AppContext';
import type { CheckInTracker } from '../../types';
import {
  buildHeatmapWeeks,
  computeCheckInStats,
  getCheckInLevel,
  getLocalDateKey,
  shiftLocalDate,
} from '../checkInAnalytics';
import { computeSkillGaps, normalizeSkillName } from '../skillAnalytics';
import {
  buildExcelWorkbook,
  parseAndValidateImportJson,
  serializeStateToJson,
} from '../io';

describe('skillAnalytics', () => {
  it('normalizes common skill aliases consistently', () => {
    expect(normalizeSkillName('Modern C++')).toBe('C++17');
    expect(normalizeSkillName('c++11/17')).toBe('C++17');
    expect(normalizeSkillName('rclcpp')).toBe('ROS2');
    expect(normalizeSkillName('epoll')).toBe('网络编程(epoll)');
    expect(normalizeSkillName('CAN-FD')).toBe('串口/CAN');
    expect(normalizeSkillName('RTOS')).toBe('FreeRTOS');
  });

  it('computes sector-filtered skill frequencies and gaps accurately', () => {
    const nonConsumerGaps = computeSkillGaps(INITIAL_STATE, {
      sectorFilter: '非消费电子',
      highPriorityOnly: true,
    });
    const consumerGaps = computeSkillGaps(INITIAL_STATE, {
      sectorFilter: '消费电子',
      highPriorityOnly: true,
    });

    expect(nonConsumerGaps.length).toBeGreaterThan(5);
    expect(consumerGaps.some((g) => g.skillName === 'SLAM基础')).toBe(true);
    expect(nonConsumerGaps.some((g) => g.skillName === 'SLAM基础')).toBe(false);

    const cpp = nonConsumerGaps.find((g) => g.skillName === 'C++17');
    expect(cpp?.jobCount).toBe(5);
    expect(cpp?.mastery).toBe('基础上手');
    expect(nonConsumerGaps.some((g) => g.skillName === 'gtest')).toBe(true);
  });
});

describe('JSON and Excel I/O', () => {
  it('round-trips full application state cleanly through JSON', () => {
    const withData = {
      ...INITIAL_STATE,
      checkIn: {
        ...INITIAL_STATE.checkIn,
        weeklyGoalDays: 4,
        records: {
          '2026-12-17': {
            date: '2026-12-17',
            habitIds: ['h-cpp', 'h-algo'],
            minutes: 45,
            note: '复习智能指针',
            updatedAt: '2026-12-17T04:00:00.000Z',
          },
        },
      },
      githubRepoStatus: { 'course-cherno-cpp': '在看' as const },
      customGithubRepos: [
        {
          id: 'gh-custom-1',
          track: '机器人软件' as const,
          repo: 'B站 · 自定义',
          title: 'Nav2 视频实战',
          url: 'https://www.bilibili.com/video/BV1xx',
          summary: '导航框架视频',
          focus: '接口层',
          skip: '',
          custom: true,
        },
      ],
    };

    const json = serializeStateToJson(withData);
    const restored = parseAndValidateImportJson(json);
    expect(restored.cities.length).toBe(INITIAL_STATE.cities.length);
    expect(restored.companies.length).toBe(INITIAL_STATE.companies.length);
    expect(restored.jobs.length).toBe(INITIAL_STATE.jobs.length);
    expect(restored.checkIn.weeklyGoalDays).toBe(4);
    expect(restored.checkIn.records['2026-12-17']?.note).toBe('复习智能指针');
    expect(restored.githubRepoStatus['course-cherno-cpp']).toBe('在看');
    expect(restored.customGithubRepos.length).toBe(1);
  });

  it('imports legacy JSON backups without checkIn or github fields safely', () => {
    const legacyPayload = {
      schemaVersion: 3,
      targetPoolSize: 80,
      cities: INITIAL_STATE.cities,
      companies: INITIAL_STATE.companies,
      jobs: INITIAL_STATE.jobs,
    };
    const restored = parseAndValidateImportJson(JSON.stringify(legacyPayload));
    expect(restored.checkIn.weeklyGoalDays).toBe(5);
    expect(restored.checkIn.habits.length).toBe(4);
    expect(restored.githubRepoStatus).toEqual({});
    expect(restored.customGithubRepos).toEqual([]);
  });

  it('rejects malformed JSON backup files safely', () => {
    expect(() => parseAndValidateImportJson('{bad json')).toThrow();
    expect(() => parseAndValidateImportJson('{}')).toThrow();
  });

  it('builds a 5-sheet Excel workbook from state', () => {
    const wb = buildExcelWorkbook(INITIAL_STATE);
    expect(wb.SheetNames).toEqual([
      '1_城市总览',
      '2_企业清单',
      '3_岗位与JD技能',
      '4_个人技能进度',
      '5_每日打卡记录',
    ]);
  });
});

describe('seed data integrity and schema migration', () => {
  it('contains 5 pure-market cities and 108 pure-blood companies with zero defense or pure-MCU IDs', () => {
    expect(INITIAL_STATE.cities.map((c) => c.name)).toEqual([
      '合肥',
      '苏州',
      '南京',
      '杭州',
      '无锡',
    ]);
    expect(INITIAL_STATE.companies.length).toBe(108);
    expect(INITIAL_STATE.companies.filter((c) => c.sector === '非消费电子').length).toBe(97);
    expect(INITIAL_STATE.companies.filter((c) => c.sector === '消费电子').length).toBe(11);
    expect(INITIAL_STATE.companies.filter((c) => c.focusTrack === '机器人 / ROS2').length).toBe(51);
    expect(INITIAL_STATE.companies.filter((c) => c.focusTrack === 'Linux C++ / 智驾').length).toBe(57);

    const cityIds = new Set(INITIAL_STATE.cities.map((c) => c.id));
    const removedSet = new Set([
      ...REMOVED_DEFENSE_COMPANY_IDS,
      ...REMOVED_MCU_COMPANY_IDS,
    ]);
    const companyIds = new Set<string>();
    for (const comp of INITIAL_STATE.companies) {
      expect(companyIds.has(comp.id)).toBe(false);
      expect(removedSet.has(comp.id)).toBe(false);
      expect(comp.focusTrack).toBeDefined();
      companyIds.add(comp.id);
      expect(cityIds.has(comp.cityId)).toBe(true);
    }

    for (const job of INITIAL_STATE.jobs) {
      expect(companyIds.has(job.companyId)).toBe(true);
    }
    expect(INITIAL_STATE.skills.some((s) => s.id === 'sk-gtest')).toBe(true);
    expect(INITIAL_STATE.skills.some((s) => s.id === 'sk-stm32')).toBe(false);
  });

  it('migrates v1 snapshot to v7 removing defense/MCU companies, adding Wuxi and 26 robotics companies, and preserving user edits', () => {
    const v1Cities = INITIAL_STATE.cities.filter(
      (c) => c.id === 'city-hefei' || c.id === 'city-suzhou'
    );
    const v1Companies = [
      ...INITIAL_STATE.companies
        .filter((c) => c.cityId === 'city-hefei' || c.cityId === 'city-suzhou')
        .map((c) => (c.id === 'hf-nio' ? { ...c, surveyed: true } : c)),
      {
        id: 'hf-cetc38',
        cityId: 'city-hefei',
        sector: '非消费电子' as const,
        name: '中国电科 38 所',
        industry: '军工科研院所',
        careerUrl: '',
        searchKeywords: '',
        notes: '',
        surveyed: false,
      },
    ];
    const v1Jobs = INITIAL_STATE.jobs.map((j) =>
      j.id === 'job-sample-3' ? { ...j, companyId: 'hf-cetc38' } : j
    );

    const customCity = {
      id: 'city-custom',
      name: '芜湖',
      tierTag: '自定义城市',
      stage: '待开始' as const,
      pros: '离合肥近',
      color: 'amber' as const,
    };

    const migrated = migrateStoredState({
      schemaVersion: 1,
      cities: [...v1Cities, customCity],
      companies: v1Companies,
      jobs: v1Jobs,
    });

    expect(migrated.schemaVersion).toBe(7);
    expect(migrated.cities.some((c) => c.id === 'city-custom')).toBe(true);
    expect(migrated.cities.some((c) => c.id === 'city-nanjing')).toBe(true);
    expect(migrated.cities.some((c) => c.id === 'city-hangzhou')).toBe(true);
    expect(migrated.cities.some((c) => c.id === 'city-wuxi')).toBe(true);
    expect(migrated.cities.length).toBe(6);
    expect(migrated.companies.length).toBe(108);
    expect(migrated.companies.some((c) => c.id === 'hf-cetc38')).toBe(false);
    expect(migrated.companies.find((c) => c.id === 'hf-nio')?.surveyed).toBe(true);
    expect(migrated.jobs.find((j) => j.id === 'job-sample-3')?.companyId).toBe('hf-sungrow');
    expect(migrated.checkIn.habits.length).toBe(4);
    expect(migrated.githubRepoStatus).toEqual({});
  });

  it('migrates v2 snapshot to v7 removing all defense and MCU companies and keeping custom user stage', () => {
    const v2Cities = INITIAL_STATE.cities
      .filter((c) => c.id !== 'city-wuxi')
      .map((c) => (c.id === 'city-nanjing' ? { ...c, stage: '正在调研' as const } : c));
    const defenseStubs = REMOVED_DEFENSE_COMPANY_IDS.map((id) => ({
      id,
      cityId: id.startsWith('hf-') ? 'city-hefei' : id.startsWith('nj-') ? 'city-nanjing' : 'city-hangzhou',
      sector: '非消费电子' as const,
      name: id,
      industry: '军工科研院所',
      careerUrl: '',
      searchKeywords: '',
      notes: '',
      surveyed: false,
    }));
    const v2Companies = [
      ...INITIAL_STATE.companies.filter((c) => c.cityId !== 'city-wuxi'),
      ...defenseStubs,
    ];
    const v2Jobs = INITIAL_STATE.jobs.map((j) =>
      j.id === 'job-sample-3' ? { ...j, companyId: 'hf-cetc38' } : j
    );

    const migrated = migrateStoredState({
      schemaVersion: 2,
      cities: v2Cities,
      companies: v2Companies,
      jobs: v2Jobs,
    });

    expect(migrated.schemaVersion).toBe(7);
    expect(migrated.cities.length).toBe(5);
    expect(migrated.cities.find((c) => c.id === 'city-nanjing')?.stage).toBe('正在调研');
    expect(migrated.cities.find((c) => c.id === 'city-nanjing')?.tierTag).not.toContain('军工');
    expect(migrated.cities.find((c) => c.id === 'city-hefei')?.pros).not.toContain('军工');
    expect(migrated.cities.find((c) => c.id === 'city-hangzhou')?.pros).not.toContain('电科52所');
    expect(migrated.companies.length).toBe(108);
    for (const id of REMOVED_DEFENSE_COMPANY_IDS) {
      expect(migrated.companies.some((c) => c.id === id)).toBe(false);
    }
    expect(migrated.companies.filter((c) => c.cityId === 'city-wuxi').length).toBe(18);
    expect(migrated.jobs.find((j) => j.id === 'job-sample-3')?.companyId).toBe('hf-sungrow');
  });

  it('migrates v3 snapshot to v7 adding checkIn defaults without losing edits', () => {
    const v3Companies = INITIAL_STATE.companies.map((c) =>
      c.id === 'hz-hikrobot' ? { ...c, notes: '自定义备注' } : c
    );
    const migrated = migrateStoredState({
      schemaVersion: 3,
      cities: INITIAL_STATE.cities,
      companies: v3Companies,
      jobs: INITIAL_STATE.jobs,
    });

    expect(migrated.schemaVersion).toBe(7);
    expect(migrated.companies.length).toBe(108);
    expect(migrated.companies.find((c) => c.id === 'hz-hikrobot')?.notes).toBe('自定义备注');
    expect(migrated.checkIn.weeklyGoalDays).toBe(5);
    expect(migrated.checkIn.habits.length).toBe(4);
    expect(migrated.checkIn.records).toEqual({});
    expect(migrated.githubRepoStatus).toEqual({});
    expect(migrated.customGithubRepos).toEqual([]);
  });

  it('migrates v4/v5 snapshots to v7 upgrading studyTasks and v0.4/v0.5 USV milestones while preserving custom tasks', () => {
    const migrated = migrateStoredState({
      schemaVersion: 5,
      cities: INITIAL_STATE.cities,
      companies: INITIAL_STATE.companies,
      jobs: INITIAL_STATE.jobs,
      studyTasks: INITIAL_STATE.studyTasks,
      projectMilestones: INITIAL_STATE.projectMilestones.map((m) =>
        m.id === 'pm-v04'
          ? {
              ...m,
              title: '旧版 v0.4',
              tasks: [
                { id: 'pm-v04-1', text: '旧子任务', done: true },
                { id: 'pmt-custom-1', text: '我额外加的测试', done: false },
              ],
            }
          : m
      ),
    });

    expect(migrated.schemaVersion).toBe(7);
    const v04 = migrated.projectMilestones.find((m) => m.id === 'pm-v04');
    const v05 = migrated.projectMilestones.find((m) => m.id === 'pm-v05');
    expect(v04?.title).toContain('无人船');
    expect(v04?.tasks.find((t) => t.id === 'pm-v04-1')?.done).toBe(true);
    expect(v04?.tasks.some((t) => t.id === 'pmt-custom-1')).toBe(true);
    expect(v05?.title).toContain('真实水域');
  });

  it('migrates v6 snapshot to v7 purging 38 pure-MCU companies, adding 26 robotics companies, and upgrading job-sample-4', () => {
    const mcuStubs = REMOVED_MCU_COMPANY_IDS.map((id) => ({
      id,
      cityId: id.startsWith('hf-')
        ? 'city-hefei'
        : id.startsWith('sz-')
        ? 'city-suzhou'
        : id.startsWith('nj-')
        ? 'city-nanjing'
        : id.startsWith('hz-')
        ? 'city-hangzhou'
        : 'city-wuxi',
      sector: '非消费电子' as const,
      name: id,
      industry: '芯片/MCU',
      careerUrl: '',
      searchKeywords: '',
      notes: '',
      surveyed: false,
    }));
    const customCompany = {
      id: 'comp-user-custom',
      cityId: 'city-hefei',
      sector: '非消费电子' as const,
      name: '用户自建公司',
      industry: '机器人',
      careerUrl: '',
      searchKeywords: '',
      notes: '',
      surveyed: true,
    };
    const v6Companies = [
      ...INITIAL_STATE.companies
        .filter(
          (c) =>
            ![
              'hf-gensong', 'hf-sineva', 'hf-lingdong', 'hf-zerith', 'hf-hebin', 'hf-hitunan',
              'sz-elite', 'sz-fairino', 'sz-magiclab', 'sz-galaxea', 'sz-galbot', 'sz-linkhou',
              'nj-yijiahe', 'nj-tetraelc', 'nj-kyoung', 'nj-iimt', 'nj-weilan',
              'hz-lanxin', 'hz-iplusmobot', 'hz-spiritai', 'hz-westlake', 'hz-shenhao',
              'wx-standard', 'wx-tianqing', 'wx-discover', 'wx-juxie',
            ].includes(c.id)
        )
        .map((c) => (c.id === 'hf-nio' ? { ...c, surveyed: true } : c)),
      ...mcuStubs,
      customCompany,
    ];
    const v6Jobs = INITIAL_STATE.jobs.map((j) =>
      j.id === 'job-sample-4'
        ? { ...j, companyId: 'sz-bosch', title: '汽车电子底层软件工程师 (MCU)' }
        : j
    );

    const migrated = migrateStoredState({
      schemaVersion: 6,
      cities: INITIAL_STATE.cities,
      companies: v6Companies,
      jobs: v6Jobs,
      skills: [
        ...INITIAL_STATE.skills.filter((s) => s.id !== 'sk-gtest'),
        { id: 'sk-stm32', name: 'STM32', category: '汽车电子与底层', mastery: '未开始', note: '' },
        { id: 'sk-rtos', name: 'FreeRTOS', category: '汽车电子与底层', mastery: '了解概念', note: '保留用户修改' },
      ],
    });

    expect(migrated.schemaVersion).toBe(7);
    expect(migrated.companies.length).toBe(109); // 108 seed + 1 customCompany
    for (const id of REMOVED_MCU_COMPANY_IDS) {
      expect(migrated.companies.some((c) => c.id === id)).toBe(false);
    }
    for (const id of ['hf-gensong', 'sz-elite', 'nj-yijiahe', 'hz-lanxin', 'wx-standard']) {
      expect(migrated.companies.some((c) => c.id === id)).toBe(true);
    }
    expect(migrated.companies.find((c) => c.id === 'hf-nio')?.surveyed).toBe(true);
    expect(migrated.companies.find((c) => c.id === 'comp-user-custom')?.surveyed).toBe(true);
    expect(migrated.jobs.find((j) => j.id === 'job-sample-4')?.companyId).toBe('hz-hikrobot');
    expect(migrated.skills.some((s) => s.id === 'sk-stm32')).toBe(false);
    expect(migrated.skills.some((s) => s.id === 'sk-rtos')).toBe(true);
    expect(migrated.skills.some((s) => s.id === 'sk-gtest')).toBe(true);
  });
});

describe('checkInAnalytics and GitHub roadmap integrity', () => {
  it('formats local date keys and shifts across month/year boundaries cleanly', () => {
    expect(getLocalDateKey(new Date(2026, 11, 5, 23, 55, 0))).toBe('2026-12-05');
    expect(shiftLocalDate('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftLocalDate('2027-01-01', -1)).toBe('2026-12-31');
    expect(shiftLocalDate('2027-03-01', -1)).toBe('2027-02-28');
  });

  it('computes heatmap intensity levels 0..4 correctly', () => {
    expect(getCheckInLevel(undefined)).toBe(0);
    expect(getCheckInLevel({ date: '2026-12-17', habitIds: [], minutes: 0, note: '仅备注', updatedAt: '' })).toBe(0);
    expect(getCheckInLevel({ date: '2026-12-17', habitIds: ['h-cpp'], minutes: 15, note: '', updatedAt: '' })).toBe(1);
    expect(getCheckInLevel({ date: '2026-12-17', habitIds: ['h-cpp', 'h-algo'], minutes: 20, note: '', updatedAt: '' })).toBe(2);
    expect(getCheckInLevel({ date: '2026-12-17', habitIds: ['h-cpp'], minutes: 60, note: '', updatedAt: '' })).toBe(3);
    expect(getCheckInLevel({ date: '2026-12-17', habitIds: ['h-cpp'], minutes: 120, note: '', updatedAt: '' })).toBe(4);
    expect(getCheckInLevel({ date: '2026-12-17', habitIds: ['a', 'b', 'c', 'd'], minutes: 25, note: '', updatedAt: '' })).toBe(4);
  });

  it('supports graceful streaks, resets after two missed days, and handles Sunday weeks', () => {
    const tracker: CheckInTracker = {
      weeklyGoalDays: 5,
      habits: INITIAL_STATE.checkIn.habits,
      records: {
        '2026-12-10': { date: '2026-12-10', habitIds: ['h-cpp'], minutes: 30, note: '', updatedAt: '' },
        '2026-12-11': { date: '2026-12-11', habitIds: ['h-cpp'], minutes: 30, note: '', updatedAt: '' },
        '2026-12-12': { date: '2026-12-12', habitIds: ['h-cpp'], minutes: 30, note: '', updatedAt: '' },
        '2026-12-13': { date: '2026-12-13', habitIds: ['h-cpp'], minutes: 30, note: '', updatedAt: '' },
        '2026-12-15': { date: '2026-12-15', habitIds: ['h-cpp'], minutes: 15, note: '', updatedAt: '' },
        '2026-12-16': { date: '2026-12-16', habitIds: ['h-algo'], minutes: 45, note: '', updatedAt: '' },
      },
    };

    // Today 2026-12-17 not yet checked in -> graceful streak keeps 15 & 16 (2 days)
    const morningStats = computeCheckInStats(tracker, '2026-12-17');
    expect(morningStats.todayCheckedIn).toBe(false);
    expect(morningStats.currentStreak).toBe(2);
    expect(morningStats.longestStreak).toBe(4);
    expect(morningStats.totalDays).toBe(6);
    expect(morningStats.totalMinutes).toBe(180);
    // Week of Mon 2026-12-14 .. Sun 2026-12-20 has Dec 15 & Dec 16 = 2 days
    expect(morningStats.weekCheckedDays).toBe(2);
    expect(morningStats.weeklyGoalMet).toBe(false);

    // Check in today -> streak becomes 3, week days becomes 3
    const withToday: CheckInTracker = {
      ...tracker,
      records: {
        ...tracker.records,
        '2026-12-17': { date: '2026-12-17', habitIds: ['h-ros2'], minutes: 60, note: '', updatedAt: '' },
      },
    };
    const activeStats = computeCheckInStats(withToday, '2026-12-17');
    expect(activeStats.todayCheckedIn).toBe(true);
    expect(activeStats.currentStreak).toBe(3);
    expect(activeStats.weekCheckedDays).toBe(3);

    // Skip Dec 17 & Dec 18 -> streak drops to 0 on Dec 18
    const missedStats = computeCheckInStats(tracker, '2026-12-18');
    expect(missedStats.currentStreak).toBe(0);

    // Sunday edge case: 2026-12-20 belongs to Mon 2026-12-14 .. Sun 2026-12-20 (NOT next week)
    const sundayStats = computeCheckInStats(
      {
        ...tracker,
        records: {
          '2026-12-14': { date: '2026-12-14', habitIds: ['h-cpp'], minutes: 15, note: '', updatedAt: '' },
          '2026-12-20': { date: '2026-12-20', habitIds: ['h-cpp'], minutes: 15, note: '', updatedAt: '' },
        },
      },
      '2026-12-20'
    );
    expect(sundayStats.weekCheckedDays).toBe(2);
  });

  it('builds a 12x7 heatmap marking future days and mapping levels', () => {
    const tracker: CheckInTracker = {
      weeklyGoalDays: 5,
      habits: INITIAL_STATE.checkIn.habits,
      records: {
        '2026-12-17': { date: '2026-12-17', habitIds: ['h-cpp', 'h-algo'], minutes: 60, note: 'good', updatedAt: '' },
      },
    };
    const weeks = buildHeatmapWeeks(tracker, 12, '2026-12-17'); // Thursday
    expect(weeks.length).toBe(12);
    for (const w of weeks) {
      expect(w.days.length).toBe(7);
    }
    const lastWeek = weeks[11];
    const thu = lastWeek.days[3];
    const fri = lastWeek.days[4];
    expect(thu.dateKey).toBe('2026-12-17');
    expect(thu.isToday).toBe(true);
    expect(thu.isFuture).toBe(false);
    expect(thu.level).toBe(3);
    expect(fri.dateKey).toBe('2026-12-18');
    expect(fri.isFuture).toBe(true);
    expect(fri.level).toBe(0);
  });

  it('contains 12 curated Bilibili video courses with valid video and companion URLs', () => {
    expect(GITHUB_ROADMAP_ITEMS.length).toBe(12);
    const ids = new Set<string>();
    for (const item of GITHUB_ROADMAP_ITEMS) {
      expect(ids.has(item.id)).toBe(false);
      ids.add(item.id);
      expect(item.url.startsWith('https://search.bilibili.com/')).toBe(true);
      expect(item.companionUrl?.startsWith('https://')).toBe(true);
    }

    // Legacy repo statuses normalize cleanly to video course statuses
    const migrated = migrateStoredState({
      schemaVersion: 4,
      cities: INITIAL_STATE.cities,
      companies: INITIAL_STATE.companies,
      jobs: INITIAL_STATE.jobs,
      githubRepoStatus: {
        a: '已Star' as never,
        b: '在学' as never,
        c: '已吃透' as never,
      },
    });
    expect(migrated.githubRepoStatus).toEqual({
      a: '已收藏',
      b: '在看',
      c: '已看完',
    });
  });
});
