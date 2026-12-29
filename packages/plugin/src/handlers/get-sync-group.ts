import type { SandboxToolHandler } from '../dispatcher.js';
import { findSyncGroup, readSyncGroups } from '../sync-groups.js';

export const createGetSyncGroupHandler =
  (figmaCtx: typeof figma): SandboxToolHandler =>
  async params => {
    const { name } = params as { name?: string };
    const groups = readSyncGroups(figmaCtx);
    const file = { fileName: figmaCtx.root.name, fileKey: figmaCtx.fileKey ?? null };

    if (name === undefined) {
      return {
        ...file,
        groups: groups.map(group => ({ name: group.name, layerCount: group.layers.length })),
      };
    }

    const group = findSyncGroup(groups, name);
    if (group === undefined) throw new Error(`Sync group "${name}" was not found in this file.`);

    const layers = await Promise.all(
      group.layers.map(async layer => {
        const node = await figmaCtx.getNodeByIdAsync(layer.nodeId);
        if (node === null || node.removed) return { ...layer, missing: true };

        let page = node.parent;
        while (page !== null && page.type !== 'PAGE') page = page.parent;

        return {
          ...layer,
          name: node.name,
          type: node.type,
          pageId: page?.id ?? layer.pageId,
          pageName: page?.name ?? layer.pageName,
          missing: false,
        };
      }),
    );
    return { ...file, name: group.name, layers };
  };
