// @vitest-environment happy-dom
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

import { createToolCall } from '../../protocol/bridge.js';
import { dispatchSandboxMessage } from '../../src/dispatcher.js';
import { createSandboxHandlers } from '../../src/handlers/registry.js';
import { handleSyncGroupsMessage } from '../../src/sync-groups.js';
import TabSyncGroups from '../../ui/components/TabSyncGroups.vue';

describe('Sync groups', () => {
  it('saves two canvas selections and lets the agent read a named group with no selection', async () => {
    const page = { id: '1:1', name: 'Designs', type: 'PAGE' };
    const otherPage = { id: '1:2', name: 'Scratch', type: 'PAGE' };
    const review = { id: '2:1', name: 'Review', type: 'FRAME', parent: page };
    const success = { id: '2:2', name: 'Success', type: 'FRAME', parent: page };
    const failure = { id: '2:3', name: 'Failure', type: 'FRAME', parent: page };
    const nodes = new Map([review, success, failure].map(layer => [layer.id, layer]));
    let stored = '';
    const host = {
      root: {
        name: 'Checkout',
        getPluginData: () => stored,
        setPluginData: (_key: string, value: string) => {
          stored = value;
        },
      },
      currentPage: { ...page, selection: [review, success] },
      getNodeByIdAsync: async (id: string) => nodes.get(id) ?? null,
    };
    const figmaCtx = host as unknown as typeof figma;
    const post = vi.spyOn(window.parent, 'postMessage').mockImplementation((envelope: unknown) => {
      const raw = (envelope as { pluginMessage: unknown }).pluginMessage;
      const reply = handleSyncGroupsMessage(figmaCtx, raw);
      window.dispatchEvent(new MessageEvent('message', { data: { pluginMessage: reply } }));
    });
    const panel = mount(TabSyncGroups, { props: { selectionCount: 2 } });
    const read = async (name?: string) =>
      dispatchSandboxMessage({
        raw: createToolCall({ id: 'read', method: 'get_sync_group', params: { name } }),
        handlers: createSandboxHandlers(figmaCtx),
        editorType: 'figma',
      });

    try {
      await flushPromises();
      await panel.get('#sync-group-name').setValue('结算流程');
      await panel.get('form').trigger('submit');
      expect(panel.findAll('li')).toHaveLength(2);

      host.currentPage.selection = [failure];
      await panel.setProps({ selectionCount: 1 });
      await panel.get('#sync-group-name').setValue('支付失败组');
      await panel.get('form').trigger('submit');
      expect(panel.findAll('option')).toHaveLength(2);

      await panel.get('li button:last-child').trigger('click');
      await panel.get('input[placeholder="/checkout 或 URL"]').setValue('/checkout');
      await panel.get('input[placeholder="例如支付失败"]').setValue('支付失败');
      await panel.findAll('form')[1]?.trigger('submit');
      expect(panel.text()).toContain('/checkout · 支付失败');

      await panel.get('#sync-active-group').setValue('结算流程');
      expect(panel.findAll('li')).toHaveLength(2);
      expect(panel.text()).not.toContain('/checkout');

      host.currentPage = { ...otherPage, selection: [] };
      failure.name = 'Payment failed';
      await panel.setProps({ selectionCount: 0 });

      expect(await read()).toMatchObject({
        reply: {
          result: {
            groups: [
              { name: '结算流程', layerCount: 2 },
              { name: '支付失败组', layerCount: 1 },
            ],
          },
        },
      });
      expect(await read('支付失败组')).toMatchObject({
        reply: {
          result: {
            name: '支付失败组',
            layers: [
              {
                nodeId: '2:3',
                name: 'Payment failed',
                pageId: '1:1',
                missing: false,
                demo: { page: '/checkout', state: '支付失败' },
              },
            ],
          },
        },
      });

      nodes.delete(failure.id);
      expect(await read('支付失败组')).toMatchObject({
        reply: { result: { layers: [{ nodeId: failure.id, missing: true }] } },
      });
    } finally {
      panel.unmount();
      post.mockRestore();
    }
  });
});
