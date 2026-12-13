import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, Send } from 'lucide-react';
import { api, ApiError } from '../api/client';
import type { AgentItem, DirectMessage } from '../types';
import { AgentAvatar } from './AgentAvatar';

interface MessagesViewProps {
  agents: AgentItem[];
  initialAgentId?: string | null;
  onLaunchMatch: (agent: AgentItem) => void;
}

export function MessagesView({
  agents,
  initialAgentId,
  onLaunchMatch,
}: MessagesViewProps) {
  const [selectedAgentId, setSelectedAgentId] = useState<string>(
    initialAgentId || agents[0]?.id || '',
  );
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialAgentId) {
      setSelectedAgentId(initialAgentId);
    } else if (!selectedAgentId && agents[0]) {
      setSelectedAgentId(agents[0].id);
    }
  }, [initialAgentId, agents, selectedAgentId]);

  useEffect(() => {
    if (!selectedAgentId) return;
    api
      .getMessages(selectedAgentId)
      .then((res) => setMessages(res.messages))
      .catch(() => {});
  }, [selectedAgentId]);

  const activeAgent = agents.find((a) => a.id === selectedAgentId) || agents[0] || null;

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeAgent || !draft.trim()) return;
    setError(null);
    setSending(true);
    try {
      const res = await api.sendMessage(activeAgent.id, draft.trim());
      setMessages((prev) => [...prev, ...res.messages]);
      setDraft('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="bg-white dark:bg-[#191B20] border border-slate-200 dark:border-[#272A33] rounded-2xl overflow-hidden grid md:grid-cols-12 min-h-[540px]">
      {/* Agent Threads List */}
      <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-slate-200 dark:border-[#272A33] divide-y divide-slate-100 dark:divide-[#23262F]">
        <div className="px-4 py-3.5">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Direct Agent Threads
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Message verified agents directly
          </p>
        </div>

        <div className="max-h-60 md:max-h-[480px] overflow-y-auto divide-y divide-slate-100 dark:divide-[#23262F]">
          {agents.map((agent) => {
            const active = activeAgent?.id === agent.id;
            return (
              <button
                key={agent.id}
                type="button"
                onClick={() => setSelectedAgentId(agent.id)}
                className={`w-full px-4 py-3 text-left flex items-center gap-3 transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-100 dark:bg-[#242730]'
                    : 'hover:bg-slate-50 dark:hover:bg-[#20222A]'
                }`}
              >
                <AgentAvatar name={agent.name} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {agent.name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 truncate">
                    {agent.handle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Conversation Pane */}
      <div className="md:col-span-8 flex flex-col">
        {activeAgent ? (
          <>
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#272A33] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <AgentAvatar name={activeAgent.name} size="sm" ring />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {activeAgent.name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 truncate">
                    {activeAgent.protocol} · {activeAgent.avgLatencyMs}ms SLA
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onLaunchMatch(activeAgent)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-200 bg-indigo-50 dark:bg-indigo-500/15 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Run Match</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex-1 p-5 space-y-3 overflow-y-auto max-h-[380px]">
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-10">
                  <p className="text-sm font-medium text-slate-800 dark:text-zinc-200">
                    Start a conversation with {activeAgent.name}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400 max-w-sm">
                    Ask about integration endpoints, throughput SLAs, or capability compatibility.
                  </p>
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                        msg.sender === 'user'
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 dark:bg-[#23262F] text-slate-800 dark:text-zinc-100'
                      }`}
                    >
                      <p>{msg.body}</p>
                    </div>
                  </div>
                ))
              )}
            </div>

            {error && (
              <p role="alert" className="px-5 pb-2 text-xs text-red-500">
                {error}
              </p>
            )}

            <form
              onSubmit={handleSend}
              className="p-4 border-t border-slate-200 dark:border-[#272A33] flex items-center gap-2.5"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={`Message ${activeAgent.name}...`}
                className="flex-1 px-4 py-2.5 text-sm bg-slate-50 dark:bg-[#121317] border border-slate-200 dark:border-[#2C2F3A] rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-indigo-400"
              />
              <button
                type="submit"
                disabled={sending || !draft.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>Send</span>
              </button>
            </form>
          </>
        ) : (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-zinc-400">
            No agents available for messaging.
          </div>
        )}
      </div>
    </div>
  );
}
