import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';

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
        <Route path="/" element={<SectionPlaceholder title="Tổng quan" />} />
        <Route path="/trends" element={<SectionPlaceholder title="Khám phá xu hướng" />} />
        <Route path="/keywords" element={<SectionPlaceholder title="Nghiên cứu từ khóa" />} />
        <Route path="/keywords/:keywordId" element={<SectionPlaceholder title="Hồ sơ từ khóa" />} />
        <Route path="/niches" element={<SectionPlaceholder title="Bản đồ ngách" />} />
        <Route path="/niches/:nicheId" element={<SectionPlaceholder title="Chi tiết ngách" />} />
        <Route path="/videos" element={<SectionPlaceholder title="Khám phá video" />} />
        <Route path="/channels" element={<SectionPlaceholder title="Khám phá kênh" />} />
        <Route path="/channels/:channelId" element={<SectionPlaceholder title="Hồ sơ kênh" />} />
        <Route path="/markets" element={<SectionPlaceholder title="So sánh thị trường" />} />
        <Route path="/saved" element={<SectionPlaceholder title="Đã lưu" />} />
        <Route path="/ideas" element={<SectionPlaceholder title="Ý tưởng video" />} />
        <Route path="/settings" element={<SectionPlaceholder title="Cài đặt" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
};

export default App;
