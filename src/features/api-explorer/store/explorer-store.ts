import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  SEED_COLLECTION_IDS,
  SEED_ENVIRONMENT_IDS,
  SEED_REQUEST_IDS,
} from "../mocks/seed-data";
import { executeRequest } from "../lib/execute";
import type {
  Collection,
  Environment,
  EnvVariable,
  HistoryItem,
  MobileWorkspaceTab,
  RequestDraft,
  RequestStatus,
  RequestTab,
  ResponseState,
  ResponseTab,
  SavedRequest,
  SidebarTab,
  WorkspaceTab,
} from "../types";
import {
  createDefaultDraft,
  createIdleResponse,
  createWorkspaceTab,
  isEffectivelyEmptyDraft,
  normalizeDraft,
} from "../types";

const MAX_HISTORY = 100;
const STORE_VERSION = 4;

const SEED_COLLECTION_ID_SET = new Set<string>(SEED_COLLECTION_IDS);
const SEED_REQUEST_ID_SET = new Set<string>(SEED_REQUEST_IDS);
const SEED_ENVIRONMENT_ID_SET = new Set<string>(SEED_ENVIRONMENT_IDS);

interface ExplorerState {
  hydrated: boolean;
  tabs: WorkspaceTab[];
  activeTabId: string | null;

  /** Mirrored from the active tab for existing UI selectors. */
  draft: RequestDraft;
  baselineDraft: RequestDraft | null;
  activeSavedRequestId: string | null;
  response: ResponseState;
  requestStatus: RequestStatus;
  requestTab: RequestTab;
  responseTab: ResponseTab;

  abortController: AbortController | null;

  history: HistoryItem[];
  collections: Collection[];
  savedRequests: SavedRequest[];
  environments: Environment[];
  activeEnvironmentId: string | null;

  sidebarTab: SidebarTab;
  sidebarOpen: boolean;
  mobileWorkspaceTab: MobileWorkspaceTab;
  panelLayout: Record<string, number>;

  setHydrated: (v: boolean) => void;
  setDraft: (draft: RequestDraft | ((prev: RequestDraft) => RequestDraft)) => void;
  patchDraft: (partial: Partial<RequestDraft>) => void;
  clearRequest: () => void;
  clearResponse: () => void;
  setRequestTab: (tab: RequestTab) => void;
  setResponseTab: (tab: ResponseTab) => void;
  setSidebarTab: (tab: SidebarTab) => void;
  setSidebarOpen: (open: boolean) => void;
  setMobileWorkspaceTab: (tab: MobileWorkspaceTab) => void;
  setPanelLayout: (layout: Record<string, number>) => void;

  createNewTab: () => string;
  setActiveTab: (id: string) => void;
  closeTab: (id: string) => void;
  closeActiveTab: () => void;
  renameTab: (id: string, title: string) => void;
  isTabDirty: (id: string) => boolean;

  sendRequest: () => Promise<void>;
  cancelRequest: () => void;
  retryRequest: () => Promise<void>;

  addHistory: (item: HistoryItem) => void;
  deleteHistoryItem: (id: string) => void;
  clearHistory: () => void;
  restoreHistoryItem: (id: string) => void;
  rerunHistoryItem: (id: string) => Promise<void>;

  addCollection: (name: string) => string;
  renameCollection: (id: string, name: string) => void;
  deleteCollection: (id: string) => void;
  saveRequest: (name: string, collectionId: string) => string;
  updateSavedRequest: (
    id: string,
    updates: Partial<
      Pick<
        SavedRequest,
        "name" | "collectionId" | "draft" | "isFavorite" | "lastUsedAt"
      >
    >
  ) => void;
  deleteSavedRequest: (id: string) => void;
  openSavedRequest: (id: string) => void;
  runSavedRequest: (id: string) => Promise<void>;
  toggleFavorite: (id: string) => void;
  importCollectionBundle: (bundle: {
    collection: Collection;
    requests: SavedRequest[];
  }) => void;
  importOpenApiResult: (result: {
    collection: Collection;
    requests: SavedRequest[];
  }) => void;

  setActiveEnvironmentId: (id: string | null) => void;
  addEnvironment: (name: string) => string;
  renameEnvironment: (id: string, name: string) => void;
  deleteEnvironment: (id: string) => void;
  setEnvironmentVariables: (envId: string, variables: EnvVariable[]) => void;
  upsertEnvironmentVariable: (envId: string, variable: EnvVariable) => void;
  deleteEnvironmentVariable: (envId: string, variableId: string) => void;
  duplicateEnvironment: (id: string) => string;

  markBaseline: () => void;
  isDirty: () => boolean;
}

function cloneDraft(draft: RequestDraft): RequestDraft {
  return structuredClone(normalizeDraft(draft));
}

function emptyMirror(): Pick<
  ExplorerState,
  | "draft"
  | "baselineDraft"
  | "activeSavedRequestId"
  | "response"
  | "requestStatus"
  | "requestTab"
  | "responseTab"
> {
  return {
    draft: createDefaultDraft(),
    baselineDraft: null,
    activeSavedRequestId: null,
    response: createIdleResponse(),
    requestStatus: "idle",
    requestTab: "params",
    responseTab: "body",
  };
}

function mirrorFromTab(
  tab: WorkspaceTab | undefined
): Pick<
  ExplorerState,
  | "draft"
  | "baselineDraft"
  | "activeSavedRequestId"
  | "response"
  | "requestStatus"
  | "requestTab"
  | "responseTab"
> {
  if (!tab) return emptyMirror();
  return {
    draft: tab.draft,
    baselineDraft: tab.baselineDraft,
    activeSavedRequestId: tab.activeSavedRequestId,
    response: tab.response,
    requestStatus: tab.requestStatus,
    requestTab: tab.requestTab,
    responseTab: tab.responseTab,
  };
}

function updateTabInList(
  tabs: WorkspaceTab[],
  tabId: string,
  updater: (tab: WorkspaceTab) => WorkspaceTab
): WorkspaceTab[] {
  return tabs.map((tab) => (tab.id === tabId ? updater(tab) : tab));
}

function applyActiveTabUpdate(
  state: Pick<ExplorerState, "tabs" | "activeTabId">,
  updater: (tab: WorkspaceTab) => WorkspaceTab
): Partial<ExplorerState> {
  if (!state.activeTabId) return {};
  const tabs = updateTabInList(state.tabs, state.activeTabId, updater);
  const active = tabs.find((t) => t.id === state.activeTabId);
  return {
    tabs,
    ...mirrorFromTab(active),
  };
}

function ensureActiveTab(
  state: Pick<ExplorerState, "tabs" | "activeTabId">,
  create?: () => WorkspaceTab
): { tabs: WorkspaceTab[]; activeTabId: string; created: boolean } {
  if (state.activeTabId) {
    const existing = state.tabs.find((t) => t.id === state.activeTabId);
    if (existing) {
      return { tabs: state.tabs, activeTabId: state.activeTabId, created: false };
    }
  }
  if (state.tabs.length > 0) {
    return {
      tabs: state.tabs,
      activeTabId: state.tabs[0].id,
      created: false,
    };
  }
  const tab = create ? create() : createWorkspaceTab();
  return {
    tabs: [tab],
    activeTabId: tab.id,
    created: true,
  };
}

function touchSavedRequest(
  requests: SavedRequest[],
  id: string | null
): SavedRequest[] {
  if (!id) return requests;
  const now = Date.now();
  return requests.map((r) =>
    r.id === id ? { ...r, lastUsedAt: now } : r
  );
}

function draftsEqual(a: RequestDraft, b: RequestDraft): boolean {
  return JSON.stringify(normalizeDraft(a)) === JSON.stringify(normalizeDraft(b));
}

function isWorkspaceTabDirty(tab: WorkspaceTab): boolean {
  if (tab.activeSavedRequestId) {
    if (!tab.baselineDraft) return false;
    return !draftsEqual(tab.draft, tab.baselineDraft);
  }
  if (tab.baselineDraft) {
    return !draftsEqual(tab.draft, tab.baselineDraft);
  }
  return !isEffectivelyEmptyDraft(tab.draft);
}

function stripSeedData(state: Record<string, unknown>): void {
  const collections = (state.collections as Collection[] | undefined) ?? [];
  const savedRequests = (state.savedRequests as SavedRequest[] | undefined) ?? [];
  const environments = (state.environments as Environment[] | undefined) ?? [];

  const nextCollections = collections.filter(
    (c) => !SEED_COLLECTION_ID_SET.has(c.id)
  );
  const removedCollectionIds = new Set(
    collections.filter((c) => SEED_COLLECTION_ID_SET.has(c.id)).map((c) => c.id)
  );
  const nextRequests = savedRequests.filter(
    (r) =>
      !SEED_REQUEST_ID_SET.has(r.id) && !removedCollectionIds.has(r.collectionId)
  );
  const nextEnvironments = environments.filter(
    (e) => !SEED_ENVIRONMENT_ID_SET.has(e.id)
  );

  state.collections = nextCollections;
  state.savedRequests = nextRequests;
  state.environments = nextEnvironments;

  const activeEnvId = state.activeEnvironmentId as string | null | undefined;
  if (
    !activeEnvId ||
    SEED_ENVIRONMENT_ID_SET.has(activeEnvId) ||
    !nextEnvironments.some((e) => e.id === activeEnvId)
  ) {
    state.activeEnvironmentId = nextEnvironments[0]?.id ?? null;
  }
}

function stripFoldersAndDocs(state: Record<string, unknown>): void {
  delete state.folders;
  delete state.docsOpen;
  delete state.activeDocId;
  delete state.endpointDocs;

  const requests = (state.savedRequests as Array<
    SavedRequest & { folderId?: string | null }
  > | undefined) ?? [];
  state.savedRequests = requests.map((request) => {
    const { folderId, ...rest } = request;
    void folderId;
    return rest;
  });
}

function migrateLegacyDraftToTabs(state: Record<string, unknown>): void {
  if (Array.isArray(state.tabs)) {
    const tabs = (state.tabs as WorkspaceTab[]).map((tab) => {
      const draft = normalizeDraft(tab.draft);
      return {
        ...tab,
        draft,
        response: createIdleResponse(),
        requestStatus: "idle" as RequestStatus,
        baselineDraft: tab.baselineDraft
          ? cloneDraft(tab.baselineDraft)
          : tab.activeSavedRequestId
            ? cloneDraft(draft)
            : cloneDraft(draft),
        requestTab: tab.requestTab ?? "params",
        responseTab: tab.responseTab ?? "body",
        title: tab.title || "Untitled",
      };
    });
    state.tabs = tabs;
    if (
      !state.activeTabId ||
      !tabs.some((t) => t.id === state.activeTabId)
    ) {
      state.activeTabId = tabs[0]?.id ?? null;
    }
    delete state.draft;
    return;
  }

  const legacyDraft = state.draft
    ? normalizeDraft(state.draft as RequestDraft)
    : null;

  if (!legacyDraft || isEffectivelyEmptyDraft(legacyDraft)) {
    state.tabs = [];
    state.activeTabId = null;
  } else {
    const tab = createWorkspaceTab({
      draft: legacyDraft,
      title: "Untitled",
      baselineDraft: cloneDraft(legacyDraft),
    });
    state.tabs = [tab];
    state.activeTabId = tab.id;
  }
  delete state.draft;
}

const idleMirror = emptyMirror();

export const useExplorerStore = create<ExplorerState>()(
  persist(
    (set, get) => ({
      hydrated: false,
      tabs: [],
      activeTabId: null,
      ...idleMirror,
      abortController: null,

      history: [],
      collections: [],
      savedRequests: [],
      environments: [],
      activeEnvironmentId: null,

      sidebarTab: "collections",
      sidebarOpen: true,
      mobileWorkspaceTab: "request",
      panelLayout: { request: 50, response: 50 },

      setHydrated: (v) => set({ hydrated: v }),

      createNewTab: () => {
        get().abortController?.abort();
        const tab = createWorkspaceTab();
        set({
          tabs: [...get().tabs, tab],
          activeTabId: tab.id,
          abortController: null,
          ...mirrorFromTab(tab),
        });
        return tab.id;
      },

      setActiveTab: (id) => {
        const state = get();
        const tab = state.tabs.find((t) => t.id === id);
        if (!tab || state.activeTabId === id) return;
        if (state.requestStatus === "loading") {
          state.abortController?.abort();
        }
        set({
          activeTabId: id,
          abortController: null,
          ...mirrorFromTab(tab),
        });
      },

      closeTab: (id) => {
        const state = get();
        const index = state.tabs.findIndex((t) => t.id === id);
        if (index === -1) return;

        const wasActive = state.activeTabId === id;
        if (wasActive && state.requestStatus === "loading") {
          state.abortController?.abort();
        }

        const tabs = state.tabs.filter((t) => t.id !== id);
        if (tabs.length === 0) {
          set({
            tabs: [],
            activeTabId: null,
            abortController: null,
            ...emptyMirror(),
          });
          return;
        }

        let activeTabId = state.activeTabId;
        if (wasActive) {
          const next = tabs[Math.min(index, tabs.length - 1)];
          activeTabId = next.id;
        }
        const active = tabs.find((t) => t.id === activeTabId);
        set({
          tabs,
          activeTabId,
          abortController: wasActive ? null : state.abortController,
          ...(wasActive ? mirrorFromTab(active) : {}),
        });
      },

      closeActiveTab: () => {
        const id = get().activeTabId;
        if (id) get().closeTab(id);
      },

      renameTab: (id, title) => {
        const trimmed = title.trim() || "Untitled";
        set((state) => {
          const tabs = updateTabInList(state.tabs, id, (tab) => ({
            ...tab,
            title: trimmed,
          }));
          return { tabs };
        });
      },

      isTabDirty: (id) => {
        const tab = get().tabs.find((t) => t.id === id);
        if (!tab) return false;
        return isWorkspaceTabDirty(tab);
      },

      setDraft: (draft) =>
        set((state) => {
          if (!state.activeTabId) return state;
          return applyActiveTabUpdate(state, (tab) => ({
            ...tab,
            draft: normalizeDraft(
              typeof draft === "function" ? draft(tab.draft) : draft
            ),
          }));
        }),

      patchDraft: (partial) =>
        set((state) => {
          if (!state.activeTabId) return state;
          return applyActiveTabUpdate(state, (tab) => ({
            ...tab,
            draft: normalizeDraft({ ...tab.draft, ...partial }),
          }));
        }),

      clearRequest: () =>
        set((state) => {
          if (!state.activeTabId) return state;
          const draft = createDefaultDraft();
          return applyActiveTabUpdate(state, (tab) => ({
            ...tab,
            draft,
            baselineDraft: cloneDraft(draft),
            activeSavedRequestId: null,
            response: createIdleResponse(),
            requestStatus: "idle",
            title: "Untitled",
          }));
        }),

      clearResponse: () =>
        set((state) => {
          if (!state.activeTabId) return state;
          return applyActiveTabUpdate(state, (tab) => ({
            ...tab,
            response: createIdleResponse(),
            requestStatus: "idle",
          }));
        }),

      setRequestTab: (tab) =>
        set((state) => {
          if (!state.activeTabId) return { requestTab: tab };
          return applyActiveTabUpdate(state, (t) => ({
            ...t,
            requestTab: tab,
          }));
        }),

      setResponseTab: (tab) =>
        set((state) => {
          if (!state.activeTabId) return { responseTab: tab };
          return applyActiveTabUpdate(state, (t) => ({
            ...t,
            responseTab: tab,
          }));
        }),

      setSidebarTab: (tab) => set({ sidebarTab: tab }),
      setSidebarOpen: (open) => set({ sidebarOpen: open }),
      setMobileWorkspaceTab: (tab) => set({ mobileWorkspaceTab: tab }),
      setPanelLayout: (layout) => set({ panelLayout: layout }),

      sendRequest: async () => {
        const state = get();
        if (!state.activeTabId) return;
        if (state.requestStatus === "loading") return;

        const tabId = state.activeTabId;
        state.abortController?.abort();
        const controller = new AbortController();
        set((s) => ({
          abortController: controller,
          mobileWorkspaceTab: "response",
          ...applyActiveTabUpdate(s, (tab) => ({
            ...tab,
            requestStatus: "loading",
            response: {
              ...createIdleResponse(),
              isEmpty: true,
            },
          })),
        }));

        const latest = get();
        const active = latest.tabs.find((t) => t.id === tabId);
        if (!active) return;

        const result = await executeRequest({
          draft: active.draft,
          environments: latest.environments,
          activeEnvironmentId: latest.activeEnvironmentId,
          signal: controller.signal,
        });

        if (get().activeTabId !== tabId) {
          return;
        }

        if (result.error?.kind === "abort") {
          set((s) => ({
            abortController: null,
            ...applyActiveTabUpdate(s, (tab) => ({
              ...tab,
              requestStatus: "cancelled",
              response: result,
            })),
          }));
          return;
        }

        const historyItem: HistoryItem = {
          id: crypto.randomUUID(),
          method: active.draft.method,
          url: active.draft.url,
          status: result.status,
          timeMs: result.timeMs,
          timestamp: Date.now(),
          draft: cloneDraft(active.draft),
        };

        set((s) => ({
          abortController: null,
          history: [historyItem, ...s.history].slice(0, MAX_HISTORY),
          savedRequests: touchSavedRequest(
            s.savedRequests,
            active.activeSavedRequestId
          ),
          ...applyActiveTabUpdate(s, (tab) => ({
            ...tab,
            response: result,
            requestStatus: result.error ? "error" : "success",
            responseTab: "body",
          })),
        }));
      },

      cancelRequest: () => {
        get().abortController?.abort();
      },

      retryRequest: async () => {
        await get().sendRequest();
      },

      addHistory: (item) =>
        set((s) => ({
          history: [item, ...s.history].slice(0, MAX_HISTORY),
        })),

      deleteHistoryItem: (id) =>
        set((s) => ({
          history: s.history.filter((h) => h.id !== id),
        })),

      clearHistory: () => set({ history: [] }),

      restoreHistoryItem: (id) => {
        const item = get().history.find((h) => h.id === id);
        if (!item) return;
        const draft = cloneDraft(item.draft);
        set((state) => {
          const ensured = ensureActiveTab(state);
          const tabs = updateTabInList(ensured.tabs, ensured.activeTabId, (tab) => ({
            ...tab,
            draft,
            activeSavedRequestId: null,
            baselineDraft: cloneDraft(draft),
            title: "Untitled",
            response: createIdleResponse(),
            requestStatus: "idle",
          }));
          const active = tabs.find((t) => t.id === ensured.activeTabId);
          return {
            tabs,
            activeTabId: ensured.activeTabId,
            ...mirrorFromTab(active),
          };
        });
      },

      rerunHistoryItem: async (id) => {
        get().restoreHistoryItem(id);
        await get().sendRequest();
      },

      addCollection: (name) => {
        const id = crypto.randomUUID();
        set((s) => ({
          collections: [
            ...s.collections,
            {
              id,
              name,
              order: s.collections.length,
            },
          ],
        }));
        return id;
      },

      renameCollection: (id, name) =>
        set((s) => ({
          collections: s.collections.map((c) =>
            c.id === id ? { ...c, name } : c
          ),
        })),

      deleteCollection: (id) =>
        set((s) => {
          const tabs = s.tabs.map((tab) => {
            if (!tab.activeSavedRequestId) return tab;
            const saved = s.savedRequests.find(
              (r) => r.id === tab.activeSavedRequestId
            );
            if (saved?.collectionId !== id) return tab;
            return {
              ...tab,
              activeSavedRequestId: null,
              baselineDraft: null,
            };
          });
          const active = tabs.find((t) => t.id === s.activeTabId);
          return {
            collections: s.collections.filter((c) => c.id !== id),
            savedRequests: s.savedRequests.filter((r) => r.collectionId !== id),
            tabs,
            ...mirrorFromTab(active),
          };
        }),

      saveRequest: (name, collectionId) => {
        const state = get();
        if (!state.activeTabId) {
          get().createNewTab();
        }
        const id = crypto.randomUUID();
        const draft = cloneDraft(get().draft);
        set((s) => {
          const tabs = s.activeTabId
            ? updateTabInList(s.tabs, s.activeTabId, (tab) => ({
                ...tab,
                title: name,
                activeSavedRequestId: id,
                baselineDraft: cloneDraft(draft),
                draft,
              }))
            : s.tabs;
          const active = tabs.find((t) => t.id === s.activeTabId);
          return {
            savedRequests: [
              ...s.savedRequests,
              {
                id,
                name,
                collectionId,
                draft,
                updatedAt: Date.now(),
                lastUsedAt: Date.now(),
                isFavorite: false,
              },
            ],
            tabs,
            ...mirrorFromTab(active),
          };
        });
        return id;
      },

      updateSavedRequest: (id, updates) =>
        set((s) => {
          const tabs = s.tabs.map((tab) => {
            if (tab.activeSavedRequestId !== id) return tab;
            const nextDraft = updates.draft
              ? cloneDraft(updates.draft)
              : tab.draft;
            return {
              ...tab,
              draft: nextDraft,
              title: updates.name ?? tab.title,
              baselineDraft: updates.draft
                ? cloneDraft(updates.draft)
                : tab.baselineDraft,
            };
          });
          const active = tabs.find((t) => t.id === s.activeTabId);
          return {
            savedRequests: s.savedRequests.map((r) =>
              r.id === id
                ? {
                    ...r,
                    ...updates,
                    draft: updates.draft ? cloneDraft(updates.draft) : r.draft,
                    updatedAt: Date.now(),
                  }
                : r
            ),
            tabs,
            ...mirrorFromTab(active),
          };
        }),

      deleteSavedRequest: (id) =>
        set((s) => {
          const tabs = s.tabs.map((tab) =>
            tab.activeSavedRequestId === id
              ? {
                  ...tab,
                  activeSavedRequestId: null,
                  baselineDraft: null,
                }
              : tab
          );
          const active = tabs.find((t) => t.id === s.activeTabId);
          return {
            savedRequests: s.savedRequests.filter((r) => r.id !== id),
            tabs,
            ...mirrorFromTab(active),
          };
        }),

      openSavedRequest: (id) => {
        const req = get().savedRequests.find((r) => r.id === id);
        if (!req) return;
        const draft = cloneDraft(req.draft);
        set((state) => {
          const ensured = ensureActiveTab(state);
          const tabs = updateTabInList(ensured.tabs, ensured.activeTabId, (tab) => ({
            ...tab,
            draft,
            activeSavedRequestId: id,
            baselineDraft: cloneDraft(draft),
            title: req.name,
            response: createIdleResponse(),
            requestStatus: "idle",
          }));
          const active = tabs.find((t) => t.id === ensured.activeTabId);
          return {
            tabs,
            activeTabId: ensured.activeTabId,
            savedRequests: touchSavedRequest(state.savedRequests, id),
            ...mirrorFromTab(active),
          };
        });
      },

      runSavedRequest: async (id) => {
        get().openSavedRequest(id);
        await get().sendRequest();
      },

      toggleFavorite: (id) =>
        set((s) => ({
          savedRequests: s.savedRequests.map((r) =>
            r.id === id ? { ...r, isFavorite: !r.isFavorite } : r
          ),
        })),

      importCollectionBundle: (bundle) =>
        set((s) => ({
          collections: [...s.collections, bundle.collection],
          savedRequests: [...s.savedRequests, ...bundle.requests],
        })),

      importOpenApiResult: (result) =>
        set((s) => ({
          collections: [...s.collections, result.collection],
          savedRequests: [...s.savedRequests, ...result.requests],
        })),

      setActiveEnvironmentId: (id) => set({ activeEnvironmentId: id }),

      addEnvironment: (name) => {
        const id = crypto.randomUUID();
        set((s) => ({
          environments: [
            ...s.environments,
            {
              id,
              name,
              variables: [
                {
                  id: crypto.randomUUID(),
                  key: "baseUrl",
                  value: "https://api.demo.local",
                  enabled: true,
                  sensitive: false,
                },
              ],
            },
          ],
          activeEnvironmentId: id,
        }));
        return id;
      },

      renameEnvironment: (id, name) =>
        set((s) => ({
          environments: s.environments.map((e) =>
            e.id === id ? { ...e, name } : e
          ),
        })),

      deleteEnvironment: (id) =>
        set((s) => {
          const environments = s.environments.filter((e) => e.id !== id);
          return {
            environments,
            activeEnvironmentId:
              s.activeEnvironmentId === id
                ? environments[0]?.id ?? null
                : s.activeEnvironmentId,
          };
        }),

      duplicateEnvironment: (id) => {
        const source = get().environments.find((e) => e.id === id);
        if (!source) return "";
        const newId = crypto.randomUUID();
        set((s) => ({
          environments: [
            ...s.environments,
            {
              id: newId,
              name: `${source.name} Copy`,
              variables: source.variables.map((v) => ({
                ...v,
                id: crypto.randomUUID(),
              })),
            },
          ],
          activeEnvironmentId: newId,
        }));
        return newId;
      },

      setEnvironmentVariables: (envId, variables) =>
        set((s) => ({
          environments: s.environments.map((e) =>
            e.id === envId ? { ...e, variables } : e
          ),
        })),

      upsertEnvironmentVariable: (envId, variable) =>
        set((s) => ({
          environments: s.environments.map((e) => {
            if (e.id !== envId) return e;
            const exists = e.variables.some((v) => v.id === variable.id);
            return {
              ...e,
              variables: exists
                ? e.variables.map((v) =>
                    v.id === variable.id ? variable : v
                  )
                : [...e.variables, variable],
            };
          }),
        })),

      deleteEnvironmentVariable: (envId, variableId) =>
        set((s) => ({
          environments: s.environments.map((e) =>
            e.id === envId
              ? {
                  ...e,
                  variables: e.variables.filter((v) => v.id !== variableId),
                }
              : e
          ),
        })),

      markBaseline: () =>
        set((state) => {
          if (!state.activeTabId) return state;
          return applyActiveTabUpdate(state, (tab) => ({
            ...tab,
            baselineDraft: cloneDraft(tab.draft),
          }));
        }),

      isDirty: () => {
        const { activeTabId, tabs } = get();
        if (!activeTabId) return false;
        const tab = tabs.find((t) => t.id === activeTabId);
        if (!tab) return false;
        return isWorkspaceTabDirty(tab);
      },
    }),
    {
      name: "api-explorer-store",
      version: STORE_VERSION,
      partialize: (state) => ({
        history: state.history,
        collections: state.collections,
        savedRequests: state.savedRequests,
        environments: state.environments,
        activeEnvironmentId: state.activeEnvironmentId,
        tabs: state.tabs.map((tab) => ({
          ...tab,
          response: createIdleResponse(),
          requestStatus: "idle" as RequestStatus,
        })),
        activeTabId: state.activeTabId,
        sidebarOpen: state.sidebarOpen,
        panelLayout: state.panelLayout,
      }),
      migrate: (persisted, version) => {
        const state = persisted as Record<string, unknown>;
        if (version < 2) {
          const requests =
            (state.savedRequests as Array<
              SavedRequest & { folderId?: string | null }
            > | undefined) ?? [];
          state.savedRequests = requests.map((r) => ({
            ...r,
            isFavorite: r.isFavorite ?? false,
            draft: normalizeDraft(r.draft),
          }));
          if (state.draft) {
            state.draft = normalizeDraft(state.draft as RequestDraft);
          }
          if (!state.panelLayout || Array.isArray(state.panelLayout)) {
            state.panelLayout = { request: 50, response: 50 };
          }
        }
        if (version < 3) {
          stripSeedData(state);
          migrateLegacyDraftToTabs(state);
        }
        if (version < 4) {
          stripFoldersAndDocs(state);
        }
        return state as never;
      },
      onRehydrateStorage: () => (state) => {
        if (!state) return;

        if (state.tabs?.length) {
          state.tabs = state.tabs.map((tab) => ({
            ...tab,
            draft: normalizeDraft(tab.draft),
            response: createIdleResponse(),
            requestStatus: "idle",
            baselineDraft: tab.baselineDraft
              ? normalizeDraft(tab.baselineDraft)
              : tab.baselineDraft,
            requestTab: tab.requestTab ?? "params",
            responseTab: tab.responseTab ?? "body",
          }));
          if (
            !state.activeTabId ||
            !state.tabs.some((t) => t.id === state.activeTabId)
          ) {
            state.activeTabId = state.tabs[0]?.id ?? null;
          }
          const active = state.tabs.find((t) => t.id === state.activeTabId);
          Object.assign(state, mirrorFromTab(active));
        } else {
          state.tabs = [];
          state.activeTabId = null;
          Object.assign(state, emptyMirror());
        }

        if (state.savedRequests) {
          state.savedRequests = state.savedRequests.map((r) => {
            const { folderId, ...rest } = r as SavedRequest & {
              folderId?: string | null;
            };
            void folderId;
            return {
              ...rest,
              draft: normalizeDraft(rest.draft),
            };
          });
        }
        state.setHydrated(true);
      },
    }
  )
);
