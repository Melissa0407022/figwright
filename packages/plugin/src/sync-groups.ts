import {
  type SyncGroup,
  type SyncGroupsRequest,
  syncGroupsRequest,
  type SyncGroupsResponse,
  syncGroupsSchema,
} from '../protocol/sync-groups.js';

const storageKey = 'sync-groups-v1';

export const readSyncGroups = (figmaCtx: typeof figma): SyncGroup[] => {
  const stored = figmaCtx.root.getPluginData(storageKey);
  return stored === '' ? [] : syncGroupsSchema.parse(JSON.parse(stored));
};

export const findSyncGroup = (groups: SyncGroup[], name: string): SyncGroup | undefined =>
  groups.find(group => group.name.toLowerCase() === name.trim().toLowerCase());

const updateSyncGroups = (figmaCtx: typeof figma, request: SyncGroupsRequest): SyncGroup[] => {
  const groups = readSyncGroups(figmaCtx);
  if (request.action === 'list') return groups;

  const existing = findSyncGroup(groups, request.name);
  if (request.action === 'save') {
    if (existing !== undefined) throw new Error('这个组名已存在，请使用其他名称。');
    const page = figmaCtx.currentPage;
    if (page.selection.length === 0) throw new Error('请先在画布上选择图层。');
    groups.push({
      name: request.name,
      layers: page.selection.map(layer => ({
        nodeId: layer.id,
        name: layer.name,
        type: layer.type,
        pageId: page.id,
        pageName: page.name,
        demo: null,
      })),
    });
  } else {
    const layer = existing?.layers.find(item => item.nodeId === request.nodeId);
    if (layer === undefined) throw new Error('这个图层已不在同步组里。');
    const { page, state } = request.demo;
    layer.demo = page === '' && state === '' ? null : { page, state };
  }

  figmaCtx.root.setPluginData(storageKey, JSON.stringify(groups));
  return groups;
};

export const handleSyncGroupsMessage = (
  figmaCtx: typeof figma,
  raw: unknown,
): SyncGroupsResponse | null => {
  if (
    typeof raw !== 'object' ||
    raw === null ||
    !('kind' in raw) ||
    raw.kind !== 'sync-groups-request' ||
    !('id' in raw) ||
    typeof raw.id !== 'string'
  ) {
    return null;
  }
  const response = { kind: 'sync-groups-response', id: raw.id } as const;
  const request = syncGroupsRequest.safeParse(raw);
  if (!request.success) return { ...response, error: '请检查组名和绑定内容。' };
  try {
    return { ...response, groups: updateSyncGroups(figmaCtx, request.data) };
  } catch (err) {
    return { ...response, error: err instanceof Error ? err.message : String(err) };
  }
};
