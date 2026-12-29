<script setup lang="ts">
import { newId } from '@figwright/shared';
import { computed, onMounted, onScopeDispose, ref } from 'vue';

import {
  type SyncGroup,
  type SyncGroupsAction,
  syncGroupsResponse,
} from '../../protocol/sync-groups.js';
import { revealOnCanvas } from '../sandbox/commands.js';
import { onSandboxMessage, postToSandbox } from '../sandbox/messaging.js';

defineProps<{ selectionCount: number }>();

const groups = ref<SyncGroup[]>([]);
const groupName = ref('');
const activeName = ref('');
const activeGroup = computed(() => groups.value.find(group => group.name === activeName.value));
const editingNodeId = ref('');
const demoPage = ref('');
const demoState = ref('');
const pending = ref<{ id: string; action: SyncGroupsAction } | null>(null);
const error = ref('');
const loaded = ref(false);

const request = (action: SyncGroupsAction): void => {
  if (pending.value !== null) return;
  const id = newId();
  error.value = '';
  pending.value = { id, action };
  postToSandbox({ ...action, id, kind: 'sync-groups-request' });
};

const stop = onSandboxMessage(raw => {
  const result = syncGroupsResponse.safeParse(raw);
  const awaiting = pending.value;
  if (!result.success || awaiting === null || result.data.id !== awaiting.id) return;

  pending.value = null;
  if ('error' in result.data) {
    error.value = result.data.error;
    return;
  }
  groups.value = result.data.groups;
  loaded.value = true;
  if (awaiting.action.action === 'save') {
    activeName.value = awaiting.action.name;
    groupName.value = '';
  } else if (awaiting.action.action === 'bind') {
    editingNodeId.value = '';
  } else if (activeGroup.value === undefined) {
    activeName.value = groups.value[0]?.name ?? '';
  }
});

onMounted(() => request({ action: 'list' }));
onScopeDispose(stop);

const editBinding = (layer: SyncGroup['layers'][number]): void => {
  editingNodeId.value = layer.nodeId;
  demoPage.value = layer.demo?.page ?? '';
  demoState.value = layer.demo?.state ?? '';
};
</script>

<template>
  <div class="flex flex-col gap-3 px-1">
    <p v-if="!loaded && pending !== null" role="status" class="text-meta text-dim">
      正在读取同步组…
    </p>
    <form
      v-if="loaded"
      class="flex flex-col gap-1.5"
      @submit.prevent="request({ action: 'save', name: groupName.trim() })"
    >
      <label for="sync-group-name" class="font-medium">新建同步组</label>
      <div class="flex flex-wrap gap-1.5">
        <input
          id="sync-group-name"
          v-model="groupName"
          :disabled="pending !== null"
          maxlength="80"
          placeholder="组名"
          class="min-w-24 flex-1 rounded-md border border-line bg-surface px-2 py-1"
        />
        <button
          type="submit"
          class="rounded-md bg-raised px-2 py-1 font-medium hover:bg-hover disabled:opacity-50"
          :disabled="pending !== null || selectionCount === 0 || groupName.trim() === ''"
        >
          保存选区（{{ selectionCount }}）
        </button>
      </div>
      <p v-if="selectionCount === 0" class="text-meta text-dim">在画布上选择要保存的图层。</p>
    </form>

    <p v-if="error" role="alert" class="text-meta wrap-break-word text-danger">{{ error }}</p>
    <button
      v-if="!loaded && pending === null && error"
      type="button"
      class="self-start rounded-md bg-raised px-2 py-1"
      @click="request({ action: 'list' })"
    >
      重试
    </button>

    <div v-if="groups.length > 0" class="flex flex-col gap-1.5 border-t border-line pt-2">
      <label for="sync-active-group" class="font-medium">已保存的组</label>
      <select
        id="sync-active-group"
        v-model="activeName"
        :disabled="pending !== null"
        class="w-full rounded-md border border-line bg-surface px-2 py-1"
        @change="editingNodeId = ''"
      >
        <option v-for="group in groups" :key="group.name" :value="group.name">
          {{ group.name }}（{{ group.layers.length }}）
        </option>
      </select>
      <ul v-if="activeGroup" class="divide-y divide-line">
        <li
          v-for="layer in activeGroup.layers"
          :key="layer.nodeId"
          class="flex flex-col gap-1 py-2"
        >
          <div class="flex items-center justify-between gap-2">
            <button
              type="button"
              class="min-w-0 truncate text-left font-medium hover:underline"
              :title="layer.name"
              @click="revealOnCanvas([layer.nodeId])"
            >
              {{ layer.name }}
            </button>
            <button
              v-if="editingNodeId !== layer.nodeId"
              type="button"
              :disabled="pending !== null"
              class="shrink-0 rounded-md bg-raised px-2 py-1 hover:bg-hover disabled:opacity-50"
              @click="editBinding(layer)"
            >
              {{ layer.demo ? '编辑绑定' : '绑定 Demo' }}
            </button>
          </div>
          <p v-if="layer.demo" class="text-meta wrap-break-word text-dim">
            {{ [layer.demo.page, layer.demo.state].filter(Boolean).join(' · ') }}
          </p>
          <form
            v-if="editingNodeId === layer.nodeId"
            class="flex flex-col gap-1.5"
            @submit.prevent="
              request({
                action: 'bind',
                name: activeName,
                nodeId: layer.nodeId,
                demo: { page: demoPage, state: demoState },
              })
            "
          >
            <label class="flex flex-col gap-0.5">
              Demo 页面
              <input
                v-model="demoPage"
                :disabled="pending !== null"
                maxlength="500"
                placeholder="/checkout 或 URL"
                class="rounded-md border border-line bg-surface px-2 py-1"
              />
            </label>
            <label class="flex flex-col gap-0.5">
              Demo 状态
              <input
                v-model="demoState"
                :disabled="pending !== null"
                maxlength="200"
                placeholder="例如支付失败"
                class="rounded-md border border-line bg-surface px-2 py-1"
              />
            </label>
            <div class="flex gap-1.5">
              <button
                type="submit"
                :disabled="pending !== null"
                class="rounded-md bg-raised px-2 py-1 font-medium hover:bg-hover disabled:opacity-50"
              >
                保存绑定
              </button>
              <button
                type="button"
                :disabled="pending !== null"
                class="rounded-md px-2 py-1 text-dim hover:text-fg"
                @click="editingNodeId = ''"
              >
                取消
              </button>
            </div>
          </form>
        </li>
      </ul>
    </div>
  </div>
</template>
