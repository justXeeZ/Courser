export const ROADMAP_COLORS = {
  chapterFill: '#fde68a',
  lessonFill: '#fad2c6',
  supplementFill: '#ccfbf1',
  nodeStroke: '#000000',
  nodeText: '#000000',
  edgeBlue: '#7c3aed',
  statusDoneFill: '#cbcbcb',
  statusLearningFill: '#dad1fd',
  statusSkippedFill: '#64748b',
  statusSkippedText: '#ffffff',
  statusDoneBadgeFill: '#15803d',
  statusLearningBadgeFill: '#7c3aed',
  statusDefaultBadgeFill: '#0f172b',
  badgeInk: '#ffffff',
} as const;

export const DARK_ROADMAP_SVG_COLORS = {
  chapterFill: '#f5cf6b',
  lessonFill: '#f2a891',
  supplementFill: '#99f6e4',
  nodeStroke: '#cbd5e1',
  edgeBlue: '#a78bfa',
  surfaceBg: '#121926',
} as const;

export const RESOURCE_BADGE_STYLES = {
  slides: {
    label: 'Slides',
    className: 'bg-amber-300 text-slate-950 dark:bg-amber-400/25 dark:text-amber-200',
  },
  video: {
    label: 'Video',
    className: 'bg-rose-300 text-slate-950 dark:bg-rose-400/25 dark:text-rose-200',
  },
  audio: {
    label: 'Audio',
    className: 'bg-purple-300 text-slate-950 dark:bg-purple-400/25 dark:text-purple-200',
  },
  playlist: {
    label: 'Playlist',
    className: 'bg-red-600 text-white dark:bg-red-600 dark:text-white',
  },
  lab: {
    label: 'Lab',
    className: 'bg-emerald-400 text-slate-950 dark:bg-emerald-400/25 dark:text-emerald-200',
  },
  document: {
    label: 'Document',
    className: 'bg-sky-200 text-slate-950 dark:bg-sky-400/20 dark:text-sky-200',
  },
  textbook: {
    label: 'Textbook',
    className: 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950',
  },
  course: {
    label: 'Course',
    className: 'bg-orange-500 text-slate-950 dark:bg-orange-500 dark:text-slate-950',
  },
  official: {
    label: 'Official',
    className: 'bg-blue-600 text-white dark:bg-blue-600 dark:text-white',
  },
  exam: {
    label: 'Exam',
    className: 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950',
  },
  assignment: {
    label: 'Assignment',
    className: 'bg-indigo-600 text-white dark:bg-indigo-500 dark:text-white',
  },
} as const;
