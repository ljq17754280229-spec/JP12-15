import React, { createContext, useContext, useEffect, useState } from 'react';
import { INITIAL_STATE, REMOVED_DEFENSE_COMPANY_IDS } from '../data/seedData';
import type {
  AlgoLog,
  AppState,
  City,
  Company,
  JobRole,
  SkillCategory,
  SkillMastery,
  StudyTask,
} from '../types';
import { findSkillRecord } from '../utils/skillAnalytics';

const STORAGE_KEY = 'jp2028_command_center_state_v1';
const THEME_KEY = 'jp2028_theme';

export function migrateStoredState(parsed: Partial<AppState>): AppState {
  if (!Array.isArray(parsed.cities) || !Array.isArray(parsed.companies) || !Array.isArray(parsed.jobs)) {
    return INITIAL_STATE;
  }

  const storedVersion = typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : 1;
  let cities = parsed.cities;
  let companies = parsed.companies;
  let jobs = parsed.jobs;

  if (storedVersion < 3) {
    const removedSet = new Set(REMOVED_DEFENSE_COMPANY_IDS);
    const updatedCityMeta = new Map(
      INITIAL_STATE.cities
        .filter((c) => c.id === 'city-hefei' || c.id === 'city-nanjing' || c.id === 'city-hangzhou')
        .map((c) => [c.id, c])
    );

    cities = cities.map((c) => {
      const fresh = updatedCityMeta.get(c.id);
      return fresh ? { ...c, tierTag: fresh.tierTag, pros: fresh.pros } : c;
    });

    companies = companies.filter((c) => !removedSet.has(c.id));

    const replacementSample3 = INITIAL_STATE.jobs.find((j) => j.id === 'job-sample-3');
    jobs = jobs
      .map((j) => {
        if (j.id === 'job-sample-3' && j.companyId === 'hf-cetc38' && replacementSample3) {
          return replacementSample3;
        }
        return j;
      })
      .filter((j) => !removedSet.has(j.companyId));
  }

  if (storedVersion < INITIAL_STATE.schemaVersion) {
    const existingCityIds = new Set(cities.map((c) => c.id));
    const newCities = INITIAL_STATE.cities.filter((c) => !existingCityIds.has(c.id));
    if (newCities.length > 0) {
      cities = [...cities, ...newCities];
    }

    const existingCompanyIds = new Set(companies.map((c) => c.id));
    const newCompanies = INITIAL_STATE.companies.filter((c) => !existingCompanyIds.has(c.id));
    if (newCompanies.length > 0) {
      companies = [...companies, ...newCompanies];
    }
  }

  return {
    ...INITIAL_STATE,
    ...parsed,
    schemaVersion: INITIAL_STATE.schemaVersion,
    cities,
    companies,
    jobs,
  };
}

function loadInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return migrateStoredState(parsed);
  } catch {
    // ignore storage errors and fall back to seed data
  }
  return INITIAL_STATE;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

interface AppContextValue {
  state: AppState;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  setTargetPoolSize: (size: number) => void;
  // City CRUD
  addCity: (city: Omit<City, 'id'>) => City;
  updateCity: (id: string, patch: Partial<Omit<City, 'id'>>) => void;
  deleteCity: (id: string) => void;
  // Company CRUD
  addCompany: (company: Omit<Company, 'id'>) => Company;
  updateCompany: (id: string, patch: Partial<Omit<Company, 'id'>>) => void;
  deleteCompany: (id: string) => void;
  // Job CRUD
  addJob: (job: Omit<JobRole, 'id' | 'updatedAt'>) => JobRole;
  updateJob: (id: string, patch: Partial<Omit<JobRole, 'id'>>) => void;
  deleteJob: (id: string) => void;
  // Skill mastery
  upsertSkillMastery: (name: string, mastery: SkillMastery, category?: SkillCategory, note?: string) => void;
  deleteSkill: (id: string) => void;
  // Study tasks
  toggleStudyTask: (id: string) => void;
  addStudyTask: (phase: string, title: string) => void;
  deleteStudyTask: (id: string) => void;
  // Project milestones
  toggleMilestoneTask: (milestoneId: string, taskId: string) => void;
  addMilestoneTask: (milestoneId: string, text: string) => void;
  deleteMilestoneTask: (milestoneId: string, taskId: string) => void;
  // Algo tracker
  addAlgoLog: (log: Omit<AlgoLog, 'id' | 'date'>) => void;
  deleteAlgoLog: (id: string) => void;
  updateAlgoCounts: (patch: { carlDone?: number; carlTarget?: number; hot100Done?: number; hot100Target?: number }) => void;
  // Import & Reset
  replaceAllState: (next: AppState) => void;
  resetToSeed: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(loadInitialState);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));

  const setTargetPoolSize = (size: number) => {
    const clamped = Math.max(10, Math.min(500, Math.round(size)));
    setState((prev) => ({ ...prev, targetPoolSize: clamped }));
  };

  const addCity = (city: Omit<City, 'id'>): City => {
    const created: City = { ...city, id: makeId('city') };
    setState((prev) => ({ ...prev, cities: [...prev.cities, created] }));
    return created;
  };

  const updateCity = (id: string, patch: Partial<Omit<City, 'id'>>) => {
    setState((prev) => ({
      ...prev,
      cities: prev.cities.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  };

  const deleteCity = (id: string) => {
    setState((prev) => {
      const removedCompanyIds = new Set(prev.companies.filter((c) => c.cityId === id).map((c) => c.id));
      return {
        ...prev,
        cities: prev.cities.filter((c) => c.id !== id),
        companies: prev.companies.filter((c) => c.cityId !== id),
        jobs: prev.jobs.filter((j) => !removedCompanyIds.has(j.companyId)),
      };
    });
  };

  const addCompany = (company: Omit<Company, 'id'>): Company => {
    const created: Company = { ...company, id: makeId('comp') };
    setState((prev) => ({ ...prev, companies: [created, ...prev.companies] }));
    return created;
  };

  const updateCompany = (id: string, patch: Partial<Omit<Company, 'id'>>) => {
    setState((prev) => ({
      ...prev,
      companies: prev.companies.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  };

  const deleteCompany = (id: string) => {
    setState((prev) => ({
      ...prev,
      companies: prev.companies.filter((c) => c.id !== id),
      jobs: prev.jobs.filter((j) => j.companyId !== id),
    }));
  };

  const addJob = (job: Omit<JobRole, 'id' | 'updatedAt'>): JobRole => {
    const created: JobRole = {
      ...job,
      id: makeId('job'),
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    setState((prev) => ({
      ...prev,
      jobs: [created, ...prev.jobs],
      companies: prev.companies.map((c) => (c.id === job.companyId ? { ...c, surveyed: true } : c)),
    }));
    return created;
  };

  const updateJob = (id: string, patch: Partial<Omit<JobRole, 'id'>>) => {
    setState((prev) => ({
      ...prev,
      jobs: prev.jobs.map((j) =>
        j.id === id ? { ...j, ...patch, updatedAt: new Date().toISOString().slice(0, 10) } : j
      ),
    }));
  };

  const deleteJob = (id: string) => {
    setState((prev) => ({ ...prev, jobs: prev.jobs.filter((j) => j.id !== id) }));
  };

  const upsertSkillMastery = (
    name: string,
    mastery: SkillMastery,
    category: SkillCategory = '其他',
    note?: string
  ) => {
    setState((prev) => {
      const existing = findSkillRecord(prev.skills, name);
      if (existing) {
        return {
          ...prev,
          skills: prev.skills.map((s) =>
            s.id === existing.id
              ? { ...s, mastery, note: note !== undefined ? note : s.note }
              : s
          ),
        };
      }
      return {
        ...prev,
        skills: [
          ...prev.skills,
          { id: makeId('sk'), name: name.trim(), category, mastery, note: note ?? '' },
        ],
      };
    });
  };

  const deleteSkill = (id: string) => {
    setState((prev) => ({ ...prev, skills: prev.skills.filter((s) => s.id !== id) }));
  };

  const toggleStudyTask = (id: string) => {
    setState((prev) => ({
      ...prev,
      studyTasks: prev.studyTasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
    }));
  };

  const addStudyTask = (phase: string, title: string) => {
    const clean = title.trim();
    if (!clean) return;
    const task: StudyTask = { id: makeId('task'), phase, title: clean, done: false };
    setState((prev) => ({ ...prev, studyTasks: [...prev.studyTasks, task] }));
  };

  const deleteStudyTask = (id: string) => {
    setState((prev) => ({ ...prev, studyTasks: prev.studyTasks.filter((t) => t.id !== id) }));
  };

  const toggleMilestoneTask = (milestoneId: string, taskId: string) => {
    setState((prev) => ({
      ...prev,
      projectMilestones: prev.projectMilestones.map((m) =>
        m.id === milestoneId
          ? {
              ...m,
              tasks: m.tasks.map((t) => (t.id === taskId ? { ...t, done: !t.done } : t)),
            }
          : m
      ),
    }));
  };

  const addMilestoneTask = (milestoneId: string, text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setState((prev) => ({
      ...prev,
      projectMilestones: prev.projectMilestones.map((m) =>
        m.id === milestoneId
          ? { ...m, tasks: [...m.tasks, { id: makeId('pmt'), text: clean, done: false }] }
          : m
      ),
    }));
  };

  const deleteMilestoneTask = (milestoneId: string, taskId: string) => {
    setState((prev) => ({
      ...prev,
      projectMilestones: prev.projectMilestones.map((m) =>
        m.id === milestoneId
          ? { ...m, tasks: m.tasks.filter((t) => t.id !== taskId) }
          : m
      ),
    }));
  };

  const addAlgoLog = (log: Omit<AlgoLog, 'id' | 'date'>) => {
    const entry: AlgoLog = {
      ...log,
      id: makeId('algo'),
      date: new Date().toISOString().slice(0, 10),
    };
    setState((prev) => ({
      ...prev,
      algoTracker: {
        ...prev.algoTracker,
        carlDone:
          log.source === '代码随想录'
            ? prev.algoTracker.carlDone + 1
            : prev.algoTracker.carlDone,
        hot100Done:
          log.source === 'Hot 100'
            ? prev.algoTracker.hot100Done + 1
            : prev.algoTracker.hot100Done,
        logs: [entry, ...prev.algoTracker.logs],
      },
    }));
  };

  const deleteAlgoLog = (id: string) => {
    setState((prev) => {
      const target = prev.algoTracker.logs.find((l) => l.id === id);
      return {
        ...prev,
        algoTracker: {
          ...prev.algoTracker,
          carlDone:
            target?.source === '代码随想录'
              ? Math.max(0, prev.algoTracker.carlDone - 1)
              : prev.algoTracker.carlDone,
          hot100Done:
            target?.source === 'Hot 100'
              ? Math.max(0, prev.algoTracker.hot100Done - 1)
              : prev.algoTracker.hot100Done,
          logs: prev.algoTracker.logs.filter((l) => l.id !== id),
        },
      };
    });
  };

  const updateAlgoCounts = (patch: {
    carlDone?: number;
    carlTarget?: number;
    hot100Done?: number;
    hot100Target?: number;
  }) => {
    setState((prev) => ({
      ...prev,
      algoTracker: {
        ...prev.algoTracker,
        ...patch,
      },
    }));
  };

  const replaceAllState = (next: AppState) => setState(next);
  const resetToSeed = () => setState(INITIAL_STATE);

  return (
    <AppContext.Provider
      value={{
        state,
        theme,
        toggleTheme,
        setTargetPoolSize,
        addCity,
        updateCity,
        deleteCity,
        addCompany,
        updateCompany,
        deleteCompany,
        addJob,
        updateJob,
        deleteJob,
        upsertSkillMastery,
        deleteSkill,
        toggleStudyTask,
        addStudyTask,
        deleteStudyTask,
        toggleMilestoneTask,
        addMilestoneTask,
        deleteMilestoneTask,
        addAlgoLog,
        deleteAlgoLog,
        updateAlgoCounts,
        replaceAllState,
        resetToSeed,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
