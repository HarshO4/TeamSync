import { useEffect, useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { authApi } from '@/api/auth';
import { getApiErrorMessage } from '@/api/client';
import { useAuthStore } from '@/store/authStore';
import { useThemeStore } from '@/store/themeStore';
import { useRealtimeStore } from '@/store/realtimeStore';
import { toast } from '@/store/toastStore';
import { stompManager } from '@/hooks/useWebSocket';
import type { PresenceStatus } from '@/types';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input, Textarea } from '@/components/ui/Input';

export function UserSettingsPage() {
  const { user, setUser } = useAuthStore();
  const { theme, setTheme } = useThemeStore();
  const presenceByUserId = useRealtimeStore((s) => s.presenceByUserId);

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [jobTitle, setJobTitle] = useState(user?.jobTitle || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || '');
  const [bio, setBio] = useState(user?.bio || '');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    if (user) {
      setFullName(user.fullName);
      setJobTitle(user.jobTitle || '');
      setAvatarUrl(user.avatarUrl || '');
      setBio(user.bio || '');
    }
  }, [user]);

  const profileMut = useMutation({
    mutationFn: () =>
      authApi.updateProfile({
        fullName: fullName.trim(),
        jobTitle: jobTitle.trim() || undefined,
        avatarUrl: avatarUrl.trim() || undefined,
        bio: bio.trim() || undefined,
      }),
    onSuccess: (updated) => {
      setUser(updated);
      toast.success('Profile updated');
    },
    onError: (err) => toast.error('Profile update failed', getApiErrorMessage(err)),
  });

  const passwordMut = useMutation({
    mutationFn: () => authApi.changePassword({ currentPassword, newPassword }),
    onSuccess: () => {
      setCurrentPassword('');
      setNewPassword('');
      toast.success('Password updated');
    },
    onError: (err) => toast.error('Password update failed', getApiErrorMessage(err)),
  });

  const changePresence = (status: PresenceStatus) => {
    const client = stompManager.getClient();
    if (client && client.connected) {
      client.publish({
        destination: '/app/presence.status',
        body: JSON.stringify({ status }),
      });
      toast.info(`Presence set to ${status}`);
    }
  };

  const currentPresence = (user && presenceByUserId[user.id]) || user?.presence || 'ONLINE';

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Account Settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Manage your profile, appearance, live status, and security credentials
        </p>
      </div>

      <Card className="p-6">
        <div className="mb-5 flex items-center gap-4">
          <Avatar name={fullName || user?.fullName} src={avatarUrl || user?.avatarUrl} size="lg" presence={currentPresence} />
          <div>
            <p className="text-base font-semibold">{user?.fullName}</p>
            <p className="text-xs text-slate-400">{user?.email}</p>
          </div>
        </div>

        <form
          className="space-y-4"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            profileMut.mutate();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Full Name" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
            <Input label="Job Title" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} />
          </div>
          <Input
            label="Profile Picture URL"
            placeholder="https://example.com/avatar.png"
            value={avatarUrl}
            onChange={(e) => setAvatarUrl(e.target.value)}
          />
          <Textarea label="Bio" rows={3} value={bio} onChange={(e) => setBio(e.target.value)} />
          <div className="flex justify-end">
            <Button type="submit" loading={profileMut.isPending}>
              Save Profile
            </Button>
          </div>
        </form>
      </Card>

      <Card className="p-6">
        <h2 className="text-sm font-semibold">Preferences & Presence</h2>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium">Theme</p>
            <p className="text-xs text-slate-400">Choose light or dark mode</p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant={theme === 'light' ? 'primary' : 'outline'} onClick={() => setTheme('light')}>
              Light
            </Button>
            <Button size="sm" variant={theme === 'dark' ? 'primary' : 'outline'} onClick={() => setTheme('dark')}>
              Dark
            </Button>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5 dark:border-slate-800">
          <div>
            <p className="text-xs font-medium">Availability Status</p>
            <p className="text-xs text-slate-400">Broadcasts to teammates across active workspaces</p>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant={currentPresence === 'ONLINE' ? 'primary' : 'outline'}
              onClick={() => changePresence('ONLINE')}
            >
              Online
            </Button>
            <Button
              size="sm"
              variant={currentPresence === 'AWAY' ? 'primary' : 'outline'}
              onClick={() => changePresence('AWAY')}
            >
              Away
            </Button>
          </div>
        </div>
      </Card>

      <Card className="p-6">
        <h2 className="mb-4 text-sm font-semibold">Change Password</h2>
        <form
          className="space-y-4"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            passwordMut.mutate();
          }}
        >
          <Input
            label="Current Password"
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
          />
          <Input
            label="New Password"
            type="password"
            required
            placeholder="Min 8 chars, uppercase, lowercase, number"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
          <div className="flex justify-end">
            <Button type="submit" loading={passwordMut.isPending}>
              Update Password
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
