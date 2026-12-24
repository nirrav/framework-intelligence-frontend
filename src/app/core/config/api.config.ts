export const API_CONFIG = {
  baseUrl: '/api/v1',
  endpoints: {
    auth: {
      csrf: '/api/v1/auth/csrf',
      login: '/api/v1/auth/login',
      logout: '/api/v1/auth/logout',
      me: '/api/v1/auth/me',
      session: '/api/v1/auth/session',
      changePassword: '/api/v1/auth/change-password',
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
      uploads: '/api/v1/trainer/incidents/uploads',
    },
    trainerUsers: {
      base: '/api/v1/trainer/users',
      bulk: '/api/v1/trainer/users/bulk',
      bulkValidate: '/api/v1/trainer/users/bulk/validate',
    },
    learner: {
      base: '/api/v1/learner',
      incidents: '/api/v1/learner/incidents',
      incidentsSearch: '/api/v1/learner/incidents/search',
      mentorAsk: '/api/v1/learner/mentor/ask',
      conversations: '/api/v1/learner/conversations',
    },
  },
  defaultInferenceLimits: {
    maxIterations: 50,
    maxDerivedFacts: 500,
  },
} as const;
