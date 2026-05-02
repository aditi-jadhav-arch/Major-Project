import { useState, useEffect } from 'react';
import { projectId, publicAnonKey } from '/utils/supabase/info';
import { Shield, Briefcase, Users, LogOut, CheckCircle, XCircle, Eye } from 'lucide-react';

interface AdminDashboardProps {
  user: any;
  accessToken: string;
  onLogout: () => void;
}

export function AdminDashboard({ user, accessToken, onLogout }: AdminDashboardProps) {
  const [view, setView] = useState<'jobs' | 'applications'>('jobs');
  const [jobs, setJobs] = useState<any[]>([]);
  const [applications, setApplications] = useState<any[]>([]);
  const [selectedJob, setSelectedJob] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState({
    pending: 0,
    approved: 0,
    rejected: 0,
    totalApplications: 0
  });

  useEffect(() => {
    fetchJobs();
    fetchApplications();
  }, []);

  useEffect(() => {
    calculateStats();
  }, [jobs, applications]);

  const fetchJobs = async () => {
    try {
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-e6f1c5ea/jobs`,
        {
          headers: {
            'Authorization': `Bearer ${publicAnonKey}`
          }
        }
      );
      const data = await response.json();
      if (response.ok) {
        setJobs(data.jobs);
      }
    } catch (error) {
      console.error('Error fetching jobs:', error);
    }
  };

  const fetchApplications = async () => {
    try {
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-e6f1c5ea/applications`,
        {
          headers: {
            'Authorization': `Bearer ${accessToken}`
          }
        }
      );
      const data = await response.json();
      if (response.ok) {
        setApplications(data.applications);
      }
    } catch (error) {
      console.error('Error fetching applications:', error);
    }
  };

  const calculateStats = () => {
    const pending = jobs.filter(j => j.status === 'pending').length;
    const approved = jobs.filter(j => j.status === 'approved').length;
    const rejected = jobs.filter(j => j.status === 'rejected').length;
    setStats({
      pending,
      approved,
      rejected,
      totalApplications: applications.length
    });
  };

  const handleUpdateJobStatus = async (jobId: string, status: string) => {
    setLoading(true);
    try {
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-e6f1c5ea/jobs/${jobId}/status`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`
          },
          body: JSON.stringify({ status })
        }
      );

      if (response.ok) {
        fetchJobs();
        if (selectedJob && selectedJob.id === jobId) {
          setSelectedJob(null);
        }
      }
    } catch (error) {
      console.error('Error updating job status:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const styles = {
      pending: 'bg-yellow-100 text-yellow-800',
      approved: 'bg-green-100 text-green-800',
      rejected: 'bg-red-100 text-red-800'
    };
    return styles[status as keyof typeof styles] || 'bg-gray-100 text-gray-800';
  };

  const getAppStatusBadge = (status: string) => {
    const styles = {
      pending: 'bg-blue-100 text-blue-800',
      reviewed: 'bg-purple-100 text-purple-800',
      accepted: 'bg-green-100 text-green-800',
      rejected: 'bg-red-100 text-red-800'
    };
    return styles[status as keyof typeof styles] || 'bg-gray-100 text-gray-800';
  };

  if (selectedJob) {
    return (
      <div className="size-full bg-gradient-to-br from-gray-50 to-emerald-50 overflow-auto">
        <div className="max-w-4xl mx-auto p-6">
          <div className="bg-white rounded-xl shadow-xl p-8 border border-emerald-100">
            <button
              onClick={() => setSelectedJob(null)}
              className="text-emerald-600 hover:text-emerald-700 mb-6 font-semibold"
            >
              ← Back to Jobs
            </button>

            <div className="mb-6">
              <h2 className="text-3xl font-bold bg-gradient-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent mb-2">{selectedJob.title}</h2>
              <p className="text-gray-700 font-semibold mb-1">{selectedJob.company}</p>
              <p className="text-sm text-gray-500 mb-4">Posted by {selectedJob.employerName}</p>

              <div className={`inline-block px-4 py-1.5 rounded-full text-sm font-semibold mb-4 ${getStatusBadge(selectedJob.status)}`}>
                {selectedJob.status.charAt(0).toUpperCase() + selectedJob.status.slice(1)}
              </div>

              <h3 className="font-semibold text-gray-800 mb-2">Description:</h3>
              <p className="text-gray-700 mb-4">{selectedJob.description}</p>

              <div className="grid grid-cols-2 gap-4 mb-6">
                <div>
                  <p className="text-sm font-medium text-gray-700">Location:</p>
                  <p className="text-gray-600">{selectedJob.location}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-700">Salary:</p>
                  <p className="text-gray-600">{selectedJob.salary}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-700">Job Type:</p>
                  <p className="text-gray-600">{selectedJob.jobType}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-700">Experience:</p>
                  <p className="text-gray-600">{selectedJob.experience}</p>
                </div>
              </div>

              <div className="text-sm text-gray-500 mb-6">
                Posted on {new Date(selectedJob.createdAt).toLocaleDateString()}
              </div>
            </div>

            {selectedJob.status === 'pending' && (
              <div className="flex gap-3 pt-4 border-t">
                <button
                  onClick={() => handleUpdateJobStatus(selectedJob.id, 'approved')}
                  disabled={loading}
                  className="flex items-center gap-2 px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
                >
                  <CheckCircle className="w-4 h-4" />
                  Approve Job
                </button>
                <button
                  onClick={() => handleUpdateJobStatus(selectedJob.id, 'rejected')}
                  disabled={loading}
                  className="flex items-center gap-2 px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
                >
                  <XCircle className="w-4 h-4" />
                  Reject Job
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="size-full bg-gradient-to-br from-gray-50 to-emerald-50 overflow-auto">
      <div className="bg-gradient-to-r from-emerald-600 to-teal-700 shadow-lg">
        <div className="max-w-6xl mx-auto px-6 py-5 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-12 h-12 bg-white/20 backdrop-blur-sm rounded-lg">
              <Shield className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white flex items-center gap-2">
                JobLane
                <span className="text-xs font-normal bg-white/20 px-2 py-1 rounded">Admin</span>
              </h1>
              <p className="text-emerald-100 text-sm">Welcome back, {user.name}</p>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 text-white rounded-lg transition backdrop-blur-sm border border-white/30"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </div>

      <div className="max-w-6xl mx-auto p-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-xl shadow-lg p-5 hover:shadow-xl transition-shadow border border-yellow-100">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-medium text-gray-600">Pending Jobs</p>
              <div className="w-10 h-10 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-lg flex items-center justify-center shadow-md">
                <Briefcase className="w-5 h-5 text-white" />
              </div>
            </div>
            <p className="text-3xl font-bold bg-gradient-to-br from-yellow-600 to-orange-600 bg-clip-text text-transparent">{stats.pending}</p>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-5 hover:shadow-xl transition-shadow border border-green-100">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-medium text-gray-600">Approved Jobs</p>
              <div className="w-10 h-10 bg-gradient-to-br from-green-400 to-emerald-500 rounded-lg flex items-center justify-center shadow-md">
                <CheckCircle className="w-5 h-5 text-white" />
              </div>
            </div>
            <p className="text-3xl font-bold bg-gradient-to-br from-green-600 to-emerald-600 bg-clip-text text-transparent">{stats.approved}</p>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-5 hover:shadow-xl transition-shadow border border-red-100">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-medium text-gray-600">Rejected Jobs</p>
              <div className="w-10 h-10 bg-gradient-to-br from-red-400 to-rose-500 rounded-lg flex items-center justify-center shadow-md">
                <XCircle className="w-5 h-5 text-white" />
              </div>
            </div>
            <p className="text-3xl font-bold bg-gradient-to-br from-red-600 to-rose-600 bg-clip-text text-transparent">{stats.rejected}</p>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-5 hover:shadow-xl transition-shadow border border-blue-100">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-medium text-gray-600">Total Applications</p>
              <div className="w-10 h-10 bg-gradient-to-br from-blue-400 to-indigo-500 rounded-lg flex items-center justify-center shadow-md">
                <Users className="w-5 h-5 text-white" />
              </div>
            </div>
            <p className="text-3xl font-bold bg-gradient-to-br from-blue-600 to-indigo-600 bg-clip-text text-transparent">{stats.totalApplications}</p>
          </div>
        </div>

        <div className="flex gap-4 mb-6">
          <button
            onClick={() => setView('jobs')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-lg font-medium transition-all shadow-sm ${
              view === 'jobs'
                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg'
                : 'bg-white text-gray-700 hover:bg-gray-50 hover:shadow-md'
            }`}
          >
            <Briefcase className="w-4 h-4" />
            Manage Jobs
          </button>
          <button
            onClick={() => setView('applications')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-lg font-medium transition-all shadow-sm ${
              view === 'applications'
                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg'
                : 'bg-white text-gray-700 hover:bg-gray-50 hover:shadow-md'
            }`}
          >
            <Users className="w-4 h-4" />
            View Applications
          </button>
        </div>

        {view === 'jobs' ? (
          <div className="space-y-4">
            {jobs.length === 0 ? (
              <div className="bg-white rounded-xl shadow-lg p-12 text-center border border-gray-100">
                <div className="w-20 h-20 bg-gradient-to-br from-emerald-100 to-teal-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Briefcase className="w-10 h-10 text-emerald-600" />
                </div>
                <h3 className="text-xl font-bold text-gray-800 mb-2">No Jobs Posted</h3>
                <p className="text-gray-600">Employers haven't posted any jobs yet</p>
              </div>
            ) : (
              <>
                {['pending', 'approved', 'rejected'].map((status) => {
                  const statusJobs = jobs.filter(j => j.status === status);
                  if (statusJobs.length === 0) return null;

                  return (
                    <div key={status} className="mb-6">
                      <h2 className="text-lg font-semibold text-gray-800 mb-3 capitalize">
                        {status} Jobs ({statusJobs.length})
                      </h2>
                      <div className="space-y-3">
                        {statusJobs.map((job) => (
                          <div key={job.id} className="bg-white rounded-xl shadow-md hover:shadow-xl transition-all p-5 border border-gray-100">
                            <div className="flex justify-between items-start mb-3">
                              <div className="flex-1">
                                <h3 className="text-lg font-semibold text-gray-800">{job.title}</h3>
                                <p className="text-gray-600">{job.company}</p>
                                <p className="text-sm text-gray-500">Posted by {job.employerName}</p>
                              </div>
                              <div className={`px-3 py-1 rounded-full text-sm ${getStatusBadge(job.status)}`}>
                                {job.status.charAt(0).toUpperCase() + job.status.slice(1)}
                              </div>
                            </div>

                            <p className="text-gray-700 text-sm mb-3 line-clamp-2">{job.description}</p>

                            <div className="flex flex-wrap gap-2 mb-3">
                              <span className="px-2 py-1 bg-gray-100 text-gray-700 rounded text-xs">
                                {job.location}
                              </span>
                              <span className="px-2 py-1 bg-gray-100 text-gray-700 rounded text-xs">
                                {job.jobType}
                              </span>
                              <span className="px-2 py-1 bg-gray-100 text-gray-700 rounded text-xs">
                                {job.salary}
                              </span>
                            </div>

                            <div className="flex gap-2">
                              <button
                                onClick={() => setSelectedJob(job)}
                                className="flex items-center gap-1 px-3 py-1 bg-blue-600 text-white rounded hover:bg-blue-700 text-sm"
                              >
                                <Eye className="w-3 h-3" />
                                View Details
                              </button>
                              {job.status === 'pending' && (
                                <>
                                  <button
                                    onClick={() => handleUpdateJobStatus(job.id, 'approved')}
                                    disabled={loading}
                                    className="flex items-center gap-1 px-3 py-1 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50 text-sm"
                                  >
                                    <CheckCircle className="w-3 h-3" />
                                    Approve
                                  </button>
                                  <button
                                    onClick={() => handleUpdateJobStatus(job.id, 'rejected')}
                                    disabled={loading}
                                    className="flex items-center gap-1 px-3 py-1 bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50 text-sm"
                                  >
                                    <XCircle className="w-3 h-3" />
                                    Reject
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {applications.length === 0 ? (
              <div className="bg-white rounded-xl shadow-lg p-12 text-center border border-gray-100">
                <div className="w-20 h-20 bg-gradient-to-br from-emerald-100 to-teal-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Users className="w-10 h-10 text-emerald-600" />
                </div>
                <h3 className="text-xl font-bold text-gray-800 mb-2">No Applications</h3>
                <p className="text-gray-600">Job seekers haven't applied to any jobs yet</p>
              </div>
            ) : (
              applications.map((app) => (
                <div key={app.id} className="bg-white rounded-xl shadow-md hover:shadow-xl transition-all p-6 border border-emerald-100">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <h3 className="text-lg font-bold text-gray-800">{app.applicantName}</h3>
                      <p className="text-gray-600 text-sm font-medium">{app.applicantEmail}</p>
                      <p className="text-gray-700 mt-2 font-medium">Applied for: <strong className="text-emerald-700">{app.jobTitle}</strong></p>
                      <p className="text-gray-600 text-sm">at {app.company}</p>
                    </div>
                    <div className={`px-3 py-1.5 rounded-full text-xs font-semibold ${getAppStatusBadge(app.status)}`}>
                      {app.status.charAt(0).toUpperCase() + app.status.slice(1)}
                    </div>
                  </div>

                  <p className="text-sm text-gray-500 mb-3 font-medium">
                    Applied on {new Date(app.appliedAt).toLocaleDateString()}
                  </p>

                  {app.coverLetter && (
                    <div className="bg-gradient-to-r from-emerald-50 to-teal-50 p-4 rounded-lg border border-emerald-100">
                      <p className="text-sm font-semibold text-emerald-700 mb-1">Cover Letter:</p>
                      <p className="text-sm text-gray-700">{app.coverLetter}</p>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
