import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CheckCheck, Hash, Lock, Pencil, Plus, Send, Trash2, X } from 'lucide-react';
import { chatApi } from '@/api/chat';
import { workspacesApi } from '@/api/workspaces';
import { getApiErrorMessage } from '@/api/client';
import { useAuthStore } from '@/store/authStore';
import { useRealtimeStore } from '@/store/realtimeStore';
import { toast } from '@/store/toastStore';
import { stompManager, useStompSubscription } from '@/hooks/useWebSocket';
import type { ChannelType, Message, TypingEvent } from '@/types';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { EmptyState, Skeleton } from '@/components/ui/Feedback';
import { cn, formatTime } from '@/utils/format';

export function ChatPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const activeWorkspaceId = useAuthStore((s) => s.activeWorkspaceId);
  const presenceByUserId = useRealtimeStore((s) => s.presenceByUserId);

  const [selectedChannelId, setSelectedChannelId] = useState<string>('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [composer, setComposer] = useState('');
  const [typingUsers, setTypingUsers] = useState<Record<string, string>>({});
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newType, setNewType] = useState<ChannelType>('WORKSPACE');

  const bottomRef = useRef<HTMLDivElement>(null);
  const typingTimerRef = useRef<number | null>(null);

  const { data: channels = [], isLoading: loadingChannels } = useQuery({
    queryKey: ['channels', activeWorkspaceId],
    queryFn: () => chatApi.channels(activeWorkspaceId!),
    enabled: Boolean(activeWorkspaceId),
  });

  const { data: members = [] } = useQuery({
    queryKey: ['workspace-members', activeWorkspaceId],
    queryFn: () => workspacesApi.members(activeWorkspaceId!),
    enabled: Boolean(activeWorkspaceId),
  });

  useEffect(() => {
    if (channels.length > 0 && !channels.some((c) => c.id === selectedChannelId)) {
      setSelectedChannelId(channels[0].id);
    }
  }, [channels, selectedChannelId]);

  const activeChannel = channels.find((c) => c.id === selectedChannelId) || null;

  useEffect(() => {
    if (!selectedChannelId) return;
    setMessages([]);
    setPage(0);
    setTypingUsers({});
    chatApi
      .channelMessages(selectedChannelId, 0, 40)
      .then((res) => {
        setMessages([...res.content].reverse());
        setHasMore(!res.last);
        chatApi.markChannelRead(selectedChannelId).then(() => {
          queryClient.invalidateQueries({ queryKey: ['channels', activeWorkspaceId] });
        });
        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'auto' }), 40);
      })
      .catch((err) => toast.error('Could not load messages', getApiErrorMessage(err)));
  }, [selectedChannelId, activeWorkspaceId, queryClient]);

  const loadOlder = async () => {
    if (!selectedChannelId || !hasMore) return;
    const nextPage = page + 1;
    const res = await chatApi.channelMessages(selectedChannelId, nextPage, 40);
    setMessages((prev) => [...[...res.content].reverse(), ...prev]);
    setPage(nextPage);
    setHasMore(!res.last);
  };

  useStompSubscription(
    selectedChannelId ? `/topic/channel.${selectedChannelId}` : null,
    (body) => {
      const event = JSON.parse(body) as { eventType: string; message: Message };
      const incoming = event.message;
      setMessages((prev) => {
        const exists = prev.some((m) => m.id === incoming.id);
        if (exists) {
          return prev.map((m) => (m.id === incoming.id ? incoming : m));
        }
        return [...prev, incoming];
      });
      if (event.eventType === 'MESSAGE_CREATED') {
        if (incoming.senderId !== user?.id) {
          chatApi.markChannelRead(selectedChannelId);
          chatApi.markMessageRead(incoming.id).catch(() => {});
        }
        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 40);
      }
    }
  );

  useStompSubscription(
    selectedChannelId ? `/topic/channel.${selectedChannelId}.typing` : null,
    (body) => {
      const ev = JSON.parse(body) as TypingEvent;
      if (ev.userId === user?.id) return;
      setTypingUsers((prev) => {
        const next = { ...prev };
        if (ev.typing) {
          next[ev.userId] = ev.userName;
        } else {
          delete next[ev.userId];
        }
        return next;
      });
    }
  );

  const sendTyping = (isTyping: boolean) => {
    const client = stompManager.getClient();
    if (client && client.connected && selectedChannelId) {
      client.publish({
        destination: `/app/chat.channel.${selectedChannelId}.typing`,
        body: JSON.stringify({ typing: isTyping }),
      });
    }
  };

  const handleComposerChange = (val: string) => {
    setComposer(val);
    sendTyping(val.trim().length > 0);
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => sendTyping(false), 1800);
  };

  const sendMut = useMutation({
    mutationFn: (content: string) => chatApi.sendChannelMessage(selectedChannelId, content),
    onSuccess: (sent) => {
      setComposer('');
      sendTyping(false);
      setMessages((prev) => (prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]));
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 40);
    },
    onError: (err) => toast.error('Send failed', getApiErrorMessage(err)),
  });

  const editMut = useMutation({
    mutationFn: ({ id, content }: { id: string; content: string }) => chatApi.editMessage(id, content),
    onSuccess: (updated) => {
      setEditingMessageId(null);
      setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
    },
    onError: (err) => toast.error('Edit failed', getApiErrorMessage(err)),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => chatApi.deleteMessage(id),
    onSuccess: (updated) => {
      setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
    },
    onError: (err) => toast.error('Delete failed', getApiErrorMessage(err)),
  });

  const createChannelMut = useMutation({
    mutationFn: () =>
      chatApi.createChannel(activeWorkspaceId!, {
        name: newName.trim(),
        description: newDesc.trim() || undefined,
        type: newType,
      }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['channels', activeWorkspaceId] });
      setSelectedChannelId(created.id);
      setCreateOpen(false);
      setNewName('');
      setNewDesc('');
      toast.success('Channel created', `#${created.name}`);
    },
    onError: (err) => toast.error('Could not create channel', getApiErrorMessage(err)),
  });

  const handleSend = (e: FormEvent) => {
    e.preventDefault();
    if (!composer.trim() || !selectedChannelId) return;
    sendMut.mutate(composer.trim());
  };

  const activeTypers = Object.values(typingUsers);

  return (
    <div className="flex h-[calc(100vh-7.5rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      {/* Channel Sidebar */}
      <aside className="flex w-64 shrink-0 flex-col border-r border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/40">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <h2 className="text-sm font-bold">Channels</h2>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            title="Create channel"
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-1 overflow-y-auto p-2">
          {loadingChannels ? (
            <Skeleton className="h-32" />
          ) : (
            channels.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => setSelectedChannelId(ch.id)}
                className={cn(
                  'flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors',
                  ch.id === selectedChannelId
                    ? 'bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                    : 'text-slate-600 hover:bg-slate-200/60 dark:text-slate-400 dark:hover:bg-slate-800'
                )}
              >
                <span className="flex min-w-0 items-center gap-2">
                  {ch.isPrivate ? <Lock className="h-3.5 w-3.5 shrink-0" /> : <Hash className="h-3.5 w-3.5 shrink-0" />}
                  <span className="truncate">{ch.name}</span>
                </span>
                {ch.unreadCount > 0 && ch.id !== selectedChannelId && (
                  <span className="rounded-full bg-brand-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {ch.unreadCount}
                  </span>
                )}
              </button>
            ))
          )}
        </div>

        <div className="border-t border-slate-200 p-3 dark:border-slate-800">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Team Presence
          </p>
          <div className="max-h-36 space-y-1.5 overflow-y-auto">
            {members.map((m) => (
              <div key={m.id} className="flex items-center gap-2 text-xs">
                <Avatar
                  name={m.fullName}
                  src={m.avatarUrl}
                  size="xs"
                  presence={presenceByUserId[m.userId] || m.presence}
                />
                <span className="truncate">{m.fullName}</span>
              </div>
            ))}
          </div>
        </div>
      </aside>

      {/* Main Chat Pane */}
      <div className="flex min-w-0 flex-1 flex-col">
        {!activeChannel ? (
          <div className="flex flex-1 items-center justify-center p-6">
            <EmptyState title="Select a channel" description="Choose a channel on the left to start chatting." />
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 dark:border-slate-800">
              <div>
                <h1 className="flex items-center gap-1.5 text-sm font-bold">
                  <Hash className="h-4 w-4 text-brand-600" /> {activeChannel.name}
                </h1>
                {activeChannel.description && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">{activeChannel.description}</p>
                )}
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-500 dark:bg-slate-800">
                {activeChannel.type}
              </span>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {hasMore && (
                <div className="text-center">
                  <Button size="sm" variant="outline" onClick={loadOlder}>
                    Load older messages
                  </Button>
                </div>
              )}

              {messages.length === 0 ? (
                <EmptyState
                  title={`Welcome to #${activeChannel.name}`}
                  description="Send the first message to kick off the conversation."
                />
              ) : (
                messages.map((m) => {
                  const isMine = m.senderId === user?.id;
                  const isEditing = editingMessageId === m.id;
                  const livePresence = presenceByUserId[m.senderId] || 'OFFLINE';

                  return (
                    <div key={m.id} className="group flex items-start gap-3">
                      <Avatar name={m.senderName} src={m.senderAvatarUrl} size="sm" presence={livePresence} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-2">
                          <span className="text-xs font-semibold">{m.senderName}</span>
                          <span className="text-[11px] text-slate-400">{formatTime(m.createdAt)}</span>
                          {m.edited && !m.deleted && (
                            <span className="text-[10px] italic text-slate-400">(edited)</span>
                          )}
                          {isMine && m.readByUserIds.length > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] text-brand-600 dark:text-brand-400">
                              <CheckCheck className="h-3 w-3" /> {m.readByUserIds.length}
                            </span>
                          )}
                        </div>

                        {isEditing ? (
                          <div className="mt-1 flex items-center gap-2">
                            <input
                              value={editContent}
                              onChange={(e) => setEditContent(e.target.value)}
                              className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1 text-sm dark:border-slate-700 dark:bg-slate-800"
                            />
                            <Button
                              size="sm"
                              onClick={() => editMut.mutate({ id: m.id, content: editContent })}
                              loading={editMut.isPending}
                            >
                              <Check className="h-3.5 w-3.5" />
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setEditingMessageId(null)}>
                              <X className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        ) : (
                          <p
                            className={cn(
                              'mt-0.5 whitespace-pre-wrap text-sm',
                              m.deleted ? 'italic text-slate-400' : 'text-slate-700 dark:text-slate-200'
                            )}
                          >
                            {m.content}
                          </p>
                        )}
                      </div>

                      {isMine && !m.deleted && !isEditing && (
                        <div className="hidden gap-1 group-hover:flex">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMessageId(m.id);
                              setEditContent(m.content);
                            }}
                            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                            title="Edit"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteMut.mutate(m.id)}
                            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-slate-800"
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            {activeTypers.length > 0 && (
              <div className="px-5 pb-1 text-xs italic text-slate-400">
                {activeTypers.join(', ')} {activeTypers.length === 1 ? 'is' : 'are'} typing...
              </div>
            )}

            <form onSubmit={handleSend} className="border-t border-slate-200 p-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <input
                  value={composer}
                  onChange={(e) => handleComposerChange(e.target.value)}
                  placeholder={`Message #${activeChannel.name}...`}
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:focus:bg-slate-900"
                />
                <Button type="submit" loading={sendMut.isPending}>
                  <Send className="h-4 w-4" /> Send
                </Button>
              </div>
            </form>
          </>
        )}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Channel">
        <form
          className="space-y-4"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            createChannelMut.mutate();
          }}
        >
          <Input
            label="Channel Name"
            placeholder="e.g. engineering-standup"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
          <Input
            label="Description"
            placeholder="What is this channel for?"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
          />
          <Select label="Channel Type" value={newType} onChange={(e) => setNewType(e.target.value as ChannelType)}>
            <option value="WORKSPACE">Workspace</option>
            <option value="GROUP">Group</option>
          </Select>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createChannelMut.isPending}>
              Create Channel
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
