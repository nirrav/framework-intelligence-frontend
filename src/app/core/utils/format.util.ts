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
