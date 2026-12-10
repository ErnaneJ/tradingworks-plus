<script lang="ts">
  import type { TrackedState } from '../../lib/storage/schema';
  import { t } from '../../lib/i18n';
  import { clockAt } from '../../lib/domain/time';
  import { settingsStore } from '../../lib/storage/stores';

  export let workedMinutes: number;
  export let status: TrackedState['status'];
  export let lastUpdatedAt: number | null;

  $: remainingMinutes = $settingsStore.dailyRequiredWorkMinutes - workedMinutes;

  // Use the time of the poll that computed workedMinutes so the estimate stays stable between polls.
  $: finishTime = (status === 'working' || status === 'on-break') && remainingMinutes > 0
    ? clockAt(new Date((lastUpdatedAt ?? Date.now()) + remainingMinutes * 60_000), $settingsStore.timeZone).time.slice(0, 5)
    : null;
</script>

{#if finishTime}
  <p class="estimate">{$t('popup.estimatedFinishLabel', { time: finishTime })}</p>
{/if}

<style>
  .estimate {
    font-size: 12px;
    color: var(--color-text-muted);
    margin: 0;
    text-align: center;
  }
</style>
