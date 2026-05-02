import { useState, useEffect } from 'react';
import { projectId, publicAnonKey } from '/utils/supabase/info';
import { Search, Briefcase, LogOut, Send, FileText, MapPin, DollarSign } from 'lucide-react';

interface JobSeekerDashboardProps {
  user: any;
  accessToken: string;
  onLogout: () => void;
}

export function JobSeekerDashboard({ user, accessToken, onLogout }: JobSeekerDashboardProps) {
  const [view, setView] = useState<'browse' | 'applications'>('browse');
  const [jobs, setJobs] = useState<any[]>([]);
  const [applications, setApplications] = useState<any[]>([]);
  const [selectedJob, setSelectedJob] = useState<any>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [coverLetter, setCoverLetter] = useState('');
  const [loading, setLoading] = useState(false);
  const [showApplyForm, setShowApplyForm] = useState(false);

  useEffect(() => {
    fetchJobs();
    fetchApplications();
  }, []);

  const fetchJobs = async () => {
    try {
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-e6f1c5ea/jobs?status=approved`,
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
        `https://${projectId}.supabase.co/functions/v1/make-server-e6f1c5ea/applications/my`,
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

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJob) return;

    setLoading(true);
    try {
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-e6f1c5ea/applications`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`
          },
          body: JSON.stringify({
            jobId: selectedJob.id,
            coverLetter,
            resume: 'Resume on file'
          })
        }
      );

      const data = await response.json();

      if (response.ok) {
        setCoverLetter('');
        setShowApplyForm(false);
        setSelectedJob(null);
        fetchApplications();
        alert('Application submitted successfully!');
      } else {
        alert(data.error || 'Failed to submit application');
      }
    } catch (error) {
      console.error('Error submitting application:', error);
      alert('Failed to submit application');
    } finally {
      setLoading(false);
    }
  };

  const filteredJobs = jobs.filter(job =>
    job.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    job.company.toLowerCase().includes(searchTerm.toLowerCase()) ||
    job.location.toLowerCase().includes(searchTerm.toLowerCase()) ||
    job.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const hasApplied = (jobId: string) => {
    return applications.some(app => app.jobId === jobId);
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

  if (showApplyForm && selectedJob) {
    return (
      <div className="size-full bg-gradient-to-br from-gray-50 to-purple-50 overflow-auto">
        <div className="max-w-3xl mx-auto p-6">
          <div className="bg-white rounded-xl shadow-xl p-8 border border-purple-100">
            <button
              onClick={() => {
                setShowApplyForm(false);
                setSelectedJob(null);
                setCoverLetter('');
              }}
              className="text-purple-600 hover:text-purple-700 mb-6 font-semibold"
            >
              ← Back
            </button>

            <h2 className="text-3xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent mb-2">{selectedJob.title}</h2>
            <p className="text-gray-600 font-medium mb-6">{selectedJob.company}</p>

            <form onSubmit={handleApply} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Cover Letter (Optional)
                </label>
                <textarea
                  value={coverLetter}
                  onChange={(e) => setCoverLetter(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  rows={6}
                  placeholder="Tell the employer why you're a great fit for this role..."
                />
              </div>

              <div className="bg-gradient-to-r from-purple-50 to-pink-50 p-4 rounded-lg border border-purple-100">
                <p className="text-sm text-gray-700">
                  <strong className="text-purple-700">Note:</strong> Your application will be sent to {selectedJob.company}.
                  Make sure your profile information is up to date.
                </p>
              </div>

              <div className="flex gap-3">
                <button
                  type="submit"
                  disabled={loading}
                  className="flex items-center gap-2 px-8 py-3 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg hover:from-purple-700 hover:to-pink-700 disabled:opacity-50 font-semibold shadow-lg hover:shadow-xl transition-all"
                >
                  <Send className="w-4 h-4" />
                  {loading ? 'Submitting...' : 'Submit Application'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowApplyForm(false);
                    setSelectedJob(null);
                    setCoverLetter('');
                  }}
                  className="px-8 py-3 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 font-semibold transition-all"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="size-full bg-gradient-to-br from-gray-50 to-purple-50 overflow-auto">
      <div className="bg-gradient-to-r from-purple-600 to-pink-600 shadow-lg">
        <div className="max-w-6xl mx-auto px-6 py-5 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-12 h-12 bg-white/20 backdrop-blur-sm rounded-lg">
              <Briefcase className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white flex items-center gap-2">
                JobLane
                <span className="text-xs font-normal bg-white/20 px-2 py-1 rounded">Job Seeker</span>
              </h1>
              <p className="text-purple-100 text-sm">Welcome back, {user.name}</p>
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
        <div className="flex gap-4 mb-6">
          <button
            onClick={() => setView('browse')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-lg font-medium transition-all shadow-sm ${
              view === 'browse'
                ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow-lg'
                : 'bg-white text-gray-700 hover:bg-gray-50 hover:shadow-md'
            }`}
          >
            <Search className="w-4 h-4" />
            Browse Jobs
          </button>
          <button
            onClick={() => setView('applications')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-lg font-medium transition-all shadow-sm ${
              view === 'applications'
                ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow-lg'
                : 'bg-white text-gray-700 hover:bg-gray-50 hover:shadow-md'
            }`}
          >
            <FileText className="w-4 h-4" />
            My Applications ({applications.length})
          </button>
        </div>

        {view === 'browse' ? (
          <>
            <div className="mb-6 bg-white rounded-xl shadow-lg p-5 border border-purple-100">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-purple-400 w-5 h-5" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-12 pr-4 py-4 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-800 placeholder-gray-400 font-medium transition-all"
                  placeholder="Search by job title, company, location..."
                />
              </div>
            </div>

            <div className="space-y-4">
              {filteredJobs.length === 0 ? (
                <div className="bg-white rounded-xl shadow-lg p-12 text-center border border-gray-100">
                  <div className="w-20 h-20 bg-gradient-to-br from-purple-100 to-pink-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Search className="w-10 h-10 text-purple-600" />
                  </div>
                  <h3 className="text-xl font-bold text-gray-800 mb-2">
                    {searchTerm ? 'No Matching Jobs' : 'No Jobs Available'}
                  </h3>
                  <p className="text-gray-600">
                    {searchTerm ? 'Try adjusting your search criteria' : 'Check back soon for new opportunities'}
                  </p>
                </div>
              ) : (
                filteredJobs.map((job) => (
                  <div key={job.id} className="bg-white rounded-xl shadow-md hover:shadow-xl transition-all p-6 border border-gray-100">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <h3 className="text-xl font-bold text-gray-800">{job.title}</h3>
                        <p className="text-gray-600 font-semibold">{job.company}</p>
                      </div>
                      {hasApplied(job.id) && (
                        <span className="px-3 py-1.5 bg-green-100 text-green-800 rounded-full text-xs font-bold shadow-sm">
                          ✓ Applied
                        </span>
                      )}
                    </div>

                    <p className="text-gray-700 mb-4">{job.description}</p>

                    <div className="flex flex-wrap gap-2 mb-4">
                      <span className="flex items-center gap-1 px-3 py-1 bg-blue-50 text-blue-700 rounded text-sm">
                        <MapPin className="w-3 h-3" />
                        {job.location}
                      </span>
                      <span className="flex items-center gap-1 px-3 py-1 bg-green-50 text-green-700 rounded text-sm">
                        <DollarSign className="w-3 h-3" />
                        {job.salary}
                      </span>
                      <span className="px-3 py-1 bg-purple-50 text-purple-700 rounded text-sm">
                        {job.jobType}
                      </span>
                      <span className="px-3 py-1 bg-orange-50 text-orange-700 rounded text-sm">
                        {job.experience}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-sm text-gray-500 mb-4">
                      <span>Posted by {job.employerName}</span>
                      <span>{new Date(job.createdAt).toLocaleDateString()}</span>
                    </div>

                    {!hasApplied(job.id) && (
                      <button
                        onClick={() => {
                          setSelectedJob(job);
                          setShowApplyForm(true);
                        }}
                        className="w-full px-4 py-2.5 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg hover:from-purple-700 hover:to-pink-700 font-semibold shadow-md hover:shadow-lg transition-all"
                      >
                        Apply Now
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </>
        ) : (
          <div className="space-y-4">
            {applications.length === 0 ? (
              <div className="bg-white rounded-xl shadow-lg p-12 text-center border border-gray-100">
                <div className="w-20 h-20 bg-gradient-to-br from-purple-100 to-pink-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <FileText className="w-10 h-10 text-purple-600" />
                </div>
                <h3 className="text-xl font-bold text-gray-800 mb-2">No Applications Yet</h3>
                <p className="text-gray-600 mb-6">Start your job search and apply to positions that interest you</p>
                <button
                  onClick={() => setView('browse')}
                  className="px-6 py-3 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg hover:from-purple-700 hover:to-pink-700 font-semibold shadow-lg"
                >
                  Browse Jobs
                </button>
              </div>
            ) : (
              applications.map((app) => (
                <div key={app.id} className="bg-white rounded-xl shadow-md hover:shadow-xl transition-all p-6 border border-purple-100">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <h3 className="text-xl font-bold text-gray-800">{app.jobTitle}</h3>
                      <p className="text-gray-600 font-medium">{app.company}</p>
                    </div>
                    <div className={`px-3 py-1.5 rounded-full text-xs font-semibold ${getAppStatusBadge(app.status)}`}>
                      {app.status.charAt(0).toUpperCase() + app.status.slice(1)}
                    </div>
                  </div>

                  <p className="text-sm text-gray-500 mb-3 font-medium">
                    Applied on {new Date(app.appliedAt).toLocaleDateString()}
                  </p>

                  {app.coverLetter && (
                    <div className="bg-gradient-to-r from-purple-50 to-pink-50 p-4 rounded-lg border border-purple-100">
                      <p className="text-sm font-semibold text-purple-700 mb-1">Your Cover Letter:</p>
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
