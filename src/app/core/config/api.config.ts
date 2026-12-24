export const API_CONFIG = {
  baseUrl: '/api/v1',
  endpoints: {
    auth: {
      csrf: '/api/v1/auth/csrf',
      login: '/api/v1/auth/login',
      logout: '/api/v1/auth/logout',
      me: '/api/v1/auth/me',
      session: '/api/v1/auth/session',
    },
    investigations: '/api/v1/investigations',
    developer: {
      base: '/api/v1/developer',
      dashboard: '/api/v1/developer/dashboard',
      mentorAsk: '/api/v1/developer/mentor/ask',
      conversations: '/api/v1/developer/conversations',
      incidents: '/api/v1/developer/incidents',
      incidentsSearch: '/api/v1/developer/incidents/search',
    },
    trainerIncidents: {
      base: '/api/v1/trainer/incidents',
      validate: '/api/v1/trainer/incidents/validate',
      upload: '/api/v1/trainer/incidents/upload',
      importConfiguration: '/api/v1/trainer/incidents/import-configuration',
      uploads: '/api/v1/trainer/incidents/uploads',
    },
  },
  defaultInferenceLimits: {
    maxIterations: 50,
    maxDerivedFacts: 500,
  },
} as const;
