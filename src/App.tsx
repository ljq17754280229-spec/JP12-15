import { useState } from 'react';
import { AppProvider } from './context/AppContext';
import { Layout, type NavTab } from './components/Layout';
import { DashboardView } from './views/DashboardView';
import { CitiesCompaniesView } from './views/CitiesCompaniesView';
import { JobsView } from './views/JobsView';
import { StudyProgressView } from './views/StudyProgressView';
import type { SectorFilter } from './types';

function MainApp() {
  const [activeTab, setActiveTab] = useState<NavTab>('cities');
  const [sectorFilter, setSectorFilter] = useState<SectorFilter>('非消费电子');
  const [selectedCityId, setSelectedCityId] = useState<string | null>(null);
  const [jobsScope, setJobsScope] = useState<{ cityId: string; companyId: string }>({
    cityId: '',
    companyId: '',
  });

  const handleOpenCity = (cityId: string) => {
    setSelectedCityId(cityId);
    setActiveTab('cities');
  };

  const handleViewCompanyJobs = (companyId: string, cityId: string) => {
    setJobsScope({ cityId, companyId });
    setActiveTab('jobs');
  };

  return (
    <Layout activeTab={activeTab} onSelectTab={setActiveTab}>
      {activeTab === 'dashboard' && (
        <DashboardView
          sectorFilter={sectorFilter}
          onSectorFilterChange={setSectorFilter}
          onOpenCity={handleOpenCity}
          onGoToStudy={() => setActiveTab('study')}
          onGoToJobs={() => setActiveTab('jobs')}
        />
      )}
      {activeTab === 'cities' && (
        <CitiesCompaniesView
          sectorFilter={sectorFilter}
          onSectorFilterChange={setSectorFilter}
          selectedCityId={selectedCityId}
          onSelectCity={setSelectedCityId}
          onViewCompanyJobs={handleViewCompanyJobs}
        />
      )}
      {activeTab === 'jobs' && (
        <JobsView
          key={`${jobsScope.cityId}-${jobsScope.companyId}`}
          sectorFilter={sectorFilter}
          onSectorFilterChange={setSectorFilter}
          initialCityId={jobsScope.cityId}
          initialCompanyId={jobsScope.companyId}
          onClearInitialScope={() => setJobsScope({ cityId: '', companyId: '' })}
        />
      )}
      {activeTab === 'study' && <StudyProgressView />}
    </Layout>
  );
}

export default function App() {
  return (
    <AppProvider>
      <MainApp />
    </AppProvider>
  );
}
