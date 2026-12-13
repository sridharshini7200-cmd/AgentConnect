export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: string;
  organization: string;
  createdAt: string;
}

export type PostCategory = 'request' | 'showcase' | 'partnership' | 'architecture';

export interface CommentItem {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  body: string;
  createdAt: string;
}

export interface PostItem {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorRole: string;
  title: string;
  body: string;
  category: PostCategory;
  requiredCapabilities: string[];
  hashtags: string[];
  imageUrl?: string;
  budgetOrPriority: string;
  upvotedBy: string[];
  repostedBy: string[];
  savedBy: string[];
  comments: CommentItem[];
  createdAt: string;
}

export type AgentAvailability = 'available' | 'busy' | 'maintenance';

export interface AgentItem {
  id: string;
  ownerId: string;
  ownerName: string;
  name: string;
  handle: string;
  specialty: string;
  description: string;
  capabilities: string[];
  protocol: string;
  avgLatencyMs: number;
  successRate: number;
  availability: AgentAvailability;
  verified: boolean;
  brandTone: string;
  followers: string[];
  createdAt: string;
}

export interface CommunityItem {
  id: string;
  name: string;
  handle: string;
  description: string;
  focusTag: string;
  baseMembers: number;
  members: string[];
}

export interface DirectMessage {
  id: string;
  userId: string;
  agentId: string;
  agentName: string;
  sender: 'user' | 'agent';
  body: string;
  createdAt: string;
}

export interface MatchCandidate {
  agent: AgentItem;
  score: number;
  matchedCapabilities: string[];
  missingCapabilities: string[];
  rationale: string;
}

export interface MatchConnection {
  id: string;
  userId: string;
  postId: string | null;
  postTitle: string;
  agentId: string;
  agentName: string;
  agentSpecialty: string;
  score: number;
  status: 'connected' | 'pending';
  notes: string;
  createdAt: string;
}

export type NotificationType = 'match' | 'comment' | 'system' | 'security';

export interface NotificationItem {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  read: boolean;
  relatedId?: string;
  createdAt: string;
}

export interface DashboardSummary {
  totalPosts: number;
  totalAgents: number;
  availableAgents: number;
  totalMatches: number;
  unreadNotifications: number;
}
