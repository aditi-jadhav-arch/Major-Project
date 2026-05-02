import { useState, useEffect } from 'react';
import { Briefcase } from 'lucide-react';
import { Login } from './components/Login';
import { EmployerDashboard } from './components/EmployerDashboard';
import { JobSeekerDashboard } from './components/JobSeekerDashboard';
import { AdminDashboard } from './components/AdminDashboard';

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check if user is already logged in
    const storedToken = localStorage.getItem('accessToken');
    const storedUser = localStorage.getItem('user');

    if (storedToken && storedUser) {
      setAccessToken(storedToken);
      setUser(JSON.parse(storedUser));
    }
    setLoading(false);
  }, []);

  const handleLogin = (token: string, userData: any) => {
    setAccessToken(token);
    setUser(userData);
    localStorage.setItem('accessToken', token);
    localStorage.setItem('user', JSON.stringify(userData));
  };

  const handleLogout = () => {
    setAccessToken(null);
    setUser(null);
    localStorage.removeItem('accessToken');
    localStorage.removeItem('user');
  };

  if (loading) {
    return (
      <div className="size-full flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-xl mb-4 shadow-lg animate-pulse">
            <Briefcase className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">JobLane</h2>
          <p className="text-gray-600 mt-2">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user || !accessToken) {
    return <Login onLogin={handleLogin} />;
  }

  // Route to appropriate dashboard based on role
  if (user.role === 'employer') {
    return <EmployerDashboard user={user} accessToken={accessToken} onLogout={handleLogout} />;
  }

  if (user.role === 'jobseeker') {
    return <JobSeekerDashboard user={user} accessToken={accessToken} onLogout={handleLogout} />;
  }

  if (user.role === 'admin') {
    return <AdminDashboard user={user} accessToken={accessToken} onLogout={handleLogout} />;
  }

  return (
    <div className="size-full flex items-center justify-center bg-gray-50">
      <div className="text-xl text-red-600">Invalid user role</div>
    </div>
  );
}