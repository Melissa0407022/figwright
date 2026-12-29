import { z } from 'zod';

const groupName = z.string().trim().min(1).max(80);
const demoBinding = z.object({
  page: z.string().trim().max(500),
  state: z.string().trim().max(200),
});
const groupLayer = z.object({
  nodeId: z.string(),
  name: z.string(),
  type: z.string(),
  pageId: z.string(),
  pageName: z.string(),
  demo: demoBinding.nullable(),
});
const syncGroup = z.object({ name: groupName, layers: z.array(groupLayer) });
export const syncGroupsSchema = z.array(syncGroup);
export type SyncGroup = z.infer<typeof syncGroup>;

const request = z.object({ kind: z.literal('sync-groups-request'), id: z.string() });
export const syncGroupsRequest = z.discriminatedUnion('action', [
  request.extend({ action: z.literal('list') }),
  request.extend({ action: z.literal('save'), name: groupName }),
  request.extend({
    action: z.literal('bind'),
    name: groupName,
    nodeId: z.string(),
    demo: demoBinding,
  }),
]);
export type SyncGroupsRequest = z.infer<typeof syncGroupsRequest>;
type ActionOf<Message> = Message extends SyncGroupsRequest ? Omit<Message, 'kind' | 'id'> : never;
export type SyncGroupsAction = ActionOf<SyncGroupsRequest>;

const response = z.object({ kind: z.literal('sync-groups-response'), id: z.string() });
export const syncGroupsResponse = z.union([
  response.extend({ groups: syncGroupsSchema }),
  response.extend({ error: z.string() }),
]);
export type SyncGroupsResponse = z.infer<typeof syncGroupsResponse>;
