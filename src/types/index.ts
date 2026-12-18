export type CompanySector = '非消费电子' | '消费电子';
export type SectorFilter = '全部' | CompanySector;
export type CompanyFocusTrack = '机器人 / ROS2' | 'Linux C++ / 智驾';
export type FocusTrackFilter = '全部' | CompanyFocusTrack;
export type CityStage = '正在调研' | '待开始' | '已完成';
export type JobStatus =
  | '未看JD'
  | '已调研'
  | '重点目标'
  | '已投递'
  | '笔试中'
  | '面试中'
  | 'Offer'
  | '已放弃';

export type SkillMastery = '未开始' | '了解概念' | '基础上手' | '熟练掌握' | '项目落地';

export type SkillCategory =
  | 'C++核心'
  | 'Linux与工程'
  | '机器人与通信'
  | '汽车电子与底层'
  | '算法与基础'
  | '其他';

export interface City {
  id: string;
  name: string;
  tierTag: string;
  stage: CityStage;
  pros: string;
  color: 'indigo' | 'emerald' | 'amber' | 'rose' | 'sky' | 'violet';
}

export interface Company {
  id: string;
  cityId: string;
  sector: CompanySector;
  focusTrack?: CompanyFocusTrack;
  name: string;
  industry: string;
  careerUrl: string;
  searchKeywords: string;
  notes: string;
  surveyed: boolean;
}

export interface JobRole {
  id: string;
  companyId: string;
  title: string;
  skills: string[];
  status: JobStatus;
  rating: 1 | 2 | 3 | 4 | 5;
  salaryRange: string;
  jdExcerpt: string;
  notes: string;
  updatedAt: string;
}

export interface SkillProgress {
  id: string;
  name: string;
  category: SkillCategory;
  mastery: SkillMastery;
  note: string;
}

export interface StudyTask {
  id: string;
  phase: string;
  title: string;
  done: boolean;
}

export interface ProjectSubtask {
  id: string;
  text: string;
  done: boolean;
}

export interface ProjectMilestone {
  id: string;
  version: string;
  title: string;
  summary: string;
  tasks: ProjectSubtask[];
}

export interface AlgoLog {
  id: string;
  date: string;
  problem: string;
  source: '代码随想录' | 'Hot 100' | '其他';
  difficulty: '简单' | '中等' | '困难';
  note: string;
}

export interface AlgoTracker {
  carlDone: number;
  carlTarget: number;
  hot100Done: number;
  hot100Target: number;
  logs: AlgoLog[];
}

export interface HabitItem {
  id: string;
  label: string;
  hint: string;
}

export interface DailyCheckIn {
  date: string; // local YYYY-MM-DD
  habitIds: string[];
  minutes: number;
  note: string;
  updatedAt: string;
}

export interface CheckInTracker {
  weeklyGoalDays: number;
  habits: HabitItem[];
  records: Record<string, DailyCheckIn>;
}

export type RoadmapTrack =
  | '共用树干'
  | '机器人软件'
  | '嵌入式Linux'
  | '智驾中间件'
  | '机器人测开';

export const ROADMAP_TRACKS: RoadmapTrack[] = [
  '共用树干',
  '机器人软件',
  '嵌入式Linux',
  '智驾中间件',
  '机器人测开',
];

export type RepoStudyStatus = '未开始' | '已收藏' | '在看' | '已看完';

export const REPO_STUDY_STATUSES: RepoStudyStatus[] = [
  '未开始',
  '已收藏',
  '在看',
  '已看完',
];

export interface GithubRoadmapItem {
  id: string;
  track: RoadmapTrack;
  repo: string; // instructor / platform badge, e.g. 'B站 · 15分钟/集'
  title: string;
  url: string;
  summary: string;
  focus: string;
  skip: string;
  companionUrl?: string;
  companionLabel?: string;
  starter?: boolean;
  custom?: boolean;
}

export interface AppState {
  schemaVersion: number;
  targetPoolSize: number;
  cities: City[];
  companies: Company[];
  jobs: JobRole[];
  skills: SkillProgress[];
  studyTasks: StudyTask[];
  projectMilestones: ProjectMilestone[];
  algoTracker: AlgoTracker;
  checkIn: CheckInTracker;
  githubRepoStatus: Record<string, RepoStudyStatus>;
  customGithubRepos: GithubRoadmapItem[];
}

export const JOB_STATUSES: JobStatus[] = [
  '未看JD',
  '已调研',
  '重点目标',
  '已投递',
  '笔试中',
  '面试中',
  'Offer',
  '已放弃',
];

export const SKILL_MASTERIES: SkillMastery[] = [
  '未开始',
  '了解概念',
  '基础上手',
  '熟练掌握',
  '项目落地',
];

export const SKILL_CATEGORIES: SkillCategory[] = [
  'C++核心',
  'Linux与工程',
  '机器人与通信',
  '汽车电子与底层',
  '算法与基础',
  '其他',
];

export const MASTERY_SCORE: Record<SkillMastery, number> = {
  未开始: 0,
  了解概念: 1,
  基础上手: 2,
  熟练掌握: 3,
  项目落地: 4,
};

export const PRESET_SKILL_TAGS: string[] = [
  'C++17',
  'Linux',
  'ROS2',
  '多线程',
  '网络编程(epoll)',
  '共享内存/零拷贝',
  'CMake',
  'GDB/ASan',
  'gtest',
  'DDS',
  '串口/CAN',
  'Qt',
  '数据结构与算法',
  'C语言',
  'EtherCAT',
  'Linux驱动',
  'SLAM基础',
];
