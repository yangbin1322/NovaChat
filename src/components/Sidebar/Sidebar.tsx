'use client';

import { useMemo, useState } from 'react';
import { Check, MessageSquare, Pencil, Plus, Search, Settings, Trash2, X } from 'lucide-react';
import { useChatStore } from '@/stores/chatStore';
import { formatTime } from '@/utils/format';
import { cn } from '@/utils/cn';

interface SidebarProps {
  currentModel: string;
  onNewChat: () => void;
  onOpenSettings: () => void;
  onSelect?: () => void;
}

export function Sidebar({ currentModel, onNewChat, onOpenSettings, onSelect }: SidebarProps) {
  const chats = useChatStore((s) => s.chats);
  const activeChatId = useChatStore((s) => s.activeChatId);
  const search = useChatStore((s) => s.search);
  const setSearch = useChatStore((s) => s.setSearch);
  const setActiveChat = useChatStore((s) => s.setActiveChat);
  const deleteChat = useChatStore((s) => s.deleteChat);
  const renameChat = useChatStore((s) => s.renameChat);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return chats;
    return chats.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.content.toLowerCase().includes(q)),
    );
  }, [chats, search]);

  const startEdit = (id: string, title: string) => {
    setEditingId(id);
    setEditTitle(title);
  };
  const commitEdit = () => {
    if (editingId) renameChat(editingId, editTitle.trim());
    setEditingId(null);
  };

  return (
    <div className="flex h-full flex-col" style={{ background: 'var(--bg-side)' }}>
      {/* New chat */}
      <div className="p-3">
        <button
          onClick={onNewChat}
          type="button"
          className="flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition hover:bg-black/5 dark:hover:bg-white/5"
          style={{ borderColor: 'var(--border)' }}
        >
          <Plus size={18} />
          新建聊天
        </button>
      </div>

      {/* Search */}
      <div className="px-3 pb-2">
        <div
          className="flex items-center gap-2 rounded-lg border px-3 py-2"
          style={{ borderColor: 'var(--border)' }}
        >
          <Search size={15} style={{ color: 'var(--text-muted)' }} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索聊天…"
            className="w-full bg-transparent text-sm outline-none"
          />
          {search && (
            <button onClick={() => setSearch('')} type="button">
              <X size={14} style={{ color: 'var(--text-muted)' }} />
            </button>
          )}
        </div>
      </div>

      <div className="mx-3 border-t" style={{ borderColor: 'var(--border)' }} />

      {/* Chat list */}
      <div className="flex-1 overflow-y-auto px-2 py-2">
        {filtered.length === 0 && (
          <div className="px-3 py-8 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
            {search ? '无匹配聊天' : '暂无聊天记录'}
          </div>
        )}
        {filtered.map((chat) => {
          const active = chat.id === activeChatId;
          const editing = editingId === chat.id;
          return (
            <div
              key={chat.id}
              onClick={() => {
                if (editing) return;
                setActiveChat(chat.id);
                onSelect?.();
              }}
              className={cn(
                'group mb-0.5 flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm transition',
                active ? 'bg-black/5 dark:bg-white/10' : 'hover:bg-black/5 dark:hover:bg-white/5',
              )}
            >
              <MessageSquare size={16} className="shrink-0" style={{ color: 'var(--text-muted)' }} />
              {editing ? (
                <input
                  autoFocus
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  onBlur={commitEdit}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitEdit();
                    if (e.key === 'Escape') setEditingId(null);
                  }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full rounded border bg-transparent px-1 text-sm outline-none"
                  style={{ borderColor: 'var(--accent)' }}
                />
              ) : (
                <span className="flex-1 truncate">{chat.title}</span>
              )}

              {!editing && (
                <div className="hidden items-center gap-1 group-hover:flex">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      startEdit(chat.id, chat.title);
                    }}
                    title="重命名"
                    type="button"
                    className="hover:opacity-70"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (confirm(`删除聊天「${chat.title}」？`)) deleteChat(chat.id);
                    }}
                    title="删除"
                    type="button"
                    className="hover:text-red-500"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              )}
              {editing && (
                <button onClick={commitEdit} type="button">
                  <Check size={14} style={{ color: 'var(--accent)' }} />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Settings */}
      <div className="border-t p-3" style={{ borderColor: 'var(--border)' }}>
        <button
          onClick={onOpenSettings}
          type="button"
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm transition hover:bg-black/5 dark:hover:bg-white/5"
        >
          <Settings size={18} />
          设置
        </button>
      </div>
    </div>
  );
}
