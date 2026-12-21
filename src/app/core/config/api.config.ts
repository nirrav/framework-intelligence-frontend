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
    knowledgeBases: '/api/v1/knowledge-bases',
    knowledgeBatches: '/api/v1/knowledge-batches',
    knowledgeBatchesImport: '/api/v1/knowledge-batches/import',
    validateKnowledgeBase: '/api/v1/knowledge-bases/validate',
    investigations: '/api/v1/investigations',
  },
  sampleKnowledgeBasePath: '/samples/framework-config-kb.yaml',
  defaultInferenceLimits: {
    maxIterations: 50,
    maxDerivedFacts: 500,
  },
} as const;
