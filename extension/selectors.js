/**
 * ProjectSync Platform Selector Registry
 *
 * Edit this ONE file whenever a job platform updates its HTML structure or labels.
 * Each field accepts an array of fallback CSS selectors — ProjectSync uses the
 * first matching visible element on the page.
 *
 * listSelectors are used for:
 *   1. Title-only duplicate checks before autofilling
 *   2. Clicking "Edit" on an existing entry when you pick "Update existing"
 *   3. "Import existing projects from platform" (titles + descriptions)
 */

globalThis.PROJECTSYNC_SELECTORS = {
  naukri: {
    name: 'Naukri',
    hostPatterns: ['naukri.com'],
    submitSelectors: [
      'button#saveProjectDetails',
      'button[type="submit"]',
      'form button.btn-dark-ot',
    ],
    listSelectors: {
      cards: ['.project-details .card', '.widgetCont .project-item', '#lazyProject .prefill'],
      title: ['.project-title', '.title', 'strong', 'h3', 'h4'],
      description: ['.project-desc', '.desc', 'p'],
      link: ['a[href*="http"]'],
      editButton: ['.edit', 'button[aria-label*="edit" i]', 'span.edit'],
    },
    fields: {
      title: [
        'input#projectTitle',
        'input[name="projectTitle"]',
        'input[placeholder*="Project title" i]',
      ],
      role: [
        'input#role',
        'input[name="role"]',
        'input[placeholder*="Role" i]',
      ],
      description: [
        'textarea#projectDetails',
        'textarea[name="details"]',
        'textarea[placeholder*="Details of project" i]',
      ],
      techStackText: [
        'input#skillsUsed',
        'input[placeholder*="Skill" i]',
      ],
      liveUrl: [
        'input#projectSite',
        'input[name="projectSite"]',
        'input[placeholder*="URL" i]',
      ],
      startDate: [
        'input[name="startDate"]',
        'input[placeholder*="Worked from" i]',
      ],
      endDate: [
        'input[name="endDate"]',
        'input[placeholder*="Worked till" i]',
      ],
    },
  },

  internshala: {
    name: 'Internshala',
    hostPatterns: ['internshala.com'],
    submitSelectors: [
      'button#project_submit',
      'button[type="submit"]',
    ],
    listSelectors: {
      cards: ['#project_list .individual_project', '.resume_section_project .item'],
      title: ['.project_title', '.item_heading', 'h4', 'h3'],
      description: ['.project_description', '.item_body', 'p'],
      link: ['a.project_link', 'a[href*="http"]'],
      editButton: ['.edit_project', 'button[aria-label*="edit" i]', 'a.edit'],
    },
    fields: {
      title: [
        'input#project_title',
        'input[name="title"]',
        'input[placeholder*="Title" i]',
      ],
      description: [
        'textarea#project_description',
        'textarea[name="description"]',
        'textarea[placeholder*="Short description" i]',
      ],
      liveUrl: [
        'input#project_link',
        'input[name="link"]',
        'input[placeholder*="project link" i]',
      ],
      githubUrl: [
        'input[name="github_link"]',
        'input[placeholder*="github" i]',
      ],
      startDate: [
        'input#start_month',
        'input[name="start_month"]',
      ],
      endDate: [
        'input#end_month',
        'input[name="end_month"]',
      ],
    },
  },

  superset: {
    name: 'Superset',
    hostPatterns: ['joinsuperset.com'],
    submitSelectors: [
      'button[type="submit"]',
      'button[data-testid="save-project"]',
    ],
    listSelectors: {
      cards: ['[data-testid*="project-card"]', '.project-card', '.profile-project-item'],
      title: ['[data-testid*="project-title"]', '.project-title', 'h3', 'h4', 'strong'],
      description: ['[data-testid*="project-desc"]', '.project-description', 'p'],
      link: ['a[href*="http"]'],
      editButton: ['button[data-testid*="edit"]', 'button[aria-label*="edit" i]', '.edit-btn'],
    },
    fields: {
      title: [
        'input[name="title"]',
        'input[name="projectName"]',
        'input[placeholder*="Project name" i]',
      ],
      role: [
        'input[name="role"]',
        'input[placeholder*="Role" i]',
      ],
      techStackText: [
        'input[name="technologies"]',
        'input[name="skills"]',
        'input[placeholder*="Technolog" i]',
      ],
      description: [
        'textarea[name="description"]',
        'textarea[placeholder*="Description" i]',
      ],
      githubUrl: [
        'input[name="url"]',
        'input[name="githubUrl"]',
        'input[placeholder*="link" i]',
      ],
      startDate: ['input[name="startDate"]', 'input[type="month"]'],
      endDate: ['input[name="endDate"]'],
    },
  },

  cutshort: {
    name: 'Cutshort',
    hostPatterns: ['cutshort.io'],
    submitSelectors: ['button[type="submit"]'],
    listSelectors: {
      cards: ['.project-card', '.profile-project', '[data-testid*="project"]'],
      title: ['.project-name', 'h3', 'h4', 'strong'],
      description: ['.project-description', 'p'],
      link: ['a[href*="http"]'],
      editButton: ['button[aria-label*="edit" i]', 'button.edit', 'a.edit'],
    },
    fields: {
      title: [
        'input[name="name"]',
        'input[name="title"]',
        'input[placeholder*="Project name" i]',
      ],
      description: [
        'textarea[name="description"]',
        'textarea[placeholder*="summary" i]',
        'textarea',
      ],
      techStackText: [
        'input[name="skills"]',
        'input[placeholder*="Tech" i]',
      ],
      liveUrl: [
        'input[name="url"]',
        'input[name="liveUrl"]',
        'input[placeholder*="demo" i]',
      ],
      githubUrl: [
        'input[name="github"]',
        'input[placeholder*="github" i]',
      ],
    },
  },

  linkedin: {
    name: 'LinkedIn',
    hostPatterns: ['linkedin.com'],
    submitSelectors: [
      'button[data-view-name="profile-form-save"]',
      'div[role="dialog"] button.artdeco-button--primary',
    ],
    listSelectors: {
      cards: ['li.pvs-list__paged-list-item', 'li.artdeco-list__item'],
      title: ['.t-bold span[aria-hidden="true"]', '.t-bold', 'h3'],
      description: ['.pvs-list__outer-container .t-14 span[aria-hidden="true"]', '.inline-show-more-text'],
      link: ['a[href*="http"]:not([href*="linkedin.com/in/"])'],
      editButton: ['a[href*="/edit/forms/project/"]', 'button[aria-label*="Edit project" i]'],
    },
    fields: {
      title: [
        'input[id*="single-line-text-form-component-profileEditFormElement-PROJECT-title"]',
        'div[role="dialog"] input[type="text"]',
        'input[placeholder*="Project name" i]',
      ],
      description: [
        'textarea[id*="multiline-text-form-component-profileEditFormElement-PROJECT-description"]',
        'div[role="dialog"] textarea',
      ],
      liveUrl: [
        'input[id*="PROJECT-url"]',
        'input[placeholder*="url" i]',
      ],
      techStackText: [
        'input[placeholder*="Skill" i]',
      ],
      startDate: ['input[name="startDate"]'],
      endDate: ['input[name="endDate"]'],
    },
  },
};
