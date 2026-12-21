import {
  KnowledgeBaseDefinition,
  KnowledgeValidationIssueDetail,
  RelationshipTypeValue,
  RuleOperatorValue,
  SuggestedFactField,
} from '../models/api.models';

export function getOperatorCode(operator: RuleOperatorValue | null | undefined): string {
  if (!operator) {
    return 'UNKNOWN';
  }
  return typeof operator === 'string' ? operator : operator.code;
}

export function getRelationshipTypeValue(
  relationshipType: RelationshipTypeValue | null | undefined,
): string {
  if (!relationshipType) {
    return 'UNKNOWN';
  }
  return typeof relationshipType === 'string' ? relationshipType : relationshipType.value;
}

export function formatFactValue(value: unknown): string {
  if (value === null || value === undefined) {
    return 'null';
  }
  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }
  if (typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number') {
    return String(value);
  }
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) {
    return '—';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatRelativeTime(value: string | null | undefined): string {
  if (!value) {
    return '—';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.round(diffMs / 60000);
  if (Math.abs(diffMins) < 1) {
    return 'Just now';
  }
  if (Math.abs(diffMins) < 60) {
    return `${diffMins}m ago`;
  }
  const diffHours = Math.round(diffMins / 60);
  if (Math.abs(diffHours) < 24) {
    return `${diffHours}h ago`;
  }
  const diffDays = Math.round(diffHours / 24);
  if (Math.abs(diffDays) < 30) {
    return `${diffDays}d ago`;
  }
  return formatDateTime(value);
}

/**
 * Converts a dotted fact identifier (e.g. `uiProperty.propertyCd` or `lookupData.hasValues`)
 * into a human-friendly label without hardcoding domain-specific names.
 */
export function humanizeIdentifier(raw: string): string {
  const spaced = raw
    .replaceAll('.', ' — ')
    .replaceAll('_', ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .trim();
  return spaced
    .split(/\s+/)
    .map((word) => (word.length > 0 ? word[0].toUpperCase() + word.slice(1) : word))
    .join(' ');
}

export function humanizeEnum(raw: string | null | undefined): string {
  if (!raw) {
    return '—';
  }
  return raw
    .toLowerCase()
    .split('_')
    .map((part) => (part.length > 0 ? part[0].toUpperCase() + part.slice(1) : part))
    .join(' ');
}

/**
 * Dynamically extracts input fact fields referenced by rules in any KnowledgeBaseDefinition.
 * Derived facts produced by rules in the same KB are excluded from the suggested user inputs
 * so employees are only prompted for observable facts.
 */
export function extractSuggestedFactFields(kb: KnowledgeBaseDefinition | null): SuggestedFactField[] {
  if (!kb || !kb.rules?.length) {
    return [];
  }

  const derivedFactNames = new Set<string>();
  for (const rule of kb.rules) {
    if (rule.conclusion?.derivedFactName) {
      derivedFactNames.add(rule.conclusion.derivedFactName);
    } else if (rule.conclusion?.code) {
      derivedFactNames.add(rule.conclusion.code);
    }
  }

  const fieldMap = new Map<
    string,
    {
      hasBoolean: boolean;
      hasNumber: boolean;
      hasString: boolean;
      suggestedValues: Set<unknown>;
      usedByRules: Map<string, string>;
      descriptions: string[];
    }
  >();

  for (const rule of kb.rules) {
    if (!rule.enabled) {
      continue;
    }
    const ruleLabel = rule.name || rule.id;
    for (const condition of rule.conditions ?? []) {
      if (derivedFactNames.has(condition.field)) {
        continue;
      }
      let entry = fieldMap.get(condition.field);
      if (!entry) {
        entry = {
          hasBoolean: false,
          hasNumber: false,
          hasString: false,
          suggestedValues: new Set<unknown>(),
          usedByRules: new Map<string, string>(),
          descriptions: [],
        };
        fieldMap.set(condition.field, entry);
      }
      entry.usedByRules.set(rule.id, ruleLabel);
      if (condition.description) {
        entry.descriptions.push(condition.description);
      }
      const val = condition.expectedValue;
      if (typeof val === 'boolean') {
        entry.hasBoolean = true;
        entry.suggestedValues.add(true);
        entry.suggestedValues.add(false);
      } else if (typeof val === 'number') {
        entry.hasNumber = true;
        entry.suggestedValues.add(val);
      } else if (typeof val === 'string' && val.length > 0) {
        entry.hasString = true;
        entry.suggestedValues.add(val);
      }
    }
  }

  return Array.from(fieldMap.entries()).map(([name, info]) => {
    let inferredType: SuggestedFactField['inferredType'] = 'any';
    if (info.hasBoolean && !info.hasString && !info.hasNumber) {
      inferredType = 'boolean';
    } else if (info.hasNumber && !info.hasString && !info.hasBoolean) {
      inferredType = 'number';
    } else if (info.hasString && !info.hasBoolean) {
      inferredType = 'string';
    }

    const usedByRules = Array.from(info.usedByRules.entries()).map(([id, ruleName]) => ({
      id,
      name: ruleName,
    }));

    return {
      name,
      label: humanizeIdentifier(name),
      inferredType,
      suggestedValues: Array.from(info.suggestedValues),
      usedByRules,
      description:
        info.descriptions[0] ??
        `Referenced by ${usedByRules.length} active diagnostic ${usedByRules.length === 1 ? 'rule' : 'rules'}.`,
    };
  });
}

export function extractIssueDetails(details: unknown[] | undefined): KnowledgeValidationIssueDetail[] {
  if (!Array.isArray(details)) {
    return [];
  }
  return details.map((item) => {
    if (item && typeof item === 'object') {
      const obj = item as Record<string, unknown>;
      return {
        code: typeof obj['code'] === 'string' ? obj['code'] : undefined,
        severity: typeof obj['severity'] === 'string' ? obj['severity'] : undefined,
        targetType: typeof obj['targetType'] === 'string' ? obj['targetType'] : undefined,
        targetId: typeof obj['targetId'] === 'string' ? obj['targetId'] : null,
        field: typeof obj['field'] === 'string' ? obj['field'] : undefined,
        fieldPath: typeof obj['fieldPath'] === 'string' ? obj['fieldPath'] : undefined,
        line: typeof obj['line'] === 'number' ? obj['line'] : null,
        column: typeof obj['column'] === 'number' ? obj['column'] : null,
        message: typeof obj['message'] === 'string' ? obj['message'] : JSON.stringify(item),
      };
    }
    return { message: String(item) };
  });
}

/**
 * Computes a plain-language conclusion explanation using backend message, rule explanation,
 * and observed facts where available, keeping the original conclusion code available separately.
 */
export function buildFriendlyConclusionText(
  conclusionMessage: string | null | undefined,
  conclusionCode: string,
  supportingFacts: { factName: string; value?: unknown }[] = [],
): string {
  const factLookup = new Map(supportingFacts.map((f) => [f.factName, f.value]));
  const propertyVal = factLookup.get('uiProperty.propertyValue');
  const quotedPropVal =
    typeof propertyVal === 'string' && propertyVal.trim().length > 0 ? `"${propertyVal}"` : null;

  if (conclusionCode === 'MISSING_LABEL_DEFINITION' && quotedPropVal) {
    return `The UI property references a label named ${quotedPropVal}, but the required label definition could not be found.`;
  }
  if (conclusionCode === 'MISSING_LOOKUP_DEFINITION' && quotedPropVal) {
    return `The UI property references a lookup named ${quotedPropVal}, but the required lookup definition could not be found.`;
  }
  if (conclusionCode === 'MISSING_LOOKUP_VALUES_FOR_SCOPE') {
    const company = factLookup.get('lookupData.companyCd');
    const version = factLookup.get('lookupData.versionId');
    if (company && version !== undefined && version !== null) {
      return `A lookup definition was found, but no lookup values exist for company "${company}" and version "${version}".`;
    }
  }
  if (conclusionMessage && conclusionMessage.trim().length > 0) {
    return conclusionMessage;
  }
  return humanizeEnum(conclusionCode);
}

export function formatFileSize(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || Number.isNaN(bytes) || bytes < 0) {
    return '—';
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  }
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function formatDuration(
  startedAt: string | null | undefined,
  completedAt: string | null | undefined,
): string {
  if (!startedAt || !completedAt) {
    return '—';
  }
  const start = new Date(startedAt).getTime();
  const end = new Date(completedAt).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) {
    return '—';
  }
  const diffMs = end - start;
  if (diffMs < 1000) {
    return `${diffMs} ms`;
  }
  const seconds = diffMs / 1000;
  if (seconds < 60) {
    return `${seconds.toFixed(1)} s`;
  }
  const mins = Math.floor(seconds / 60);
  const remSec = Math.round(seconds % 60);
  return `${mins}m ${remSec}s`;
}

export function describeApiError(error: unknown, fallback = 'An unexpected error occurred.'): string {
  if (error && typeof error === 'object' && 'status' in error && 'code' in error) {
    const apiErr = error as { status: number; code: string; message?: string };
    if (apiErr.status === 0 || apiErr.code === 'BACKEND_UNREACHABLE') {
      return 'Unable to reach the backend server. Ensure the Spring Boot service is running and try again.';
    }
    if (apiErr.status === 401 || apiErr.code === 'UNAUTHENTICATED') {
      return 'Your session has expired or you are not signed in. Please sign in again.';
    }
    if (apiErr.status === 403 || apiErr.code === 'ACCESS_DENIED') {
      return 'You do not have permission to perform this action.';
    }
    if (apiErr.status === 409) {
      return apiErr.message || 'This action conflicts with the current state of the batch or knowledge base.';
    }
    if (apiErr.message && apiErr.message.trim().length > 0) {
      return apiErr.message;
    }
  }
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return fallback;
}

export function isXmlFile(file: File): boolean {
  const lower = file.name.toLowerCase();
  if (!lower.endsWith('.xml')) {
    return false;
  }
  if (
    file.type &&
    file.type !== 'text/xml' &&
    file.type !== 'application/xml' &&
    file.type !== 'application/xhtml+xml'
  ) {
    return false;
  }
  return true;
}
