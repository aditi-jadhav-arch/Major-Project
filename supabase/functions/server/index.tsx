import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import * as kv from "./kv_store.tsx";
import { createClient } from "npm:@supabase/supabase-js@2";

const app = new Hono();

// Enable logger
app.use('*', logger(console.log));

// Enable CORS for all routes and methods
app.use(
  "/*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
  }),
);

// Helper function to generate unique IDs
const generateId = () => crypto.randomUUID();

// Helper function to hash passwords (simple version for demo)
const hashPassword = async (password: string) => {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
};

// Helper function to verify admin user
const isAdmin = async (accessToken: string | null) => {
  if (!accessToken) return false;
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );
  const { data: { user }, error } = await supabase.auth.getUser(accessToken);
  if (error || !user) return false;
  const userDataStr = await kv.get(`user:${user.id}`);
  if (!userDataStr) return false;
  const userData = JSON.parse(userDataStr);
  return userData.role === 'admin';
};

// Helper function to verify employer
const isEmployer = async (accessToken: string | null) => {
  if (!accessToken) return false;
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );
  const { data: { user }, error } = await supabase.auth.getUser(accessToken);
  if (error || !user) return false;
  const userDataStr = await kv.get(`user:${user.id}`);
  if (!userDataStr) return false;
  const userData = JSON.parse(userDataStr);
  return userData.role === 'employer';
};

// Health check endpoint
app.get("/make-server-e6f1c5ea/health", (c) => {
  return c.json({ status: "ok" });
});

// ==================== AUTH ROUTES ====================

// Sign up route
app.post("/make-server-e6f1c5ea/signup", async (c) => {
  try {
    const { email, password, name, role } = await c.req.json();

    if (!email || !password || !name || !role) {
      return c.json({ error: 'Missing required fields' }, 400);
    }

    if (!['employer', 'jobseeker', 'admin'].includes(role)) {
      return c.json({ error: 'Invalid role. Must be employer, jobseeker, or admin' }, 400);
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    // Create user in Supabase Auth
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      user_metadata: { name, role },
      // Automatically confirm the user's email since an email server hasn't been configured.
      email_confirm: true
    });

    if (error) {
      console.log(`Error during signup for ${email}: ${error.message}`);
      return c.json({ error: error.message }, 400);
    }

    // Store additional user data in KV store
    const userData = {
      id: data.user.id,
      email,
      name,
      role,
      createdAt: new Date().toISOString()
    };

    await kv.set(`user:${data.user.id}`, JSON.stringify(userData));

    console.log(`User signed up successfully: ${email} (${role})`);
    return c.json({ success: true, user: userData });
  } catch (error) {
    console.log(`Signup error: ${error}`);
    return c.json({ error: 'Signup failed' }, 500);
  }
});

// Login route
app.post("/make-server-e6f1c5ea/login", async (c) => {
  try {
    const { email, password } = await c.req.json();

    if (!email || !password) {
      return c.json({ error: 'Email and password required' }, 400);
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
    );

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      console.log(`Login error for ${email}: ${error.message}`);
      return c.json({ error: 'Invalid credentials' }, 401);
    }

    // Get user data from KV store
    const userDataStr = await kv.get(`user:${data.user.id}`);
    if (!userDataStr) {
      return c.json({ error: 'User data not found' }, 404);
    }

    const userData = JSON.parse(userDataStr);

    console.log(`User logged in successfully: ${email}`);
    return c.json({
      success: true,
      accessToken: data.session.access_token,
      user: userData
    });
  } catch (error) {
    console.log(`Login error: ${error}`);
    return c.json({ error: 'Login failed' }, 500);
  }
});

// Get current user route
app.get("/make-server-e6f1c5ea/me", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    if (!accessToken) {
      return c.json({ error: 'No token provided' }, 401);
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: { user }, error } = await supabase.auth.getUser(accessToken);

    if (error || !user) {
      return c.json({ error: 'Invalid token' }, 401);
    }

    const userDataStr = await kv.get(`user:${user.id}`);
    if (!userDataStr) {
      return c.json({ error: 'User not found' }, 404);
    }

    return c.json({ user: JSON.parse(userDataStr) });
  } catch (error) {
    console.log(`Get user error: ${error}`);
    return c.json({ error: 'Failed to get user' }, 500);
  }
});

// ==================== JOB ROUTES ====================

// Create job (Employer only)
app.post("/make-server-e6f1c5ea/jobs", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    if (!accessToken) {
      return c.json({ error: 'Unauthorized - No token provided' }, 401);
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    if (error || !user) {
      return c.json({ error: 'Unauthorized - Invalid token' }, 401);
    }

    // Verify user is employer
    const userDataStr = await kv.get(`user:${user.id}`);
    if (!userDataStr) {
      return c.json({ error: 'User not found' }, 404);
    }
    const userData = JSON.parse(userDataStr);
    if (userData.role !== 'employer') {
      return c.json({ error: 'Only employers can post jobs' }, 403);
    }

    const { title, company, description, salary, location, jobType, experience } = await c.req.json();

    if (!title || !company || !description) {
      return c.json({ error: 'Title, company, and description are required' }, 400);
    }

    const jobId = generateId();
    const job = {
      id: jobId,
      title,
      company,
      description,
      salary: salary || 'Not disclosed',
      location: location || 'Remote',
      jobType: jobType || 'Full-time',
      experience: experience || 'Any',
      employerId: user.id,
      employerName: userData.name,
      status: 'pending',
      createdAt: new Date().toISOString()
    };

    await kv.set(`job:${jobId}`, JSON.stringify(job));

    console.log(`Job created successfully by ${userData.email}: ${title}`);
    return c.json({ success: true, job });
  } catch (error) {
    console.log(`Create job error: ${error}`);
    return c.json({ error: 'Failed to create job' }, 500);
  }
});

// Get all jobs (with optional filters)
app.get("/make-server-e6f1c5ea/jobs", async (c) => {
  try {
    const status = c.req.query('status');
    const search = c.req.query('search')?.toLowerCase();

    const jobKeys = await kv.getByPrefix('job:');
    let jobs = jobKeys.map(jobStr => JSON.parse(jobStr));

    // Filter by status
    if (status) {
      jobs = jobs.filter(job => job.status === status);
    }

    // Filter by search term
    if (search) {
      jobs = jobs.filter(job =>
        job.title.toLowerCase().includes(search) ||
        job.company.toLowerCase().includes(search) ||
        job.location.toLowerCase().includes(search) ||
        job.description.toLowerCase().includes(search)
      );
    }

    // Sort by most recent first
    jobs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return c.json({ jobs });
  } catch (error) {
    console.log(`Get jobs error: ${error}`);
    return c.json({ error: 'Failed to fetch jobs' }, 500);
  }
});

// Get single job
app.get("/make-server-e6f1c5ea/jobs/:id", async (c) => {
  try {
    const jobId = c.req.param('id');
    const jobStr = await kv.get(`job:${jobId}`);

    if (!jobStr) {
      return c.json({ error: 'Job not found' }, 404);
    }

    return c.json({ job: JSON.parse(jobStr) });
  } catch (error) {
    console.log(`Get job error: ${error}`);
    return c.json({ error: 'Failed to fetch job' }, 500);
  }
});

// Get employer's jobs
app.get("/make-server-e6f1c5ea/employer/jobs", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    if (!accessToken) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    if (error || !user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const jobKeys = await kv.getByPrefix('job:');
    const jobs = jobKeys
      .map(jobStr => JSON.parse(jobStr))
      .filter(job => job.employerId === user.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return c.json({ jobs });
  } catch (error) {
    console.log(`Get employer jobs error: ${error}`);
    return c.json({ error: 'Failed to fetch jobs' }, 500);
  }
});

// Update job status (Admin only)
app.put("/make-server-e6f1c5ea/jobs/:id/status", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    const isAdminUser = await isAdmin(accessToken);

    if (!isAdminUser) {
      return c.json({ error: 'Only admins can update job status' }, 403);
    }

    const jobId = c.req.param('id');
    const { status } = await c.req.json();

    if (!['pending', 'approved', 'rejected'].includes(status)) {
      return c.json({ error: 'Invalid status' }, 400);
    }

    const jobStr = await kv.get(`job:${jobId}`);
    if (!jobStr) {
      return c.json({ error: 'Job not found' }, 404);
    }

    const job = JSON.parse(jobStr);
    job.status = status;
    job.reviewedAt = new Date().toISOString();

    await kv.set(`job:${jobId}`, JSON.stringify(job));

    console.log(`Job ${jobId} status updated to ${status}`);
    return c.json({ success: true, job });
  } catch (error) {
    console.log(`Update job status error: ${error}`);
    return c.json({ error: 'Failed to update job status' }, 500);
  }
});

// ==================== APPLICATION ROUTES ====================

// Submit application
app.post("/make-server-e6f1c5ea/applications", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    if (!accessToken) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    if (error || !user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const userDataStr = await kv.get(`user:${user.id}`);
    if (!userDataStr) {
      return c.json({ error: 'User not found' }, 404);
    }
    const userData = JSON.parse(userDataStr);

    const { jobId, coverLetter, resume } = await c.req.json();

    if (!jobId) {
      return c.json({ error: 'Job ID is required' }, 400);
    }

    // Check if job exists and is approved
    const jobStr = await kv.get(`job:${jobId}`);
    if (!jobStr) {
      return c.json({ error: 'Job not found' }, 404);
    }
    const job = JSON.parse(jobStr);

    if (job.status !== 'approved') {
      return c.json({ error: 'Cannot apply to unapproved jobs' }, 400);
    }

    // Check if already applied
    const existingApps = await kv.getByPrefix('application:');
    const alreadyApplied = existingApps.some(appStr => {
      const app = JSON.parse(appStr);
      return app.userId === user.id && app.jobId === jobId;
    });

    if (alreadyApplied) {
      return c.json({ error: 'You have already applied to this job' }, 400);
    }

    const applicationId = generateId();
    const application = {
      id: applicationId,
      jobId,
      jobTitle: job.title,
      company: job.company,
      userId: user.id,
      applicantName: userData.name,
      applicantEmail: userData.email,
      coverLetter: coverLetter || '',
      resume: resume || 'Resume on file',
      status: 'pending',
      appliedAt: new Date().toISOString()
    };

    await kv.set(`application:${applicationId}`, JSON.stringify(application));

    console.log(`Application submitted by ${userData.email} for job ${job.title}`);
    return c.json({ success: true, application });
  } catch (error) {
    console.log(`Submit application error: ${error}`);
    return c.json({ error: 'Failed to submit application' }, 500);
  }
});

// Get user's applications
app.get("/make-server-e6f1c5ea/applications/my", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    if (!accessToken) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    if (error || !user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const appKeys = await kv.getByPrefix('application:');
    const applications = appKeys
      .map(appStr => JSON.parse(appStr))
      .filter(app => app.userId === user.id)
      .sort((a, b) => new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime());

    return c.json({ applications });
  } catch (error) {
    console.log(`Get user applications error: ${error}`);
    return c.json({ error: 'Failed to fetch applications' }, 500);
  }
});

// Get applications for a job (Employer only)
app.get("/make-server-e6f1c5ea/jobs/:jobId/applications", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    if (!accessToken) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    if (error || !user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const jobId = c.req.param('jobId');

    // Verify job belongs to this employer
    const jobStr = await kv.get(`job:${jobId}`);
    if (!jobStr) {
      return c.json({ error: 'Job not found' }, 404);
    }
    const job = JSON.parse(jobStr);

    if (job.employerId !== user.id) {
      return c.json({ error: 'You can only view applications for your own jobs' }, 403);
    }

    const appKeys = await kv.getByPrefix('application:');
    const applications = appKeys
      .map(appStr => JSON.parse(appStr))
      .filter(app => app.jobId === jobId)
      .sort((a, b) => new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime());

    return c.json({ applications });
  } catch (error) {
    console.log(`Get job applications error: ${error}`);
    return c.json({ error: 'Failed to fetch applications' }, 500);
  }
});

// Get all applications (Admin only)
app.get("/make-server-e6f1c5ea/applications", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    const isAdminUser = await isAdmin(accessToken);

    if (!isAdminUser) {
      return c.json({ error: 'Admin access required' }, 403);
    }

    const appKeys = await kv.getByPrefix('application:');
    const applications = appKeys
      .map(appStr => JSON.parse(appStr))
      .sort((a, b) => new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime());

    return c.json({ applications });
  } catch (error) {
    console.log(`Get all applications error: ${error}`);
    return c.json({ error: 'Failed to fetch applications' }, 500);
  }
});

// Update application status (Employer only)
app.put("/make-server-e6f1c5ea/applications/:id/status", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    if (!accessToken) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    if (error || !user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const applicationId = c.req.param('id');
    const { status } = await c.req.json();

    if (!['pending', 'reviewed', 'accepted', 'rejected'].includes(status)) {
      return c.json({ error: 'Invalid status' }, 400);
    }

    const appStr = await kv.get(`application:${applicationId}`);
    if (!appStr) {
      return c.json({ error: 'Application not found' }, 404);
    }

    const application = JSON.parse(appStr);

    // Verify the job belongs to this employer
    const jobStr = await kv.get(`job:${application.jobId}`);
    if (!jobStr) {
      return c.json({ error: 'Job not found' }, 404);
    }
    const job = JSON.parse(jobStr);

    if (job.employerId !== user.id) {
      return c.json({ error: 'You can only update applications for your own jobs' }, 403);
    }

    application.status = status;
    application.reviewedAt = new Date().toISOString();

    await kv.set(`application:${applicationId}`, JSON.stringify(application));

    console.log(`Application ${applicationId} status updated to ${status}`);
    return c.json({ success: true, application });
  } catch (error) {
    console.log(`Update application status error: ${error}`);
    return c.json({ error: 'Failed to update application status' }, 500);
  }
});

Deno.serve(app.fetch);