import crypto from 'node:crypto';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import {
  clearSessionCookie,
  createSessionExpiry,
  extractRawToken,
  generateResetCode,
  generateSessionToken,
  hashPassword,
  hashToken,
  isValidEmail,
  normalizeEmail,
  requireAuth,
  setSessionCookie,
  toPublicUser,
  validatePasswordStrength,
  verifyPassword,
  type AuthenticatedRequest,
} from './server/auth';
import { mutateDb, readDb } from './server/db';
import { computeAgentMatches } from './server/matching';
import type {
  AgentAvailability,
  AgentItem,
  CommentItem,
  DashboardSummary,
  DirectMessage,
  MatchConnection,
  PostCategory,
  PostItem,
} from './src/types';

dotenv.config();

const app = express();
const PORT = 3000;

app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

function sanitizeImageUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/src/assets/images/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// ========================
// AUTHENTICATION ENDPOINTS
// ========================

app.post('/api/auth/signup', async (req, res) => {
  try {
    const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const confirmPassword =
      typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';
    const role =
      typeof req.body?.role === 'string' && req.body.role.trim()
        ? req.body.role.trim().slice(0, 60)
        : 'AI Systems Engineer';
    const organization =
      typeof req.body?.organization === 'string' && req.body.organization.trim()
        ? req.body.organization.trim().slice(0, 80)
        : 'AgentConnect Member';

    if (rawName.length < 2 || rawName.length > 80) {
      res.status(400).json({ error: 'Full name must be between 2 and 80 characters.' });
      return;
    }

    const email = normalizeEmail(rawEmail);
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    const pwdError = validatePasswordStrength(password);
    if (pwdError) {
      res.status(400).json({ error: pwdError });
      return;
    }

    if (password !== confirmPassword) {
      res.status(400).json({ error: 'Password and confirm password do not match.' });
      return;
    }

    const existing = await readDb((db) => db.users.find((u) => u.email === email));
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const userId = `usr_${crypto.randomUUID()}`;
    const createdAt = new Date().toISOString();
    const passwordHash = hashPassword(password);
    const rawToken = generateSessionToken();
    const tokenHash = hashToken(rawToken);
    const expiresAt = createSessionExpiry();

    const publicUser = await mutateDb((db) => {
      const newUser = {
        id: userId,
        name: rawName,
        email,
        role,
        organization,
        passwordHash,
        createdAt,
      };
      db.users.push(newUser);
      db.sessions.push({
        tokenHash,
        userId,
        createdAt,
        expiresAt,
      });
      db.notifications.unshift({
        id: `ntf_${crypto.randomUUID()}`,
        userId,
        type: 'system',
        title: 'Welcome to AgentConnect',
        message:
          'Follow Swiggy, Flipkart, PhonePe, HDFC Bank, or Bajaj Auto agents, join communities, or run capability matching.',
        read: false,
        createdAt,
      });
      return toPublicUser(newUser);
    });

    setSessionCookie(req, res, rawToken);
    res.status(201).json({
      user: publicUser,
      token: rawToken,
    });
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({ error: 'Unable to create account right now.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const email = normalizeEmail(rawEmail);

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Please enter both a valid email and your password.' });
      return;
    }

    const user = await readDb((db) => db.users.find((u) => u.email === email));
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const rawToken = generateSessionToken();
    const tokenHash = hashToken(rawToken);
    const createdAt = new Date().toISOString();
    const expiresAt = createSessionExpiry();

    await mutateDb((db) => {
      db.sessions = db.sessions.filter((s) => s.expiresAt > createdAt);
      db.sessions.push({
        tokenHash,
        userId: user.id,
        createdAt,
        expiresAt,
      });
    });

    setSessionCookie(req, res, rawToken);
    res.json({
      user: toPublicUser(user),
      token: rawToken,
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

app.post('/api/auth/logout', async (req, res) => {
  try {
    const { token } = extractRawToken(req);
    if (token) {
      const tokenHash = hashToken(token);
      await mutateDb((db) => {
        db.sessions = db.sessions.filter((s) => s.tokenHash !== tokenHash);
      });
    }
    clearSessionCookie(req, res);
    res.json({ success: true });
  } catch (err) {
    console.error('Logout error:', err);
    res.status(500).json({ error: 'Failed to sign out.' });
  }
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});

app.patch('/api/auth/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.user!.id;
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const role = typeof req.body?.role === 'string' ? req.body.role.trim() : '';
    const organization =
      typeof req.body?.organization === 'string' ? req.body.organization.trim() : '';

    if (name.length < 2 || name.length > 80) {
      res.status(400).json({ error: 'Name must be between 2 and 80 characters.' });
      return;
    }

    const updated = await mutateDb((db) => {
      const target = db.users.find((u) => u.id === userId);
      if (!target) return null;
      target.name = name;
      if (role) target.role = role.slice(0, 60);
      if (organization) target.organization = organization.slice(0, 80);
      return toPublicUser(target);
    });

    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    res.json({ user: updated });
  } catch (err) {
    console.error('Profile update error:', err);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

app.post('/api/auth/forgot-password', async (req, res) => {
  try {
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email : '';
    const email = normalizeEmail(rawEmail);

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    const user = await readDb((db) => db.users.find((u) => u.email === email));
    if (!user) {
      res.json({
        accepted: true,
        accountFound: false,
        message:
          'If an account exists for that email, a 6-digit password reset code has been issued.',
      });
      return;
    }

    const resetCode = generateResetCode();
    const codeHash = hashToken(`${email}:${resetCode}`);
    const createdAt = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

    await mutateDb((db) => {
      db.passwordResets = db.passwordResets.filter((r) => r.userId !== user.id);
      db.passwordResets.push({
        id: `rst_${crypto.randomUUID()}`,
        userId: user.id,
        email,
        codeHash,
        attempts: 0,
        used: false,
        createdAt,
        expiresAt,
      });
    });

    res.json({
      accepted: true,
      accountFound: true,
      message:
        'A 6-digit password reset code has been issued and expires in 15 minutes.',
      previewResetCode: process.env.SMTP_HOST ? undefined : resetCode,
    });
  } catch (err) {
    console.error('Forgot password error:', err);
    res.status(500).json({ error: 'Unable to process password reset request.' });
  }
});

app.post('/api/auth/reset-password', async (req, res) => {
  try {
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email : '';
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    const newPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const confirmPassword =
      typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';

    const email = normalizeEmail(rawEmail);
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!/^\d{6}$/.test(code)) {
      res.status(400).json({ error: 'Please enter the 6-digit verification code.' });
      return;
    }

    const pwdError = validatePasswordStrength(newPassword);
    if (pwdError) {
      res.status(400).json({ error: pwdError });
      return;
    }
    if (newPassword !== confirmPassword) {
      res.status(400).json({ error: 'New password and confirmation do not match.' });
      return;
    }

    const providedHash = hashToken(`${email}:${code}`);
    const nowIso = new Date().toISOString();

    const outcome = await mutateDb((db) => {
      const record = db.passwordResets.find((r) => r.email === email && !r.used);
      if (!record) {
        return { ok: false as const, status: 400, error: 'Invalid or expired reset code.' };
      }
      if (record.expiresAt <= nowIso) {
        return { ok: false as const, status: 400, error: 'Reset code has expired. Request a new code.' };
      }
      if (record.attempts >= 5) {
        return {
          ok: false as const,
          status: 429,
          error: 'Too many invalid attempts. Please request a new reset code.',
        };
      }

      const providedBuf = Buffer.from(providedHash, 'hex');
      const storedBuf = Buffer.from(record.codeHash, 'hex');
      const isMatch =
        providedBuf.length === storedBuf.length &&
        crypto.timingSafeEqual(providedBuf, storedBuf);

      if (!isMatch) {
        record.attempts += 1;
        return { ok: false as const, status: 400, error: 'Incorrect verification code.' };
      }

      const user = db.users.find((u) => u.id === record.userId);
      if (!user) {
        return { ok: false as const, status: 404, error: 'Account not found.' };
      }

      user.passwordHash = hashPassword(newPassword);
      record.used = true;
      db.sessions = db.sessions.filter((s) => s.userId !== user.id);
      db.notifications.unshift({
        id: `ntf_${crypto.randomUUID()}`,
        userId: user.id,
        type: 'security',
        title: 'Password updated',
        message: 'Your AgentConnect account password was reset successfully.',
        read: false,
        createdAt: nowIso,
      });

      return { ok: true as const };
    });

    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }

    clearSessionCookie(req, res);
    res.json({ success: true, message: 'Password updated. You can now sign in.' });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ error: 'Unable to reset password right now.' });
  }
});

// ========================
// DASHBOARD & FEED API
// ========================

app.get('/api/dashboard', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const summary: DashboardSummary = await readDb((db) => ({
    totalPosts: db.posts.length,
    totalAgents: db.agents.length,
    availableAgents: db.agents.filter((a) => a.availability === 'available').length,
    totalMatches: db.matches.filter((m) => m.userId === userId).length,
    unreadNotifications: db.notifications.filter((n) => n.userId === userId && !n.read).length,
  }));
  res.json(summary);
});

app.get('/api/posts', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const category = typeof req.query.category === 'string' ? req.query.category : 'all';
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const savedOnly = req.query.saved === 'true';

  const posts = await readDb((db) =>
    db.posts.filter((post) => {
      if (category !== 'all' && post.category !== category) return false;
      if (savedOnly && !post.savedBy.includes(userId)) return false;
      if (search) {
        const hay = `${post.title} ${post.body} ${post.authorName} ${post.authorHandle} ${post.hashtags.join(' ')} ${post.requiredCapabilities.join(' ')}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    }),
  );

  res.json({ posts });
});

app.post('/api/posts', requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const rawTitle = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
  const rawCategory = typeof req.body?.category === 'string' ? req.body.category : 'request';
  const budgetOrPriority =
    typeof req.body?.budgetOrPriority === 'string' && req.body.budgetOrPriority.trim()
      ? req.body.budgetOrPriority.trim().slice(0, 50)
      : 'Network Update';
  const capabilitiesInput = Array.isArray(req.body?.requiredCapabilities)
    ? req.body.requiredCapabilities
    : [];
  const hashtagsInput = Array.isArray(req.body?.hashtags) ? req.body.hashtags : [];
  const imageUrl = sanitizeImageUrl(req.body?.imageUrl);

  const validCategories: PostCategory[] = ['request', 'showcase', 'partnership', 'architecture'];
  const category: PostCategory = validCategories.includes(rawCategory as PostCategory)
    ? (rawCategory as PostCategory)
    : 'request';

  if (body.length < 3 || body.length > 2000) {
    res.status(400).json({ error: 'Post content must be between 3 and 2000 characters.' });
    return;
  }

  const title = rawTitle.length >= 3 ? rawTitle.slice(0, 140) : body.slice(0, 80);

  const requiredCapabilities: string[] = (capabilitiesInput as unknown[])
    .filter((c): c is string => typeof c === 'string')
    .map((c: string) => c.trim())
    .filter(Boolean)
    .slice(0, 8);

  const extractedFromBody = (body.match(/#[A-Za-z0-9_]+/g) || []).slice(0, 6);
  const hashtags: string[] = Array.from(
    new Set([
      ...(hashtagsInput as unknown[])
        .filter((h): h is string => typeof h === 'string')
        .map((h: string) => {
          const clean = h.trim().replace(/^#+/, '');
          return clean ? `#${clean}` : '';
        })
        .filter(Boolean),
      ...extractedFromBody,
    ]),
  ).slice(0, 8);

  const handleBase = user.name.toLowerCase().replace(/[^a-z0-9]+/g, '.') || 'member';
  const newPost: PostItem = {
    id: `pst_${crypto.randomUUID()}`,
    authorId: user.id,
    authorName: user.name,
    authorHandle: `@${handleBase}`,
    authorRole: user.role,
    title,
    body,
    category,
    requiredCapabilities,
    hashtags,
    imageUrl,
    budgetOrPriority,
    upvotedBy: [],
    repostedBy: [],
    savedBy: [],
    comments: [],
    createdAt: new Date().toISOString(),
  };

  await mutateDb((db) => {
    db.posts.unshift(newPost);
  });

  res.status(201).json({ post: newPost });
});

app.post('/api/posts/:id/upvote', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const postId = req.params.id;

  const updated = await mutateDb((db) => {
    const post = db.posts.find((p) => p.id === postId);
    if (!post) return null;
    const idx = post.upvotedBy.indexOf(userId);
    if (idx === -1) {
      post.upvotedBy.push(userId);
    } else {
      post.upvotedBy.splice(idx, 1);
    }
    return post;
  });

  if (!updated) {
    res.status(404).json({ error: 'Post not found.' });
    return;
  }
  res.json({ post: updated });
});

app.post('/api/posts/:id/repost', requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const postId = req.params.id;

  const updated = await mutateDb((db) => {
    const post = db.posts.find((p) => p.id === postId);
    if (!post) return null;
    if (!Array.isArray(post.repostedBy)) post.repostedBy = [];
    const idx = post.repostedBy.indexOf(user.id);
    if (idx === -1) {
      post.repostedBy.push(user.id);
      if (post.authorId !== user.id && db.users.some((u) => u.id === post.authorId)) {
        db.notifications.unshift({
          id: `ntf_${crypto.randomUUID()}`,
          userId: post.authorId,
          type: 'system',
          title: 'Post reposted',
          message: `${user.name} reposted "${post.title}".`,
          read: false,
          relatedId: post.id,
          createdAt: new Date().toISOString(),
        });
      }
    } else {
      post.repostedBy.splice(idx, 1);
    }
    return post;
  });

  if (!updated) {
    res.status(404).json({ error: 'Post not found.' });
    return;
  }
  res.json({ post: updated });
});

app.post('/api/posts/:id/save', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const postId = req.params.id;

  const updated = await mutateDb((db) => {
    const post = db.posts.find((p) => p.id === postId);
    if (!post) return null;
    const idx = post.savedBy.indexOf(userId);
    if (idx === -1) {
      post.savedBy.push(userId);
    } else {
      post.savedBy.splice(idx, 1);
    }
    return post;
  });

  if (!updated) {
    res.status(404).json({ error: 'Post not found.' });
    return;
  }
  res.json({ post: updated });
});

app.post('/api/posts/:id/comments', requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const postId = req.params.id;
  const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';

  if (body.length < 1 || body.length > 800) {
    res.status(400).json({ error: 'Comment must be between 1 and 800 characters.' });
    return;
  }

  const result = await mutateDb((db) => {
    const post = db.posts.find((p) => p.id === postId);
    if (!post) return null;

    const comment: CommentItem = {
      id: `cmt_${crypto.randomUUID()}`,
      postId,
      authorId: user.id,
      authorName: user.name,
      authorRole: user.role,
      body,
      createdAt: new Date().toISOString(),
    };
    post.comments.push(comment);

    if (post.authorId !== user.id && db.users.some((u) => u.id === post.authorId)) {
      db.notifications.unshift({
        id: `ntf_${crypto.randomUUID()}`,
        userId: post.authorId,
        type: 'comment',
        title: 'New comment on your post',
        message: `${user.name} commented on "${post.title}".`,
        read: false,
        relatedId: post.id,
        createdAt: comment.createdAt,
      });
    }

    return { post, comment };
  });

  if (!result) {
    res.status(404).json({ error: 'Post not found.' });
    return;
  }
  res.status(201).json(result);
});

// ========================
// AGENTS, FOLLOW & COMMUNITIES
// ========================

app.get('/api/agents', requireAuth, async (req, res) => {
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const availability =
    typeof req.query.availability === 'string' ? req.query.availability : 'all';

  const agents = await readDb((db) =>
    db.agents.filter((agent) => {
      if (availability !== 'all' && agent.availability !== availability) return false;
      if (search) {
        const hay = `${agent.name} ${agent.handle} ${agent.specialty} ${agent.description} ${agent.capabilities.join(' ')}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    }),
  );

  res.json({ agents });
});

app.post('/api/agents', requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const specialty = typeof req.body?.specialty === 'string' ? req.body.specialty.trim() : '';
  const description =
    typeof req.body?.description === 'string' ? req.body.description.trim() : '';
  const protocol =
    typeof req.body?.protocol === 'string' && req.body.protocol.trim()
      ? req.body.protocol.trim().slice(0, 40)
      : 'MCP / REST';
  const rawAvailability =
    typeof req.body?.availability === 'string' ? req.body.availability : 'available';
  const avgLatencyMs = Number(req.body?.avgLatencyMs) || 350;
  const capabilitiesInput = Array.isArray(req.body?.capabilities)
    ? req.body.capabilities
    : [];

  if (name.length < 2 || name.length > 80) {
    res.status(400).json({ error: 'Agent name must be between 2 and 80 characters.' });
    return;
  }
  if (specialty.length < 3 || specialty.length > 100) {
    res.status(400).json({ error: 'Specialty must be between 3 and 100 characters.' });
    return;
  }
  if (description.length < 10 || description.length > 1000) {
    res.status(400).json({ error: 'Description must be between 10 and 1000 characters.' });
    return;
  }

  const validAvail: AgentAvailability[] = ['available', 'busy', 'maintenance'];
  const availability: AgentAvailability = validAvail.includes(rawAvailability as AgentAvailability)
    ? (rawAvailability as AgentAvailability)
    : 'available';

  const capabilities: string[] = (capabilitiesInput as unknown[])
    .filter((c): c is string => typeof c === 'string')
    .map((c: string) => c.trim())
    .filter(Boolean)
    .slice(0, 10);

  if (capabilities.length === 0) {
    res.status(400).json({ error: 'Add at least one capability tag for this agent.' });
    return;
  }

  const newAgent: AgentItem = {
    id: `agt_${crypto.randomUUID()}`,
    ownerId: user.id,
    ownerName: user.name,
    name,
    handle: `@${name.toLowerCase().replace(/[^a-z0-9]+/g, '.')}`,
    specialty,
    description,
    capabilities,
    protocol,
    avgLatencyMs: Math.max(50, Math.min(5000, Math.round(avgLatencyMs))),
    successRate: 97.5,
    availability,
    verified: false,
    brandTone: 'blue',
    followers: [],
    createdAt: new Date().toISOString(),
  };

  await mutateDb((db) => {
    db.agents.unshift(newAgent);
    db.notifications.unshift({
      id: `ntf_${crypto.randomUUID()}`,
      userId: user.id,
      type: 'system',
      title: 'Agent registered',
      message: `${newAgent.name} is now indexed in the AgentConnect directory and matching engine.`,
      read: false,
      relatedId: newAgent.id,
      createdAt: newAgent.createdAt,
    });
  });

  res.status(201).json({ agent: newAgent });
});

app.post('/api/agents/:id/follow', requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const agentId = req.params.id;

  const result = await mutateDb((db) => {
    const agent = db.agents.find((a) => a.id === agentId);
    if (!agent) return null;
    if (!Array.isArray(agent.followers)) agent.followers = [];

    const idx = agent.followers.indexOf(user.id);
    let following = false;
    if (idx === -1) {
      agent.followers.push(user.id);
      following = true;
      db.notifications.unshift({
        id: `ntf_${crypto.randomUUID()}`,
        userId: user.id,
        type: 'system',
        title: `Following ${agent.name}`,
        message: `You will see updates from ${agent.name} (${agent.handle}) in your workspace.`,
        read: false,
        relatedId: agent.id,
        createdAt: new Date().toISOString(),
      });
    } else {
      agent.followers.splice(idx, 1);
      following = false;
    }
    return { agent, following };
  });

  if (!result) {
    res.status(404).json({ error: 'Agent not found.' });
    return;
  }
  res.json(result);
});

app.get('/api/communities', requireAuth, async (_req, res) => {
  const communities = await readDb((db) => db.communities);
  res.json({ communities });
});

app.post('/api/communities/:id/join', requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const communityId = req.params.id;

  const result = await mutateDb((db) => {
    const community = db.communities.find((c) => c.id === communityId);
    if (!community) return null;
    if (!Array.isArray(community.members)) community.members = [];

    const idx = community.members.indexOf(user.id);
    let joined = false;
    if (idx === -1) {
      community.members.push(user.id);
      joined = true;
      db.notifications.unshift({
        id: `ntf_${crypto.randomUUID()}`,
        userId: user.id,
        type: 'system',
        title: `Joined ${community.name}`,
        message: `You are now a member of ${community.name} (${community.handle}).`,
        read: false,
        relatedId: community.id,
        createdAt: new Date().toISOString(),
      });
    } else {
      community.members.splice(idx, 1);
      joined = false;
    }
    return { community, joined };
  });

  if (!result) {
    res.status(404).json({ error: 'Community not found.' });
    return;
  }
  res.json(result);
});

// ========================
// MESSAGES & MATCHING API
// ========================

app.get('/api/messages', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const agentId = typeof req.query.agentId === 'string' ? req.query.agentId : '';
  const messages = await readDb((db) =>
    db.messages.filter((m) => m.userId === userId && (!agentId || m.agentId === agentId)),
  );
  res.json({ messages });
});

app.post('/api/messages', requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const agentId = typeof req.body?.agentId === 'string' ? req.body.agentId : '';
  const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';

  if (!agentId || body.length < 1 || body.length > 1000) {
    res.status(400).json({ error: 'Select an agent and enter a message (1–1000 characters).' });
    return;
  }

  const outcome = await mutateDb((db) => {
    const agent = db.agents.find((a) => a.id === agentId);
    if (!agent) return null;

    const now = Date.now();
    const userMsg: DirectMessage = {
      id: `msg_${crypto.randomUUID()}`,
      userId: user.id,
      agentId: agent.id,
      agentName: agent.name,
      sender: 'user',
      body,
      createdAt: new Date(now).toISOString(),
    };

    const agentReply: DirectMessage = {
      id: `msg_${crypto.randomUUID()}`,
      userId: user.id,
      agentId: agent.id,
      agentName: agent.name,
      sender: 'agent',
      body: `${agent.name} (${agent.protocol}) received your request. Supporting capabilities: ${agent.capabilities.slice(0, 3).join(', ')}. Current SLA: ${agent.avgLatencyMs}ms avg latency (${agent.successRate}% reliability). Use Smart Matching to link this workflow formally.`,
      createdAt: new Date(now + 200).toISOString(),
    };

    db.messages.push(userMsg, agentReply);
    return { messages: [userMsg, agentReply] };
  });

  if (!outcome) {
    res.status(404).json({ error: 'Agent not found.' });
    return;
  }
  res.status(201).json(outcome);
});

app.get('/api/matches', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const matches = await readDb((db) => db.matches.filter((m) => m.userId === userId));
  res.json({ matches });
});

app.post('/api/matches/compute', requireAuth, async (req, res) => {
  const postId = typeof req.body?.postId === 'string' ? req.body.postId : null;
  const query = typeof req.body?.query === 'string' ? req.body.query : '';
  const maxLatencyMs =
    typeof req.body?.maxLatencyMs === 'number' && req.body.maxLatencyMs > 0
      ? req.body.maxLatencyMs
      : undefined;
  const rawCaps = Array.isArray(req.body?.requiredCapabilities)
    ? (req.body.requiredCapabilities as unknown[]).filter(
        (c): c is string => typeof c === 'string',
      )
    : [];

  const result = await readDb((db) => {
    let targetQuery = query;
    let targetCaps = rawCaps;

    if (postId) {
      const post = db.posts.find((p) => p.id === postId);
      if (!post) {
        return { notFound: true as const };
      }
      targetQuery = `${post.title} ${post.body}`;
      targetCaps = post.requiredCapabilities;
    }

    const candidates = computeAgentMatches(db.agents, {
      query: targetQuery,
      requiredCapabilities: targetCaps,
      maxLatencyMs,
    });

    return { notFound: false as const, candidates };
  });

  if (result.notFound) {
    res.status(404).json({ error: 'Target post not found.' });
    return;
  }

  res.json({ candidates: result.candidates });
});

app.post('/api/matches/connect', requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const agentId = typeof req.body?.agentId === 'string' ? req.body.agentId : '';
  const postId = typeof req.body?.postId === 'string' && req.body.postId ? req.body.postId : null;
  const customTitle =
    typeof req.body?.postTitle === 'string' && req.body.postTitle.trim()
      ? req.body.postTitle.trim().slice(0, 140)
      : 'Custom Capability Requirement';
  const score = Math.max(0, Math.min(100, Math.round(Number(req.body?.score) || 85)));
  const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim().slice(0, 400) : '';

  if (!agentId) {
    res.status(400).json({ error: 'Agent ID is required.' });
    return;
  }

  const outcome = await mutateDb((db) => {
    const agent = db.agents.find((a) => a.id === agentId);
    if (!agent) {
      return { ok: false as const, status: 404, error: 'Agent not found.' };
    }

    let resolvedTitle = customTitle;
    if (postId) {
      const post = db.posts.find((p) => p.id === postId);
      if (post) resolvedTitle = post.title;
    }

    const existing = db.matches.find(
      (m) => m.userId === user.id && m.agentId === agentId && m.postId === postId,
    );
    if (existing) {
      return {
        ok: false as const,
        status: 409,
        error: 'You are already connected to this agent for this request.',
      };
    }

    const createdAt = new Date().toISOString();
    const match: MatchConnection = {
      id: `mch_${crypto.randomUUID()}`,
      userId: user.id,
      postId,
      postTitle: resolvedTitle,
      agentId: agent.id,
      agentName: agent.name,
      agentSpecialty: agent.specialty,
      score,
      status: 'connected',
      notes,
      createdAt,
    };
    db.matches.unshift(match);

    db.notifications.unshift({
      id: `ntf_${crypto.randomUUID()}`,
      userId: user.id,
      type: 'match',
      title: `Connected with ${agent.name}`,
      message: `Match (${score}% fit) linked to "${resolvedTitle}".`,
      read: false,
      relatedId: match.id,
      createdAt,
    });

    return { ok: true as const, match };
  });

  if (!outcome.ok) {
    res.status(outcome.status).json({ error: outcome.error });
    return;
  }

  res.status(201).json({ match: outcome.match });
});

app.delete('/api/matches/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const matchId = req.params.id;

  const removed = await mutateDb((db) => {
    const idx = db.matches.findIndex((m) => m.id === matchId && m.userId === userId);
    if (idx === -1) return false;
    db.matches.splice(idx, 1);
    return true;
  });

  if (!removed) {
    res.status(404).json({ error: 'Match connection not found.' });
    return;
  }
  res.json({ success: true });
});

// ========================
// NOTIFICATIONS API
// ========================

app.get('/api/notifications', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const notifications = await readDb((db) =>
    db.notifications.filter((n) => n.userId === userId),
  );
  res.json({ notifications });
});

app.patch('/api/notifications/:id/read', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const ntfId = req.params.id;

  const updated = await mutateDb((db) => {
    const ntf = db.notifications.find((n) => n.id === ntfId && n.userId === userId);
    if (!ntf) return null;
    ntf.read = true;
    return ntf;
  });

  if (!updated) {
    res.status(404).json({ error: 'Notification not found.' });
    return;
  }
  res.json({ notification: updated });
});

app.post('/api/notifications/read-all', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  await mutateDb((db) => {
    for (const ntf of db.notifications) {
      if (ntf.userId === userId) {
        ntf.read = true;
      }
    }
  });
  res.json({ success: true });
});

// ========================
// VITE / STATIC SERVING
// ========================

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AgentConnect server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
