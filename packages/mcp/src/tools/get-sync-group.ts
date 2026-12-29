import { z } from 'zod';

import type { ToolSpec } from './spec.js';

export const getSyncGroupTool: ToolSpec = {
  name: 'get_sync_group',
  description:
    'Read a named group saved by the designer in the Figwright 同步组 tab of the active Figma file. ' +
    'Works with an empty canvas selection and across pages in the same file. Returns each saved ' +
    'layer ID, current name and page, and its demo page and state when bound. Skip layers marked ' +
    'missing. Use get_design_context with a returned nodeId for design details. Omit name to list ' +
    'saved group names and their layer counts.',
  inputSchema: z.object({
    name: z.string().min(1).optional().describe('Name of a saved sync group'),
  }),
  kind: 'read',
};
