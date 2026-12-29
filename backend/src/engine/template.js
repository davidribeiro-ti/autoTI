import crypto from 'node:crypto';
import vm from 'node:vm';

/**
 * Safely evaluates template expressions like:
 *   {{ $input.status }}
 *   {{ $nodes["Health Check"].latencyMs }}
 *   {{ $trigger.body.host }}
 *   {{ $vars.SERVIDOR_ERP_IP }}
 *   {{ $workflow.name }}
 *   {{ $now }}
 *   {{ $uuid() }}
 */
export function evaluateExpression(expr, ctx = {}) {
  const trimmed = String(expr).trim();
  if (!trimmed) return '';

  const now = new Date();
  const sandbox = Object.assign(Object.create(null), {
    $input: ctx.input ?? {},
    $nodes: ctx.nodes ?? {},
    $trigger: ctx.trigger ?? {},
    $vars: ctx.vars ?? {},
    $assets: ctx.assets ?? {},
    $env: ctx.env ?? {},
    $workflow: {
      id: ctx.workflowId || '',
      name: ctx.workflowName || '',
    },
    $execution: {
      id: ctx.executionId || '',
      triggerSource: ctx.triggerSource || 'manual',
    },
    $now: now.toISOString(),
    $today: now.toISOString().slice(0, 10),
    $timestamp: now.getTime(),
    $uuid: () => crypto.randomUUID(),
    $base64: (val) => Buffer.from(String(val ?? ''), 'utf8').toString('base64'),
    $unbase64: (val) => Buffer.from(String(val ?? ''), 'base64').toString('utf8'),
    $json: (val) => JSON.stringify(val),
    JSON,
    Math,
    Date,
    Number,
    String,
    Boolean,
    Array,
    Object,
  });

  try {
    const context = vm.createContext(sandbox, {
      codeGeneration: { strings: false, wasm: false },
    });
    const script = new vm.Script(`(${trimmed})`);
    return script.runInContext(context, { timeout: 250 });
  } catch {
    return undefined;
  }
}

export function resolveValue(value, ctx) {
  if (typeof value === 'string') {
    const exactMatch = value.match(/^\s*\{\{([\s\S]+?)\}\}\s*$/);
    if (exactMatch) {
      const evaluated = evaluateExpression(exactMatch[1], ctx);
      return evaluated !== undefined ? evaluated : value;
    }

    if (!value.includes('{{')) return value;

    return value.replace(/\{\{([\s\S]+?)\}\}/g, (_full, expr) => {
      const evaluated = evaluateExpression(expr, ctx);
      if (evaluated === undefined || evaluated === null) return '';
      if (typeof evaluated === 'object') return JSON.stringify(evaluated);
      return String(evaluated);
    });
  }

  if (Array.isArray(value)) {
    return value.map((item) => resolveValue(item, ctx));
  }

  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = resolveValue(v, ctx);
    }
    return out;
  }

  return value;
}
