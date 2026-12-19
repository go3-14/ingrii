import { HashRouter, Route, Routes } from 'react-router-dom';
import { AppProvider } from './state/app';
import { CheckPage } from './pages/CheckPage';
import { ComparePage } from './pages/ComparePage';
import { DetailPage } from './pages/DetailPage';
import { HistoryPage } from './pages/HistoryPage';
import { ProfilePage } from './pages/ProfilePage';
import { ResultsPage } from './pages/ResultsPage';
import { SamplesPage } from './pages/SamplesPage';
import { ScanPage } from './pages/ScanPage';
import { Shell } from './ui/Shell';

export default function App() {
  return (
    <AppProvider>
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
            <Route path="compare" element={<ComparePage />} />
            <Route path="compare/:id" element={<ComparePage />} />
            <Route path="history" element={<HistoryPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="*" element={<div className="center">Page not found</div>} />
          </Route>
        </Routes>
      </HashRouter>
    </AppProvider>
  );
}
