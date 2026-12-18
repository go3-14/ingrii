import { HashRouter, Route, Routes } from 'react-router-dom';
import { AppProvider } from './state/app';
import { DetailPage } from './pages/DetailPage';
import { HistoryPage } from './pages/HistoryPage';
import { ProfilePage } from './pages/ProfilePage';
import { ResultsPage } from './pages/ResultsPage';
import { ScanPage } from './pages/ScanPage';
import { Shell } from './ui/Shell';

export default function App() {
  return (
    <AppProvider>
      <HashRouter>
        <Routes>
          <Route element={<Shell />}>
            <Route index element={<ScanPage />} />
            <Route path="results" element={<ResultsPage />}>
              <Route path=":code" element={<DetailPage />} />
            </Route>
            <Route path="additive/:code" element={<DetailPage />} />
            <Route path="history" element={<HistoryPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="*" element={<div className="center">Page not found</div>} />
          </Route>
        </Routes>
      </HashRouter>
    </AppProvider>
  );
}
