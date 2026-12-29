export type Tab = 'activity' | 'context' | 'sync-groups' | 'debug';

/** Tab order drives both the button row and the sliding indicator's offset. */
export const TABS = [
  ['activity', 'Activity'],
  ['context', 'Context'],
  ['sync-groups', '同步组'],
  ['debug', 'Debug'],
] as const satisfies ReadonlyArray<readonly [Tab, string]>;
