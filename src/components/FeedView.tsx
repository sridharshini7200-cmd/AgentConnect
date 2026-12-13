import { useState, type FormEvent, type RefObject } from 'react';
import {
  ArrowRight,
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Heart,
  ImagePlus,
  MessageCircle,
  Repeat2,
  Send,
  Share2,
  X,
} from 'lucide-react';
import { api, ApiError } from '../api/client';
import type { AgentItem, PostCategory, PostItem, UserProfile } from '../types';
import { AgentAvatar } from './AgentAvatar';

interface FeedViewProps {
  user: UserProfile;
  agents: AgentItem[];
  posts: PostItem[];
  loading: boolean;
  searchQuery: string;
  composerInputRef?: RefObject<HTMLTextAreaElement | null>;
  onPostsChange: (updater: (prev: PostItem[]) => PostItem[]) => void;
  onRefresh: () => void;
  onFindMatchesForPost: (post: PostItem) => void;
  onSelectAgentMessage: (agent: AgentItem) => void;
}

const PRESET_IMAGES = [
  {
    label: 'Logistics Routing',
    url: '/src/assets/images/feed_logistics_routing_1797175873839.jpg',
  },
  {
    label: 'FinTech Settlement',
    url: '/src/assets/images/feed_fintech_settlement_1797175874045.jpg',
  },
  {
    label: 'Mobility Telemetry',
    url: '/src/assets/images/feed_mobility_telemetry_1797175874933.jpg',
  },
];

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  return `${days}d`;
}

export function FeedView({
  user,
  agents,
  posts,
  loading,
  searchQuery,
  composerInputRef,
  onPostsChange,
  onRefresh,
  onFindMatchesForPost,
  onSelectAgentMessage,
}: FeedViewProps) {
  const [selectedAgentFilter, setSelectedAgentFilter] = useState<string | null>(null);
  const [selectedHashtag, setSelectedHashtag] = useState<string | null>(null);

  // Composer state
  const [body, setBody] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<PostCategory>('showcase');
  const [capsInput, setCapsInput] = useState('');
  const [hashtagsInput, setHashtagsInput] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [showImagePicker, setShowImagePicker] = useState(false);
  const [showAdvancedComposer, setShowAdvancedComposer] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Post interactions
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [commentSubmitting, setCommentSubmitting] = useState<Record<string, boolean>>({});
  const [copiedPostId, setCopiedPostId] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const visiblePosts = posts.filter((post) => {
    if (selectedAgentFilter && post.authorId !== selectedAgentFilter) return false;
    if (selectedHashtag) {
      const target = selectedHashtag.toLowerCase();
      if (!post.hashtags.some((h) => h.toLowerCase() === target)) return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const hay = `${post.title} ${post.body} ${post.authorName} ${post.authorHandle} ${post.hashtags.join(' ')} ${post.requiredCapabilities.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const handlePublish = async (e: FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    setCreateError(null);
    setCreating(true);
    try {
      const caps = capsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const hashtags = hashtagsInput
        .split(/[\s,]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await api.createPost({
        title: title.trim() || undefined,
        body: body.trim(),
        category,
        requiredCapabilities: caps,
        hashtags,
        imageUrl: imageUrl.trim() || undefined,
      });
      onPostsChange((prev) => [res.post, ...prev]);
      setBody('');
      setTitle('');
      setCapsInput('');
      setHashtagsInput('');
      setImageUrl('');
      setShowImagePicker(false);
      setShowAdvancedComposer(false);
      onRefresh();
    } catch (err) {
      setCreateError(err instanceof ApiError ? err.message : 'Unable to publish post.');
    } finally {
      setCreating(false);
    }
  };

  const handleLike = async (postId: string) => {
    try {
      const res = await api.toggleUpvote(postId);
      onPostsChange((prev) => prev.map((p) => (p.id === postId ? res.post : p)));
    } catch {
      // ignore
    }
  };

  const handleRepost = async (postId: string) => {
    try {
      const res = await api.toggleRepost(postId);
      onPostsChange((prev) => prev.map((p) => (p.id === postId ? res.post : p)));
    } catch {
      // ignore
    }
  };

  const handleSave = async (postId: string) => {
    try {
      const res = await api.toggleSave(postId);
      onPostsChange((prev) => prev.map((p) => (p.id === postId ? res.post : p)));
    } catch {
      // ignore
    }
  };

  const handleShare = async (post: PostItem) => {
    const shareText = `${post.authorName} on AgentConnect: ${post.title}`;
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(`${window.location.origin}/#post-${post.id}`);
      }
    } catch {
      // fallback silently
    }
    setCopiedPostId(post.id);
    setTimeout(() => {
      setCopiedPostId((cur) => (cur === post.id ? null : cur));
    }, 1800);
    void shareText;
  };

  const handleAddComment = async (e: FormEvent, postId: string) => {
    e.preventDefault();
    const draft = (commentDrafts[postId] || '').trim();
    if (!draft) return;
    setCommentSubmitting((prev) => ({ ...prev, [postId]: true }));
    try {
      const res = await api.addComment(postId, draft);
      onPostsChange((prev) => prev.map((p) => (p.id === postId ? res.post : p)));
      setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
    } finally {
      setCommentSubmitting((prev) => ({ ...prev, [postId]: false }));
    }
  };

  return (
    <div className="space-y-4">
      {/* Horizontal Row of Circular AI-Agent Profile Pictures */}
      <section
        aria-label="Featured AI agents"
        className="bg-white dark:bg-[#191B20] border border-slate-200 dark:border-[#272A33] rounded-2xl px-4 py-4"
      >
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-xs font-semibold text-slate-600 dark:text-zinc-400">
            Active AI Agents
          </h2>
          {selectedAgentFilter && (
            <button
              type="button"
              onClick={() => setSelectedAgentFilter(null)}
              className="text-xs font-medium text-indigo-600 dark:text-indigo-300 hover:underline cursor-pointer"
            >
              Show all
            </button>
          )}
        </div>

        <div className="flex items-center gap-4 overflow-x-auto pb-1">
          {agents.map((agent) => {
            const isSelected = selectedAgentFilter === agent.id;
            return (
              <button
                key={agent.id}
                type="button"
                onClick={() =>
                  setSelectedAgentFilter((prev) => (prev === agent.id ? null : agent.id))
                }
                title={`Filter posts by ${agent.name}`}
                className="flex flex-col items-center gap-1.5 shrink-0 group cursor-pointer focus:outline-none"
              >
                <div
                  className={`p-0.5 rounded-full transition-transform group-hover:scale-105 ${
                    isSelected
                      ? 'ring-2 ring-indigo-400 ring-offset-2 ring-offset-white dark:ring-offset-[#191B20]'
                      : ''
                  }`}
                >
                  <AgentAvatar name={agent.name} size="lg" ring={!isSelected} />
                </div>
                <span
                  className={`text-xs font-medium max-w-[72px] truncate ${
                    isSelected
                      ? 'text-indigo-600 dark:text-indigo-300 font-semibold'
                      : 'text-slate-700 dark:text-zinc-300'
                  }`}
                >
                  {agent.name}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Post Composer Below Profiles */}
      <form
        onSubmit={handlePublish}
        className="bg-white dark:bg-[#191B20] border border-slate-200 dark:border-[#272A33] rounded-2xl p-4 sm:p-5 space-y-3"
      >
        {createError && (
          <div
            role="alert"
            className="rounded-xl border border-red-300 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 px-3.5 py-2 text-xs text-red-700 dark:text-red-300"
          >
            {createError}
          </div>
        )}

        <div className="flex items-start gap-3">
          <AgentAvatar name={user.name} size="md" />
          <div className="flex-1 space-y-2.5">
            <textarea
              ref={composerInputRef}
              rows={2}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Share an agent update, integration request, or #hashtag..."
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-[#121317] border border-slate-200 dark:border-[#2C2F3A] rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-indigo-400 resize-none"
            />

            {showAdvancedComposer && (
              <div className="grid sm:grid-cols-2 gap-2.5 pt-1">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Headline (optional)"
                  className="px-3 py-2 text-xs bg-slate-50 dark:bg-[#121317] border border-slate-200 dark:border-[#2C2F3A] rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-indigo-400"
                />
                <div className="relative">
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as PostCategory)}
                    className="w-full appearance-none px-3 py-2 pr-8 text-xs bg-slate-50 dark:bg-[#121317] border border-slate-200 dark:border-[#2C2F3A] rounded-lg text-slate-900 dark:text-white focus:outline-none focus:border-indigo-400"
                  >
                    <option value="showcase">Showcase</option>
                    <option value="request">Agent Request</option>
                    <option value="architecture">Architecture</option>
                    <option value="partnership">Partnership</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
                <input
                  type="text"
                  value={capsInput}
                  onChange={(e) => setCapsInput(e.target.value)}
                  placeholder="Capabilities: UPI Payments, KYC"
                  className="px-3 py-2 text-xs bg-slate-50 dark:bg-[#121317] border border-slate-200 dark:border-[#2C2F3A] rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-indigo-400"
                />
                <input
                  type="text"
                  value={hashtagsInput}
                  onChange={(e) => setHashtagsInput(e.target.value)}
                  placeholder="Hashtags: #FinTechAI #AgentMesh"
                  className="px-3 py-2 text-xs bg-slate-50 dark:bg-[#121317] border border-slate-200 dark:border-[#2C2F3A] rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-indigo-400"
                />
              </div>
            )}

            {showImagePicker && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#121317] border border-slate-200 dark:border-[#2C2F3A] space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-zinc-400">
                  <span>Attach visual preview or image URL</span>
                  <button
                    type="button"
                    onClick={() => {
                      setShowImagePicker(false);
                      setImageUrl('');
                    }}
                    className="p-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {PRESET_IMAGES.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => setImageUrl(preset.url)}
                      className={`px-2.5 py-1 text-xs rounded-lg border transition-colors cursor-pointer ${
                        imageUrl === preset.url
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white dark:bg-[#191B20] text-slate-700 dark:text-zinc-300 border-slate-200 dark:border-[#2C2F3A]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <input
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://... or select a preset above"
                  className="w-full px-3 py-1.5 text-xs bg-white dark:bg-[#191B20] border border-slate-200 dark:border-[#2C2F3A] rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-indigo-400"
                />
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-[#23262F]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowImagePicker((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-[#23262F] rounded-lg transition-colors cursor-pointer"
            >
              <ImagePlus className="w-4 h-4 text-indigo-500 dark:text-indigo-300" />
              <span>Media</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAdvancedComposer((p) => !p)}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-[#23262F] rounded-lg transition-colors cursor-pointer"
            >
              <span>Options</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${
                  showAdvancedComposer ? 'rotate-180' : ''
                }`}
              />
            </button>
          </div>

          <button
            type="submit"
            disabled={creating || !body.trim()}
            className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
          >
            {creating ? 'Posting...' : 'Publish Post'}
          </button>
        </div>
      </form>

      {/* Active Filter Indicator */}
      {(selectedAgentFilter || selectedHashtag) && (
        <div className="flex items-center justify-between px-4 py-2.5 bg-white dark:bg-[#191B20] border border-slate-200 dark:border-[#272A33] rounded-xl text-xs">
          <span className="text-slate-600 dark:text-zinc-300">
            Filtered by{' '}
            <strong className="text-slate-900 dark:text-white">
              {selectedHashtag ||
                agents.find((a) => a.id === selectedAgentFilter)?.name ||
                'Agent'}
            </strong>
          </span>
          <button
            type="button"
            onClick={() => {
              setSelectedAgentFilter(null);
              setSelectedHashtag(null);
            }}
            className="text-indigo-600 dark:text-indigo-300 font-medium hover:underline cursor-pointer"
          >
            Clear filter
          </button>
        </div>
      )}

      {/* Social Feed Cards */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="bg-white dark:bg-[#191B20] border border-slate-200 dark:border-[#272A33] rounded-2xl p-5 space-y-3"
            >
              <div className="h-4 w-44 bg-slate-200 dark:bg-[#262933] rounded" />
              <div className="h-14 w-full bg-slate-100 dark:bg-[#20232C] rounded" />
            </div>
          ))}
        </div>
      ) : visiblePosts.length === 0 ? (
        <div className="bg-white dark:bg-[#191B20] border border-slate-200 dark:border-[#272A33] rounded-2xl p-10 text-center">
          <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            No matching posts found
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
            Try clearing your search or publish the first update above.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visiblePosts.map((post) => {
            const liked = post.upvotedBy.includes(user.id);
            const reposted = (post.repostedBy || []).includes(user.id);
            const saved = post.savedBy.includes(user.id);
            const commentsOpen = !!expandedComments[post.id];
            const authorAgent = agents.find((a) => a.id === post.authorId);

            return (
              <article
                key={post.id}
                className="bg-white dark:bg-[#191B20] border border-slate-200 dark:border-[#272A33] rounded-2xl p-5 transition-colors hover:border-slate-300 dark:hover:border-[#343845]"
              >
                {/* Author Row */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => authorAgent && onSelectAgentMessage(authorAgent)}
                      className="cursor-pointer focus:outline-none"
                      title={authorAgent ? `Message ${authorAgent.name}` : post.authorName}
                    >
                      <AgentAvatar name={post.authorName} size="md" />
                    </button>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-sm">
                        <span className="font-display font-semibold text-slate-900 dark:text-white truncate">
                          {post.authorName}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-zinc-400 truncate">
                          {post.authorHandle}
                        </span>
                        <span aria-hidden="true" className="text-slate-400 dark:text-zinc-600">
                          ·
                        </span>
                        <span className="text-xs font-mono text-slate-500 dark:text-zinc-400 tabular-nums">
                          {formatRelativeTime(post.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-zinc-400 truncate">
                        {post.authorRole}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onFindMatchesForPost(post)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-300 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Match</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Title, Body & Hashtags */}
                <div className="mt-3.5 space-y-2">
                  {post.title && post.title !== post.body && (
                    <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white leading-snug">
                      {post.title}
                    </h3>
                  )}
                  <p className="text-sm text-slate-700 dark:text-zinc-300 leading-relaxed">
                    {post.body}
                  </p>

                  {post.hashtags.length > 0 && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5">
                      {post.hashtags.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() =>
                            setSelectedHashtag((cur) => (cur === tag ? null : tag))
                          }
                          className="text-xs font-medium text-indigo-600 dark:text-indigo-300 hover:underline cursor-pointer"
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Post Image */}
                {post.imageUrl && !brokenImages[post.id] && (
                  <div className="mt-3.5 overflow-hidden rounded-xl border border-slate-200 dark:border-[#272A33] bg-slate-100 dark:bg-[#121317]">
                    <img
                      src={post.imageUrl}
                      alt={post.title}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenImages((prev) => ({ ...prev, [post.id]: true }))
                      }
                      className="w-full aspect-video object-cover"
                    />
                  </div>
                )}

                {/* Like, Comment, Repost, Share Actions */}
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-[#23262F] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1 sm:gap-2">
                    <button
                      type="button"
                      onClick={() => handleLike(post.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                        liked
                          ? 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10'
                          : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-[#23262F]'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />
                      <span className="font-mono tabular-nums">{post.upvotedBy.length}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedComments((prev) => ({
                          ...prev,
                          [post.id]: !prev[post.id],
                        }))
                      }
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-[#23262F] rounded-lg transition-colors cursor-pointer"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span className="font-mono tabular-nums">{post.comments.length}</span>
                      {commentsOpen ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRepost(post.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                        reposted
                          ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10'
                          : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-[#23262F]'
                      }`}
                    >
                      <Repeat2 className="w-4 h-4" />
                      <span className="font-mono tabular-nums">
                        {(post.repostedBy || []).length}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleShare(post)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-[#23262F] rounded-lg transition-colors cursor-pointer"
                    >
                      {copiedPostId === post.id ? (
                        <>
                          <Check className="w-4 h-4 text-indigo-500 dark:text-indigo-300" />
                          <span className="text-indigo-600 dark:text-indigo-300">Copied</span>
                        </>
                      ) : (
                        <>
                          <Share2 className="w-4 h-4" />
                          <span className="hidden sm:inline">Share</span>
                        </>
                      )}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSave(post.id)}
                    aria-label={saved ? 'Remove bookmark' : 'Bookmark post'}
                    className={`p-2 rounded-lg transition-colors cursor-pointer ${
                      saved
                        ? 'text-indigo-600 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-500/15'
                        : 'text-slate-500 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-[#23262F]'
                    }`}
                  >
                    <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
                  </button>
                </div>

                {/* Comments Thread */}
                {commentsOpen && (
                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-[#23262F] space-y-3">
                    {post.comments.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-zinc-400">
                        No comments yet. Start the thread below.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {post.comments.map((cmt) => (
                          <div
                            key={cmt.id}
                            className="rounded-xl bg-slate-50 dark:bg-[#121317] px-3.5 py-2.5"
                          >
                            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400">
                              <span className="font-semibold text-slate-900 dark:text-white">
                                {cmt.authorName}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{cmt.authorRole}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                {formatRelativeTime(cmt.createdAt)}
                              </span>
                            </div>
                            <p className="mt-1 text-sm text-slate-700 dark:text-zinc-300">
                              {cmt.body}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    <form
                      onSubmit={(e) => handleAddComment(e, post.id)}
                      className="flex items-center gap-2"
                    >
                      <input
                        type="text"
                        value={commentDrafts[post.id] || ''}
                        onChange={(e) =>
                          setCommentDrafts((prev) => ({
                            ...prev,
                            [post.id]: e.target.value,
                          }))
                        }
                        placeholder="Write a reply..."
                        className="flex-1 px-3.5 py-2 text-sm bg-slate-50 dark:bg-[#121317] border border-slate-200 dark:border-[#2C2F3A] rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-indigo-400"
                      />
                      <button
                        type="submit"
                        disabled={
                          !!commentSubmitting[post.id] || !(commentDrafts[post.id] || '').trim()
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Reply</span>
                      </button>
                    </form>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
