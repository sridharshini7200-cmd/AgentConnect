import type { AgentItem, MatchCandidate } from '../src/types';

export interface MatchQueryInput {
  query?: string;
  requiredCapabilities: string[];
  maxLatencyMs?: number;
}

export function computeAgentMatches(
  agents: AgentItem[],
  input: MatchQueryInput,
): MatchCandidate[] {
  const normalizedRequired = Array.from(
    new Set(
      input.requiredCapabilities
        .map((c) => c.trim().toLowerCase())
        .filter(Boolean),
    ),
  );

  const queryTerms = (input.query || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3);

  const results: MatchCandidate[] = agents.map((agent) => {
    const agentCapMap = new Map<string, string>();
    for (const cap of agent.capabilities) {
      agentCapMap.set(cap.toLowerCase(), cap);
    }

    const matchedCapabilities: string[] = [];
    const missingCapabilities: string[] = [];

    for (const reqCap of normalizedRequired) {
      let matched = false;
      for (const [lowerCap, origCap] of agentCapMap.entries()) {
        if (lowerCap === reqCap || lowerCap.includes(reqCap) || reqCap.includes(lowerCap)) {
          matchedCapabilities.push(origCap);
          matched = true;
          break;
        }
      }
      if (!matched) {
        missingCapabilities.push(reqCap);
      }
    }

    // 1. Capability Score (0 - 55 pts)
    let capabilityScore = 0;
    if (normalizedRequired.length > 0) {
      const uniqueMatches = new Set(matchedCapabilities.map((c) => c.toLowerCase())).size;
      capabilityScore = (uniqueMatches / normalizedRequired.length) * 55;
    } else {
      capabilityScore = 25;
    }

    // 2. Semantic / Keyword Affinity (0 - 25 pts)
    const haystack = `${agent.name} ${agent.specialty} ${agent.description} ${agent.capabilities.join(' ')}`.toLowerCase();
    let keywordScore = 0;
    if (queryTerms.length > 0) {
      const hitCount = queryTerms.filter((term) => haystack.includes(term)).length;
      keywordScore = Math.min(25, (hitCount / Math.max(queryTerms.length, 3)) * 25);
    } else {
      keywordScore = 15;
    }

    // 3. Operational Reliability & Latency (0 - 20 pts)
    let opsScore = (agent.successRate / 100) * 12;
    if (agent.availability === 'available') {
      opsScore += 5;
    } else if (agent.availability === 'busy') {
      opsScore += 2;
    }
    if (input.maxLatencyMs && agent.avgLatencyMs > input.maxLatencyMs) {
      opsScore -= 4;
    } else if (agent.avgLatencyMs <= 450) {
      opsScore += 3;
    }

    const totalScore = Math.max(8, Math.min(99, Math.round(capabilityScore + keywordScore + opsScore)));

    const rationaleParts: string[] = [];
    if (normalizedRequired.length > 0) {
      rationaleParts.push(
        `Matched ${matchedCapabilities.length} of ${normalizedRequired.length} required capabilities`,
      );
    }
    if (agent.availability === 'available') {
      rationaleParts.push(`ready now (${agent.avgLatencyMs}ms avg latency)`);
    } else {
      rationaleParts.push(`status: ${agent.availability}`);
    }
    if (agent.verified) {
      rationaleParts.push(`${agent.successRate}% verified completion rate`);
    }

    return {
      agent,
      score: totalScore,
      matchedCapabilities: Array.from(new Set(matchedCapabilities)),
      missingCapabilities,
      rationale: rationaleParts.join(' · '),
    };
  });

  return results.sort((a, b) => b.score - a.score);
}
