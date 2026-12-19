import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { DashboardPage } from './pages/DashboardPage';
import { TrendsExplorerPage } from './pages/TrendsExplorerPage';
import { KeywordsPage } from './pages/KeywordsPage';
import { KeywordDetailPage } from './pages/KeywordDetailPage';
import { NicheExplorerPage } from './pages/NicheExplorerPage';
import { NicheDetailPage } from './pages/NicheDetailPage';
import { VideosExplorerPage } from './pages/VideosExplorerPage';
import { ChannelsExplorerPage } from './pages/ChannelsExplorerPage';
import { ChannelDetailPage } from './pages/ChannelDetailPage';
import { MarketComparisonPage } from './pages/MarketComparisonPage';
import { SavedWorkspacePage } from './pages/SavedWorkspacePage';
import { IdeasPage } from './pages/IdeasPage';
import { SettingsPage } from './pages/SettingsPage';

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
        <Route path="/videos" element={<VideosExplorerPage />} />
        <Route path="/channels" element={<ChannelsExplorerPage />} />
        <Route path="/channels/:channelId" element={<ChannelDetailPage />} />
        <Route path="/markets" element={<MarketComparisonPage />} />
        <Route path="/saved" element={<SavedWorkspacePage />} />
        <Route path="/ideas" element={<IdeasPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
};

export default App;
