import { Navigate, Route, Routes } from 'react-router-dom';
import AppShell from './components/AppShell.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Login from './pages/Login.jsx';
import SurveyList from './pages/SurveyList.jsx';
import SurveyBuilder from './pages/SurveyBuilder.jsx';
import Analytics from './pages/Analytics.jsx';
import SurveyForm from './pages/SurveyForm.jsx';
import NotFound from './pages/NotFound.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/admin" replace />} />
      <Route path="/login" element={<Login />} />

      {/* Public: no login required */}
      <Route path="/s/:surveyId" element={<SurveyForm />} />

      {/* Admin: JWT protected */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        }
      >
        <Route index element={<SurveyList />} />
        <Route path="surveys/new" element={<SurveyBuilder />} />
        <Route path="surveys/:surveyId/edit" element={<SurveyBuilder />} />
        <Route path="surveys/:surveyId/analytics" element={<Analytics />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
