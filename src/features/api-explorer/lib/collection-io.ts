import type { Collection, SavedRequest } from "../types";
import { normalizeDraft } from "../types";

export const COLLECTION_EXPORT_FORMAT = "api-explorer-collection";
export const COLLECTION_EXPORT_VERSION = 1;

export interface CollectionExportBundle {
  format: typeof COLLECTION_EXPORT_FORMAT;
  version: typeof COLLECTION_EXPORT_VERSION;
  exportedAt: string;
  collection: Collection;
  requests: SavedRequest[];
}

export function exportCollectionBundle(
  collection: Collection,
  requests: SavedRequest[]
): CollectionExportBundle {
  return {
    format: COLLECTION_EXPORT_FORMAT,
    version: COLLECTION_EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    collection: { ...collection },
    requests: requests
      .filter((r) => r.collectionId === collection.id)
      .map((r) => ({
        ...r,
        draft: normalizeDraft(r.draft),
      })),
  };
}

export function parseCollectionBundle(text: string): CollectionExportBundle {
  const parsed = JSON.parse(text) as CollectionExportBundle & {
    folders?: unknown;
  };
  if (parsed.format !== COLLECTION_EXPORT_FORMAT) {
    throw new Error(
      "Unsupported file format. Expected an API Explorer collection export."
    );
  }
  if (!parsed.collection?.name || !Array.isArray(parsed.requests)) {
    throw new Error("Invalid collection export payload");
  }

  const collectionId = crypto.randomUUID();

  const requests = parsed.requests.map((r) => ({
    id: crypto.randomUUID(),
    name: r.name,
    collectionId,
    draft: normalizeDraft(r.draft),
    updatedAt: Date.now(),
    isFavorite: Boolean(r.isFavorite),
    lastUsedAt: undefined,
  }));

  return {
    format: COLLECTION_EXPORT_FORMAT,
    version: COLLECTION_EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    collection: {
      id: collectionId,
      name: parsed.collection.name,
      order: Date.now(),
    },
    requests,
  };
}
