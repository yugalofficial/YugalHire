import type {
  Article,
  CareerResource,
  Category,
  Company,
  Job,
  PlatformSettings,
} from '../types/yugalhire';

import heroCorporateAtrium from '../assets/images/hero_corporate_atrium_1797356671508.jpg';
import careerInterviewPrep from '../assets/images/career_interview_prep_1797356673384.jpg';
import careerTechWorkspace from '../assets/images/career_tech_workspace_1797356672607.jpg';
import careerCampusGrads from '../assets/images/career_campus_grads_1797356675112.jpg';

export const HERO_IMAGE_URL = heroCorporateAtrium;
export const CAREER_IMAGE_INTERVIEW = careerInterviewPrep;
export const CAREER_IMAGE_TECH = careerTechWorkspace;
export const CAREER_IMAGE_CAMPUS = careerCampusGrads;

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  id: 'platform',
  active_provider: 'gemini',
  agent_1_model: 'gemini-3.5-flash-lite',
  agent_2_model: 'gemini-3.5-flash-lite',
  daily_token_budget: 250000,
  per_job_token_budget: 12000,
  max_retries: 2,
  batch_size_limit: 50,
  queue_paused: false,
  auto_pause_on_quota: true,
  blogger_enabled: false,
  blogger_blog_id: '',
};

export const SAMPLE_WHATSAPP_ANNOUNCEMENT = `1. Genpact Hiring Apprentice
Location: Gurugram / Hyderabad / Bengaluru
Qualification: Graduates in Commerce, Finance, Business Administration, or Engineering
Posted: 2026-12-15
Apply: https://genpact.taleo.net/careersection/sgy_external_career_section/jobdetail.ftl?job=APP202601

2. American Express – Apprentice (Technology & Engineering)
Location: Bengaluru / Gurugram
Qualification: Bachelor's or Master's degree in Computer Science, IT, Engineering, or Technical Discipline
Posted: 2026-12-15
Apply: https://aexp.eightfold.ai/careers/job/2026-apprentice-technology

3. Deloitte – Analyst – Applied AI and Data Analytics
Location: Hyderabad / Bengaluru / Mumbai
Qualification: B.Tech / B.E / M.Tech / MCA / M.Sc in Computer Science, Data Science, or Statistics
Posted: 2026-12-15
Apply: https://apply.deloitte.com/careers/JobDetail/Analyst-Applied-AI-Data-Analytics/20261215`;

export const INITIAL_CATEGORIES: Omit<Category, 'created_at'>[] = [
  { id: 'cat_latest_jobs', name: 'Latest Jobs', slug: 'latest-jobs', description: 'Most recently announced verified corporate and technology openings.', sort_order: 1 },
  { id: 'cat_internships', name: 'Internships', slug: 'internships', description: 'Structured industrial, engineering, and summer/winter internships.', sort_order: 2 },
  { id: 'cat_freshers_jobs', name: 'Freshers Jobs', slug: 'freshers-jobs', description: 'Entry-level graduate programs and off-campus drives for 0-2 years experience.', sort_order: 3 },
  { id: 'cat_apprenticeships', name: 'Apprenticeships', slug: 'apprenticeships', description: 'Guided corporate apprenticeship tracks across global MNCs.', sort_order: 4 },
  { id: 'cat_work_from_home', name: 'Work From Home', slug: 'work-from-home', description: 'Verified remote and flexible distributed opportunities.', sort_order: 5 },
  { id: 'cat_government_jobs', name: 'Government Jobs', slug: 'government-jobs', description: 'Public sector undertakings, research institutes, and official government notifications.', sort_order: 6 },
];

export const INITIAL_COMPANIES: Omit<Company, 'created_at' | 'updated_at'>[] = [
  {
    id: 'comp_genpact',
    name: 'Genpact',
    slug: 'genpact',
    brand_color: '#0D9488',
    industry: 'Professional Services & Digital Operations',
    headquarters: 'New York, USA / Gurugram, India',
    description: 'Genpact is a global professional services and solutions firm delivering data, technology, and AI-enabled business transformation for Fortune Global 500 enterprises.',
    official_careers_url: 'https://www.genpact.com/careers',
  },
  {
    id: 'comp_american_express',
    name: 'American Express',
    slug: 'american-express',
    brand_color: '#0369A1',
    industry: 'Financial Services & Payments Technology',
    headquarters: 'New York, USA / Bengaluru & Gurugram, India',
    description: 'American Express is a globally integrated payments and technology company offering engineering, analytics, risk management, and early-career apprenticeship programs worldwide.',
    official_careers_url: 'https://www.americanexpress.com/en-us/careers/',
  },
  {
    id: 'comp_deloitte',
    name: 'Deloitte',
    slug: 'deloitte',
    brand_color: '#1E293B',
    industry: 'Consulting, Advisory & Enterprise Technology',
    headquarters: 'London, UK / Hyderabad, Bengaluru & Mumbai, India',
    description: 'Deloitte provides audit, consulting, financial advisory, risk advisory, tax, and applied AI engineering services across global markets.',
    official_careers_url: 'https://apply.deloitte.com/careers',
  },
  {
    id: 'comp_google',
    name: 'Google',
    slug: 'google',
    brand_color: '#1D4ED8',
    industry: 'Cloud Computing, AI & Software Engineering',
    headquarters: 'Mountain View, USA / Bengaluru & Hyderabad, India',
    description: 'Google builds global information platforms, cloud infrastructure, consumer hardware, and foundational AI systems, hiring graduates and interns across software and product engineering.',
    official_careers_url: 'https://www.google.com/about/careers/applications/',
  },
  {
    id: 'comp_microsoft',
    name: 'Microsoft',
    slug: 'microsoft',
    brand_color: '#0F172A',
    industry: 'Enterprise Software, Cloud & AI Systems',
    headquarters: 'Redmond, USA / Hyderabad, Bengaluru & Noida, India',
    description: 'Microsoft develops cloud platforms, developer tools, enterprise software, and AI research systems with structured university graduate and internship programs.',
    official_careers_url: 'https://careers.microsoft.com/',
  },
  {
    id: 'comp_amazon',
    name: 'Amazon',
    slug: 'amazon',
    brand_color: '#334155',
    industry: 'Cloud Infrastructure (AWS), E-Commerce & Logistics',
    headquarters: 'Seattle, USA / Bengaluru, Hyderabad & Chennai, India',
    description: 'Amazon operates global retail, AWS cloud infrastructure, and machine learning engineering hubs offering full-time SDE, operations, and internship opportunities.',
    official_careers_url: 'https://www.amazon.jobs/',
  },
  {
    id: 'comp_isro',
    name: 'ISRO (Indian Space Research Organisation)',
    slug: 'isro',
    brand_color: '#0F766E',
    industry: 'Aerospace, Space Research & Public Sector',
    headquarters: 'Bengaluru, India',
    description: 'The Indian Space Research Organisation is the national space agency of India offering Scientist/Engineer recruitment, research fellowships, and graduate apprenticeships.',
    official_careers_url: 'https://www.isro.gov.in/Careers.html',
  },
];

export const INITIAL_JOBS: Omit<Job, 'created_at' | 'updated_at'>[] = [
  {
    id: 'job_genpact_apprentice_2026',
    company_id: 'comp_genpact',
    company_name: 'Genpact',
    company_slug: 'genpact',
    title: 'Apprentice – Business Operations & Digital Finance',
    slug: 'genpact-apprentice-business-operations-digital-finance',
    location: 'Gurugram / Hyderabad / Bengaluru, India',
    job_type: 'Apprenticeship',
    category: 'Apprenticeships',
    work_mode: 'Hybrid',
    is_fresher_friendly: true,
    qualifications: [
      'Bachelor’s degree in Commerce (B.Com), Business Administration (BBA), Finance, or Engineering',
      'Strong written and verbal business communication skills',
    ],
    graduation_year: '2024 / 2025 / 2026 Graduates',
    experience: 'Freshers (0–1 years)',
    skills: ['MS Excel', 'Financial Reporting', 'Data Reconciliation', 'Process Documentation', 'Analytical Thinking'],
    salary: 'Not Specified',
    stipend: 'As per National Apprenticeship Promotion Scheme (NAPS) & company policy',
    deadline: '2026-12-28',
    original_posted_at: '2026-12-15',
    received_at: '2026-12-15T08:15:00.000Z',
    summary: 'Genpact is inviting fresh graduates for its structured Apprentice program in Business Operations and Digital Finance, offering hands-on enterprise workflow training and mentorship across Indian delivery hubs.',
    full_jd: 'Genpact is seeking motivated recent graduates to join as Apprentices in our Business Operations and Digital Finance practice. Selected candidates will receive structured domain onboarding, shadow enterprise delivery teams, assist with daily transaction reconciliation, reporting accuracy checks, and workflow automation support while learning global service delivery standards. Compensation/stipend follows official program norms; specific monetary figures are not publicly disclosed in the source listing.',
    responsibilities: [
      'Assist operations analysts with daily data validation, reconciliation, and exception tracking.',
      'Maintain accurate process logs, SLA dashboards, and standard operating documentation.',
      'Collaborate with senior process associates to resolve routine client queries within turnaround targets.',
      'Complete assigned domain training modules and periodic skill assessments.',
    ],
    eligibility_criteria: [
      'Completed undergraduate degree (B.Com, BBA, B.A. Economics, B.Sc, or equivalent) from a recognized university.',
      'No prior NAPS apprenticeship registration completed with another employer.',
      'Willingness to work in rotational shifts and hybrid office schedules where required.',
    ],
    selection_process: [
      'Online Application & Resume Screening',
      'Aptitude & Communication Assessment',
      'Virtual Technical / Domain Interview',
      'HR Discussion & Document Verification',
    ],
    documents_required: [
      'Updated Resume / CV',
      'Government-issued Photo ID (Aadhaar / PAN)',
      'Provisional Degree Certificate or Consolidated Marksheets',
      'NAPS Portal Registration ID (if applicable)',
    ],
    application_steps: [
      'Visit the official Genpact Careers portal using the verified Apply link below.',
      'Create a candidate profile or sign in to your existing Taleo/Genpact account.',
      'Upload your updated resume and verify educational details accurately.',
      'Submit the application and retain the confirmation requisition ID for tracking.',
    ],
    apply_url: 'https://www.genpact.com/careers',
    source_url: 'https://www.genpact.com/careers',
    source_reference: 'Genpact Official Careers Portal — Early Careers / Apprenticeship Track',
    raw_announcement: 'Genpact Hiring Apprentice — Gurugram / Hyderabad / Bengaluru — Graduates in Commerce, Finance, Business Administration, or Engineering.',
    verification_status: 'verified',
    active_status: 'active',
    workflow_status: 'published',
    is_published: true,
    dedupe_key: 'ct:genpact::apprentice-business-operations-digital-finance',
    validation_issues: [],
    last_verified_at: '2026-12-15T09:00:00.000Z',
  },
  {
    id: 'job_amex_apprentice_2026',
    company_id: 'comp_american_express',
    company_name: 'American Express',
    company_slug: 'american-express',
    title: 'Apprentice – Technology & Software Engineering',
    slug: 'american-express-apprentice-technology-software-engineering',
    location: 'Bengaluru / Gurugram, India',
    job_type: 'Apprenticeship',
    category: 'Apprenticeships',
    work_mode: 'Hybrid',
    is_fresher_friendly: true,
    qualifications: [
      'Bachelor’s or Master’s degree in Computer Science, Information Technology, Engineering, or a related technical discipline',
    ],
    graduation_year: '2025 / 2026 Graduates',
    experience: 'Not Specified (Early-Career / Fresher track)',
    skills: ['Java', 'Python', 'SQL', 'REST APIs', 'Git', 'Data Structures & Algorithms', 'Problem Solving'],
    salary: 'Not Specified',
    stipend: 'Not Specified',
    deadline: '2026-12-22',
    original_posted_at: '2026-12-15',
    received_at: '2026-12-15T08:20:00.000Z',
    summary: 'American Express is accepting applications for its Technology Apprentice program in Bengaluru and Gurugram, giving technical graduates direct exposure to enterprise payment platforms and engineering teams.',
    full_jd: 'American Express Technology Apprentices work alongside software engineers, quality engineers, and data specialists to build resilient, customer-facing financial products. Participants contribute to code development, automated test coverage, debugging, and agile sprint ceremonies while receiving structured mentorship. Exact stipend figures and final closing dates are governed by official American Express campus/apprenticeship guidelines and are marked Not Specified where undisclosed.',
    responsibilities: [
      'Write clean, maintainable code for internal tools and customer-facing web or API services under engineer mentorship.',
      'Participate in code reviews, unit testing, and defect triage within agile delivery squads.',
      'Assist with SQL querying, telemetry monitoring, and technical documentation.',
      'Adhere strictly to American Express security, privacy, and engineering compliance standards.',
    ],
    eligibility_criteria: [
      'Bachelor’s or Master’s degree in Computer Science, IT, Engineering, or equivalent technical discipline as stated in the official JD.',
      'Foundational knowledge of at least one object-oriented or scripting language (Java, Python, TypeScript, or Go).',
      'Strong analytical reasoning and collaborative communication skills.',
    ],
    selection_process: [
      'Online Application & Profile Review',
      'Coding & Technical Fundamentals Assessment',
      'Technical Interview Panel',
      'Behavioral & Values Alignment Interview',
    ],
    documents_required: [
      'Updated Technical Resume',
      'Academic Transcripts / Degree Certificate',
      'Valid Government Photo Identification',
    ],
    application_steps: [
      'Open the official American Express Careers page via the verified Apply button below.',
      'Search or navigate to the Apprentice – Technology requisition.',
      'Complete candidate details, upload your resume, and confirm academic credentials.',
      'Submit and monitor your email for online assessment invitations.',
    ],
    apply_url: 'https://www.americanexpress.com/en-us/careers/',
    source_url: 'https://www.americanexpress.com/en-us/careers/',
    source_reference: 'American Express Official Careers Portal',
    raw_announcement: 'American Express Apprentice — Bachelor or Master degree in Computer Science / IT / Engineering or other technical discipline.',
    verification_status: 'verified',
    active_status: 'closing_soon',
    workflow_status: 'published',
    is_published: true,
    dedupe_key: 'ct:american-express::apprentice-technology-software-engineering',
    validation_issues: [],
    last_verified_at: '2026-12-15T09:05:00.000Z',
  },
  {
    id: 'job_deloitte_analyst_ai_2026',
    company_id: 'comp_deloitte',
    company_name: 'Deloitte',
    company_slug: 'deloitte',
    title: 'Analyst – Applied AI and Data Analytics',
    slug: 'deloitte-analyst-applied-ai-and-data-analytics',
    location: 'Hyderabad / Bengaluru / Mumbai, India',
    job_type: 'Full-Time',
    category: 'Freshers Jobs',
    work_mode: 'Hybrid',
    is_fresher_friendly: true,
    qualifications: [
      'B.Tech / B.E. / M.Tech / MCA / M.Sc in Computer Science, Data Science, Artificial Intelligence, Statistics, or Mathematics',
    ],
    graduation_year: '2024 / 2025 / 2026 Graduates',
    experience: '0–2 years',
    skills: ['Python', 'SQL', 'Machine Learning', 'Data Visualization', 'Power BI / Tableau', 'Cloud Fundamentals (GCP/AWS/Azure)', 'Statistical Modeling'],
    salary: 'Not Specified',
    stipend: 'Not Specified',
    deadline: '2026-12-30',
    original_posted_at: '2026-12-15',
    received_at: '2026-12-15T08:25:00.000Z',
    summary: 'Deloitte is hiring Analysts in Applied AI and Data Analytics to design data pipelines, build statistical and machine learning models, and translate enterprise datasets into actionable client insights.',
    full_jd: 'As an Analyst in Deloitte’s Applied AI and Data Analytics practice, you will partner with senior consultants, data scientists, and cloud engineers to solve complex analytical challenges across financial services, healthcare, and consumer sectors. You will prepare structured datasets, build exploratory and predictive models in Python and SQL, construct executive dashboards, and present findings clearly to project stakeholders.',
    responsibilities: [
      'Clean, transform, and validate large structured and semi-structured enterprise datasets using Python and SQL.',
      'Support development, evaluation, and documentation of machine learning and generative AI prototypes.',
      'Build interactive executive dashboards in Power BI or Tableau to track business KPIs.',
      'Collaborate with cross-functional engagement teams to prepare client deliverables and technical documentation.',
    ],
    eligibility_criteria: [
      'Bachelor’s or Master’s degree in a quantitative or engineering discipline (CS, Data Science, AI, IT, Mathematics, or Statistics).',
      '0 to 2 years of relevant internship, academic project, or full-time experience in analytics or applied ML.',
      'Strong foundation in Python data libraries (pandas, scikit-learn) and relational SQL queries.',
    ],
    selection_process: [
      'Online Application & Shortlisting',
      'Online Quantitative, SQL & Python Assessment',
      'Technical Case Study & Analytics Interview',
      'Partner / Leadership Behavioral Interview',
    ],
    documents_required: [
      'Resume highlighting Data Science / AI projects',
      'Academic Marksheets & Degree Proof',
      'Government ID Proof',
    ],
    application_steps: [
      'Click the official Deloitte Apply link below to open the Deloitte Careers portal.',
      'Sign in or register as a new applicant on apply.deloitte.com.',
      'Attach your updated resume and complete the eligibility questionnaire.',
      'Review all entries carefully and click Submit.',
    ],
    apply_url: 'https://apply.deloitte.com/careers',
    source_url: 'https://apply.deloitte.com/careers',
    source_reference: 'Deloitte Official Global Careers Portal',
    raw_announcement: 'Deloitte – Analyst – Applied AI and Data Analytics — Hyderabad / Bengaluru / Mumbai.',
    verification_status: 'verified',
    active_status: 'active',
    workflow_status: 'published',
    is_published: true,
    dedupe_key: 'ct:deloitte::analyst-applied-ai-and-data-analytics',
    validation_issues: [],
    last_verified_at: '2026-12-15T09:10:00.000Z',
  },
  {
    id: 'job_google_swe_intern_2026',
    company_id: 'comp_google',
    company_name: 'Google',
    company_slug: 'google',
    title: 'Software Engineering Intern, Summer 2027',
    slug: 'google-software-engineering-intern-summer-2027',
    location: 'Bengaluru / Hyderabad / Pune, India',
    job_type: 'Internship',
    category: 'Internships',
    work_mode: 'On-Site',
    is_fresher_friendly: true,
    qualifications: [
      'Currently enrolled in a Bachelor’s, Master’s, or Dual Degree in Computer Science or a related technical field',
    ],
    graduation_year: '2027 / 2028 Expected Graduation',
    experience: 'Student / Academic & Project Experience',
    skills: ['C++', 'Java', 'Python', 'Go', 'Data Structures', 'Algorithms', 'Distributed Systems'],
    salary: 'Not Specified',
    stipend: 'Not Specified',
    deadline: '2026-12-20',
    original_posted_at: '2026-12-14',
    received_at: '2026-12-15T07:30:00.000Z',
    summary: 'Google’s Software Engineering Internship places university students directly inside product and infrastructure engineering teams to design, test, and ship production software over 10–12 weeks.',
    full_jd: 'As a Software Engineering Intern at Google, you will work on core infrastructure, cloud services, search systems, or developer tools alongside experienced staff engineers. Interns own a scoped technical project from design document through implementation, code review, and final presentation. Applicants must be returning to a full-time degree program after completing the internship.',
    responsibilities: [
      'Design, develop, test, and deploy software components solving real scalability or product engineering problems.',
      'Write thorough unit and integration tests and respond constructively to peer code reviews.',
      'Collaborate with host engineers and product managers to refine technical specifications.',
    ],
    eligibility_criteria: [
      'Currently pursuing a Bachelor’s or Master’s degree in Computer Science or a closely related field.',
      'Experience coding in one or more general-purpose languages including C++, Java, Python, or Go.',
      'Returning to full-time academic study after completion of the internship.',
    ],
    selection_process: [
      'Resume & Academic Transcript Review',
      'Online Coding Challenge (where applicable)',
      'Two 45-minute Technical Data Structures & Algorithms Interviews',
      'Project Matching & Offer Review',
    ],
    documents_required: [
      'Updated PDF Resume (English)',
      'Current Unofficial or Official University Transcript',
    ],
    application_steps: [
      'Visit Google Careers via the direct official application button below.',
      'Attach your updated PDF resume and university transcript.',
      'Select your preferred India office locations and expected graduation date.',
      'Submit your application before the closing window.',
    ],
    apply_url: 'https://www.google.com/about/careers/applications/',
    source_url: 'https://www.google.com/about/careers/applications/',
    source_reference: 'Google Careers — University & Student Roles',
    verification_status: 'verified',
    active_status: 'closing_soon',
    workflow_status: 'published',
    is_published: true,
    dedupe_key: 'ct:google::software-engineering-intern-summer-2027',
    validation_issues: [],
    last_verified_at: '2026-12-15T08:40:00.000Z',
  },
  {
    id: 'job_microsoft_cloud_support_remote_2026',
    company_id: 'comp_microsoft',
    company_name: 'Microsoft',
    company_slug: 'microsoft',
    title: 'Cloud Support Engineer – Azure Infrastructure (Remote)',
    slug: 'microsoft-cloud-support-engineer-azure-infrastructure-remote',
    location: 'Remote (India)',
    job_type: 'Full-Time',
    category: 'Work From Home',
    work_mode: 'Remote',
    is_fresher_friendly: false,
    qualifications: [
      'Bachelor’s degree in Computer Science, Information Technology, Engineering, or equivalent practical experience',
    ],
    graduation_year: 'Not Specified',
    experience: '1–3 years in Cloud / Linux / Networking Administration',
    skills: ['Microsoft Azure', 'Linux', 'TCP/IP Networking', 'PowerShell', 'Kubernetes', 'Troubleshooting'],
    salary: 'Not Specified',
    stipend: 'Not Specified',
    deadline: '2027-01-05',
    original_posted_at: '2026-12-14',
    received_at: '2026-12-15T07:45:00.000Z',
    summary: 'Microsoft is hiring remote Cloud Support Engineers in India to diagnose complex Azure virtual networking, compute, and Kubernetes issues for enterprise cloud customers.',
    full_jd: 'Cloud Support Engineers at Microsoft represent the technical front line for global enterprises running mission-critical workloads on Azure. Working remotely from anywhere in India, you will reproduce complex infrastructure issues, collaborate with product engineering groups on escalations, and author reusable diagnostic runbooks.',
    responsibilities: [
      'Investigate and resolve high-priority Azure networking, VM, and AKS support cases.',
      'Partner with Azure engineering teams to isolate platform bugs and validate hotfixes.',
      'Document root-cause analyses and publish internal troubleshooting guides.',
    ],
    eligibility_criteria: [
      '1+ years of hands-on experience with cloud infrastructure, Linux/Windows server administration, or enterprise networking.',
      'Strong diagnostic communication skills for technical customer calls.',
    ],
    selection_process: [
      'Recruiter Screening',
      'Technical Cloud & Networking Deep-Dive Interview',
      'Scenario Troubleshooting & Hiring Manager Interview',
    ],
    documents_required: ['Updated Resume'],
    application_steps: [
      'Open the official Microsoft Careers portal using the link below.',
      'Sign in with your Microsoft or LinkedIn profile.',
      'Upload your resume and submit your application.',
    ],
    apply_url: 'https://careers.microsoft.com/',
    source_url: 'https://careers.microsoft.com/',
    source_reference: 'Microsoft Official Careers Portal',
    verification_status: 'verified',
    active_status: 'active',
    workflow_status: 'published',
    is_published: true,
    dedupe_key: 'ct:microsoft::cloud-support-engineer-azure-infrastructure-remote',
    validation_issues: [],
    last_verified_at: '2026-12-15T08:50:00.000Z',
  },
  {
    id: 'job_amazon_sde1_2026',
    company_id: 'comp_amazon',
    company_name: 'Amazon',
    company_slug: 'amazon',
    title: 'Software Development Engineer I (University Graduate)',
    slug: 'amazon-software-development-engineer-i-university-graduate',
    location: 'Bengaluru / Hyderabad / Chennai, India',
    job_type: 'Full-Time',
    category: 'Freshers Jobs',
    work_mode: 'Hybrid',
    is_fresher_friendly: true,
    qualifications: [
      'Bachelor’s or Master’s degree in Computer Science, Computer Engineering, or related technical field',
    ],
    graduation_year: '2025 / 2026 Graduates',
    experience: '0–1 years',
    skills: ['Java', 'C++', 'Python', 'Object-Oriented Design', 'System Design Basics', 'AWS'],
    salary: 'Not Specified',
    stipend: 'Not Specified',
    deadline: '2027-01-10',
    original_posted_at: '2026-12-13',
    received_at: '2026-12-15T07:55:00.000Z',
    summary: 'Amazon is recruiting Software Development Engineer I (SDE-1) university graduates to build high-scale distributed services across AWS and retail engineering teams.',
    full_jd: 'Software Development Engineers at Amazon own end-to-end software design, implementation, operational excellence, and continuous improvement of distributed systems serving millions of customers worldwide. New graduates work with senior engineers on API design, performance optimization, and automated CI/CD deployment.',
    responsibilities: [
      'Develop scalable backend services and APIs following high operational reliability standards.',
      'Write automated unit, integration, and load tests for production releases.',
      'Participate in design reviews and on-call operational learning with team mentors.',
    ],
    eligibility_criteria: [
      'Degree in Computer Science, Software Engineering, or related discipline.',
      'Proficiency in at least one modern programming language such as Java, C++, or Python.',
    ],
    selection_process: [
      'Online Coding & Work Style Assessment',
      'Technical Interview Round 1 (DSA & Coding)',
      'Technical Interview Round 2 (Problem Solving & Design)',
      'Bar Raiser & Leadership Principles Interview',
    ],
    documents_required: ['Updated Resume', 'Academic Certificates at offer stage'],
    application_steps: [
      'Go to amazon.jobs using the verified Apply button below.',
      'Sign in to your Amazon Jobs candidate account.',
      'Upload your resume and submit your application for the SDE I University Graduate role.',
    ],
    apply_url: 'https://www.amazon.jobs/',
    source_url: 'https://www.amazon.jobs/',
    source_reference: 'Amazon Official Jobs Portal — Student Programs',
    verification_status: 'verified',
    active_status: 'active',
    workflow_status: 'published',
    is_published: true,
    dedupe_key: 'ct:amazon::software-development-engineer-i-university-graduate',
    validation_issues: [],
    last_verified_at: '2026-12-15T08:55:00.000Z',
  },
  {
    id: 'job_isro_scientist_sc_2026',
    company_id: 'comp_isro',
    company_name: 'ISRO (Indian Space Research Organisation)',
    company_slug: 'isro',
    title: 'Scientist / Engineer SC (Electronics & Computer Science)',
    slug: 'isro-scientist-engineer-sc-electronics-computer-science',
    location: 'Bengaluru / Thiruvananthapuram / Sriharikota, India',
    job_type: 'Full-Time',
    category: 'Government Jobs',
    work_mode: 'On-Site',
    is_fresher_friendly: true,
    qualifications: [
      'B.E. / B.Tech or equivalent in Electronics & Communication or Computer Science Engineering with minimum 65% aggregate (or CGPA 6.84/10)',
    ],
    graduation_year: 'Completed Degree (Final-year eligible subject to official notification cutoff)',
    experience: 'Freshers Eligible',
    skills: ['Embedded Systems', 'Digital Signal Processing', 'C/C++', 'Operating Systems', 'Computer Architecture'],
    salary: 'Level 10 of Pay Matrix (Basic Pay ₹56,100 per month plus allowances as per Central Govt norms)',
    stipend: 'Not Specified',
    deadline: '2027-01-15',
    original_posted_at: '2026-12-13',
    received_at: '2026-12-15T08:00:00.000Z',
    summary: 'ISRO Centralised Recruitment Board (ICRB) invites online applications from engineering graduates for Scientist/Engineer SC positions across national space centres.',
    full_jd: 'The Indian Space Research Organisation (ISRO) invites applications from eligible Indian citizens holding B.E./B.Tech degrees in Electronics or Computer Science for recruitment to the post of Scientist/Engineer SC in Level 10 of the Pay Matrix. Candidates are advised to review the complete official ICRB notification for age limit relaxations, reservation norms, and written test syllabus.',
    responsibilities: [
      'Contribute to spacecraft avionics, flight software, telemetry processing, and ground-segment computing systems.',
      'Perform verification, validation, and reliability testing for national space missions.',
    ],
    eligibility_criteria: [
      'Indian citizenship.',
      'First Class B.E./B.Tech degree with minimum 65% marks or 6.84 CGPA on a 10-point scale.',
      'Age limit as specified in the official ICRB recruitment advertisement.',
    ],
    selection_process: [
      'Written Examination (Technical & Aptitude)',
      'Personal Interview for Shortlisted Candidates',
      'Document Verification & Medical Examination',
    ],
    documents_required: [
      'Passport-size Photograph & Scanned Signature',
      'B.E./B.Tech Degree & Semester Marksheets',
      'Category / Age Relaxation Certificate (if applicable)',
    ],
    application_steps: [
      'Visit the official ISRO Careers portal linked below.',
      'Read the complete ICRB advertisement PDF carefully before registering.',
      'Fill out the online application form and upload scanned documents.',
      'Pay the prescribed application fee (if applicable) and download the submitted form.',
    ],
    apply_url: 'https://www.isro.gov.in/Careers.html',
    source_url: 'https://www.isro.gov.in/Careers.html',
    source_reference: 'ISRO Official Careers & ICRB Notification Portal',
    verification_status: 'verified',
    active_status: 'active',
    workflow_status: 'published',
    is_published: true,
    dedupe_key: 'ct:isro::scientist-engineer-sc-electronics-computer-science',
    validation_issues: [],
    last_verified_at: '2026-12-15T09:00:00.000Z',
  },
  {
    id: 'job_deloitte_expired_archive_2026',
    company_id: 'comp_deloitte',
    company_name: 'Deloitte',
    company_slug: 'deloitte',
    title: 'Associate Analyst – Risk & Financial Advisory (2026 Cohort)',
    slug: 'deloitte-associate-analyst-risk-financial-advisory-2026-cohort',
    location: 'Hyderabad / Gurugram, India',
    job_type: 'Full-Time',
    category: 'Freshers Jobs',
    work_mode: 'Hybrid',
    is_fresher_friendly: true,
    qualifications: ['B.Com / B.Tech / MBA in Finance or Risk Management'],
    graduation_year: '2025 / 2026 Graduates',
    experience: '0–1 years',
    skills: ['Risk Assessment', 'Excel Modeling', 'Compliance Frameworks', 'Business Communication'],
    salary: 'Not Specified',
    stipend: 'Not Specified',
    deadline: '2026-11-30',
    original_posted_at: '2026-11-12',
    received_at: '2026-11-12T10:00:00.000Z',
    summary: 'Archived listing for Deloitte’s 2026 Associate Analyst hiring window in Risk & Financial Advisory. Applications for this cohort have closed.',
    full_jd: 'This requisition for Associate Analyst – Risk & Financial Advisory has closed its application window on November 30, 2026. It is retained in Deloitte’s company archive on YugalHire for historical eligibility reference.',
    responsibilities: ['Assisted risk advisory teams with internal controls testing and regulatory reporting.'],
    eligibility_criteria: ['Undergraduate or postgraduate degree in finance, commerce, or engineering.'],
    selection_process: ['Online Assessment', 'Case Interview', 'HR Review'],
    documents_required: ['Resume', 'Academic Transcripts'],
    application_steps: ['This opportunity is closed. Visit Deloitte’s company page on YugalHire to view active openings.'],
    apply_url: 'https://apply.deloitte.com/careers',
    source_url: 'https://apply.deloitte.com/careers',
    source_reference: 'Deloitte Official Careers Portal (Archived)',
    verification_status: 'expired',
    active_status: 'expired',
    workflow_status: 'published',
    is_published: true,
    dedupe_key: 'ct:deloitte::associate-analyst-risk-financial-advisory-2026-cohort',
    validation_issues: [],
    last_verified_at: '2026-12-01T08:00:00.000Z',
  },
];

export function buildArticleFromJob(job: Omit<Job, 'created_at' | 'updated_at'>): Omit<Article, 'created_at' | 'updated_at'> {
  const html = `
<article class="yugalhire-article">
  <section>
    <h2>Opportunity Overview</h2>
    <p>${job.summary}</p>
  </section>
  <section>
    <h2>Complete Job Description</h2>
    <p>${job.full_jd}</p>
  </section>
  <section>
    <h2>Key Responsibilities</h2>
    <ul>${job.responsibilities.map((r) => `<li>${r}</li>`).join('')}</ul>
  </section>
  <section>
    <h2>Eligibility Criteria &amp; Qualifications</h2>
    <ul>${[...job.qualifications, ...job.eligibility_criteria].map((e) => `<li>${e}</li>`).join('')}</ul>
  </section>
  <section>
    <h2>Selection Procedure</h2>
    <ol>${job.selection_process.map((s) => `<li>${s}</li>`).join('')}</ol>
  </section>
  <section>
    <h2>How to Apply</h2>
    <ol>${job.application_steps.map((s) => `<li>${s}</li>`).join('')}</ol>
    <p><a href="${job.apply_url}" target="_blank" rel="noopener noreferrer">Apply on the Official ${job.company_name} Careers Portal</a></p>
  </section>
</article>`.trim();

  return {
    id: `art_${job.id}`,
    job_id: job.id,
    title: `${job.company_name} Recruitment 2026: ${job.title}`,
    slug: job.slug,
    meta_title: `${job.company_name} ${job.title} | YugalHire`.slice(0, 118),
    meta_description: `${job.company_name} is hiring for ${job.title} (${job.location}). Review verified eligibility, qualifications, selection process, and official apply link on YugalHire.`.slice(0, 315),
    html_content: html,
    original_html_content: html,
    tags: [job.company_name, job.job_type, job.category, job.work_mode].filter(Boolean),
    status: 'published',
    approved_by: 'yugalofficial63@gmail.com',
    approved_at: job.last_verified_at || '2026-12-15T09:00:00.000Z',
    published_at: job.last_verified_at || '2026-12-15T09:00:00.000Z',
    published_url: `/jobs/${job.slug}`,
    blogger_post_id: '',
    blogger_url: '',
  };
}

export const INITIAL_ARTICLES: Omit<Article, 'created_at' | 'updated_at'>[] =
  INITIAL_JOBS.map(buildArticleFromJob);

export const INITIAL_CAREER_RESOURCES: Omit<CareerResource, 'created_at'>[] = [
  {
    id: 'res_offcampus_playbook',
    title: 'How to Evaluate Official Off-Campus & Apprenticeship Drives Without Falling for Unverified Portals',
    slug: 'evaluate-official-off-campus-and-apprenticeship-drives',
    category: 'Application Strategy',
    excerpt: 'A practical verification checklist for fresh graduates: inspecting official ATS domains, understanding NAPS apprenticeship rules, and keeping academic documents ready.',
    content: `Fresh graduates frequently encounter forwarded hiring alerts across messaging groups with incomplete details or expired links. Before investing time in an application, verify three core signals.\n\n1. Inspect the destination domain: Authentic multinational openings route to official corporate career domains or established applicant tracking systems such as Taleo, Workday, Greenhouse, Eightfold, or Lever.\n\n2. Read graduation-year and percentage conditions carefully: Many enterprise fresher drives specify strict batch cutoffs or active-backlog constraints. Keep your consolidated semester transcripts and provisional degree certificates scanned in clean PDF format.\n\n3. Understand Apprenticeship vs. Full-Time tracks: Corporate apprenticeships (including NAPS-aligned tracks at firms like Genpact and American Express) provide structured mentorship and hands-on enterprise exposure, often serving as a pathway to full-time conversion based on performance.`,
    read_time: '5 min read',
    image_url: CAREER_IMAGE_INTERVIEW,
    published_at: '2026-12-15',
    is_published: true,
  },
  {
    id: 'res_applied_ai_resume',
    title: 'Structuring an ATS-Ready Technical Resume for Analyst & Applied AI Roles',
    slug: 'ats-ready-technical-resume-analyst-applied-ai',
    category: 'Resume Engineering',
    excerpt: 'Move beyond buzzword lists: how recruiting teams at consulting and product firms screen fresher resumes for SQL, Python, data storytelling, and measurable project impact.',
    content: `Hiring panels for Analyst and Applied AI openings evaluate clarity and evidence over formatting ornament. A single-column, cleanly typed resume with plain headings consistently outperforms multi-column graphic templates in enterprise ATS parsers.\n\nLead every technical project bullet with the problem solved, the exact tooling used (for example, Python, SQL window functions, scikit-learn, Power BI), and a concrete verification metric such as dataset size, latency reduction, or accuracy improvement.\n\nAvoid listing skills you cannot defend in a 15-minute live whiteboard or SQL query screen. Tailor your top skills section strictly to the verified job description requirements.`,
    read_time: '6 min read',
    image_url: CAREER_IMAGE_TECH,
    published_at: '2026-12-14',
    is_published: true,
  },
  {
    id: 'res_graduate_interviews',
    title: 'Preparing for Multi-Round MNC Assessments: Coding, Case Studies & Behavioral Panels',
    slug: 'preparing-multi-round-mnc-assessments',
    category: 'Interview Preparation',
    excerpt: 'Break down the standard four-stage hiring pipeline across global technology and consulting employers so you can allocate preparation time where it matters most.',
    content: `Most multinational graduate hiring funnels share four predictable stages: resume & eligibility filtering, an online timed assessment, one or two technical/case interviews, and a final behavioral or leadership panel.\n\nFor software engineering roles, prioritize clean complexity analysis, edge-case testing, and clear verbal explanation while coding. For consulting and analytics tracks, practice structured problem decomposition—clarifying assumptions before jumping into calculations.\n\nIn behavioral interviews, prepare four authentic project stories using the Situation-Task-Action-Result structure, emphasizing ownership when requirements changed or a bug occurred.`,
    read_time: '7 min read',
    image_url: CAREER_IMAGE_CAMPUS,
    published_at: '2026-12-13',
    is_published: true,
  },
];
