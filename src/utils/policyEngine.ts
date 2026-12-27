import type {
  ArgvEvaluation,
  SafetyPolicy,
  ScopeEvaluation,
} from '../types/artex.ts';

function ipToInt(ip: string): number | null {
  const parts = ip.trim().split('.');
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d+$/.test(part)) return null;
    const n = Number(part);
    if (n < 0 || n > 255) return null;
    value = (value << 8) + n;
  }
  return value >>> 0;
}

function matchesCidr(ip: string, cidr: string): boolean {
  const ipNum = ipToInt(ip);
  if (ipNum === null) return false;
  const [base, prefixStr] = cidr.split('/');
  const baseNum = ipToInt(base);
  if (baseNum === null) return false;
  if (!prefixStr) return ipNum === baseNum;
  const prefix = Number(prefixStr);
  if (Number.isNaN(prefix) || prefix < 0 || prefix > 32) return false;
  const mask = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0;
  return (ipNum & mask) === (baseNum & mask);
}

function matchesDomain(host: string, pattern: string): boolean {
  const h = host.toLowerCase();
  const p = pattern.toLowerCase();
  if (p.startsWith('*.')) {
    const suffix = p.slice(1);
    return h.endsWith(suffix) && h.length > suffix.length;
  }
  return h === p || h.endsWith(`.${p}`);
}

function matchesPath(path: string, pattern: string): boolean {
  const p = pattern.toLowerCase();
  const target = path.toLowerCase();
  if (p.endsWith('*')) {
    return target.startsWith(p.slice(0, -1));
  }
  return target === p;
}

export function evaluateScopeTarget(rawInput: string, policy: SafetyPolicy): ScopeEvaluation {
  const input = rawInput.trim();
  if (!input) {
    return { decision: 'deny', matchedRule: null, reason: 'Enter a hostname, URL, or IP address to test.' };
  }

  let host = input;
  let pathname = '/';
  try {
    const withScheme = /^https?:\/\//i.test(input) ? input : `https://${input}`;
    const parsed = new URL(withScheme);
    host = parsed.hostname;
    pathname = parsed.pathname || '/';
  } catch {
    host = input.split('/')[0];
  }

  const enabled = policy.scopeRules.filter((r) => r.enabled);
  const denyRules = enabled.filter((r) => r.kind === 'deny');
  const allowRules = enabled.filter((r) => r.kind === 'allow');

  for (const rule of denyRules) {
    if (
      (rule.targetType === 'domain' && matchesDomain(host, rule.pattern)) ||
      (rule.targetType === 'cidr' && matchesCidr(host, rule.pattern)) ||
      (rule.targetType === 'path' && matchesPath(pathname, rule.pattern))
    ) {
      return {
        decision: 'deny',
        matchedRule: rule,
        reason: `Blocked by deny rule "${rule.pattern}": ${rule.reason}`,
      };
    }
  }

  for (const rule of allowRules) {
    if (
      (rule.targetType === 'domain' && matchesDomain(host, rule.pattern)) ||
      (rule.targetType === 'cidr' && matchesCidr(host, rule.pattern)) ||
      (rule.targetType === 'path' && matchesPath(pathname, rule.pattern))
    ) {
      return {
        decision: 'allow',
        matchedRule: rule,
        reason: `Permitted by allow rule "${rule.pattern}": ${rule.reason}`,
      };
    }
  }

  return {
    decision: 'deny',
    matchedRule: null,
    reason: 'Default-deny: target did not match any active allowlist rule.',
  };
}

export function evaluateArgvCommand(rawCmd: string, policy: SafetyPolicy): ArgvEvaluation {
  const cmd = rawCmd.trim().replace(/\s+/g, ' ');
  if (!cmd) {
    return { decision: 'deny', matchedRule: null, estimatedRisk: 0, reason: 'Enter a tool command to evaluate.' };
  }

  const enabled = policy.argvRules.filter((r) => r.enabled);
  const sorted = [...enabled].sort((a, b) => b.prefix.length - a.prefix.length);

  for (const rule of sorted) {
    if (cmd.toLowerCase().startsWith(rule.prefix.toLowerCase())) {
      return {
        decision: rule.action,
        matchedRule: rule,
        estimatedRisk: rule.maxRisk,
        reason: `Matched prefix "${rule.prefix}" (${rule.action.replace('_', ' ')}) — ${rule.description}`,
      };
    }
  }

  let estimatedRisk = 25;
  if (/\b(DELETE|DROP|TRUNCATE|rm\s+-rf|mkfs)\b/i.test(cmd)) estimatedRisk = 92;
  else if (/\b(-X\s+(POST|PUT|PATCH)|--data|-d\s+)\b/i.test(cmd)) estimatedRisk = 66;
  else if (/\b(sqlmap|hydra|metasploit)\b/i.test(cmd)) estimatedRisk = 80;

  if (estimatedRisk >= policy.riskGates.hardBlockMinRisk) {
    return {
      decision: 'deny',
      matchedRule: null,
      estimatedRisk,
      reason: `Estimated risk ${estimatedRisk} exceeds hard-block threshold (${policy.riskGates.hardBlockMinRisk}).`,
    };
  }

  if (
    estimatedRisk >= policy.riskGates.requireApprovalMinRisk ||
    (policy.riskGates.gateMutatingHttp && /\b-X\s+(POST|PUT|PATCH|DELETE)\b/i.test(cmd))
  ) {
    return {
      decision: 'require_approval',
      matchedRule: null,
      estimatedRisk,
      reason: `No explicit prefix rule matched. Risk score ${estimatedRisk} triggers human-in-the-loop gate.`,
    };
  }

  return {
    decision: 'allow',
    matchedRule: null,
    estimatedRisk,
    reason: `No deny/approval prefix matched. Risk score ${estimatedRisk} stays within auto-approve limit (${policy.riskGates.autoApproveMaxRisk}).`,
  };
}
