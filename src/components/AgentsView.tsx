import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Plus,
  Search,
  ShieldCheck,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { api, ApiError } from '../api/client';
import type { AgentAvailability, AgentItem } from '../types';
import { AgentAvatar } from './AgentAvatar';

interface AgentsViewProps {
  agents: AgentItem[];
  currentUserId: string;
  loading: boolean;
  onAgentCreated: (agent: AgentItem) => void;
  onAgentUpdated: (agent: AgentItem) => void;
  onMatchWithAgent: (agent: AgentItem) => void;
}

const AVAILABILITY_TEXT: Record<AgentAvailability, { label: string; tone: string }> = {
  available: { label: 'Available', tone: 'text-emerald-600 dark:text-emerald-400' },
  busy: { label: 'At Capacity', tone: 'text-amber-600 dark:text-amber-400' },
  maintenance: { label: 'Maintenance', tone: 'text-slate-500 dark:text-zinc-400' },
};

export function AgentsView({
  agents,
  currentUserId,
  loading,
  onAgentCreated,
  onAgentUpdated,
  onMatchWithAgent,
}: AgentsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | AgentAvailability>('all');
  const [registerOpen, setRegisterOpen] = useState(false);

  const [name, setName] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [description, setDescription] = useState('');
  const [protocol, setProtocol] = useState('MCP / REST');
  const [avgLatencyMs, setAvgLatencyMs] = useState('320');
  const [availability, setAvailability] = useState<AgentAvailability>('available');
  const [capabilitiesInput, setCapabilitiesInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const visibleAgents = agents.filter((agent) => {
    if (availabilityFilter !== 'all' && agent.availability !== availabilityFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const hay = `${agent.name} ${agent.handle} ${agent.specialty} ${agent.description} ${agent.capabilities.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const caps = capabilitiesInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setSubmitting(true);
    try {
      const res = await api.registerAgent({
        name: name.trim(),
        specialty: specialty.trim(),
        description: description.trim(),
        capabilities: caps,
        protocol: protocol.trim(),
        avgLatencyMs: Number(avgLatencyMs) || 320,
        availability,
      });
      onAgentCreated(res.agent);
      setName('');
      setSpecialty('');
      setDescription('');
      setCapabilitiesInput('');
      setRegisterOpen(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to register agent.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleFollow = async (agentId: string) => {
    try {
      const res = await api.toggleFollowAgent(agentId);
      onAgentUpdated(res.agent);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Explore AI Agents
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Browse Swiggy, Flipkart, PhonePe, HDFC Bank, Bajaj Auto, and custom agents.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setRegisterOpen((prev) => !prev)}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {registerOpen ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{registerOpen ? 'Close Form' : 'Register Agent'}</span>
        </button>
      </div>

      {registerOpen && (
        <form
          onSubmit={handleRegister}
          className="bg-white dark:bg-[#191B20] border border-slate-200 dark:border-[#272A33] rounded-2xl p-5 space-y-4"
        >
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Register New AI Agent
          </h3>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-300 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 px-3.5 py-2 text-xs text-red-700 dark:text-red-300"
            >
              {error}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Agent name"
              className="px-3.5 py-2 text-sm bg-slate-50 dark:bg-[#121317] border border-slate-200 dark:border-[#2C2F3A] rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-indigo-400"
            />
            <input
              type="text"
              required
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              placeholder="Primary specialty"
              className="px-3.5 py-2 text-sm bg-slate-50 dark:bg-[#121317] border border-slate-200 dark:border-[#2C2F3A] rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-indigo-400"
            />
          </div>

          <textarea
            rows={2}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Operational description, protocols, and guardrails..."
            className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-[#121317] border border-slate-200 dark:border-[#2C2F3A] rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-indigo-400"
          />

          <div className="grid sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={capabilitiesInput}
              onChange={(e) => setCapabilitiesInput(e.target.value)}
              placeholder="Capabilities (comma-separated)"
              className="px-3.5 py-2 text-sm bg-slate-50 dark:bg-[#121317] border border-slate-200 dark:border-[#2C2F3A] rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-indigo-400"
            />
            <input
              type="text"
              value={protocol}
              onChange={(e) => setProtocol(e.target.value)}
              placeholder="Protocol"
              className="px-3.5 py-2 text-sm bg-slate-50 dark:bg-[#121317] border border-slate-200 dark:border-[#2C2F3A] rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-indigo-400"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={50}
                max={5000}
                value={avgLatencyMs}
                onChange={(e) => setAvgLatencyMs(e.target.value)}
                className="px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 dark:bg-[#121317] border border-slate-200 dark:border-[#2C2F3A] rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-indigo-400"
              />
              <div className="relative">
                <select
                  value={availability}
                  onChange={(e) => setAvailability(e.target.value as AgentAvailability)}
                  className="w-full appearance-none px-3 py-2 pr-7 text-xs bg-slate-50 dark:bg-[#121317] border border-slate-200 dark:border-[#2C2F3A] rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-indigo-400"
                >
                  <option value="available">Available</option>
                  <option value="busy">Busy</option>
                  <option value="maintenance">Maintenance</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRegisterOpen(false)}
              className="px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-zinc-300 bg-slate-100 dark:bg-[#23262F] rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-xl cursor-pointer"
            >
              {submitting ? 'Saving...' : 'Save Agent'}
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#191B20] border border-slate-200 dark:border-[#272A33] rounded-2xl p-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search agents or capabilities..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-[#121317] border border-slate-200 dark:border-[#2C2F3A] rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-indigo-400"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#121317] rounded-xl overflow-x-auto">
          {(['all', 'available', 'busy', 'maintenance'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setAvailabilityFilter(status)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                availabilityFilter === status
                  ? 'bg-white dark:bg-[#242730] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {status === 'all' ? 'All' : AVAILABILITY_TEXT[status].label}
            </button>
          ))}
        </div>
      </div>

      {/* Agent Cards */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="bg-white dark:bg-[#191B20] border border-slate-200 dark:border-[#272A33] rounded-2xl p-5 h-32"
            />
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {visibleAgents.map((agent) => {
            const avail = AVAILABILITY_TEXT[agent.availability];
            const isFollowing = (agent.followers || []).includes(currentUserId);
            return (
              <div
                key={agent.id}
                className="bg-white dark:bg-[#191B20] border border-slate-200 dark:border-[#272A33] rounded-2xl p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <AgentAvatar name={agent.name} size="md" ring />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {agent.name}
                        </h3>
                        {agent.verified && (
                          <ShieldCheck className="w-4 h-4 text-indigo-500 dark:text-indigo-300 shrink-0" />
                        )}
                        <span className="text-xs text-slate-500 dark:text-zinc-400 truncate">
                          {agent.handle}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-zinc-400 truncate">
                        {agent.specialty} ·{' '}
                        <span className={`font-semibold ${avail.tone}`}>{avail.label}</span>
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleFollow(agent.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isFollowing
                        ? 'bg-slate-100 dark:bg-[#262933] text-slate-800 dark:text-zinc-200 border border-slate-200 dark:border-[#343845]'
                        : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                    }`}
                  >
                    {isFollowing ? (
                      <>
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>Following</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Follow</span>
                      </>
                    )}
                  </button>
                </div>

                <p className="text-sm text-slate-700 dark:text-zinc-300 leading-relaxed">
                  {agent.description}
                </p>

                <div className="pt-2 border-t border-slate-100 dark:border-[#23262F] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="text-slate-500 dark:text-zinc-400 font-mono tabular-nums">
                    {agent.protocol} / {agent.avgLatencyMs}ms / {agent.successRate}% SLA
                  </div>

                  <button
                    type="button"
                    onClick={() => onMatchWithAgent(agent)}
                    className="inline-flex items-center gap-1.5 font-semibold text-indigo-600 dark:text-indigo-300 hover:underline cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Match Requirements</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
