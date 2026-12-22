import { HashRouter, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { AppProvider } from './state/app';
import { CheckPage } from './pages/CheckPage';
import { ComparePage } from './pages/ComparePage';
import { DetailPage } from './pages/DetailPage';
import { HistoryPage } from './pages/HistoryPage';
import { LearnPage } from './pages/LearnPage';
import { LessonPage } from './pages/LessonPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { ProfilePage } from './pages/ProfilePage';
import { ResultsPage } from './pages/ResultsPage';
import { SamplesPage } from './pages/SamplesPage';
import { SamplePackPage } from './pages/SamplePackPage';
import { ScanPage } from './pages/ScanPage';
import { Shell } from './ui/Shell';

export default function App() {
  return (
    <AppProvider>
      <MotionConfig reducedMotion="user">
        <HashRouter>
          <Routes>
            <Route element={<Shell />}>
              <Route index element={<ScanPage />} />
              <Route path="check" element={<CheckPage />} />
              <Route path="examples" element={<SamplesPage />} />
              <Route path="results" element={<ResultsPage />}>
                <Route path=":code" element={<DetailPage />} />
              </Route>
              <Route path="additive/:code" element={<DetailPage />} />
              <Route path="learn" element={<LearnPage />} />
              <Route path="learn/sample" element={<SamplePackPage />} />
              <Route path="learn/:id" element={<LessonPage />} />
              <Route path="compare" element={<ComparePage />} />
              <Route path="compare/:id" element={<ComparePage />} />
              <Route path="history" element={<HistoryPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="privacy" element={<PrivacyPage />} />
              <Route path="*" element={<div className="center">Page not found</div>} />
            </Route>
          </Routes>
        </HashRouter>
      </MotionConfig>
    </AppProvider>
  );
}
