import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { DashboardPage } from './pages/DashboardPage';
import { TrendsExplorerPage } from './pages/TrendsExplorerPage';
import { KeywordsPage } from './pages/KeywordsPage';
import { KeywordDetailPage } from './pages/KeywordDetailPage';
import { MarketComparisonPage } from './pages/MarketComparisonPage';
import { NicheExplorerPage } from './pages/NicheExplorerPage';
import { NicheDetailPage } from './pages/NicheDetailPage';

const SectionPlaceholder: React.FC<{ title: string }> = ({ title }) => (
  <div className="rounded-2xl border border-line bg-card p-8 text-center">
    <h1 className="text-xl font-bold text-content">{title}</h1>
    <p className="mt-2 text-sm text-content-muted">Đang nạp thành phần giao diện...</p>
  </div>
);

export const App: React.FC = () => {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/trends" element={<TrendsExplorerPage />} />
        <Route path="/keywords" element={<KeywordsPage />} />
        <Route path="/keywords/:keywordId" element={<KeywordDetailPage />} />
        <Route path="/niches" element={<NicheExplorerPage />} />
        <Route path="/niches/:nicheId" element={<NicheDetailPage />} />
        <Route path="/videos" element={<SectionPlaceholder title="Khám phá video" />} />
        <Route path="/channels" element={<SectionPlaceholder title="Khám phá kênh" />} />
        <Route path="/channels/:channelId" element={<SectionPlaceholder title="Hồ sơ kênh" />} />
        <Route path="/markets" element={<MarketComparisonPage />} />
        <Route path="/saved" element={<SectionPlaceholder title="Đã lưu" />} />
        <Route path="/ideas" element={<SectionPlaceholder title="Ý tưởng video" />} />
        <Route path="/settings" element={<SectionPlaceholder title="Cài đặt" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
};

export default App;
