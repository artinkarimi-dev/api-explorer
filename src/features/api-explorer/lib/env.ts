import type { Environment, EnvVariable } from "../types";

const VAR_PATTERN = /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;

export function getActiveVariables(
  environments: Environment[],
  activeEnvironmentId: string | null
): EnvVariable[] {
  const env = environments.find((e) => e.id === activeEnvironmentId);
  if (!env) return [];
  return env.variables.filter((v) => v.enabled && v.key.trim());
}

export function buildVariableMap(variables: EnvVariable[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const v of variables) {
    map[v.key] = v.value;
  }
  return map;
}

export function substituteVariables(
  input: string,
  variables: Record<string, string>
): string {
  return input.replace(VAR_PATTERN, (_, key: string) => {
    if (Object.prototype.hasOwnProperty.call(variables, key)) {
      return variables[key];
    }
    return `{{${key}}}`;
  });
}

export function findUnresolvedVariables(
  input: string,
  variables: Record<string, string>
): string[] {
  const missing: string[] = [];
  for (const match of input.matchAll(VAR_PATTERN)) {
    const key = match[1];
    if (!Object.prototype.hasOwnProperty.call(variables, key)) {
      missing.push(key);
    }
  }
  return [...new Set(missing)];
}
