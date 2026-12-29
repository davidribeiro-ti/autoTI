import cron from 'node-cron';
import { listWorkflows, getWorkflow, getSettings } from '../storage.js';
import { runWorkflow } from './executor.js';

const activeTasks = new Map(); // key: `${workflowId}:${nodeId}` -> cron.ScheduledTask

export function syncScheduler() {
  // Stop all current tasks
  for (const task of activeTasks.values()) {
    try {
      task.stop();
    } catch {
      // ignore
    }
  }
  activeTasks.clear();

  const settings = getSettings();
  if (!settings.system.schedulerEnabled) {
    return 0;
  }

  const workflows = listWorkflows();
  let count = 0;

  for (const wf of workflows) {
    if (!wf.active) continue;
    const cronNodes = (wf.nodes || []).filter((n) => (n.data?.nodeType || n.type) === 'cron_trigger');

    for (const node of cronNodes) {
      const expression = String(node.data?.config?.expression || '').trim();
      if (!expression || !cron.validate(expression)) {
        console.warn(`[Scheduler] Expressão cron inválida no fluxo "${wf.name}": "${expression}"`);
        continue;
      }

      const timezone = node.data?.config?.timezone || 'America/Sao_Paulo';
      const key = `${wf.id}:${node.id}`;
      const task = cron.schedule(
        expression,
        async () => {
          const latest = getWorkflow(wf.id);
          if (!latest || !latest.active) return;
          console.log(`[Scheduler] Disparando fluxo "${latest.name}" (${expression})`);
          try {
            await runWorkflow(latest, {
              triggerSource: 'cron',
              triggerNodeId: node.id,
              triggerPayload: { scheduledAt: new Date().toISOString(), expression },
            });
          } catch (err) {
            console.error(`[Scheduler] Falha ao executar "${latest.name}":`, err.message);
          }
        },
        { timezone }
      );

      activeTasks.set(key, task);
      count++;
    }
  }

  return count;
}

export function getScheduledSummary() {
  return Array.from(activeTasks.keys());
}
