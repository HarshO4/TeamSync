import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CheckCheck, MessagesSquare, Pencil, Plus, Send, Trash2, Users, X } from 'lucide-react';
import { chatApi } from '@/api/chat';
import { workspacesApi } from '@/api/workspaces';
import { getApiErrorMessage } from '@/api/client';
import { useAuthStore } from '@/store/authStore';
import { useRealtimeStore } from '@/store/realtimeStore';
import { toast } from '@/store/toastStore';
import { stompManager, useStompSubscription } from '@/hooks/useWebSocket';
import type { DirectConversation, Message, TypingEvent } from '@/types';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { EmptyState, Skeleton } from '@/components/ui/Feedback';
import { cn, formatTime } from '@/utils/format';

export function DirectMessagesPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const activeWorkspaceId = useAuthStore((s) => s.activeWorkspaceId);
  const presenceByUserId = useRealtimeStore((s) => s.presenceByUserId);

  const [selectedConvId, setSelectedConvId] = useState<string>('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [composer, setComposer] = useState('');
  const [typingUsers, setTypingUsers] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');

  const [newConvOpen, setNewConvOpen] = useState(false);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [groupTitle, setGroupTitle] = useState('');

  const bottomRef = useRef<HTMLDivElement>(null);

  const { data: conversations = [], isLoading } = useQuery({
    queryKey: ['direct-conversations', activeWorkspaceId],
    queryFn: () => chatApi.directConversations(activeWorkspaceId!),
    enabled: Boolean(activeWorkspaceId),
  });

  const { data: members = [] } = useQuery({
    queryKey: ['workspace-members', activeWorkspaceId],
    queryFn: () => workspacesApi.members(activeWorkspaceId!),
    enabled: Boolean(activeWorkspaceId),
  });

  useEffect(() => {
    if (conversations.length > 0 && !conversations.some((c) => c.id === selectedConvId)) {
      setSelectedConvId(conversations[0].id);
    }
  }, [conversations, selectedConvId]);

  const activeConv = conversations.find((c) => c.id === selectedConvId) || null;

  const conversationLabel = (conv: DirectConversation) => {
    if (conv.title) return conv.title;
    const others = conv.participants.filter((p) => p.id !== user?.id);
    if (others.length === 0) return 'Saved Notes';
    return others.map((p) => p.fullName).join(', ');
  };

  useEffect(() => {
    if (!selectedConvId) return;
    setMessages([]);
    setTypingUsers({});
    chatApi
      .directMessages(selectedConvId, 0, 50)
      .then((res) => {
        setMessages([...res.content].reverse());
        chatApi.markDirectRead(selectedConvId).then(() => {
          queryClient.invalidateQueries({ queryKey: ['direct-conversations', activeWorkspaceId] });
        });
        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'auto' }), 40);
      })
      .catch((err) => toast.error('Could not load conversation', getApiErrorMessage(err)));
  }, [selectedConvId, activeWorkspaceId, queryClient]);

  useStompSubscription(
    selectedConvId ? `/topic/dm.${selectedConvId}` : null,
    (body) => {
      const event = JSON.parse(body) as { eventType: string; message: Message };
      const incoming = event.message;
      setMessages((prev) => {
        const exists = prev.some((m) => m.id === incoming.id);
        return exists
          ? prev.map((m) => (m.id === incoming.id ? incoming : m))
          : [...prev, incoming];
      });
      if (event.eventType === 'MESSAGE_CREATED' && incoming.senderId !== user?.id) {
        chatApi.markDirectRead(selectedConvId);
        chatApi.markMessageRead(incoming.id).catch(() => {});
      }
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 40);
    }
  );

  useStompSubscription(
    selectedConvId ? `/topic/dm.${selectedConvId}.typing` : null,
    (body) => {
      const ev = JSON.parse(body) as TypingEvent;
      if (ev.userId === user?.id) return;
      setTypingUsers((prev) => {
        const next = { ...prev };
        if (ev.typing) next[ev.userId] = ev.userName;
        else delete next[ev.userId];
        return next;
      });
    }
  );

  const sendTyping = (typing: boolean) => {
    const client = stompManager.getClient();
    if (client && client.connected && selectedConvId) {
      client.publish({
        destination: `/app/chat.dm.${selectedConvId}.typing`,
        body: JSON.stringify({ typing }),
      });
    }
  };

  const sendMut = useMutation({
    mutationFn: (content: string) => chatApi.sendDirectMessage(selectedConvId, content),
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
      setEditingId(null);
      setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => chatApi.deleteMessage(id),
    onSuccess: (updated) => {
      setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
    },
  });

  const createConvMut = useMutation({
    mutationFn: () =>
      chatApi.createDirectConversation(activeWorkspaceId!, {
        participantIds: selectedUserIds,
        title: selectedUserIds.length > 1 ? groupTitle.trim() || undefined : undefined,
      }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['direct-conversations', activeWorkspaceId] });
      setSelectedConvId(created.id);
      setNewConvOpen(false);
      setSelectedUserIds([]);
      setGroupTitle('');
    },
    onError: (err) => toast.error('Could not start conversation', getApiErrorMessage(err)),
  });

  const otherMembers = members.filter((m) => m.userId !== user?.id);
  const activeTypers = Object.values(typingUsers);

  return (
    <div className="flex h-[calc(100vh-7.5rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <aside className="flex w-64 shrink-0 flex-col border-r border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/40">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <h2 className="text-sm font-bold">Direct Messages</h2>
          <button
            type="button"
            onClick={() => setNewConvOpen(true)}
            title="New direct message"
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-1 overflow-y-auto p-2">
          {isLoading ? (
            <Skeleton className="h-32" />
          ) : conversations.length === 0 ? (
            <p className="p-3 text-center text-xs text-slate-400">
              No direct conversations yet. Click + to message a teammate.
            </p>
          ) : (
            conversations.map((conv) => {
              const other = conv.participants.find((p) => p.id !== user?.id);
              const presence = other ? presenceByUserId[other.id] || other.presence : 'OFFLINE';
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => setSelectedConvId(conv.id)}
                  className={cn(
                    'flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors',
                    conv.id === selectedConvId
                      ? 'bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                      : 'text-slate-600 hover:bg-slate-200/60 dark:text-slate-400 dark:hover:bg-slate-800'
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    {conv.isGroup ? (
                      <Users className="h-4 w-4 shrink-0 text-brand-600" />
                    ) : (
                      <Avatar name={other?.fullName} src={other?.avatarUrl} size="xs" presence={presence} />
                    )}
                    <span className="truncate">{conversationLabel(conv)}</span>
                  </span>
                  {conv.unreadCount > 0 && conv.id !== selectedConvId && (
                    <span className="rounded-full bg-brand-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      {conv.unreadCount}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {!activeConv ? (
          <div className="flex flex-1 items-center justify-center p-6">
            <EmptyState
              icon={<MessagesSquare className="h-6 w-6" />}
              title="Direct & Group Messages"
              description="Start a private 1-to-1 or group conversation with your workspace teammates."
              action={
                <Button size="sm" onClick={() => setNewConvOpen(true)}>
                  New Message
                </Button>
              }
            />
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 dark:border-slate-800">
              <h1 className="text-sm font-bold">{conversationLabel(activeConv)}</h1>
              <span className="text-xs text-slate-400">
                {activeConv.participants.length} participants
              </span>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {messages.map((m) => {
                const isMine = m.senderId === user?.id;
                const isEditing = editingId === m.id;
                return (
                  <div key={m.id} className="group flex items-start gap-3">
                    <Avatar
                      name={m.senderName}
                      src={m.senderAvatarUrl}
                      size="sm"
                      presence={presenceByUserId[m.senderId] || 'OFFLINE'}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <span className="text-xs font-semibold">{m.senderName}</span>
                        <span className="text-[11px] text-slate-400">{formatTime(m.createdAt)}</span>
                        {m.edited && !m.deleted && (
                          <span className="text-[10px] italic text-slate-400">(edited)</span>
                        )}
                        {isMine && m.readByUserIds.length > 0 && (
                          <CheckCheck className="h-3 w-3 text-brand-600" />
                        )}
                      </div>
                      {isEditing ? (
                        <div className="mt-1 flex items-center gap-2">
                          <input
                            value={editContent}
                            onChange={(e) => setEditContent(e.target.value)}
                            className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1 text-sm dark:border-slate-700 dark:bg-slate-800"
                          />
                          <Button size="sm" onClick={() => editMut.mutate({ id: m.id, content: editContent })}>
                            <Check className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ) : (
                        <p className={cn('mt-0.5 whitespace-pre-wrap text-sm', m.deleted && 'italic text-slate-400')}>
                          {m.content}
                        </p>
                      )}
                    </div>
                    {isMine && !m.deleted && !isEditing && (
                      <div className="hidden gap-1 group-hover:flex">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(m.id);
                            setEditContent(m.content);
                          }}
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteMut.mutate(m.id)}
                          className="rounded p-1 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            {activeTypers.length > 0 && (
              <div className="px-5 pb-1 text-xs italic text-slate-400">
                {activeTypers.join(', ')} typing...
              </div>
            )}

            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                if (composer.trim()) sendMut.mutate(composer.trim());
              }}
              className="border-t border-slate-200 p-3 dark:border-slate-800"
            >
              <div className="flex items-center gap-2">
                <input
                  value={composer}
                  onChange={(e) => {
                    setComposer(e.target.value);
                    sendTyping(e.target.value.trim().length > 0);
                  }}
                  placeholder={`Message ${conversationLabel(activeConv)}...`}
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800"
                />
                <Button type="submit" loading={sendMut.isPending}>
                  <Send className="h-4 w-4" /> Send
                </Button>
              </div>
            </form>
          </>
        )}
      </div>

      <Modal open={newConvOpen} onClose={() => setNewConvOpen(false)} title="Start Conversation">
        <form
          className="space-y-4"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            if (selectedUserIds.length > 0) createConvMut.mutate();
          }}
        >
          <div className="max-h-56 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 p-2 dark:border-slate-700">
            {otherMembers.map((m) => {
              const checked = selectedUserIds.includes(m.userId);
              return (
                <label
                  key={m.userId}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg p-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setSelectedUserIds((prev) =>
                        checked ? prev.filter((id) => id !== m.userId) : [...prev, m.userId]
                      )
                    }
                  />
                  <Avatar name={m.fullName} src={m.avatarUrl} size="xs" />
                  <span className="font-medium">{m.fullName}</span>
                  <span className="text-slate-400">({m.email})</span>
                </label>
              );
            })}
          </div>
          {selectedUserIds.length > 1 && (
            <Input
              label="Group Title (Optional)"
              placeholder="e.g. Launch Squad"
              value={groupTitle}
              onChange={(e) => setGroupTitle(e.target.value)}
            />
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setNewConvOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createConvMut.isPending} disabled={selectedUserIds.length === 0}>
              Start Chat
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
