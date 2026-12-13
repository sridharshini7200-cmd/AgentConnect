import { useState, type FormEvent } from 'react';
import { Bell, CheckCheck, LogOut, UserCheck } from 'lucide-react';
import { api, ApiError } from '../api/client';
import type { NotificationItem, UserProfile } from '../types';

interface NotificationsViewProps {
  notifications: NotificationItem[];
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
}

export function NotificationsView({
  notifications,
  onMarkRead,
  onMarkAllRead,
}: NotificationsViewProps) {
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Notifications
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Agent follows, community joins, comments, and match alerts.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-zinc-200 bg-white dark:bg-[#191B20] border border-slate-200 dark:border-[#272A33] hover:bg-slate-50 dark:hover:bg-[#23262F] rounded-xl transition-colors cursor-pointer"
          >
            <CheckCheck className="w-4 h-4" />
            <span>Mark all read</span>
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="bg-white dark:bg-[#191B20] border border-slate-200 dark:border-[#272A33] rounded-2xl p-10 text-center">
          <Bell className="w-6 h-6 text-slate-400 dark:text-zinc-500 mx-auto mb-2" />
          <p className="text-sm font-medium text-slate-800 dark:text-zinc-200">All caught up</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
            Activity alerts will appear here.
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#191B20] border border-slate-200 dark:border-[#272A33] rounded-2xl divide-y divide-slate-100 dark:divide-[#23262F]">
          {notifications.map((item) => (
            <div
              key={item.id}
              className={`p-4 flex items-start justify-between gap-4 ${
                item.read ? '' : 'bg-indigo-50/40 dark:bg-indigo-500/10'
              }`}
            >
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {item.title}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="capitalize">{item.type}</span>
                  {!item.read && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-indigo-600 dark:text-indigo-300">
                        Unread
                      </span>
                    </>
                  )}
                </div>
                <p className="mt-1 text-sm text-slate-700 dark:text-zinc-300">{item.message}</p>
              </div>

              {!item.read && (
                <button
                  type="button"
                  onClick={() => onMarkRead(item.id)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-zinc-200 bg-white dark:bg-[#23262F] border border-slate-200 dark:border-[#343845] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Mark read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface SettingsViewProps {
  user: UserProfile;
  onUserUpdated: (user: UserProfile) => void;
  onLogout: () => void;
}

export function SettingsView({ user, onUserUpdated, onLogout }: SettingsViewProps) {
  const [name, setName] = useState(user.name);
  const [role, setRole] = useState(user.role);
  const [organization, setOrganization] = useState(user.organization);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setError(null);
    setSaving(true);
    try {
      const res = await api.updateProfile({
        name: name.trim(),
        role: role.trim(),
        organization: organization.trim(),
      });
      onUserUpdated(res.user);
      setMessage('Profile updated.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
          Profile &amp; Account
        </h2>
        <p className="text-xs text-slate-500 dark:text-zinc-400">
          Update your display profile or sign out of your AgentConnect session.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white dark:bg-[#191B20] border border-slate-200 dark:border-[#272A33] rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-zinc-300">
          <UserCheck className="w-4 h-4 text-indigo-500 dark:text-indigo-300" />
          <span>Identity Details</span>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-300 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 px-3.5 py-2 text-xs text-red-700 dark:text-red-300"
          >
            {error}
          </div>
        )}
        {message && (
          <div
            role="status"
            className="rounded-xl border border-emerald-300 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-800 dark:text-emerald-300"
          >
            {message}
          </div>
        )}

        <div>
          <label htmlFor="profile-email" className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
            Email address
          </label>
          <input
            id="profile-email"
            type="email"
            value={user.email}
            disabled
            className="w-full px-3.5 py-2 text-sm bg-slate-100 dark:bg-[#121317] border border-slate-200 dark:border-[#272A33] rounded-xl text-slate-500 dark:text-zinc-500"
          />
        </div>

        <div>
          <label htmlFor="profile-name" className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
            Full name
          </label>
          <input
            id="profile-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-[#121317] border border-slate-200 dark:border-[#2C2F3A] rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-indigo-400"
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="profile-role" className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
              Role
            </label>
            <input
              id="profile-role"
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-[#121317] border border-slate-200 dark:border-[#2C2F3A] rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-indigo-400"
            />
          </div>
          <div>
            <label htmlFor="profile-org" className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
              Organization
            </label>
            <input
              id="profile-org"
              type="text"
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-[#121317] border border-slate-200 dark:border-[#2C2F3A] rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-indigo-400"
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-[#23262F]">
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-500/10 hover:bg-red-100 dark:hover:bg-red-500/20 rounded-xl transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>

          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
