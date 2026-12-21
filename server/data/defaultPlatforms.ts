import { PlatformSlug, FieldMappingEntry } from '../models/types.ts';

export interface PlatformSeed {
  slug: PlatformSlug;
  name: string;
  editUrl: string;
  urlPatterns: string[];
  tone: string;
  descriptionLimit: number;
  titleLimit: number;
  summaryLimit: number;
  fieldMapping: FieldMappingEntry[];
}

export const DEFAULT_PLATFORMS: PlatformSeed[] = [
  {
    slug: 'naukri',
    name: 'Naukri',
    editUrl: 'https://www.naukri.com/mnjuser/profile',
    urlPatterns: ['*://*.naukri.com/*'],
    tone: 'Formal, structured, and recruiter-friendly with clear ownership, architecture decisions, and measurable outcomes.',
    descriptionLimit: 1000,
    titleLimit: 100,
    summaryLimit: 250,
    fieldMapping: [
      { sourceField: 'title', platformLabel: 'Project Title', required: true, maxChars: 100 },
      { sourceField: 'role', platformLabel: 'Role', required: true, maxChars: 60 },
      { sourceField: 'startDate', platformLabel: 'Worked From', required: true, maxChars: 20 },
      { sourceField: 'endDate', platformLabel: 'Worked Till', required: false, maxChars: 20 },
      { sourceField: 'description', platformLabel: 'Details of Project', required: true, maxChars: 1000 },
      { sourceField: 'techStackText', platformLabel: 'Key Skills / Tools', required: true, maxChars: 250 },
      { sourceField: 'liveUrl', platformLabel: 'Project URL', required: false, maxChars: 200 },
    ],
  },
  {
    slug: 'internshala',
    name: 'Internshala',
    editUrl: 'https://internshala.com/student/resume',
    urlPatterns: ['*://*.internshala.com/*'],
    tone: 'Beginner-friendly, clear, and impact-focused. Highlight what problem you solved, what you learned, and concrete results in plain language.',
    descriptionLimit: 1000,
    titleLimit: 80,
    summaryLimit: 200,
    fieldMapping: [
      { sourceField: 'title', platformLabel: 'Title', required: true, maxChars: 80 },
      { sourceField: 'startDate', platformLabel: 'Start month', required: true, maxChars: 20 },
      { sourceField: 'endDate', platformLabel: 'End month', required: false, maxChars: 20 },
      { sourceField: 'description', platformLabel: 'Description', required: true, maxChars: 1000 },
      { sourceField: 'liveUrl', platformLabel: 'Project link', required: false, maxChars: 200 },
      { sourceField: 'githubUrl', platformLabel: 'GitHub repository', required: false, maxChars: 200 },
    ],
  },
  {
    slug: 'superset',
    name: 'Superset',
    editUrl: 'https://app.joinsuperset.com/students/profile',
    urlPatterns: ['*://*.joinsuperset.com/*'],
    tone: 'Achievement-focused and concise with strong action verbs, campus-placement clarity, and quantifiable engineering impact.',
    descriptionLimit: 800,
    titleLimit: 90,
    summaryLimit: 200,
    fieldMapping: [
      { sourceField: 'title', platformLabel: 'Project Name', required: true, maxChars: 90 },
      { sourceField: 'role', platformLabel: 'Role / Position', required: true, maxChars: 60 },
      { sourceField: 'techStackText', platformLabel: 'Technologies Used', required: true, maxChars: 250 },
      { sourceField: 'startDate', platformLabel: 'Start Date', required: true, maxChars: 20 },
      { sourceField: 'endDate', platformLabel: 'End Date', required: false, maxChars: 20 },
      { sourceField: 'description', platformLabel: 'Project Description', required: true, maxChars: 800 },
      { sourceField: 'githubUrl', platformLabel: 'Source Code Link', required: false, maxChars: 200 },
    ],
  },
  {
    slug: 'cutshort',
    name: 'Cutshort',
    editUrl: 'https://cutshort.io/profile',
    urlPatterns: ['*://*.cutshort.io/*'],
    tone: 'Technical, crisp, and engineering-first. Lead with stack architecture, performance trade-offs, APIs, and production outcomes with zero fluff.',
    descriptionLimit: 600,
    titleLimit: 80,
    summaryLimit: 180,
    fieldMapping: [
      { sourceField: 'title', platformLabel: 'Project Name', required: true, maxChars: 80 },
      { sourceField: 'description', platformLabel: 'Short Summary / Impact', required: true, maxChars: 600 },
      { sourceField: 'techStackText', platformLabel: 'Tech Stack', required: true, maxChars: 220 },
      { sourceField: 'liveUrl', platformLabel: 'Live Demo URL', required: false, maxChars: 200 },
      { sourceField: 'githubUrl', platformLabel: 'GitHub Link', required: false, maxChars: 200 },
    ],
  },
  {
    slug: 'linkedin',
    name: 'LinkedIn',
    editUrl: 'https://www.linkedin.com/in/me/details/projects/',
    urlPatterns: ['*://*.linkedin.com/*'],
    tone: 'Professional storytelling that connects the user problem, your engineering approach, collaboration, and shipped outcome.',
    descriptionLimit: 2000,
    titleLimit: 255,
    summaryLimit: 300,
    fieldMapping: [
      { sourceField: 'title', platformLabel: 'Project name', required: true, maxChars: 255 },
      { sourceField: 'description', platformLabel: 'Description', required: true, maxChars: 2000 },
      { sourceField: 'techStackText', platformLabel: 'Skills', required: false, maxChars: 300 },
      { sourceField: 'startDate', platformLabel: 'Start date', required: false, maxChars: 20 },
      { sourceField: 'endDate', platformLabel: 'End date', required: false, maxChars: 20 },
      { sourceField: 'liveUrl', platformLabel: 'Project URL / Media', required: false, maxChars: 300 },
    ],
  },
];
