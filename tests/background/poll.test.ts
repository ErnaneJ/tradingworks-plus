import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OffscreenResponse } from '../../src/lib/messaging';
import { DISPATCH_LEDGER_KEY, SETTINGS_KEY, STATE_KEY } from '../../src/lib/storage/schema';

vi.mock('../../src/lib/notify/dispatch', () => ({ dispatchEvents: vi.fn() }));

describe('background attendance refresh', () => {
  type Listener = Parameters<typeof chrome.runtime.onMessage.addListener>[0];
  let onMessage: Listener;
  let storage: Record<string, unknown>;
  let fastResponse: OffscreenResponse;

  beforeEach(async () => {
    vi.resetModules();
    vi.useFakeTimers();
    storage = {};
    vi.stubGlobal('chrome', {
      runtime: {
        ContextType: { OFFSCREEN_DOCUMENT: 'OFFSCREEN_DOCUMENT' },
        getContexts: async () => [{}],
        onInstalled: { addListener: vi.fn() },
        onStartup: { addListener: vi.fn() },
        onMessage: { addListener: (listener: Listener) => { onMessage = listener; } },
        sendMessage: async (request: { type: string }) => request.type === 'poll-fast' ? fastResponse : { ok: false },
      },
      alarms: { clear: vi.fn(), create: vi.fn(), get: vi.fn(), onAlarm: { addListener: vi.fn() } },
      action: { setBadgeText: vi.fn(), setBadgeBackgroundColor: vi.fn() },
      storage: {
        local: {
          get: async (key: string) => ({ [key]: storage[key] }),
          set: async (values: Record<string, unknown>) => { Object.assign(storage, values); },
        },
        onChanged: { addListener: vi.fn() },
      },
    });
    await import('../../src/background/index');
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it.each([
    { timeZone: 'America/Sao_Paulo', instant: '2026-07-14T13:30:00Z', punch: '10:00', day: '2026-07-14' },
    { timeZone: 'Europe/Lisbon', instant: '2026-07-14T23:40:00Z', punch: '00:10', day: '2026-07-15' },
    { timeZone: 'Europe/Lisbon', instant: '2026-12-10T10:30:00Z', punch: '10:00', day: '2026-12-10' },
  ])('uses $timeZone for worked time and the notification date at $instant', async ({ timeZone, instant, punch, day }) => {
    vi.setSystemTime(new Date(instant));
    storage[SETTINGS_KEY] = { timeZone };
    fastResponse = {
      ok: true,
      fastData: {
        clockInOut: { loggedIn: true, punchTimes: [punch], statusLabel: null },
        timeBankMinutes: null,
        home: { ok: false },
      },
    };

    await new Promise((resolve) => onMessage({ type: 'request-refresh' }, {}, resolve));

    expect(storage[STATE_KEY]).toMatchObject({ workedMinutes: 30, punches: [{ time: punch, kind: 'in' }] });
    expect(storage[DISPATCH_LEDGER_KEY]).toMatchObject({ date: day });
  });
});
