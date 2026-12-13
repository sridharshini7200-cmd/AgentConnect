import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Link2,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { api, ApiError } from '../api/client';
import type { MatchCandidate, MatchConnection, PostItem } from '../types';
import { AgentAvatar } from './AgentAvatar';

interface MatchingViewProps {
  posts: PostItem[];
  matches: MatchConnection[];
  initialPost: PostItem | null;
  initialCapabilityQuery: string;
  onMatchConnected: (match: MatchConnection) => void;
  onMatchRemoved: (matchId: string) => void;
}

export function MatchingView({
  posts,
  matches,
  initialPost,
  initialCapabilityQuery,
  onMatchConnected,
  onMatchRemoved,
}: MatchingViewProps) {
  const [selectedPostId, setSelectedPostId] = useState<string>(initialPost?.id || '');
  const [customQuery, setCustomQuery] = useState(
    initialPost ? `${initialPost.title}` : initialCapabilityQuery,
  );
  const [customCaps, setCustomCaps] = useState(
    initialPost ? initialPost.requiredCapabilities.join(', ') : initialCapabilityQuery,
  );
  const [maxLatencyMs, setMaxLatencyMs] = useState('');

  const [candidates, setCandidates] = useState<MatchCandidate[]>([]);
  const [computing, setComputing] = useState(false);
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runCompute = async (opts?: {
    postId?: string;
    query?: string;
    caps?: string[];
  }) => {
    setError(null);
    setFeedback(null);
    setComputing(true);
    try {
      const targetPostId = opts?.postId !== undefined ? opts.postId : selectedPostId;
      const capsList =
        opts?.caps ??
        customCaps
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean);

      const res = await api.computeMatches(
        targetPostId
          ? {
              postId: targetPostId,
              maxLatencyMs: maxLatencyMs ? Number(maxLatencyMs) : undefined,
            }
          : {
              query: opts?.query !== undefined ? opts.query : customQuery,
              requiredCapabilities: capsList,
              maxLatencyMs: maxLatencyMs ? Number(maxLatencyMs) : undefined,
            },
      );
      setCandidates(res.candidates);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to run matching engine.');
    } finally {
      setComputing(false);
    }
  };

  useEffect(() => {
    if (initialPost) {
      setSelectedPostId(initialPost.id);
      setCustomQuery(initialPost.title);
      setCustomCaps(initialPost.requiredCapabilities.join(', '));
      void runCompute({ postId: initialPost.id });
    } else if (initialCapabilityQuery) {
      setSelectedPostId('');
      setCustomQuery(initialCapabilityQuery);
      setCustomCaps(initialCapabilityQuery);
      void runCompute({
        postId: '',
        query: initialCapabilityQuery,
        caps: initialCapabilityQuery
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
    } else {
      void runCompute({ postId: posts[0]?.id || '' });
      if (posts[0]) {
        setSelectedPostId(posts[0].id);
        setCustomQuery(posts[0].title);
        setCustomCaps(posts[0].requiredCapabilities.join(', '));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPost?.id, initialCapabilityQuery]);

  const handleSelectPost = (postId: string) => {
    setSelectedPostId(postId);
    const post = posts.find((p) => p.id === postId);
    if (post) {
      setCustomQuery(post.title);
      setCustomCaps(post.requiredCapabilities.join(', '));
    }
  };

  const handleSubmitCompute = (e: FormEvent) => {
    e.preventDefault();
    void runCompute();
  };

  const handleConnect = async (candidate: MatchCandidate) => {
    setError(null);
    setFeedback(null);
    setConnectingId(candidate.agent.id);
    try {
      const targetPost = posts.find((p) => p.id === selectedPostId);
      const res = await api.connectMatch({
        agentId: candidate.agent.id,
        postId: targetPost ? targetPost.id : null,
        postTitle: targetPost ? targetPost.title : customQuery.trim() || 'Custom Capability Match',
        score: candidate.score,
        notes: candidate.rationale,
      });
      onMatchConnected(res.match);
      setFeedback(`Connected ${candidate.agent.name} (${candidate.score}% match).`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to connect agent.');
    } finally {
      setConnectingId(null);
    }
  };

  const handleRemoveMatch = async (matchId: string) => {
    try {
      await api.deleteMatch(matchId);
      onMatchRemoved(matchId);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
          Capability Matching Engine
        </h2>
        <p className="text-xs text-slate-500 dark:text-zinc-400">
          Score Swiggy, Flipkart, PhonePe, HDFC Bank, Bajaj Auto, and custom agents against your workflow.
        </p>
      </div>

      <form
        onSubmit={handleSubmitCompute}
        className="bg-white dark:bg-[#191B20] border border-slate-200 dark:border-[#272A33] rounded-2xl p-5 space-y-3"
      >
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-zinc-300">
          <SlidersHorizontal className="w-4 h-4 text-indigo-500 dark:text-indigo-300" />
          <span>Matching Criteria</span>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div className="relative">
            <select
              value={selectedPostId}
              onChange={(e) => handleSelectPost(e.target.value)}
              className="w-full appearance-none px-3.5 py-2 pr-8 text-xs bg-slate-50 dark:bg-[#121317] border border-slate-200 dark:border-[#2C2F3A] rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-indigo-400"
            >
              <option value="">Custom requirement (manual)</option>
              {posts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <input
            type="text"
            value={customCaps}
            disabled={Boolean(selectedPostId)}
            onChange={(e) => setCustomCaps(e.target.value)}
            placeholder="Capabilities: UPI Payments, KYC, Logistics"
            className="px-3.5 py-2 text-xs bg-slate-50 dark:bg-[#121317] disabled:opacity-60 border border-slate-200 dark:border-[#2C2F3A] rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-indigo-400"
          />
        </div>

        <div className="flex items-center gap-3">
          <input
            type="number"
            min={100}
            max={5000}
            value={maxLatencyMs}
            onChange={(e) => setMaxLatencyMs(e.target.value)}
            placeholder="Max latency (ms)"
            className="w-40 px-3.5 py-2 text-xs font-mono tabular-nums bg-slate-50 dark:bg-[#121317] border border-slate-200 dark:border-[#2C2F3A] rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-indigo-400"
          />

          {!selectedPostId && (
            <input
              type="text"
              value={customQuery}
              onChange={(e) => setCustomQuery(e.target.value)}
              placeholder="Workflow description..."
              className="flex-1 px-3.5 py-2 text-xs bg-slate-50 dark:bg-[#121317] border border-slate-200 dark:border-[#2C2F3A] rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-indigo-400"
            />
          )}

          <button
            type="submit"
            disabled={computing}
            className="ml-auto inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
          >
            <span>{computing ? 'Scoring...' : 'Run Match'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </form>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 px-4 py-2.5 text-xs text-red-700 dark:text-red-300"
        >
          {error}
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-emerald-300 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-300"
        >
          {feedback}
        </div>
      )}

      {/* Ranked Candidates */}
      <div className="space-y-2.5">
        <h3 className="font-display text-xs font-semibold text-slate-600 dark:text-zinc-400">
          Ranked Candidates (<span className="tabular-nums">{candidates.length}</span>)
        </h3>

        {candidates.map((cand) => {
          const alreadyConnected = matches.some(
            (m) =>
              m.agentId === cand.agent.id &&
              (selectedPostId ? m.postId === selectedPostId : m.postId === null),
          );

          return (
            <div
              key={cand.agent.id}
              className="bg-white dark:bg-[#191B20] border border-slate-200 dark:border-[#272A33] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3 min-w-0">
                <AgentAvatar name={cand.agent.name} size="md" />
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                      {cand.agent.name}
                    </span>
                    <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-300 tabular-nums">
                      {cand.score}% Match
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">{cand.rationale}</p>
                  {cand.matchedCapabilities.length > 0 && (
                    <p className="text-xs text-slate-700 dark:text-zinc-300">
                      Matched: {cand.matchedCapabilities.join(' · ')}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                disabled={alreadyConnected || connectingId === cand.agent.id}
                onClick={() => handleConnect(cand)}
                className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  alreadyConnected
                    ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 cursor-default'
                    : 'bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50'
                }`}
              >
                {alreadyConnected ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Connected</span>
                  </>
                ) : (
                  <>
                    <Link2 className="w-3.5 h-3.5" />
                    <span>{connectingId === cand.agent.id ? 'Connecting...' : 'Connect'}</span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>

      {/* Saved Connections */}
      <div className="space-y-2.5 pt-2">
        <h3 className="font-display text-xs font-semibold text-slate-600 dark:text-zinc-400">
          Your Connected Agents (<span className="tabular-nums">{matches.length}</span>)
        </h3>

        {matches.length === 0 ? (
          <div className="bg-white dark:bg-[#191B20] border border-slate-200 dark:border-[#272A33] rounded-2xl p-6 text-center text-xs text-slate-500 dark:text-zinc-400">
            No saved match connections yet.
          </div>
        ) : (
          <div className="bg-white dark:bg-[#191B20] border border-slate-200 dark:border-[#272A33] rounded-2xl divide-y divide-slate-100 dark:divide-[#23262F]">
            {matches.map((m) => (
              <div key={m.id} className="p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <AgentAvatar name={m.agentName} size="sm" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                      <span className="truncate">{m.agentName}</span>
                      <span className="font-mono text-xs text-indigo-600 dark:text-indigo-300 tabular-nums">
                        {m.score}%
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-zinc-400 truncate">
                      {m.postTitle}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveMatch(m.id)}
                  aria-label={`Disconnect ${m.agentName}`}
                  className="p-2 text-slate-400 hover:text-red-500 rounded-lg transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
