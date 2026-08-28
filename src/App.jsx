import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './components/AppLayout';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './Pages/Login';
import Dashboard from './Pages/Dashboard';
import Patients from './Pages/Patients';
import PatientProfile from './Pages/PatientProfile';
import Appointments from './Pages/Appointments';
import Encounter from './Pages/Encounter';
import Users from './Pages/Users';
import Settings from './Pages/Settings';
import MySchedule from './Pages/MySchedule';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/patients" element={<Patients />} />
        <Route path="/patients/:id" element={<PatientProfile />} />
        <Route path="/appointments" element={<Appointments />} />
        <Route path="/encounters/:id" element={<Encounter />} />
        <Route
          path="/my-schedule"
          element={
            <ProtectedRoute roles={['physician']}>
              <MySchedule />
            </ProtectedRoute>
          }
        />
        <Route
          path="/users"
          element={
            <ProtectedRoute roles={['admin']}>
              <Users />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings"
          element={
            <ProtectedRoute roles={['admin']}>
              <Settings />
            </ProtectedRoute>
          }
        />
      </Route>

      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
