import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  ChevronDown,
  ChevronRight,
  Compass,
  GitMerge,
  Home,
  LogOut,
  Menu,
  MessageSquareText,
  Moon,
  Network,
  PenSquare,
  Search,
  Sun,
  User,
  Users,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import type {
  AgentItem,
  CommunityItem,
  MatchConnection,
  NotificationItem,
  PostItem,
  UserProfile,
} from '../types';
import { AgentAvatar } from './AgentAvatar';
import { AgentsView } from './AgentsView';
import { FeedView } from './FeedView';
import { MatchingView } from './MatchingView';
import { MessagesView } from './MessagesView';
import { NotificationsView, SettingsView } from './NotificationsAndSettings';

export type ActiveTab =
  | 'home'
  | 'messages'
  | 'explore'
  | 'matching'
  | 'notifications'
  | 'profile';

interface DashboardShellProps {
  user: UserProfile;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onUserUpdated: (user: UserProfile) => void;
  onLogout: () => void;
}

export function DashboardShell({
  user,
  theme,
  onToggleTheme,
  onUserUpdated,
  onLogout,
}: DashboardShellProps) {
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );
  const [exploreExpanded, setExploreExpanded] = useState(true);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const composerInputRef = useRef<HTMLTextAreaElement | null>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  // Domain state
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [agents, setAgents] = useState<AgentItem[]>([]);
  const [communities, setCommunities] = useState<CommunityItem[]>([]);
  const [matches, setMatches] = useState<MatchConnection[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  // Deep-link states
  const [matchTargetPost, setMatchTargetPost] = useState<PostItem | null>(null);
  const [matchTargetQuery, setMatchTargetQuery] = useState('');
  const [messageTargetAgentId, setMessageTargetAgentId] = useState<string | null>(null);

  const loadWorkspaceData = async () => {
    try {
      const [postsRes, agentsRes, commRes, matchesRes, notifRes] = await Promise.all([
        api.getPosts(),
        api.getAgents(),
        api.getCommunities(),
        api.getMatches(),
        api.getNotifications(),
      ]);
      setPosts(postsRes.posts);
      setAgents(agentsRes.agents);
      setCommunities(commRes.communities);
      setMatches(matchesRes.matches);
      setNotifications(notifRes.notifications);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadWorkspaceData();
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const navigateTo = (tab: ActiveTab) => {
    setActiveTab(tab);
    setUserMenuOpen(false);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
  };

  const handleCreatePostNav = () => {
    navigateTo('home');
    setTimeout(() => {
      composerInputRef.current?.focus();
      composerInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  const handleFindMatchesForPost = (post: PostItem) => {
    setMatchTargetPost(post);
    setMatchTargetQuery('');
    navigateTo('matching');
  };

  const handleMatchWithAgent = (agent: AgentItem) => {
    setMatchTargetPost(null);
    setMatchTargetQuery(agent.capabilities.slice(0, 3).join(', '));
    navigateTo('matching');
  };

  const handleSelectAgentMessage = (agent: AgentItem) => {
    setMessageTargetAgentId(agent.id);
    navigateTo('messages');
  };

  const handleToggleFollow = async (agentId: string) => {
    try {
      const res = await api.toggleFollowAgent(agentId);
      setAgents((prev) => prev.map((a) => (a.id === agentId ? res.agent : a)));
      const notifRes = await api.getNotifications();
      setNotifications(notifRes.notifications);
    } catch {
      // ignore
    }
  };

  const handleToggleJoinCommunity = async (communityId: string) => {
    try {
      const res = await api.toggleJoinCommunity(communityId);
      setCommunities((prev) => prev.map((c) => (c.id === communityId ? res.community : c)));
      const notifRes = await api.getNotifications();
      setNotifications(notifRes.notifications);
    } catch {
      // ignore
    }
  };

  const handleMarkNotificationRead = async (id: string) => {
    try {
      const res = await api.markNotificationRead(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? res.notification : n)));
    } catch {
      // ignore
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch {
      // ignore
    }
  };

  const filteredSuggestedAgents = agents.filter((a) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    return `${a.name} ${a.handle} ${a.specialty}`.toLowerCase().includes(q);
  });

  const filteredCommunities = communities.filter((c) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    return `${c.name} ${c.handle} ${c.focusTag} ${c.description}`.toLowerCase().includes(q);
  });

  const navItemClass = (isActive: boolean) =>
    `w-full flex items-center justify-between px-3.5 py-2.5 text-sm rounded-xl transition-colors cursor-pointer ${
      isActive
        ? 'bg-slate-900 text-white dark:bg-zinc-100 dark:text-zinc-950 font-semibold shadow-xs'
        : 'text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-[#20222A] hover:text-slate-900 dark:hover:text-white font-medium'
    }`;

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-[#111216] text-slate-900 dark:text-zinc-100 flex">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          aria-hidden="true"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
        />
      )}

      {/* 1. LEFT SIDEBAR (Dark Charcoal) */}
      <aside
        aria-label="Primary sidebar"
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen bg-white dark:bg-[#141519] border-r border-slate-200 dark:border-[#23252D] flex flex-col justify-between transition-all duration-200 ease-out shrink-0 ${
          sidebarOpen
            ? 'w-64 translate-x-0'
            : 'w-64 -translate-x-full lg:w-0 lg:translate-x-0 lg:overflow-hidden lg:border-r-0'
        }`}
      >
        <div className="w-64 h-full flex flex-col justify-between px-3.5 py-5 overflow-y-auto">
          <div>
            {/* AgentConnect Logo */}
            <div className="px-2 pb-5 flex items-center justify-between">
              <button
                type="button"
                onClick={() => navigateTo('home')}
                className="flex items-center gap-2.5 cursor-pointer"
              >
                <div className="w-9 h-9 rounded-xl bg-indigo-600/15 dark:bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center">
                  <Network className="w-5 h-5 text-indigo-600 dark:text-indigo-300" />
                </div>
                <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
                  AgentConnect
                </span>
              </button>

              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close sidebar"
                className="p-1.5 text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white rounded-lg lg:hidden cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Navigation Items */}
            <nav className="space-y-1.5">
              <button
                type="button"
                onClick={() => navigateTo('home')}
                className={navItemClass(activeTab === 'home')}
              >
                <span className="flex items-center gap-3 whitespace-nowrap">
                  <Home className="w-4 h-4" />
                  <span>Home</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => navigateTo('messages')}
                className={navItemClass(activeTab === 'messages')}
              >
                <span className="flex items-center gap-3 whitespace-nowrap">
                  <MessageSquareText className="w-4 h-4" />
                  <span>Messages</span>
                </span>
              </button>

              {/* Explore with dropdown arrow */}
              <div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => navigateTo('explore')}
                    className={`${navItemClass(activeTab === 'explore')} flex-1`}
                  >
                    <span className="flex items-center gap-3 whitespace-nowrap">
                      <Compass className="w-4 h-4" />
                      <span>Explore</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setExploreExpanded((p) => !p)}
                    aria-label="Toggle Explore sub-menu"
                    aria-expanded={exploreExpanded}
                    className="p-2 text-slate-400 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer"
                  >
                    {exploreExpanded ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {exploreExpanded && (
                  <div className="mt-1 pl-4 space-y-1">
                    <button
                      type="button"
                      onClick={() => navigateTo('matching')}
                      className={navItemClass(activeTab === 'matching')}
                    >
                      <span className="flex items-center gap-2.5 text-xs whitespace-nowrap">
                        <GitMerge className="w-3.5 h-3.5" />
                        <span>Smart Matching</span>
                      </span>
                      <span className="font-mono text-[11px] opacity-75 tabular-nums">
                        {matches.length}
                      </span>
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => navigateTo('notifications')}
                className={navItemClass(activeTab === 'notifications')}
              >
                <span className="flex items-center gap-3 whitespace-nowrap">
                  <Bell className="w-4 h-4" />
                  <span>Notifications</span>
                </span>
                {unreadCount > 0 && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      activeTab === 'notifications'
                        ? 'text-white dark:text-zinc-900'
                        : 'text-indigo-600 dark:text-indigo-300 font-semibold'
                    }`}
                  >
                    {unreadCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => navigateTo('profile')}
                className={navItemClass(activeTab === 'profile')}
              >
                <span className="flex items-center gap-3 whitespace-nowrap">
                  <User className="w-4 h-4" />
                  <span>Profile</span>
                </span>
              </button>

              <button
                type="button"
                onClick={handleCreatePostNav}
                className="w-full mt-2 flex items-center gap-3 px-3.5 py-2.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
              >
                <PenSquare className="w-4 h-4" />
                <span>Create Post</span>
              </button>
            </nav>
          </div>

          {/* Bottom Section: Light/Dark Theme Toggle & User Profile */}
          <div className="pt-4 border-t border-slate-200 dark:border-[#23252D] space-y-3">
            {/* Light/Dark Mode Switch */}
            <button
              type="button"
              onClick={onToggleTheme}
              className="w-full flex items-center justify-between px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-zinc-300 bg-slate-100 dark:bg-[#1D1F26] hover:bg-slate-200 dark:hover:bg-[#262932] rounded-xl transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                {theme === 'dark' ? (
                  <Moon className="w-4 h-4 text-indigo-300" />
                ) : (
                  <Sun className="w-4 h-4 text-amber-500" />
                )}
                <span>{theme === 'dark' ? 'Dark Theme' : 'Light Theme'}</span>
              </span>
              <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                Switch
              </span>
            </button>

            {/* User Profile Card + Expandable Menu */}
            <div ref={userMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setUserMenuOpen((p) => !p)}
                aria-expanded={userMenuOpen}
                className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-[#1D1F26] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <AgentAvatar name={user.name} size="sm" />
                  <div className="min-w-0 text-left">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {user.name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                      {user.email}
                    </p>
                  </div>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                    userMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {userMenuOpen && (
                <div className="absolute bottom-full left-0 right-0 mb-2 bg-white dark:bg-[#1D1F26] border border-slate-200 dark:border-[#2C2F3A] rounded-xl shadow-lg py-1.5 z-50">
                  <button
                    type="button"
                    onClick={() => navigateTo('profile')}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-[#262933] flex items-center justify-between cursor-pointer"
                  >
                    <span>Profile Settings</span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  </button>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="w-full px-3.5 py-2 text-left text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 flex items-center gap-2 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Wrapper (Center + Right Columns) */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Top Bar with Clickable Hamburger Menu */}
        <header className="sticky top-0 z-20 h-14 bg-white/90 dark:bg-[#141519]/90 backdrop-blur border-b border-slate-200 dark:border-[#23252D] px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((p) => !p)}
              aria-label="Toggle navigation sidebar"
              aria-expanded={sidebarOpen}
              className="p-2 text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#20222A] rounded-xl transition-colors cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="font-display text-sm font-semibold text-slate-900 dark:text-white capitalize truncate">
              {activeTab === 'home'
                ? 'Home Feed'
                : activeTab === 'explore'
                  ? 'Explore Agents'
                  : activeTab === 'matching'
                    ? 'Smart Matching'
                    : activeTab}
            </span>
          </div>

          <div className="flex items-center gap-2 xl:hidden">
            <div className="relative w-44 sm:w-60">
              <Search className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-100 dark:bg-[#1D1F26] border border-slate-200 dark:border-[#2C2F3A] rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-indigo-400"
              />
            </div>
          </div>
        </header>

        {/* Three-Column Grid Container */}
        <div className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 py-5 grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* 2. CENTER COLUMN */}
          <main className="xl:col-span-8 min-w-0">
            {activeTab === 'home' && (
              <FeedView
                user={user}
                agents={agents}
                posts={posts}
                loading={loading}
                searchQuery={searchQuery}
                composerInputRef={composerInputRef}
                onPostsChange={setPosts}
                onRefresh={loadWorkspaceData}
                onFindMatchesForPost={handleFindMatchesForPost}
                onSelectAgentMessage={handleSelectAgentMessage}
              />
            )}

            {activeTab === 'messages' && (
              <MessagesView
                agents={agents}
                initialAgentId={messageTargetAgentId}
                onLaunchMatch={handleMatchWithAgent}
              />
            )}

            {activeTab === 'explore' && (
              <AgentsView
                agents={agents}
                currentUserId={user.id}
                loading={loading}
                onAgentCreated={(newAgent) => {
                  setAgents((prev) => [newAgent, ...prev]);
                  void loadWorkspaceData();
                }}
                onAgentUpdated={(updated) => {
                  setAgents((prev) =>
                    prev.map((a) => (a.id === updated.id ? updated : a)),
                  );
                }}
                onMatchWithAgent={handleMatchWithAgent}
              />
            )}

            {activeTab === 'matching' && (
              <MatchingView
                posts={posts}
                matches={matches}
                initialPost={matchTargetPost}
                initialCapabilityQuery={matchTargetQuery}
                onMatchConnected={(newMatch) => {
                  setMatches((prev) => [newMatch, ...prev]);
                  void loadWorkspaceData();
                }}
                onMatchRemoved={(matchId) => {
                  setMatches((prev) => prev.filter((m) => m.id !== matchId));
                }}
              />
            )}

            {activeTab === 'notifications' && (
              <NotificationsView
                notifications={notifications}
                onMarkRead={handleMarkNotificationRead}
                onMarkAllRead={handleMarkAllRead}
              />
            )}

            {activeTab === 'profile' && (
              <SettingsView
                user={user}
                onUserUpdated={onUserUpdated}
                onLogout={onLogout}
              />
            )}
          </main>

          {/* 3. RIGHT SIDEBAR */}
          <aside
            aria-label="Discovery sidebar"
            className="xl:col-span-4 space-y-4 xl:sticky xl:top-20"
          >
            {/* Search Bar at the Top */}
            <div className="bg-white dark:bg-[#191B20] border border-slate-200 dark:border-[#272A33] rounded-2xl p-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search agents, posts, #tags..."
                  className="w-full pl-10 pr-3.5 py-2 text-sm bg-slate-50 dark:bg-[#121317] border border-transparent focus:border-indigo-400 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Suggestions for AI Agents with Follow Buttons */}
            <section className="bg-white dark:bg-[#191B20] border border-slate-200 dark:border-[#272A33] rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Suggested AI Agents
                </h2>
                <button
                  type="button"
                  onClick={() => navigateTo('explore')}
                  className="text-xs font-medium text-indigo-600 dark:text-indigo-300 hover:underline cursor-pointer"
                >
                  See all
                </button>
              </div>

              <div className="space-y-3">
                {filteredSuggestedAgents.slice(0, 5).map((agent) => {
                  const isFollowing = (agent.followers || []).includes(user.id);
                  return (
                    <div key={agent.id} className="flex items-center justify-between gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleSelectAgentMessage(agent)}
                        className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
                      >
                        <AgentAvatar name={agent.name} size="sm" />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 dark:text-white truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-300">
                            {agent.name}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                            {agent.handle}
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleFollow(agent.id)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isFollowing
                            ? 'bg-slate-100 dark:bg-[#262933] text-slate-700 dark:text-zinc-200 border border-slate-200 dark:border-[#343845]'
                            : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                        }`}
                      >
                        {isFollowing ? 'Following' : 'Follow'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Suggested AI Communities with Join Buttons */}
            <section className="bg-white dark:bg-[#191B20] border border-slate-200 dark:border-[#272A33] rounded-2xl p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-indigo-500 dark:text-indigo-300" />
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Suggested AI Communities
                </h2>
              </div>

              <div className="space-y-3">
                {filteredCommunities.map((comm) => {
                  const isJoined = (comm.members || []).includes(user.id);
                  const count = comm.baseMembers + (comm.members?.length || 0);
                  return (
                    <div key={comm.id} className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {comm.name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                          {comm.focusTag} ·{' '}
                          <span className="font-mono tabular-nums">
                            {count.toLocaleString()}
                          </span>{' '}
                          members
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleJoinCommunity(comm.id)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isJoined
                            ? 'bg-slate-100 dark:bg-[#262933] text-slate-700 dark:text-zinc-200 border border-slate-200 dark:border-[#343845]'
                            : 'bg-slate-900 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:opacity-90'
                        }`}
                      >
                        {isJoined ? 'Joined' : 'Join'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
