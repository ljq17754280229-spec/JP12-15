import {
  MASTERY_SCORE,
  type AppState,
  type JobRole,
  type SectorFilter,
  type SkillMastery,
  type SkillProgress,
} from '../types';

const SKILL_ALIASES: Record<string, string> = {
  'c++': 'C++17',
  'c++11': 'C++17',
  'c++14': 'C++17',
  'c++17': 'C++17',
  'c++20': 'C++17',
  'c++11/17': 'C++17',
  'modern c++': 'C++17',
  '现代c++': 'C++17',
  'ros': 'ROS2',
  'ros2': 'ROS2',
  'rclcpp': 'ROS2',
  'linux': 'Linux',
  'ubuntu': 'Linux',
  '嵌入式linux': 'Linux',
  '多线程': '多线程',
  '并发': '多线程',
  'thread': '多线程',
  'epoll': '网络编程(epoll)',
  'socket': '网络编程(epoll)',
  'tcp/udp': '网络编程(epoll)',
  '网络编程': '网络编程(epoll)',
  '网络编程(epoll)': '网络编程(epoll)',
  '共享内存': '共享内存/零拷贝',
  '零拷贝': '共享内存/零拷贝',
  '共享内存/零拷贝': '共享内存/零拷贝',
  'ipc': '共享内存/零拷贝',
  'gdb': 'GDB/ASan',
  'asan': 'GDB/ASan',
  'valgrind': 'GDB/ASan',
  'gdb/asan': 'GDB/ASan',
  'cmake': 'CMake',
  'dds': 'DDS',
  'fastdds': 'DDS',
  'cyclonedds': 'DDS',
  'can': '串口/CAN',
  'can-fd': '串口/CAN',
  '串口': '串口/CAN',
  'uart': '串口/CAN',
  '串口/can': '串口/CAN',
  'qt': 'Qt',
  '算法': '数据结构与算法',
  '数据结构': '数据结构与算法',
  '数据结构与算法': '数据结构与算法',
  'c': 'C语言',
  'c语言': 'C语言',
  'stm32': 'STM32',
  'mcu': 'STM32',
  '单片机': 'STM32',
  'rtos': 'FreeRTOS',
  'freertos': 'FreeRTOS',
  'autosar': 'AUTOSAR',
  '硬件调试': '硬件调试',
  '示波器': '硬件调试',
  'ethercat': 'EtherCAT',
  'slam': 'SLAM基础',
  'slam基础': 'SLAM基础',
};

export function normalizeSkillName(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const key = trimmed.toLowerCase();
  return SKILL_ALIASES[key] ?? trimmed;
}

export interface SkillGapItem {
  skillName: string;
  jobCount: number;
  companyCount: number;
  weightedDemand: number;
  mastery: SkillMastery;
  masteryScore: number;
  gapScore: number;
  priority: '高优先缺口' | '需巩固' | '已达标';
  skillRecordId?: string;
}

export function findSkillRecord(
  skills: SkillProgress[],
  rawName: string
): SkillProgress | undefined {
  const canonical = normalizeSkillName(rawName).toLowerCase();
  return skills.find((s) => normalizeSkillName(s.name).toLowerCase() === canonical);
}

export function computeSkillGaps(
  state: AppState,
  options: { sectorFilter?: SectorFilter; highPriorityOnly?: boolean; cityId?: string } = {}
): SkillGapItem[] {
  const { sectorFilter = '全部', highPriorityOnly = false, cityId } = options;
  const companyMap = new Map(state.companies.map((c) => [c.id, c]));

  const filteredJobs = state.jobs.filter((job) => {
    if (job.status === '已放弃') return false;
    if (highPriorityOnly && job.rating < 4) return false;
    const company = companyMap.get(job.companyId);
    if (!company) return false;
    if (sectorFilter !== '全部' && company.sector !== sectorFilter) return false;
    if (cityId && company.cityId !== cityId) return false;
    return true;
  });

  const statsMap = new Map<
    string,
    { displayName: string; jobCount: number; companyIds: Set<string>; weightedDemand: number }
  >();

  for (const job of filteredJobs) {
    const seenInJob = new Set<string>();
    const weight = job.rating >= 4 ? 1.5 : 1;
    for (const rawTag of job.skills) {
      const normalized = normalizeSkillName(rawTag);
      if (!normalized) continue;
      const key = normalized.toLowerCase();
      if (seenInJob.has(key)) continue;
      seenInJob.add(key);

      const current = statsMap.get(key) ?? {
        displayName: normalized,
        jobCount: 0,
        companyIds: new Set<string>(),
        weightedDemand: 0,
      };
      current.jobCount += 1;
      current.companyIds.add(job.companyId);
      current.weightedDemand += weight;
      statsMap.set(key, current);
    }
  }

  const results: SkillGapItem[] = [];
  for (const entry of statsMap.values()) {
    const record = findSkillRecord(state.skills, entry.displayName);
    const mastery: SkillMastery = record ? record.mastery : '未开始';
    const masteryScore = MASTERY_SCORE[mastery];
    const gapScore = Number((entry.weightedDemand * (4 - masteryScore)).toFixed(2));

    let priority: SkillGapItem['priority'] = '已达标';
    if (masteryScore <= 1) {
      priority = '高优先缺口';
    } else if (masteryScore === 2) {
      priority = '需巩固';
    }

    results.push({
      skillName: record ? record.name : entry.displayName,
      jobCount: entry.jobCount,
      companyCount: entry.companyIds.size,
      weightedDemand: Number(entry.weightedDemand.toFixed(1)),
      mastery,
      masteryScore,
      gapScore,
      priority,
      skillRecordId: record?.id,
    });
  }

  return results.sort((a, b) => {
    if (b.jobCount !== a.jobCount) return b.jobCount - a.jobCount;
    return b.gapScore - a.gapScore;
  });
}

export function getJobsByFilter(
  state: AppState,
  sectorFilter: SectorFilter,
  cityId?: string
): JobRole[] {
  const companyMap = new Map(state.companies.map((c) => [c.id, c]));
  return state.jobs.filter((job) => {
    const company = companyMap.get(job.companyId);
    if (!company) return false;
    if (sectorFilter !== '全部' && company.sector !== sectorFilter) return false;
    if (cityId && company.cityId !== cityId) return false;
    return true;
  });
}
