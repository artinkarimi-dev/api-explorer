import type { Collection, HttpMethod, KeyValueRow, SavedRequest } from "../types";
import {
  createDefaultBody,
  createDefaultDraft,
  createEmptyKeyValueRow,
} from "../types";

const METHODS: HttpMethod[] = [
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
  "OPTIONS",
];

export type SpecKind = "openapi" | "swagger" | "asyncapi";

export interface ApiSpecDoc {
  kind: SpecKind;
  version: string;
  raw: Record<string, unknown>;
}

interface OpenApiDoc {
  openapi?: string;
  swagger?: string;
  info?: { title?: string; description?: string };
  host?: string;
  basePath?: string;
  schemes?: string[];
  servers?: Array<{ url?: string; description?: string }>;
  paths?: Record<string, PathItem>;
}

interface PathItem extends Record<string, unknown> {
  parameters?: SpecParameter[];
}

interface SpecOperation {
  operationId?: string;
  summary?: string;
  description?: string;
  tags?: string[];
  parameters?: SpecParameter[];
  consumes?: string[];
  requestBody?: {
    content?: Record<
      string,
      { schema?: unknown; example?: unknown; examples?: Record<string, { value?: unknown }> }
    >;
  };
  responses?: Record<string, unknown>;
  security?: unknown[];
}

interface SpecParameter {
  name: string;
  in: "path" | "query" | "header" | "cookie" | "body" | "formData";
  required?: boolean;
  description?: string;
  example?: unknown;
  default?: unknown;
  type?: string;
  schema?: Record<string, unknown>;
}

export interface OpenApiImportResult {
  collection: Collection;
  requests: SavedRequest[];
  endpointCount: number;
  warnings: string[];
  kind: SpecKind;
}

function isHttpMethod(value: string): value is HttpMethod {
  return METHODS.includes(value.toUpperCase() as HttpMethod);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function decodeJsonPointerSegment(segment: string): string {
  return segment.replace(/~1/g, "/").replace(/~0/g, "~");
}

function resolveRef(
  root: Record<string, unknown>,
  ref: string,
  seen = new Set<string>()
): unknown {
  if (!ref.startsWith("#/")) {
    throw new Error(`Only local $ref values are supported (got “${ref}”)`);
  }
  if (seen.has(ref)) {
    throw new Error(`Circular $ref detected: ${ref}`);
  }
  seen.add(ref);

  let current: unknown = root;
  for (const segment of ref.slice(2).split("/").map(decodeJsonPointerSegment)) {
    if (!isRecord(current) || !(segment in current)) {
      throw new Error(`Unresolved $ref: ${ref}`);
    }
    current = current[segment];
  }

  if (isRecord(current) && typeof current.$ref === "string") {
    return resolveRef(root, current.$ref, seen);
  }

  return current;
}

function dereference(
  root: Record<string, unknown>,
  value: unknown,
  depth = 0
): unknown {
  if (depth > 40 || value == null) return value;

  if (Array.isArray(value)) {
    return value.map((item) => dereference(root, item, depth + 1));
  }

  if (!isRecord(value)) return value;

  if (typeof value.$ref === "string") {
    return dereference(root, resolveRef(root, value.$ref), depth + 1);
  }

  const result: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value)) {
    result[key] = dereference(root, child, depth + 1);
  }
  return result;
}

function mergeTraitObjects(
  root: Record<string, unknown>,
  base: Record<string, unknown>,
  traits: unknown
): Record<string, unknown> {
  if (!Array.isArray(traits)) return base;

  let merged = { ...base };
  for (const trait of traits) {
    const resolved = dereference(root, trait);
    if (!isRecord(resolved)) continue;
    merged = {
      ...merged,
      ...resolved,
      bindings: isRecord(merged.bindings) || isRecord(resolved.bindings)
        ? {
            ...(isRecord(merged.bindings) ? merged.bindings : {}),
            ...(isRecord(resolved.bindings) ? resolved.bindings : {}),
          }
        : merged.bindings ?? resolved.bindings,
      headers:
        resolved.headers != null
          ? dereference(root, resolved.headers)
          : merged.headers,
    };
  }
  return merged;
}

function exampleFromSchema(
  schema: unknown,
  depth = 0
): unknown {
  if (depth > 12 || schema == null) return null;
  if (!isRecord(schema)) return null;

  if (schema.example !== undefined) return schema.example;
  if (schema.default !== undefined) return schema.default;

  if (Array.isArray(schema.enum) && schema.enum.length > 0) {
    return schema.enum[0];
  }

  if (Array.isArray(schema.oneOf) && schema.oneOf[0] != null) {
    return exampleFromSchema(schema.oneOf[0], depth + 1);
  }
  if (Array.isArray(schema.anyOf) && schema.anyOf[0] != null) {
    return exampleFromSchema(schema.anyOf[0], depth + 1);
  }
  if (Array.isArray(schema.allOf)) {
    const objectExample: Record<string, unknown> = {};
    let scalar: unknown = null;
    for (const part of schema.allOf) {
      const partExample = exampleFromSchema(part, depth + 1);
      if (isRecord(partExample)) {
        Object.assign(objectExample, partExample);
      } else if (partExample != null) {
        scalar = partExample;
      }
    }
    if (Object.keys(objectExample).length > 0) return objectExample;
    return scalar;
  }

  const type = Array.isArray(schema.type) ? schema.type[0] : schema.type;

  if (type === "object" || schema.properties) {
    const properties = isRecord(schema.properties) ? schema.properties : {};
    const obj: Record<string, unknown> = {};
    for (const [key, propSchema] of Object.entries(properties)) {
      const value = exampleFromSchema(propSchema, depth + 1);
      obj[key] = value ?? "";
    }
    return obj;
  }

  if (type === "array" || schema.items) {
    const itemExample = exampleFromSchema(schema.items, depth + 1);
    return [itemExample ?? null];
  }

  if (type === "integer" || type === "number") {
    if (typeof schema.minimum === "number") return schema.minimum;
    return type === "integer" ? 0 : 0.0;
  }

  if (type === "boolean") return false;

  if (type === "string" || schema.format) {
    if (schema.format === "date-time") return "2024-01-01T00:00:00Z";
    if (schema.format === "date") return "2024-01-01";
    if (schema.format === "uuid") return "00000000-0000-0000-0000-000000000000";
    if (schema.format === "email") return "user@example.com";
    if (schema.format === "uri" || schema.format === "url") {
      return "https://example.com";
    }
    return "string";
  }

  return null;
}

function stringifyExample(value: unknown): string {
  if (value == null) return "{\n  \n}";
  if (typeof value === "string") {
    try {
      return JSON.stringify(JSON.parse(value), null, 2);
    } catch {
      return value;
    }
  }
  return JSON.stringify(value, null, 2);
}

async function parseSpecText(text: string): Promise<unknown> {
  const trimmed = text.replace(/^\uFEFF/, "").trim();
  if (!trimmed) throw new Error("Specification is empty");

  const looksLikeJson =
    trimmed.startsWith("{") || trimmed.startsWith("[");

  if (looksLikeJson) {
    try {
      return JSON.parse(trimmed) as unknown;
    } catch (jsonError) {
      try {
        const yaml = await import("yaml");
        return yaml.parse(trimmed) as unknown;
      } catch {
        throw new Error(
          jsonError instanceof Error
            ? `Invalid JSON: ${jsonError.message}`
            : "Failed to parse specification as JSON"
        );
      }
    }
  }

  try {
    const yaml = await import("yaml");
    return yaml.parse(trimmed) as unknown;
  } catch (yamlError) {
    try {
      return JSON.parse(trimmed) as unknown;
    } catch {
      throw new Error(
        yamlError instanceof Error
          ? `Invalid YAML: ${yamlError.message}`
          : "Failed to parse specification as YAML or JSON"
      );
    }
  }
}

function detectSpecKind(doc: Record<string, unknown>): ApiSpecDoc {
  if (typeof doc.asyncapi === "string") {
    const major = doc.asyncapi.split(".")[0];
    if (major !== "2" && major !== "3") {
      throw new Error(
        `Unsupported AsyncAPI version “${doc.asyncapi}”. Use AsyncAPI 2.x or 3.x.`
      );
    }
    return { kind: "asyncapi", version: doc.asyncapi, raw: doc };
  }

  if (typeof doc.openapi === "string") {
    const major = doc.openapi.split(".")[0];
    if (major !== "3") {
      throw new Error(
        `Unsupported OpenAPI version “${doc.openapi}”. Use OpenAPI 3.x.`
      );
    }
    if (!isRecord(doc.paths)) {
      throw new Error("OpenAPI specification has no paths");
    }
    return { kind: "openapi", version: doc.openapi, raw: doc };
  }

  if (typeof doc.swagger === "string") {
    const major = doc.swagger.split(".")[0];
    if (major !== "2") {
      throw new Error(
        `Unsupported Swagger version “${doc.swagger}”. Use Swagger 2.0.`
      );
    }
    if (!isRecord(doc.paths)) {
      throw new Error("Swagger specification has no paths");
    }
    return { kind: "swagger", version: doc.swagger, raw: doc };
  }

  throw new Error(
    "Unsupported specification. Use OpenAPI 3.x, Swagger 2.0, or AsyncAPI 2.x/3.x."
  );
}

function parameterExample(parameter: SpecParameter): string {
  const raw =
    parameter.example ??
    parameter.default ??
    parameter.schema?.example ??
    parameter.schema?.default ??
    (parameter.schema ? exampleFromSchema(parameter.schema) : null) ??
    (parameter.type ? exampleFromSchema({ type: parameter.type }) : null);
  return raw != null ? String(raw) : "";
}

function mergeParameters(
  pathItem: PathItem,
  operation: SpecOperation
): SpecParameter[] {
  const pathParams = Array.isArray(pathItem.parameters)
    ? pathItem.parameters
    : [];
  const opParams = Array.isArray(operation.parameters)
    ? operation.parameters
    : [];
  const byKey = new Map<string, SpecParameter>();

  for (const parameter of [...pathParams, ...opParams]) {
    if (!parameter?.name || !parameter?.in) continue;
    byKey.set(`${parameter.in}:${parameter.name}`, parameter);
  }

  return [...byKey.values()];
}

function resolvePathPrefix(doc: OpenApiDoc): string {
  const basePath = doc.basePath?.trim();
  if (!basePath || basePath === "/") return "";
  return basePath.endsWith("/") ? basePath.slice(0, -1) : basePath;
}

function resolveOpenApiServerHint(doc: OpenApiDoc): string | null {
  const serverUrl = doc.servers?.find((s) => s.url?.trim())?.url?.trim();
  if (serverUrl) return serverUrl;

  if (doc.host?.trim()) {
    const scheme = doc.schemes?.find(Boolean) || "https";
    const basePath = resolvePathPrefix(doc);
    return `${scheme}://${doc.host.trim()}${basePath}`;
  }

  return null;
}

function buildJsonBodyFromSwaggerParams(
  root: Record<string, unknown>,
  parameters: SpecParameter[]
): string | null {
  const bodyParam = parameters.find((p) => p.in === "body");
  if (bodyParam) {
    const schema = bodyParam.schema
      ? dereference(root, bodyParam.schema)
      : null;
    const example =
      bodyParam.example ??
      (isRecord(schema) ? schema.example : undefined) ??
      (isRecord(schema) ? schema.default : undefined) ??
      exampleFromSchema(schema);
    if (example != null) {
      return stringifyExample(example);
    }
    return "{\n  \n}";
  }

  const formParams = parameters.filter((p) => p.in === "formData");
  if (formParams.length === 0) return null;

  const obj: Record<string, unknown> = {};
  for (const parameter of formParams) {
    obj[parameter.name] = parameterExample(parameter);
  }
  return JSON.stringify(obj, null, 2);
}

function buildJsonBodyFromOpenApi(
  root: Record<string, unknown>,
  operation: SpecOperation
): string | null {
  const content = operation.requestBody?.content;
  if (!content) return null;

  const jsonContent =
    content["application/json"] ??
    content["application/*+json"] ??
    Object.entries(content).find(([type]) =>
      type.toLowerCase().includes("json")
    )?.[1];

  if (!jsonContent) return null;

  const namedExample = jsonContent.examples
    ? Object.values(jsonContent.examples).find((item) => item?.value != null)
        ?.value
    : undefined;

  const schema = jsonContent.schema
    ? dereference(root, jsonContent.schema)
    : null;

  const example =
    jsonContent.example ??
    namedExample ??
    (isRecord(schema) ? schema.example : undefined) ??
    exampleFromSchema(schema);

  if (example != null) {
    return stringifyExample(example);
  }
  return "{\n  \n}";
}

function createCollection(
  name: string,
  collectionId = crypto.randomUUID()
): Collection {
  return {
    id: collectionId,
    name,
    order: Date.now(),
  };
}

function toTemplatePath(path: string): string {
  return path.replace(/\{([^}]+)\}/g, "{{$1}}");
}

function channelAddressToUrl(address: string): string {
  const normalized = address
    .replace(/^\//, "")
    .split("/")
    .map((segment) => toTemplatePath(segment))
    .join("/");
  return `{{baseUrl}}/${normalized}`;
}

function headersFromSchema(
  headersSchema: unknown
): KeyValueRow[] {
  if (!isRecord(headersSchema)) return [];
  const properties = isRecord(headersSchema.properties)
    ? headersSchema.properties
    : null;
  if (!properties) return [];

  return Object.entries(properties).map(([key, schema]) => ({
    id: crypto.randomUUID(),
    key,
    value: String(exampleFromSchema(schema) ?? ""),
    enabled: true,
    description: isRecord(schema) && typeof schema.description === "string"
      ? schema.description
      : "",
  }));
}

function importOpenApiLike(
  spec: ApiSpecDoc,
  options?: { collectionName?: string }
): OpenApiImportResult {
  const root = spec.raw;
  const doc = root as OpenApiDoc;
  const warnings: string[] = [];
  const collectionId = crypto.randomUUID();
  const collectionName =
    options?.collectionName?.trim() ||
    (isRecord(doc.info) && typeof doc.info.title === "string"
      ? doc.info.title.trim()
      : "") ||
    (spec.kind === "swagger" ? "Imported Swagger API" : "Imported OpenAPI");

  const collection = createCollection(collectionName, collectionId);
  const requests: SavedRequest[] = [];
  let endpointCount = 0;
  const now = Date.now();
  const pathPrefix = resolvePathPrefix(doc);
  const isSwagger2 = spec.kind === "swagger";
  const serverHint = resolveOpenApiServerHint(doc);

  if (serverHint) {
    warnings.push(
      `Set environment variable baseUrl to “${serverHint}” (from the specification servers/host).`
    );
  }

  for (const [path, pathItemRaw] of Object.entries(doc.paths ?? {})) {
    if (!isRecord(pathItemRaw)) continue;
    const pathItem = dereference(root, pathItemRaw) as PathItem;

    for (const [methodRaw, operationRaw] of Object.entries(pathItem)) {
      if (!isHttpMethod(methodRaw)) continue;
      if (!isRecord(operationRaw)) continue;

      const method = methodRaw.toUpperCase() as HttpMethod;
      const operation = dereference(root, operationRaw) as SpecOperation;
      endpointCount += 1;

      const name =
        operation.summary?.trim() ||
        operation.operationId?.trim() ||
        `${method} ${path}`;

      const draft = createDefaultDraft();
      draft.method = method;
      draft.url = `{{baseUrl}}${pathPrefix}${toTemplatePath(path)}`;

      const parameters = mergeParameters(pathItem, operation).map((parameter) => {
        const resolvedSchema = parameter.schema
          ? (dereference(root, parameter.schema) as Record<string, unknown>)
          : parameter.schema;
        return { ...parameter, schema: resolvedSchema };
      });

      draft.params = [
        ...parameters
          .filter((p) => p.in === "query")
          .map((p) => ({
            id: crypto.randomUUID(),
            key: p.name,
            value: parameterExample(p),
            enabled: true,
            description: p.description ?? "",
          })),
        createEmptyKeyValueRow(),
      ];

      draft.headers = [
        {
          id: crypto.randomUUID(),
          key: "Accept",
          value: "application/json",
          enabled: true,
          description: "",
        },
        ...parameters
          .filter((p) => p.in === "header")
          .map((p) => ({
            id: crypto.randomUUID(),
            key: p.name,
            value: parameterExample(p),
            enabled: true,
            description: p.description ?? "",
          })),
        createEmptyKeyValueRow(),
      ];

      if (method !== "GET" && method !== "HEAD") {
        const jsonBody = isSwagger2
          ? buildJsonBodyFromSwaggerParams(root, parameters)
          : buildJsonBodyFromOpenApi(root, operation);

        if (jsonBody) {
          draft.body = {
            ...createDefaultBody(),
            type: "json",
            json: jsonBody,
          };
        }
      }

      if (operation.security && operation.security.length > 0) {
        draft.auth = { type: "bearer", token: "{{accessToken}}" };
      }

      requests.push({
        id: crypto.randomUUID(),
        name,
        collectionId,
        draft,
        updatedAt: now,
        lastUsedAt: undefined,
        isFavorite: false,
      });
    }
  }

  if (endpointCount === 0) {
    warnings.push("No HTTP operations found in paths.");
  }

  return {
    collection,
    requests,
    endpointCount,
    warnings,
    kind: spec.kind,
  };
}

function getAsyncApiServerHint(root: Record<string, unknown>): string | null {
  const servers = root.servers;
  if (!isRecord(servers)) return null;

  for (const server of Object.values(servers)) {
    if (!isRecord(server) || typeof server.url !== "string") continue;
    const protocol =
      typeof server.protocol === "string" ? `${server.protocol}://` : "";
    const url = server.url.trim();
    if (!url) continue;
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) return url;
    return `${protocol}${url}`;
  }

  return null;
}

function extractMessagePayloadExample(
  root: Record<string, unknown>,
  messageRaw: unknown
): { body: string | null; headers: KeyValueRow[]; contentType: string } {
  let message = isRecord(messageRaw)
    ? mergeTraitObjects(root, { ...messageRaw }, messageRaw.traits)
    : {};

  message = dereference(root, message) as Record<string, unknown>;
  if (isRecord(message) && Array.isArray(message.traits)) {
    message = mergeTraitObjects(root, message, message.traits);
  }

  const payload = message.payload != null ? dereference(root, message.payload) : null;
  const example =
    message.example ??
    (isRecord(payload) ? payload.example : undefined) ??
    exampleFromSchema(payload);

  const headers = headersFromSchema(
    message.headers != null ? dereference(root, message.headers) : null
  );

  const contentType =
    typeof message.contentType === "string"
      ? message.contentType
      : typeof root.defaultContentType === "string"
        ? root.defaultContentType
        : "application/json";

  return {
    body: example != null ? stringifyExample(example) : payload != null ? "{\n  \n}" : null,
    headers,
    contentType,
  };
}

function importAsyncApi2(
  spec: ApiSpecDoc,
  options?: { collectionName?: string }
): OpenApiImportResult {
  const root = spec.raw;
  const warnings: string[] = [];
  const info = isRecord(root.info) ? root.info : {};
  const collectionName =
    options?.collectionName?.trim() ||
    (typeof info.title === "string" && info.title.trim()) ||
    "Imported AsyncAPI";
  const collectionId = crypto.randomUUID();
  const collection = createCollection(collectionName, collectionId);
  const requests: SavedRequest[] = [];
  let endpointCount = 0;
  const now = Date.now();
  const channels = isRecord(root.channels) ? root.channels : {};
  const serverHint = getAsyncApiServerHint(root);

  if (serverHint) {
    warnings.push(
      `AsyncAPI broker/server: “${serverHint}”. Set baseUrl for HTTP-style testing, or use the channel address as the topic name.`
    );
  }
  warnings.push(
    "AsyncAPI operations are imported as HTTP request templates (POST) so you can inspect payloads and headers."
  );

  for (const [channelKey, channelRaw] of Object.entries(channels)) {
    if (!isRecord(channelRaw)) continue;

    const channel = dereference(root, channelRaw) as Record<string, unknown>;
    const address =
      typeof channel.address === "string" && channel.address.trim()
        ? channel.address.trim()
        : channelKey;
    const channelUrl = channelAddressToUrl(address);

    const operations: Array<{ action: "publish" | "subscribe"; raw: Record<string, unknown> }> =
      [];

    if (isRecord(channel.publish)) {
      operations.push({ action: "publish", raw: channel.publish });
    }
    if (isRecord(channel.subscribe)) {
      operations.push({ action: "subscribe", raw: channel.subscribe });
    }

    for (const { action, raw } of operations) {
      let operation = mergeTraitObjects(root, { ...raw }, raw.traits);
      operation = dereference(root, operation) as Record<string, unknown>;
      if (Array.isArray(operation.traits)) {
        operation = mergeTraitObjects(root, operation, operation.traits);
      }

      endpointCount += 1;

      const messageRaw = operation.message;
      let messageCandidate = messageRaw;

      if (isRecord(messageRaw) && Array.isArray(messageRaw.oneOf)) {
        messageCandidate = messageRaw.oneOf[0];
      }

      const { body, headers, contentType } = extractMessagePayloadExample(
        root,
        messageCandidate
      );

      const name =
        (typeof operation.summary === "string" && operation.summary.trim()) ||
        (typeof operation.operationId === "string" &&
          operation.operationId.trim()) ||
        `${action} ${address}`;

      const draft = createDefaultDraft();
      draft.method = "POST";
      draft.url = channelUrl;
      draft.params = [createEmptyKeyValueRow()];
      draft.headers = [
        {
          id: crypto.randomUUID(),
          key: "Content-Type",
          value: contentType,
          enabled: true,
          description: "",
        },
        {
          id: crypto.randomUUID(),
          key: "X-AsyncAPI-Operation",
          value: action,
          enabled: true,
          description: "Imported from AsyncAPI publish/subscribe operation",
        },
        ...headers,
        createEmptyKeyValueRow(),
      ];

      if (body) {
        draft.body = {
          ...createDefaultBody(),
          type: "json",
          json: body,
        };
      }

      if (Array.isArray(operation.security) && operation.security.length > 0) {
        draft.auth = { type: "bearer", token: "{{accessToken}}" };
      }

      requests.push({
        id: crypto.randomUUID(),
        name,
        collectionId,
        draft,
        updatedAt: now,
        lastUsedAt: undefined,
        isFavorite: false,
      });
    }
  }

  if (endpointCount === 0) {
    warnings.push("No AsyncAPI publish/subscribe operations found in channels.");
  }

  return {
    collection,
    requests,
    endpointCount,
    warnings,
    kind: "asyncapi",
  };
}

function importAsyncApi3(
  spec: ApiSpecDoc,
  options?: { collectionName?: string }
): OpenApiImportResult {
  const root = spec.raw;
  const warnings: string[] = [];
  const info = isRecord(root.info) ? root.info : {};
  const collectionName =
    options?.collectionName?.trim() ||
    (typeof info.title === "string" && info.title.trim()) ||
    "Imported AsyncAPI";
  const collectionId = crypto.randomUUID();
  const collection = createCollection(collectionName, collectionId);
  const requests: SavedRequest[] = [];
  let endpointCount = 0;
  const now = Date.now();
  const operations = isRecord(root.operations) ? root.operations : {};
  const channels = isRecord(root.channels) ? root.channels : {};
  const serverHint = getAsyncApiServerHint(root);

  if (serverHint) {
    warnings.push(
      `AsyncAPI broker/server: “${serverHint}”. Set baseUrl for HTTP-style testing, or use the channel address as the topic name.`
    );
  }
  warnings.push(
    "AsyncAPI 3 operations are imported as HTTP request templates (POST) so you can inspect payloads and headers."
  );

  for (const [operationKey, operationRaw] of Object.entries(operations)) {
    if (!isRecord(operationRaw)) continue;

    const operation = dereference(root, operationRaw) as Record<string, unknown>;
    const action =
      operation.action === "send" || operation.action === "receive"
        ? operation.action
        : "send";

    let channelAddress = operationKey;
    const channelRef = operation.channel;
    if (isRecord(channelRef) && typeof channelRef.$ref === "string") {
      const channel = resolveRef(root, channelRef.$ref);
      if (isRecord(channel)) {
        channelAddress =
          (typeof channel.address === "string" && channel.address) ||
          channelRef.$ref.split("/").pop() ||
          operationKey;
      }
    } else if (typeof channelRef === "string" && isRecord(channels[channelRef])) {
      const channel = channels[channelRef] as Record<string, unknown>;
      channelAddress =
        (typeof channel.address === "string" && channel.address) || channelRef;
    } else if (isRecord(channelRef)) {
      channelAddress =
        (typeof channelRef.address === "string" && channelRef.address) ||
        operationKey;
    }

    let messageCandidate: unknown = operation.messages;
    if (Array.isArray(operation.messages) && operation.messages[0] != null) {
      messageCandidate = operation.messages[0];
    } else if (isRecord(operation.message)) {
      messageCandidate = operation.message;
    }

    const { body, headers, contentType } = extractMessagePayloadExample(
      root,
      messageCandidate
    );

    endpointCount += 1;

    const name =
      (typeof operation.title === "string" && operation.title.trim()) ||
      (typeof operation.summary === "string" && operation.summary.trim()) ||
      operationKey;

    const draft = createDefaultDraft();
    draft.method = "POST";
    draft.url = channelAddressToUrl(channelAddress);
    draft.params = [createEmptyKeyValueRow()];
    draft.headers = [
      {
        id: crypto.randomUUID(),
        key: "Content-Type",
        value: contentType,
        enabled: true,
        description: "",
      },
      {
        id: crypto.randomUUID(),
        key: "X-AsyncAPI-Operation",
        value: action,
        enabled: true,
        description: "Imported from AsyncAPI 3 operation action",
      },
      ...headers,
      createEmptyKeyValueRow(),
    ];

    if (body) {
      draft.body = {
        ...createDefaultBody(),
        type: "json",
        json: body,
      };
    }

    requests.push({
      id: crypto.randomUUID(),
      name,
      collectionId,
      draft,
      updatedAt: now,
      lastUsedAt: undefined,
      isFavorite: false,
    });
  }

  if (endpointCount === 0) {
    // Fallback: AsyncAPI 3 docs that still nest publish/subscribe under channels
    return importAsyncApi2(spec, options);
  }

  return {
    collection,
    requests,
    endpointCount,
    warnings,
    kind: "asyncapi",
  };
}

export async function parseOpenApiText(text: string): Promise<ApiSpecDoc> {
  const parsed = await parseSpecText(text);
  if (!isRecord(parsed)) {
    throw new Error("Specification must be a JSON or YAML object");
  }
  return detectSpecKind(parsed);
}

export function importOpenApiDocument(
  doc: ApiSpecDoc | Record<string, unknown>,
  options?: { collectionName?: string }
): OpenApiImportResult {
  const spec =
    "kind" in doc && "raw" in doc && "version" in doc
      ? (doc as ApiSpecDoc)
      : detectSpecKind(doc as Record<string, unknown>);

  if (spec.kind === "asyncapi") {
    const major = spec.version.split(".")[0];
    return major === "3"
      ? importAsyncApi3(spec, options)
      : importAsyncApi2(spec, options);
  }

  return importOpenApiLike(spec, options);
}

export function previewOpenApiImport(result: OpenApiImportResult): string {
  const label =
    result.kind === "asyncapi"
      ? "AsyncAPI operations"
      : result.kind === "swagger"
        ? "Swagger endpoints"
        : "OpenAPI endpoints";
  return `${result.endpointCount} ${label} → collection “${result.collection.name}”`;
}
