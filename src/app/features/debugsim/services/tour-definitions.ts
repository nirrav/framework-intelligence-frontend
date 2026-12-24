import { WorkspaceTab } from '../models/debugsim.models';

export interface TourStep {
  id: string;
  scope: 'DASHBOARD' | 'WORKSPACE';
  selector: string;
  title: string;
  description: string;
  workspaceTab?: WorkspaceTab;
}

export interface HelpTopic {
  id: HelpTopicId;
  title: string;
  summary: string;
  bullets: string[];
}

export type HelpTopicId =
  | 'hypothesis'
  | 'evidence'
  | 'stackTrace'
  | 'logSeverity'
  | 'rootCause'
  | 'scoring';

export const DASHBOARD_TOUR_STEPS: readonly TourStep[] = [
  {
    id: 'app-branding',
    scope: 'DASHBOARD',
    selector: '[data-tour="app-branding"]',
    title: 'Welcome to DebugSim',
    description:
      'Think. Investigate. Debug. Resolve. Click the DebugSim logo anytime to return to your dashboard.',
  },
  {
    id: 'technology-selection',
    scope: 'DASHBOARD',
    selector: '[data-tour="technology-selection"]',
    title: 'Choose a Technology Track',
    description:
      'Browse real-world incident tracks across JSP, Core Java, Spring Boot, Angular, and any custom trainer tracks.',
  },
  {
    id: 'start-investigating',
    scope: 'DASHBOARD',
    selector: '[data-tour="start-investigating"]',
    title: 'Start Investigating',
    description:
      'Jump straight into technology selection to pick an incident briefing suited to your experience level.',
  },
  {
    id: 'continue-learning',
    scope: 'DASHBOARD',
    selector: '[data-tour="continue-learning"]',
    title: 'Resume Your Latest Case',
    description:
      'Your active investigation is saved automatically on the server so you can pick up right where you left off.',
  },
  {
    id: 'learning-progress',
    scope: 'DASHBOARD',
    selector: '[data-tour="learning-progress"]',
    title: 'Track Your Progress',
    description:
      'Monitor how many incidents you have resolved and your average diagnostic score out of 100.',
  },
  {
    id: 'help-menu',
    scope: 'DASHBOARD',
    selector: '[data-tour="help-menu"]',
    title: 'Tours & Trainer Access',
    description:
      'Replay the dashboard or workspace tours anytime. Trainers can also open Content Manager from this menu.',
  },
];

export const WORKSPACE_TOUR_STEPS: readonly TourStep[] = [
  {
    id: 'incident-overview',
    scope: 'WORKSPACE',
    selector: '[data-tour="incident-overview"]',
    title: 'Incident Overview & Guided Mode',
    description:
      'Check the severity, toggle between Guided Mode (6-step strip) and Expert Mode, and track your active case.',
  },
  {
    id: 'code-tab',
    scope: 'WORKSPACE',
    selector: '[data-tour="code-tab"]',
    title: 'Inspect Source Code',
    description:
      'Read source files in the offline Monaco editor with highlighted suspect lines and test fixes in the What-If Sandbox.',
    workspaceTab: 'CODE',
  },
  {
    id: 'logs-tab',
    scope: 'WORKSPACE',
    selector: '[data-tour="logs-tab"]',
    title: 'Analyze Runtime Logs',
    description:
      'Filter by severity, highlight search terms, expand stack traces, and ask the Mentor to explain errors.',
    workspaceTab: 'LOGS',
  },
  {
    id: 'evidence-tab',
    scope: 'WORKSPACE',
    selector: '[data-tour="evidence-tab"]',
    title: 'Collect Diagnostic Evidence',
    description:
      'Review discovered clues, inspect the incident timeline, and run diagnostics to unlock hidden evidence.',
    workspaceTab: 'EVIDENCE',
  },
  {
    id: 'findings-tab',
    scope: 'WORKSPACE',
    selector: '[data-tour="findings-tab"]',
    title: 'Record Your Hypotheses',
    description:
      'Evaluate potential causes, pick what to investigate first, tag verified observations, and review your activity log.',
    workspaceTab: 'FINDINGS',
  },
  {
    id: 'ai-mentor',
    scope: 'WORKSPACE',
    selector: '[data-tour="ai-mentor"]',
    title: 'Investigation Mentor',
    description:
      'Open the advisory slide-over mentor for structured hints, error explanations, and follow-up guidance (offline safe).',
  },
  {
    id: 'investigation-progress',
    scope: 'WORKSPACE',
    selector: '[data-tour="investigation-progress"]',
    title: 'Live Timer & Counters',
    description:
      'Your elapsed time, unlocked clues, and recorded hypotheses update automatically as you investigate.',
  },
  {
    id: 'submit-resolution',
    scope: 'WORKSPACE',
    selector: '[data-tour="submit-resolution"]',
    title: 'Submit Your Root-Cause Report',
    description:
      'Once you have enough evidence, submit your root cause, supporting clues, fix, and summary for a full 100-mark evaluation.',
  },
];

export const HELP_TOPICS: Record<HelpTopicId, HelpTopic> = {
  hypothesis: {
    id: 'hypothesis',
    title: 'Forming Good Hypotheses',
    summary:
      'A strong hypothesis is a testable explanation grounded in code, logs, or observed symptoms — not a guess.',
    bullets: [
      'Select only causes that align with what you have actually seen.',
      'Choose one priority hypothesis to test first — high-signal clues come from validating early.',
      'Re-evaluate after unlocking hidden evidence to confirm or eliminate theories.',
    ],
  },
  evidence: {
    id: 'evidence',
    title: 'Evidence & Hidden Clues',
    summary:
      'Some diagnostic clues are locked until you run the corresponding check or trace, just like a real production incident.',
    bullets: [
      'Discovered evidence is already available to inspect on the right.',
      'Locked clues show only the diagnostic action label until unlocked.',
      'Unlocking evidence immediately re-evaluates your saved hypotheses.',
    ],
  },
  stackTrace: {
    id: 'stackTrace',
    title: 'Reading Stack Traces',
    summary:
      'Read stack traces from the root exception ("Caused by:") upward, focusing on application frames instead of framework internals.',
    bullets: [
      'Look for the deepest "Caused by" line first.',
      'Match class/method names and line numbers back to the Code Explorer.',
      'Use "Explain stack trace" to ask the Mentor for a structured walkthrough.',
    ],
  },
  logSeverity: {
    id: 'logSeverity',
    title: 'Log Severity Levels',
    summary: 'Severity levels help separate background noise from incident triggers.',
    bullets: [
      'ERROR: Failures preventing a request or operation from completing.',
      'WARN: Degraded states, retries, or anomalies that often precede an error.',
      'INFO / DEBUG: Normal lifecycle checkpoints and fine-grained trace details.',
    ],
  },
  rootCause: {
    id: 'rootCause',
    title: 'Symptom vs. Root Cause',
    summary:
      'A symptom is what users or monitors see (e.g., HTTP 500 or timeout). The root cause is the underlying defect that triggered it.',
    bullets: [
      'Ask "why did that happen?" until you reach the code, config, or data defect.',
      'Back your choice with unlocked evidence rather than assumptions.',
      'Ensure your proposed fix addresses the defect, not just the symptom.',
    ],
  },
  scoring: {
    id: 'scoring',
    title: 'How Scoring Works (100 Marks)',
    summary: 'All scoring happens securely on the server after you submit your final report.',
    bullets: [
      'Covers Root Cause, Hypotheses, Evidence, Edge Cases, Resolution, Methodology, and Written Summary.',
      'Higher-level hints carry small configurable score deductions.',
      'Anti-guessing checks discourage selecting every option indiscriminately.',
    ],
  },
};
