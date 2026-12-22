import { HashRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { AppProvider } from './state/app';
import { AbroadPage } from './pages/AbroadPage';
import { CheckPage } from './pages/CheckPage';
import { CompareScansPage } from './pages/CompareScansPage';
import { ExplorePage } from './pages/ExplorePage';
import { MePage } from './pages/MePage';
import { ScansPage } from './pages/ScansPage';
import { LessonPage } from './pages/LessonPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { ResultsPage } from './pages/ResultsPage';
import { SamplePackPage } from './pages/SamplePackPage';
import { ScanPage } from './pages/ScanPage';
import { Shell } from './ui/Shell';

/** Sends an old address with an id to its new one. */
function Moved({ to }: { to: string }) {
  const { id = '' } = useParams();
  return <Navigate to={`/${to}/${id}`} replace />;
}

export default function App() {
  return (
    <AppProvider>
      <MotionConfig reducedMotion="user">
        <HashRouter>
          <Routes>
            <Route element={<Shell />}>
              <Route index element={<ScanPage />} />
              <Route path="check" element={<CheckPage />} />
              <Route path="results" element={<Navigate to="/results/ingredients" replace />} />
              <Route path="results/:section" element={<ResultsPage />} />
              <Route path="explore" element={<ExplorePage />} />
              <Route path="explore/:id" element={<ExplorePage />} />
              <Route path="lessons/sample" element={<SamplePackPage />} />
              <Route path="lessons/:id" element={<LessonPage />} />
              <Route path="abroad" element={<AbroadPage />} />
              <Route path="abroad/:id" element={<AbroadPage />} />
              <Route path="compare/scans" element={<CompareScansPage />} />
              <Route path="me" element={<MePage />} />
              <Route path="me/scans" element={<ScansPage />} />
              <Route path="privacy" element={<PrivacyPage />} />
              {/* Addresses from before the four tabs, so shared links keep working. */}
              <Route path="examples" element={<Navigate to="/" replace />} />
              <Route path="compare" element={<Navigate to="/abroad" replace />} />
              <Route path="compare/:id" element={<Moved to="abroad" />} />
              <Route path="learn" element={<Navigate to="/explore" replace />} />
              <Route path="learn/:id" element={<Moved to="lessons" />} />
              <Route path="additive/:id" element={<Moved to="explore" />} />
              <Route path="history" element={<Navigate to="/me/scans" replace />} />
              <Route path="profile" element={<Navigate to="/me" replace />} />
              <Route path="*" element={<div className="center">Page not found</div>} />
            </Route>
          </Routes>
        </HashRouter>
      </MotionConfig>
    </AppProvider>
  );
}
