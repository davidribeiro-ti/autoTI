import { EventEmitter } from 'node:events';
import { getSettings } from '../storage.js';

export const executionEvents = new EventEmitter();
executionEvents.setMaxListeners(100);

const activeRuns = new Map(); // executionId -> { workflowId, workflowName, startedAt, controller }
const pendingQueue = []; // Array<{ runFn, resolve, reject, meta }>

function getMaxConcurrent() {
  try {
    return Math.min(Math.max(Number(getSettings().system?.maxConcurrentRuns) || 5, 1), 30);
  } catch {
    return 5;
  }
}

function drainQueue() {
  const max = getMaxConcurrent();
  while (activeRuns.size < max && pendingQueue.length > 0) {
    const item = pendingQueue.shift();
    executeItem(item);
  }
}

function executeItem(item) {
  const { executionId, workflowId, workflowName, controller, runFn, resolve, reject } = item;
  activeRuns.set(executionId, {
    executionId,
    workflowId,
    workflowName,
    startedAt: new Date().toISOString(),
    controller,
  });

  Promise.resolve()
    .then(() => runFn(controller.signal))
    .then(resolve, reject)
    .finally(() => {
      activeRuns.delete(executionId);
      drainQueue();
    });
}

/**
 * Enqueues a workflow execution respecting concurrency limits.
 * Nested sub-workflows (depth > 0) bypass the queue to avoid deadlocks.
 */
export function enqueueExecution({ executionId, workflowId, workflowName, depth = 0 }, runFn) {
  const controller = new AbortController();

  if (depth > 0) {
    activeRuns.set(executionId, {
      executionId,
      workflowId,
      workflowName,
      startedAt: new Date().toISOString(),
      controller,
    });
    return Promise.resolve()
      .then(() => runFn(controller.signal))
      .finally(() => {
        activeRuns.delete(executionId);
      });
  }

  return new Promise((resolve, reject) => {
    const item = { executionId, workflowId, workflowName, controller, runFn, resolve, reject };
    if (activeRuns.size < getMaxConcurrent()) {
      executeItem(item);
    } else {
      pendingQueue.push(item);
    }
  });
}

export function cancelExecution(executionId) {
  const active = activeRuns.get(executionId);
  if (active) {
    active.controller.abort(new Error('Execução cancelada pelo operador.'));
    return { cancelled: true, state: 'running' };
  }
  const idx = pendingQueue.findIndex((p) => p.executionId === executionId);
  if (idx >= 0) {
    const [removed] = pendingQueue.splice(idx, 1);
    removed.controller.abort(new Error('Execução removida da fila pelo operador.'));
    removed.reject(new Error('Execução cancelada na fila.'));
    return { cancelled: true, state: 'queued' };
  }
  return { cancelled: false, state: 'not_found' };
}

export function cancelAllExecutions() {
  let count = 0;
  for (const active of activeRuns.values()) {
    active.controller.abort(new Error('Servidor encerrando — execução cancelada.'));
    count++;
  }
  while (pendingQueue.length > 0) {
    const removed = pendingQueue.shift();
    removed.reject(new Error('Servidor encerrando — fila cancelada.'));
    count++;
  }
  return count;
}

export function getQueueStats() {
  return {
    running: activeRuns.size,
    queued: pendingQueue.length,
    maxConcurrent: getMaxConcurrent(),
    activeExecutions: Array.from(activeRuns.values()).map((r) => ({
      executionId: r.executionId,
      workflowId: r.workflowId,
      workflowName: r.workflowName,
      startedAt: r.startedAt,
    })),
  };
}
