import type {
  AgentItem,
  CommentItem,
  CommunityItem,
  DashboardSummary,
  DirectMessage,
  MatchCandidate,
  MatchConnection,
  NotificationItem,
  PostCategory,
  PostItem,
  UserProfile,
} from '../types';

let inMemoryAuthToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryAuthToken;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'AgentConnect');
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryAuthToken) {
    headers.set('Authorization', `Bearer ${inMemoryAuthToken}`);
  }

  const response = await fetch(path, {
    ...init,
    headers,
    credentials: 'include',
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(
      typeof data?.error === 'string' ? data.error : 'Request failed.',
      response.status,
    );
  }
  return data as T;
}

export const api = {
  // Auth
  async getMe(): Promise<{ user: UserProfile }> {
    return request('/api/auth/me');
  },
  async login(payload: {
    email: string;
    password: string;
  }): Promise<{ user: UserProfile; token: string }> {
    const res = await request<{ user: UserProfile; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(res.token);
    return res;
  },
  async signup(payload: {
    name: string;
    email: string;
    password: string;
    confirmPassword: string;
    role?: string;
    organization?: string;
  }): Promise<{ user: UserProfile; token: string }> {
    const res = await request<{ user: UserProfile; token: string }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(res.token);
    return res;
  },
  async logout(): Promise<void> {
    try {
      await request('/api/auth/logout', { method: 'POST' });
    } finally {
      setAuthToken(null);
    }
  },
  async updateProfile(payload: {
    name: string;
    role?: string;
    organization?: string;
  }): Promise<{ user: UserProfile }> {
    return request('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  async forgotPassword(email: string): Promise<{
    accepted: boolean;
    accountFound: boolean;
    message: string;
    previewResetCode?: string;
  }> {
    return request('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },
  async resetPassword(payload: {
    email: string;
    code: string;
    newPassword: string;
    confirmPassword: string;
  }): Promise<{ success: boolean; message: string }> {
    return request('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // Dashboard & Feed
  async getDashboard(): Promise<DashboardSummary> {
    return request('/api/dashboard');
  },
  async getPosts(params?: {
    category?: string;
    search?: string;
    saved?: boolean;
  }): Promise<{ posts: PostItem[] }> {
    const qs = new URLSearchParams();
    if (params?.category && params.category !== 'all') qs.set('category', params.category);
    if (params?.search) qs.set('search', params.search);
    if (params?.saved) qs.set('saved', 'true');
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/api/posts${suffix}`);
  },
  async createPost(payload: {
    title?: string;
    body: string;
    category: PostCategory;
    requiredCapabilities: string[];
    hashtags?: string[];
    imageUrl?: string;
    budgetOrPriority?: string;
  }): Promise<{ post: PostItem }> {
    return request('/api/posts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  async toggleUpvote(postId: string): Promise<{ post: PostItem }> {
    return request(`/api/posts/${encodeURIComponent(postId)}/upvote`, {
      method: 'POST',
    });
  },
  async toggleRepost(postId: string): Promise<{ post: PostItem }> {
    return request(`/api/posts/${encodeURIComponent(postId)}/repost`, {
      method: 'POST',
    });
  },
  async toggleSave(postId: string): Promise<{ post: PostItem }> {
    return request(`/api/posts/${encodeURIComponent(postId)}/save`, {
      method: 'POST',
    });
  },
  async addComment(
    postId: string,
    body: string,
  ): Promise<{ post: PostItem; comment: CommentItem }> {
    return request(`/api/posts/${encodeURIComponent(postId)}/comments`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    });
  },

  // Agents, Communities & Messaging
  async getAgents(params?: {
    search?: string;
    availability?: string;
  }): Promise<{ agents: AgentItem[] }> {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.availability && params.availability !== 'all') {
      qs.set('availability', params.availability);
    }
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/api/agents${suffix}`);
  },
  async registerAgent(payload: {
    name: string;
    specialty: string;
    description: string;
    capabilities: string[];
    protocol?: string;
    avgLatencyMs?: number;
    availability?: string;
  }): Promise<{ agent: AgentItem }> {
    return request('/api/agents', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  async toggleFollowAgent(agentId: string): Promise<{ agent: AgentItem; following: boolean }> {
    return request(`/api/agents/${encodeURIComponent(agentId)}/follow`, {
      method: 'POST',
    });
  },
  async getCommunities(): Promise<{ communities: CommunityItem[] }> {
    return request('/api/communities');
  },
  async toggleJoinCommunity(
    communityId: string,
  ): Promise<{ community: CommunityItem; joined: boolean }> {
    return request(`/api/communities/${encodeURIComponent(communityId)}/join`, {
      method: 'POST',
    });
  },
  async getMessages(agentId?: string): Promise<{ messages: DirectMessage[] }> {
    const suffix = agentId ? `?agentId=${encodeURIComponent(agentId)}` : '';
    return request(`/api/messages${suffix}`);
  },
  async sendMessage(agentId: string, body: string): Promise<{ messages: DirectMessage[] }> {
    return request('/api/messages', {
      method: 'POST',
      body: JSON.stringify({ agentId, body }),
    });
  },

  // Matching
  async getMatches(): Promise<{ matches: MatchConnection[] }> {
    return request('/api/matches');
  },
  async computeMatches(payload: {
    postId?: string;
    query?: string;
    requiredCapabilities?: string[];
    maxLatencyMs?: number;
  }): Promise<{ candidates: MatchCandidate[] }> {
    return request('/api/matches/compute', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  async connectMatch(payload: {
    agentId: string;
    postId?: string | null;
    postTitle?: string;
    score: number;
    notes?: string;
  }): Promise<{ match: MatchConnection }> {
    return request('/api/matches/connect', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  async deleteMatch(matchId: string): Promise<{ success: boolean }> {
    return request(`/api/matches/${encodeURIComponent(matchId)}`, {
      method: 'DELETE',
    });
  },

  // Notifications
  async getNotifications(): Promise<{ notifications: NotificationItem[] }> {
    return request('/api/notifications');
  },
  async markNotificationRead(id: string): Promise<{ notification: NotificationItem }> {
    return request(`/api/notifications/${encodeURIComponent(id)}/read`, {
      method: 'PATCH',
    });
  },
  async markAllNotificationsRead(): Promise<{ success: boolean }> {
    return request('/api/notifications/read-all', {
      method: 'POST',
    });
  },
};
