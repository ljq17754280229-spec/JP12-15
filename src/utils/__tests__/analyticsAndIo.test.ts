import { describe, expect, it } from 'vitest';
import { INITIAL_STATE } from '../../data/seedData';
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
  it('contains 4 cities and 106 valid unique companies', () => {
    expect(INITIAL_STATE.cities.map((c) => c.name)).toEqual([
      '合肥',
      '苏州',
      '南京',
      '杭州',
    ]);
    expect(INITIAL_STATE.companies.length).toBe(106);
    expect(INITIAL_STATE.companies.filter((c) => c.sector === '非消费电子').length).toBe(90);
    expect(INITIAL_STATE.companies.filter((c) => c.sector === '消费电子').length).toBe(16);

    const cityIds = new Set(INITIAL_STATE.cities.map((c) => c.id));
    const companyIds = new Set<string>();
    for (const comp of INITIAL_STATE.companies) {
      expect(companyIds.has(comp.id)).toBe(false);
      companyIds.add(comp.id);
      expect(cityIds.has(comp.cityId)).toBe(true);
    }
  });

  it('migrates v1 localStorage snapshot to v2 without losing user progress', () => {
    const v1Cities = INITIAL_STATE.cities.filter(
      (c) => c.id === 'city-hefei' || c.id === 'city-suzhou'
    );
    const v1Companies = INITIAL_STATE.companies
      .filter((c) => c.cityId === 'city-hefei' || c.cityId === 'city-suzhou')
      .map((c) => (c.id === 'hf-nio' ? { ...c, surveyed: true } : c));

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
      jobs: INITIAL_STATE.jobs,
    });

    expect(migrated.schemaVersion).toBe(2);
    expect(migrated.cities.some((c) => c.id === 'city-custom')).toBe(true);
    expect(migrated.cities.some((c) => c.id === 'city-nanjing')).toBe(true);
    expect(migrated.cities.some((c) => c.id === 'city-hangzhou')).toBe(true);
    expect(migrated.cities.length).toBe(5);
    expect(migrated.companies.length).toBe(106);
    expect(migrated.companies.find((c) => c.id === 'hf-nio')?.surveyed).toBe(true);
  });
});
