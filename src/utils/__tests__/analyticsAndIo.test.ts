import { describe, expect, it } from 'vitest';
import { INITIAL_STATE, REMOVED_DEFENSE_COMPANY_IDS } from '../../data/seedData';
import { migrateStoredState } from '../../context/AppContext';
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
    expect(cpp?.jobCount).toBe(4);
    expect(cpp?.mastery).toBe('基础上手');
  });
});

describe('JSON and Excel I/O', () => {
  it('round-trips full application state cleanly through JSON', () => {
    const json = serializeStateToJson(INITIAL_STATE);
    const restored = parseAndValidateImportJson(json);
    expect(restored.cities.length).toBe(INITIAL_STATE.cities.length);
    expect(restored.companies.length).toBe(INITIAL_STATE.companies.length);
    expect(restored.jobs.length).toBe(INITIAL_STATE.jobs.length);
  });

  it('rejects malformed JSON backup files safely', () => {
    expect(() => parseAndValidateImportJson('{bad json')).toThrow();
    expect(() => parseAndValidateImportJson('{}')).toThrow();
  });

  it('builds a 4-sheet Excel workbook from state', () => {
    const wb = buildExcelWorkbook(INITIAL_STATE);
    expect(wb.SheetNames).toEqual([
      '1_城市总览',
      '2_企业清单',
      '3_岗位与JD技能',
      '4_个人技能进度',
    ]);
  });
});

describe('seed data integrity and schema migration', () => {
  it('contains 5 pure-market cities and 120 valid unique companies with zero defense IDs', () => {
    expect(INITIAL_STATE.cities.map((c) => c.name)).toEqual([
      '合肥',
      '苏州',
      '南京',
      '杭州',
      '无锡',
    ]);
    expect(INITIAL_STATE.companies.length).toBe(120);
    expect(INITIAL_STATE.companies.filter((c) => c.sector === '非消费电子').length).toBe(100);
    expect(INITIAL_STATE.companies.filter((c) => c.sector === '消费电子').length).toBe(20);

    const cityIds = new Set(INITIAL_STATE.cities.map((c) => c.id));
    const removedSet = new Set(REMOVED_DEFENSE_COMPANY_IDS);
    const companyIds = new Set<string>();
    for (const comp of INITIAL_STATE.companies) {
      expect(companyIds.has(comp.id)).toBe(false);
      expect(removedSet.has(comp.id)).toBe(false);
      companyIds.add(comp.id);
      expect(cityIds.has(comp.cityId)).toBe(true);
    }

    for (const job of INITIAL_STATE.jobs) {
      expect(companyIds.has(job.companyId)).toBe(true);
    }
  });

  it('migrates v1 snapshot to v3 removing defense institutes, adding Wuxi, and preserving user edits', () => {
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

    expect(migrated.schemaVersion).toBe(3);
    expect(migrated.cities.some((c) => c.id === 'city-custom')).toBe(true);
    expect(migrated.cities.some((c) => c.id === 'city-nanjing')).toBe(true);
    expect(migrated.cities.some((c) => c.id === 'city-hangzhou')).toBe(true);
    expect(migrated.cities.some((c) => c.id === 'city-wuxi')).toBe(true);
    expect(migrated.cities.length).toBe(6);
    expect(migrated.companies.length).toBe(120);
    expect(migrated.companies.some((c) => c.id === 'hf-cetc38')).toBe(false);
    expect(migrated.companies.find((c) => c.id === 'hf-nio')?.surveyed).toBe(true);
    expect(migrated.jobs.find((j) => j.id === 'job-sample-3')?.companyId).toBe('hf-sungrow');
  });

  it('migrates v2 snapshot to v3 removing all 10 defense institutes and keeping custom user stage', () => {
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

    expect(migrated.schemaVersion).toBe(3);
    expect(migrated.cities.length).toBe(5);
    expect(migrated.cities.find((c) => c.id === 'city-nanjing')?.stage).toBe('正在调研');
    expect(migrated.cities.find((c) => c.id === 'city-nanjing')?.tierTag).not.toContain('军工');
    expect(migrated.cities.find((c) => c.id === 'city-hefei')?.pros).not.toContain('军工');
    expect(migrated.cities.find((c) => c.id === 'city-hangzhou')?.pros).not.toContain('电科52所');
    expect(migrated.companies.length).toBe(120);
    for (const id of REMOVED_DEFENSE_COMPANY_IDS) {
      expect(migrated.companies.some((c) => c.id === id)).toBe(false);
    }
    expect(migrated.companies.filter((c) => c.cityId === 'city-wuxi').length).toBe(24);
    expect(migrated.jobs.find((j) => j.id === 'job-sample-3')?.companyId).toBe('hf-sungrow');
  });
});
