export interface ProjectApiEndpoint {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  summary: string;
  auth: 'Public' | 'JWT Bearer' | 'Role: Employer' | 'Role: Student';
  requestExample?: string;
  responseExample: string;
}

export interface DatabaseTable {
  name: string;
  columns: {
    name: string;
    type: string;
    constraint?: 'PK' | 'FK' | 'UNIQUE' | 'INDEX';
    references?: string;
  }[];
}

export interface ArchitectureNode {
  id: string;
  layer: 'Client' | 'API' | 'Data' | 'Worker';
  title: string;
  detail: string;
}

export interface ProjectConfig {
  id: string;
  slug: string;
  number: string;
  name: string;
  category: string;
  statusLabel: string;
  shortDescription: string;
  overview: string;
  problem: string;
  solution: string;
  features: string[];
  stack: string[];
  mockupImage: string;
  mockupAlt: string;
  screenshots: {
    title: string;
    caption: string;
    image: string;
  }[];
  liveDemoUrl: string;
  architectureSummary: string;
  architectureNodes: ArchitectureNode[];
  databaseEngine: 'MySQL' | 'PostgreSQL';
  databaseSummary: string;
  databaseTables: DatabaseTable[];
  apiSummary: string;
  apiEndpoints: ProjectApiEndpoint[];
  challenges: {
    title: string;
    detail: string;
  }[];
  learnings: string[];
}

export interface SkillItem {
  name: string;
  category: 'Backend' | 'Frontend' | 'Tools';
  focus: string;
}

export interface PhilosophyStep {
  number: string;
  title: string;
  summary: string;
  practices: string[];
}

export interface ResumeEntry {
  title: string;
  organization: string;
  period: string;
  details: string[];
}

export interface PortfolioConfig {
  personal: {
    name: string;
    initials: string;
    role: string;
    location: string;
    availability: string;
    heroHeading: string;
    heroSubheading: string;
    aboutHeading: string;
    aboutLead: string;
    aboutParagraphs: string[];
    engineeringPillars: {
      title: string;
      description: string;
    }[];
  };
  contact: {
    heading: string;
    subheading: string;
    email: string;
    /**
     * WhatsApp phone number with country code and WITHOUT '+' or spaces.
     */
    whatsappNumber: string;
    /**
     * Formatted WhatsApp phone number shown in the Contact section and Footer.
     */
    whatsappDisplay: string;
    /**
     * Base WhatsApp direct chat URL (https://wa.me/<number>).
     */
    whatsappUrl: string;
    whatsappMessage: string;
    /**
     * Replace with your live profile URLs.
     * Example: "https://github.com/your-username"
     */
    githubUrl: string;
    linkedinUrl: string;
  };
  cv: {
    defaultFileName: string;
    downloadEndpoint: string;
    pdfUrl: string;
    summary: string;
    /**
     * Add real education records here without fabricating credentials.
     * Leave empty if you prefer visitors to view your downloadable PDF CV directly.
     */
    education: ResumeEntry[];
    /**
     * Add real work experience records here.
     * Leave empty if you prefer to showcase hands-on full-stack projects first.
     */
    experience: ResumeEntry[];
    additionalProjects: {
      name: string;
      category: string;
      stack: string[];
      summary: string;
    }[];
    interests: string[];
  };
  skills: SkillItem[];
  philosophy: {
    heading: string;
    subheading: string;
    steps: PhilosophyStep[];
  };
  projects: ProjectConfig[];
}

export const portfolioConfig: PortfolioConfig = {
  personal: {
    name: 'Abdulsamad Giwa',
    initials: 'AG',
    role: 'Full-Stack Developer',
    location: '',
    availability: 'Open to Opportunities',
    heroHeading: 'Building Digital Products That Actually Work.',
    heroSubheading:
      "I'm a Full-Stack Developer passionate about building scalable backend systems, intuitive interfaces, and meaningful digital experiences.",
    aboutHeading: 'More Than Just Writing Code.',
    aboutLead:
      'Software only matters when it solves a real operational problem cleanly, predictably, and without friction for the people using it.',
    aboutParagraphs: [
      'I approach full-stack development from the inside out: starting with clear data models, well-structured relational schemas, and resilient REST APIs built with Python and FastAPI, then pairing them with responsive React and TypeScript interfaces that feel effortless to navigate.',
      'Whether designing role-based recruitment pipelines, service-health observability tools, or student community platforms, I care deeply about separation of concerns, strict input validation, predictable error handling, and maintainable architecture that teams can extend confidently.',
      'Driven by a strong passion for backend engineering and building useful software, I collaborate smoothly with product-focused engineering teams and bring a pragmatic mindset centered on shipping dependable systems—not over-engineered abstractions.',
    ],
    engineeringPillars: [
      {
        title: 'Backend Engineering & REST APIs',
        description:
          'Designing typed, documented FastAPI services with clean dependency injection, explicit status codes, and role-based access control.',
      },
      {
        title: 'Relational Database Architecture',
        description:
          'Modeling normalized MySQL and PostgreSQL schemas with clear foreign-key integrity, composite indexes, and query efficiency.',
      },
      {
        title: 'Full-Stack Product Delivery',
        description:
          'Connecting backend contracts to responsive React and TypeScript interfaces with clear loading, validation, and error states.',
      },
      {
        title: 'Pragmatic Problem Solving',
        description:
          'Breaking ambiguous workflows into simple, testable components that remain reliable under real user behavior.',
      },
    ],
  },
  contact: {
    heading: 'Have an Interesting Project in Mind?',
    subheading:
      "Whether you're hiring for a full-stack role, planning a backend architecture, or building a product from scratch, I'd be glad to hear from you.",
    email: 'giwaabdulsamad206@gmail.com',
    whatsappNumber: '2349062040698',
    whatsappDisplay: '+2349062040698',
    whatsappUrl: 'https://wa.me/2349062040698',
    whatsappMessage:
      'Hello Abdulsamad, I visited your portfolio and would like to discuss a potential opportunity or project with you.',
    githubUrl: '[YOUR GITHUB URL]',
    linkedinUrl: 'https://linkedin.com/in/giwa-abdulsamad',
  },
  cv: {
    defaultFileName: 'Abdulsamad_Giwa_Full_Stack_Developer_Resume.pdf',
    downloadEndpoint: '/api/cv/download',
    pdfUrl: '/assets/aistudio/Abdulsamad_Giwa_Full_Stack_Developer_Resume_ed71d2cc.pdf',
    summary:
      'Computer Science undergraduate at the Federal University of Lafia with hands-on experience developing database-driven web applications and backend services. Focused on Python, FastAPI, SQL, and full-stack web fundamentals—including building REST APIs, working with relational databases, and connecting application interfaces to backend functionality.',
    education: [
      {
        title: 'B.Sc. Computer Science (Undergraduate)',
        organization: 'Federal University of Lafia',
        period: 'Currently Enrolled',
        details: [],
      },
    ],
    experience: [
      {
        title: 'Backend & Full-Stack Development Practice',
        organization: 'Personal & Portfolio Projects',
        period: 'Ongoing',
        details: [
          'Backend API practice: Applied Python and FastAPI to create endpoints and support application features in personal projects.',
          'Database development: Worked with SQL and relational data for features such as job listings, users, and applications.',
          'Full-stack integration: Connected web interface elements built with HTML, CSS, and JavaScript to backend application functionality.',
        ],
      },
    ],
    additionalProjects: [
      {
        name: 'Weather Application',
        category: 'Personal Project',
        stack: ['Python', 'External Weather API', 'HTML', 'CSS', 'JavaScript'],
        summary:
          'Integrated an external weather API to retrieve weather information and display results through a simple user interface.',
      },
    ],
    interests: [
      'Full-Stack Web Development',
      'Backend Engineering',
      'API Development',
      'Database-Driven Applications',
      'Software Engineering',
    ],
  },
  skills: [
    {
      name: 'Python',
      category: 'Backend',
      focus: 'Core backend logic, typed data models, and maintainable service architecture.',
    },
    {
      name: 'FastAPI',
      category: 'Backend',
      focus: 'High-performance REST endpoints, Pydantic validation, and OpenAPI specs.',
    },
    {
      name: 'REST APIs',
      category: 'Backend',
      focus: 'Resource-oriented routing, auth flows, pagination, and predictable error payloads.',
    },
    {
      name: 'SQL',
      category: 'Backend',
      focus: 'Relational joins, aggregations, indexing strategies, and transactional safety.',
    },
    {
      name: 'MySQL',
      category: 'Backend',
      focus: 'Normalized schemas for multi-role applications and relational workflows.',
    },
    {
      name: 'PostgreSQL',
      category: 'Backend',
      focus: 'Time-series telemetry storage, strict constraints, and analytical queries.',
    },
    {
      name: 'HTML',
      category: 'Frontend',
      focus: 'Semantic document structure, accessible landmarks, and clean form markup.',
    },
    {
      name: 'CSS',
      category: 'Frontend',
      focus: 'Responsive layouts, fluid grids, custom properties, and visual precision.',
    },
    {
      name: 'JavaScript',
      category: 'Frontend',
      focus: 'Interactive client workflows, asynchronous API integration, and state handling.',
    },
    {
      name: 'React',
      category: 'Frontend',
      focus: 'Modular component systems, custom hooks, and responsive single-page views.',
    },
    {
      name: 'TypeScript',
      category: 'Frontend',
      focus: 'End-to-end type safety across API contracts, UI props, and application state.',
    },
    {
      name: 'Git',
      category: 'Tools',
      focus: 'Clean branching workflows, atomic commits, and history hygiene.',
    },
    {
      name: 'GitHub',
      category: 'Tools',
      focus: 'Pull requests, issue tracking, documentation, and collaborative code review.',
    },
    {
      name: 'VS Code',
      category: 'Tools',
      focus: 'Daily development environment, integrated debugging, and type diagnostics.',
    },
    {
      name: 'Postman',
      category: 'Tools',
      focus: 'Endpoint verification, auth token testing, and repeatable request collections.',
    },
    {
      name: 'Docker',
      category: 'Tools',
      focus: 'Reproducible local services and consistent backend/database containers.',
    },
  ],
  philosophy: {
    heading: 'How I Think. How I Build.',
    subheading:
      'Every reliable application follows a clear sequence from understanding the domain to shipping verifiable code.',
    steps: [
      {
        number: '01',
        title: 'Understand the problem.',
        summary:
          'Clarify user roles, core workflows, edge cases, and failure modes before writing a single line of code.',
        practices: [
          'Map actors, permissions, and core user journeys',
          'Identify constraints and non-negotiable business rules',
          'Avoid building features that do not serve a concrete need',
        ],
      },
      {
        number: '02',
        title: 'Design clean architecture.',
        summary:
          'Establish clear boundaries between transport, domain logic, and persistence so the codebase stays easy to evolve.',
        practices: [
          'Separate routers, service logic, and repository queries',
          'Keep shared configuration centralized and explicit',
          'Favor boring, readable patterns over fragile cleverness',
        ],
      },
      {
        number: '03',
        title: 'Build reliable APIs.',
        summary:
          'Treat every endpoint as a contract with strict request validation, proper HTTP semantics, and helpful error responses.',
        practices: [
          'Validate all inputs at the API boundary with clear schemas',
          'Enforce authentication and role authorization server-side',
          'Design consistent JSON payloads and status codes',
        ],
      },
      {
        number: '04',
        title: 'Structure databases properly.',
        summary:
          'Model relational data with integrity first—so bugs cannot corrupt state even when client behavior is unpredictable.',
        practices: [
          'Enforce primary keys, foreign keys, and uniqueness rules',
          'Index high-frequency lookup and filter columns intentionally',
          'Use transactions for multi-step state transitions',
        ],
      },
      {
        number: '05',
        title: 'Create intuitive interfaces.',
        summary:
          'Pair backend strength with calm, accessible UIs where every control responds clearly and state is never ambiguous.',
        practices: [
          'Design complete loading, empty, validation, and error states',
          'Prioritize keyboard accessibility and mobile ergonomics',
          'Keep visual hierarchy clear with purposeful typography',
        ],
      },
      {
        number: '06',
        title: 'Test, optimize, and ship.',
        summary:
          'Verify core logic, inspect edge cases in real browsers, tighten bottlenecks, and document deployment requirements.',
        practices: [
          'Write deterministic unit tests for critical business rules',
          'Verify API contracts with Postman and automated checks',
          'Keep secrets in environment variables and ship cleanly',
        ],
      },
    ],
  },
  projects: [
    {
      id: 'jobflow',
      slug: 'jobflow',
      number: '01',
      name: 'JobFlow',
      category: 'Job Application Management Platform',
      statusLabel: 'Live Full-Stack Application',
      shortDescription:
        'A platform connecting employers and applicants through an organized, role-based recruitment workflow.',
      overview:
        'JobFlow streamlines hiring by separating employer job management from applicant submissions inside a structured, database-backed web application. Employers publish roles and review incoming candidates in one place, while applicants track submission status clearly.',
      problem:
        'Small teams and growing organizations frequently manage job applications across scattered email threads and spreadsheets, leading to lost resumes, inconsistent follow-ups, and zero visibility for applicants.',
      solution:
        'JobFlow introduces a unified FastAPI and MySQL recruitment workflow with dedicated authentication and role-based permissions. Employers create and close job listings and transition candidates through review states (Pending, Accepted, Rejected), while applicants browse active postings and submit tracked applications.',
      features: [
        'Employer and applicant authentication with hashed credentials and token sessions',
        'Role-based authorization protecting employer-only job and review actions',
        'Job posting creation, editing, and status management',
        'Structured candidate application submissions linked to listings',
        'Accept and reject application workflow with auditable state updates',
        'Relational MySQL database backing users, listings, and applications',
      ],
      stack: ['Python', 'FastAPI', 'MySQL', 'REST APIs', 'HTML', 'CSS', 'JavaScript'],
      mockupImage: '/src/assets/images/project_jobflow_mockup_1796424886740.jpg',
      mockupAlt: 'JobFlow dark-mode recruitment pipeline dashboard interface showing candidate table and applicant review panel',
      screenshots: [
        {
          title: 'Employer Candidate Pipeline & Review Workspace',
          caption:
            'Centralized view for employers to inspect incoming applications, review candidate details, and accept or reject submissions.',
          image: '/src/assets/images/project_jobflow_mockup_1796424886740.jpg',
        },
      ],
      liveDemoUrl: '/projects/jobflow',
      architectureSummary:
        'JobFlow uses a layered client-server architecture: a lightweight HTML/CSS/JavaScript frontend communicates over JSON REST endpoints to a FastAPI backend organized into routers, Pydantic schemas, dependency-injected auth guards, and parameterized MySQL queries.',
      architectureNodes: [
        {
          id: 'jf-client',
          layer: 'Client',
          title: 'Web Portal (HTML / CSS / JS)',
          detail: 'Separate employer management views and applicant job board consuming typed REST responses.',
        },
        {
          id: 'jf-auth',
          layer: 'API',
          title: 'FastAPI Auth & RBAC Layer',
          detail: 'JWT bearer token verification and role dependency guards (employer vs. applicant).',
        },
        {
          id: 'jf-core',
          layer: 'API',
          title: 'Recruitment Domain Services',
          detail: 'Job lifecycle rules, duplicate-application prevention, and status transition validation.',
        },
        {
          id: 'jf-db',
          layer: 'Data',
          title: 'MySQL Relational Store',
          detail: 'Normalized tables with foreign keys enforcing referential integrity across users, jobs, and applications.',
        },
      ],
      databaseEngine: 'MySQL',
      databaseSummary:
        'Three core relational tables enforce ownership and prevent duplicate submissions using a composite unique constraint on (job_id, applicant_id).',
      databaseTables: [
        {
          name: 'users',
          columns: [
            { name: 'id', type: 'INT AUTO_INCREMENT', constraint: 'PK' },
            { name: 'full_name', type: 'VARCHAR(120)' },
            { name: 'email', type: 'VARCHAR(160)', constraint: 'UNIQUE' },
            { name: 'password_hash', type: 'VARCHAR(255)' },
            { name: 'role', type: "ENUM('employer','applicant')" },
            { name: 'created_at', type: 'TIMESTAMP' },
          ],
        },
        {
          name: 'jobs',
          columns: [
            { name: 'id', type: 'INT AUTO_INCREMENT', constraint: 'PK' },
            { name: 'employer_id', type: 'INT', constraint: 'FK', references: 'users.id' },
            { name: 'title', type: 'VARCHAR(160)' },
            { name: 'location', type: 'VARCHAR(120)' },
            { name: 'status', type: "ENUM('open','closed')", constraint: 'INDEX' },
            { name: 'created_at', type: 'TIMESTAMP' },
          ],
        },
        {
          name: 'applications',
          columns: [
            { name: 'id', type: 'INT AUTO_INCREMENT', constraint: 'PK' },
            { name: 'job_id', type: 'INT', constraint: 'FK', references: 'jobs.id' },
            { name: 'applicant_id', type: 'INT', constraint: 'FK', references: 'users.id' },
            { name: 'cover_note', type: 'TEXT' },
            { name: 'status', type: "ENUM('pending','accepted','rejected')", constraint: 'INDEX' },
            { name: 'submitted_at', type: 'TIMESTAMP' },
          ],
        },
      ],
      apiSummary:
        'RESTful endpoints enforce strict role checks so applicants can never modify job listings and employers can only review applications belonging to their own postings.',
      apiEndpoints: [
        {
          method: 'POST',
          path: '/api/v1/jobs',
          summary: 'Create a new job listing as an authenticated employer.',
          auth: 'Role: Employer',
          requestExample: `{\n  "title": "Backend Python Developer",\n  "location": "Lagos / Remote",\n  "description": "Build and maintain FastAPI services."\n}`,
          responseExample: `{\n  "id": 42,\n  "title": "Backend Python Developer",\n  "status": "open",\n  "employer_id": 7\n}`,
        },
        {
          method: 'POST',
          path: '/api/v1/jobs/{job_id}/applications',
          summary: 'Submit a candidate application with duplicate-submission protection.',
          auth: 'JWT Bearer',
          requestExample: `{\n  "cover_note": "Experienced with FastAPI, MySQL schema design, and REST APIs."\n}`,
          responseExample: `{\n  "id": 109,\n  "job_id": 42,\n  "status": "pending",\n  "submitted_at": "2026-04-12T09:15:00Z"\n}`,
        },
        {
          method: 'PATCH',
          path: '/api/v1/applications/{id}/decision',
          summary: 'Accept or reject an applicant after verifying job ownership.',
          auth: 'Role: Employer',
          requestExample: `{\n  "status": "accepted"\n}`,
          responseExample: `{\n  "id": 109,\n  "status": "accepted",\n  "updated_at": "2026-04-13T11:20:00Z"\n}`,
        },
      ],
      challenges: [
        {
          title: 'Enforcing Strict Resource Ownership Across Roles',
          detail:
            'Preventing employers from viewing or updating applications tied to another employer’s job listing required pairing role guards with explicit SQL ownership checks on every mutation.',
        },
        {
          title: 'Preventing Duplicate Candidate Submissions',
          detail:
            'Handled both at the application layer and via a MySQL composite UNIQUE constraint on (job_id, applicant_id) so concurrent requests still return a clean HTTP 409 Conflict.',
        },
      ],
      learnings: [
        'Designing clean FastAPI dependency chains makes role-based authorization predictable and easy to audit.',
        'Database constraints are the final source of truth—validating uniqueness solely in application memory is never sufficient.',
        'Clear HTTP error contracts dramatically simplify frontend form and state-transition handling.',
      ],
    },
    {
      id: 'devpulse',
      slug: 'devpulse',
      number: '02',
      name: 'DevPulse',
      category: 'API Monitoring Platform',
      statusLabel: 'Live Full-Stack Application',
      shortDescription:
        'A platform designed to monitor API uptime, response-time latency, and service health in one clear console.',
      overview:
        'DevPulse gives developers visibility into the reliability of their HTTP endpoints. It schedules periodic health checks, records response codes and latency metrics in PostgreSQL, logs incidents when services degrade, and presents trends in a focused React and TypeScript dashboard.',
      problem:
        'Developers shipping backend APIs often discover broken endpoints or slow database queries only after users report errors, because manual spot checks miss intermittent downtime and gradual latency drift.',
      solution:
        'DevPulse combines a FastAPI backend and asynchronous check scheduler with a PostgreSQL time-indexed data model and a React/TypeScript analytics UI. Teams register endpoints, inspect historical response times, track uptime percentages, and review structured incident timelines.',
      features: [
        'Configurable API endpoint monitoring with HTTP status verification',
        'Historical uptime tracking and availability rollups',
        'Response-time latency analytics across time windows',
        'Automated incident logging when consecutive probes fail',
        'Interactive latency and uptime charts in React and TypeScript',
        'Unified service health dashboard with endpoint filtering',
      ],
      stack: ['React', 'TypeScript', 'FastAPI', 'PostgreSQL'],
      mockupImage: '/src/assets/images/project_devpulse_mockup_1796424892045.jpg',
      mockupAlt: 'DevPulse dark-mode API observability dashboard displaying 30-day uptime bars, response latency chart, and endpoint health table',
      screenshots: [
        {
          title: 'API Observability & Response-Time Console',
          caption:
            'Dashboard summarizing uptime history, response-time trends, monitored endpoints, and chronological incident records.',
          image: '/src/assets/images/project_devpulse_mockup_1796424892045.jpg',
        },
      ],
      liveDemoUrl: '/projects/devpulse',
      architectureSummary:
        'DevPulse decouples endpoint polling from dashboard reads: an asynchronous FastAPI probe worker writes check outcomes to PostgreSQL while the React + TypeScript frontend queries pre-indexed summary and time-series endpoints.',
      architectureNodes: [
        {
          id: 'dp-ui',
          layer: 'Client',
          title: 'React + TypeScript Console',
          detail: 'Typed API client rendering uptime strips, response-time series, and incident drawers.',
        },
        {
          id: 'dp-api',
          layer: 'API',
          title: 'FastAPI Monitoring API',
          detail: 'CRUD for monitored targets, SSRF-safe URL validation, and aggregated metrics queries.',
        },
        {
          id: 'dp-worker',
          layer: 'Worker',
          title: 'Async HTTP Probe Runner',
          detail: 'Periodic bounded-timeout health probes recording status codes, latency ms, and failure transitions.',
        },
        {
          id: 'dp-db',
          layer: 'Data',
          title: 'PostgreSQL Telemetry Store',
          detail: 'Indexed check_logs and incidents tables supporting fast per-endpoint window queries.',
        },
      ],
      databaseEngine: 'PostgreSQL',
      databaseSummary:
        'Composite indexing on (endpoint_id, checked_at DESC) keeps time-window aggregations responsive as check history grows.',
      databaseTables: [
        {
          name: 'monitored_endpoints',
          columns: [
            { name: 'id', type: 'UUID', constraint: 'PK' },
            { name: 'name', type: 'VARCHAR(120)' },
            { name: 'url', type: 'TEXT' },
            { name: 'interval_seconds', type: 'INT' },
            { name: 'expected_status', type: 'SMALLINT' },
            { name: 'is_active', type: 'BOOLEAN' },
          ],
        },
        {
          name: 'check_logs',
          columns: [
            { name: 'id', type: 'BIGSERIAL', constraint: 'PK' },
            { name: 'endpoint_id', type: 'UUID', constraint: 'FK', references: 'monitored_endpoints.id' },
            { name: 'status_code', type: 'SMALLINT' },
            { name: 'response_ms', type: 'INT' },
            { name: 'is_healthy', type: 'BOOLEAN' },
            { name: 'checked_at', type: 'TIMESTAMPTZ', constraint: 'INDEX' },
          ],
        },
        {
          name: 'incidents',
          columns: [
            { name: 'id', type: 'BIGSERIAL', constraint: 'PK' },
            { name: 'endpoint_id', type: 'UUID', constraint: 'FK', references: 'monitored_endpoints.id' },
            { name: 'started_at', type: 'TIMESTAMPTZ' },
            { name: 'resolved_at', type: 'TIMESTAMPTZ' },
            { name: 'summary', type: 'TEXT' },
          ],
        },
      ],
      apiSummary:
        'Endpoints validate target URLs strictly against safe external hosts and return cleanly typed time-series payloads for React charting components.',
      apiEndpoints: [
        {
          method: 'POST',
          path: '/api/v1/endpoints',
          summary: 'Register a new HTTP endpoint for periodic health checks.',
          auth: 'JWT Bearer',
          requestExample: `{\n  "name": "Payments API",\n  "url": "https://api.example.com/health",\n  "interval_seconds": 60,\n  "expected_status": 200\n}`,
          responseExample: `{\n  "id": "e81f2a4c-9b30-4c11-88ab-23d10c84b901",\n  "name": "Payments API",\n  "is_active": true\n}`,
        },
        {
          method: 'GET',
          path: '/api/v1/endpoints/{id}/metrics?window=24h',
          summary: 'Fetch uptime ratio, average latency, and time-bucketed response series.',
          auth: 'JWT Bearer',
          responseExample: `{\n  "uptime_percent": 99.94,\n  "avg_response_ms": 54,\n  "p95_response_ms": 118,\n  "open_incidents": 0\n}`,
        },
        {
          method: 'GET',
          path: '/api/v1/incidents?status=all',
          summary: 'List recent service incidents with start, recovery time, and root cause note.',
          auth: 'JWT Bearer',
          responseExample: `{\n  "items": [\n    {\n      "endpoint_name": "Auth Service",\n      "started_at": "2026-04-10T14:02:00Z",\n      "resolved_at": "2026-04-10T14:09:00Z",\n      "summary": "HTTP 503 timeout threshold exceeded"\n    }\n  ]\n}`,
        },
      ],
      challenges: [
        {
          title: 'Avoiding False-Positive Incident Noise',
          detail:
            'A single transient network blip should not spam incident logs; introducing a consecutive-failure threshold before opening an incident made health reporting far more trustworthy.',
        },
        {
          title: 'Safe Outbound Probe Validation',
          detail:
            'Allowing users to supply URLs requires validating schemes and blocking loopback or private IP ranges so the monitoring worker cannot be abused to probe internal infrastructure.',
        },
      ],
      learnings: [
        'Composite PostgreSQL indexes transform slow time-range chart queries into sub-10ms responses.',
        'Sharing clean TypeScript interfaces across charts, tables, and API responses eliminates whole classes of UI bugs.',
        'Observability UIs work best when visual hierarchy highlights anomalies instead of overwhelming every row with color.',
      ],
    },
    {
      id: 'campusconnect',
      slug: 'campusconnect',
      number: '03',
      name: 'CampusConnect',
      category: 'University Community Platform',
      statusLabel: 'Live Full-Stack Application',
      shortDescription:
        'A platform connecting university students through verified campus announcements, events, and a student marketplace.',
      overview:
        'CampusConnect brings fragmented campus communication into a single structured student hub. Students sign in to manage profiles, read official and departmental announcements, discover upcoming campus events, and buy or sell items like textbooks and electronics with classmates.',
      problem:
        'Important university announcements, society events, and student marketplace listings are typically scattered across noisy chat groups and physical noticeboards, making items difficult to search or trust.',
      solution:
        'CampusConnect provides a searchable, filterable web platform powered by React, Python, FastAPI, and MySQL. Dedicated modules for announcements, event discovery, and marketplace listings keep campus life organized while student profiles establish accountability.',
      features: [
        'Student account authentication and profile management',
        'Structured campus announcements feed with category tags',
        'Student marketplace for textbooks, gadgets, and essentials',
        'Campus event discovery with date, venue, and details',
        'Fast keyword search and category filtering across modules',
        'Normalized MySQL backend supporting multi-module queries',
      ],
      stack: ['React', 'FastAPI', 'Python', 'MySQL'],
      mockupImage: '/src/assets/images/project_campusconnect_mockup_1796424889991.jpg',
      mockupAlt: 'CampusConnect dark-mode university community platform interface with announcements feed, upcoming events, and student marketplace grid',
      screenshots: [
        {
          title: 'Unified Campus Feed, Events & Student Marketplace',
          caption:
            'Three-zone workspace giving students immediate access to announcements, upcoming events, and searchable marketplace listings.',
          image: '/src/assets/images/project_campusconnect_mockup_1796424889991.jpg',
        },
      ],
      liveDemoUrl: '/projects/campusconnect',
      architectureSummary:
        'CampusConnect pairs a modular React frontend with a FastAPI REST backend organized into distinct feature routers (auth, announcements, events, marketplace) backed by a shared relational MySQL database.',
      architectureNodes: [
        {
          id: 'cc-ui',
          layer: 'Client',
          title: 'React Student Hub',
          detail: 'Responsive feed, event calendar view, marketplace filters, and profile management.',
        },
        {
          id: 'cc-api',
          layer: 'API',
          title: 'FastAPI Modular Routers',
          detail: 'Dedicated route modules for authentication, announcements, events, and marketplace CRUD.',
        },
        {
          id: 'cc-search',
          layer: 'API',
          title: 'Search & Filtering Layer',
          detail: 'Parameterized SQL filtering by category, price range, date window, and search terms.',
        },
        {
          id: 'cc-db',
          layer: 'Data',
          title: 'MySQL Community Database',
          detail: 'Relational tables connecting students to their announcements, event RSVPs, and listings.',
        },
      ],
      databaseEngine: 'MySQL',
      databaseSummary:
        'Each community module references the central students table, keeping authorship, moderation, and profile links consistent across the platform.',
      databaseTables: [
        {
          name: 'students',
          columns: [
            { name: 'id', type: 'INT AUTO_INCREMENT', constraint: 'PK' },
            { name: 'full_name', type: 'VARCHAR(120)' },
            { name: 'email', type: 'VARCHAR(160)', constraint: 'UNIQUE' },
            { name: 'department', type: 'VARCHAR(100)' },
            { name: 'level', type: 'VARCHAR(20)' },
          ],
        },
        {
          name: 'announcements',
          columns: [
            { name: 'id', type: 'INT AUTO_INCREMENT', constraint: 'PK' },
            { name: 'author_id', type: 'INT', constraint: 'FK', references: 'students.id' },
            { name: 'title', type: 'VARCHAR(180)' },
            { name: 'category', type: 'VARCHAR(60)', constraint: 'INDEX' },
            { name: 'body', type: 'TEXT' },
            { name: 'published_at', type: 'TIMESTAMP' },
          ],
        },
        {
          name: 'marketplace_items',
          columns: [
            { name: 'id', type: 'INT AUTO_INCREMENT', constraint: 'PK' },
            { name: 'seller_id', type: 'INT', constraint: 'FK', references: 'students.id' },
            { name: 'title', type: 'VARCHAR(150)' },
            { name: 'category', type: 'VARCHAR(60)', constraint: 'INDEX' },
            { name: 'price_ngn', type: 'DECIMAL(10,2)' },
            { name: 'condition', type: "ENUM('new','like_new','used')" },
            { name: 'is_available', type: 'BOOLEAN' },
          ],
        },
        {
          name: 'campus_events',
          columns: [
            { name: 'id', type: 'INT AUTO_INCREMENT', constraint: 'PK' },
            { name: 'organizer_id', type: 'INT', constraint: 'FK', references: 'students.id' },
            { name: 'title', type: 'VARCHAR(160)' },
            { name: 'venue', type: 'VARCHAR(140)' },
            { name: 'starts_at', type: 'DATETIME', constraint: 'INDEX' },
          ],
        },
      ],
      apiSummary:
        'Modular FastAPI routers expose clean filtering query parameters and ownership checks so students can edit or mark their own marketplace items as sold.',
      apiEndpoints: [
        {
          method: 'GET',
          path: '/api/v1/marketplace?category=books&q=algorithms',
          summary: 'Search and filter active student marketplace listings.',
          auth: 'Public',
          responseExample: `{\n  "total": 2,\n  "items": [\n    {\n      "id": 18,\n      "title": "Introduction to Algorithms (4th Ed)",\n      "price_ngn": 18500,\n      "condition": "like_new"\n    }\n  ]\n}`,
        },
        {
          method: 'POST',
          path: '/api/v1/marketplace',
          summary: 'Publish a new marketplace item linked to the authenticated student.',
          auth: 'Role: Student',
          requestExample: `{\n  "title": "Scientific Calculator FX-991EX",\n  "category": "electronics",\n  "price_ngn": 14000,\n  "condition": "used"\n}`,
          responseExample: `{\n  "id": 25,\n  "seller_id": 14,\n  "is_available": true\n}`,
        },
        {
          method: 'GET',
          path: '/api/v1/events?upcoming=true',
          summary: 'Retrieve chronologically sorted upcoming campus events.',
          auth: 'Public',
          responseExample: `{\n  "events": [\n    {\n      "id": 9,\n      "title": "Engineering Career & Systems Workshop",\n      "venue": "Faculty Auditorium",\n      "starts_at": "2026-05-18T10:00:00Z"\n    }\n  ]\n}`,
        },
      ],
      challenges: [
        {
          title: 'Keeping Multi-Module Navigation Clear on Mobile',
          detail:
            'Combining announcements, events, and marketplace items without cluttering small screens required clear information hierarchy and unified search/filtering patterns.',
        },
        {
          title: 'Safe Dynamic Search & Filtering Queries',
          detail:
            'Built composable parameterized SQL filters for category, search text, and availability so arbitrary combinations stay safe from SQL injection and remain fast.',
        },
      ],
      learnings: [
        'Modularizing FastAPI routers by domain keeps growing full-stack codebases easy to reason about.',
        'Consistent pagination and filter query contracts make React list views straightforward to build and maintain.',
        'Community platforms succeed when posting and finding information takes seconds on a mobile phone.',
      ],
    },
  ],
};
