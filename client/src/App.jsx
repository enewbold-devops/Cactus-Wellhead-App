import { Route, Routes } from 'react-router-dom';
import NavBar from './components/NavBar/NavBar';
import { ToastProvider } from './context/ToastContext';
import { useHistory } from './hooks/useHistory';
import CaseStatus from './pages/CaseStatus/CaseStatus';
import CmsLookup from './pages/CmsLookup/CmsLookup';
import History from './pages/History/History';
import SubmitMtr from './pages/SubmitMtr/SubmitMtr';

export default function App() {
  // History state is lifted to App so it persists across page navigations
  const history = useHistory();

  return (
    <ToastProvider>
      <NavBar />
      <main className="main-content">
        <Routes>
          <Route
            path="/"
            element={<SubmitMtr onCaseCreated={history.add} />}
          />
          <Route
            path="/status/:caseId?"
            element={<CaseStatus onStatusUpdate={history.updateStatus} />}
          />
          <Route path="/cms"     element={<CmsLookup />} />
          <Route path="/history" element={<History history={history} />} />
          {/* Fallback */}
          <Route path="*" element={<SubmitMtr onCaseCreated={history.add} />} />
        </Routes>
      </main>
      <footer className="app-footer">
        <span>Cactus Wellhead MTR Portal &mdash; Powered by Cyclotron</span>
        <span>
          API: <code>/api</code>
        </span>
      </footer>
    </ToastProvider>
  );
}
