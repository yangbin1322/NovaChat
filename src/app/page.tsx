'use client';

import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { Sidebar } from '@/components/Sidebar/Sidebar';
import { Chat } from '@/components/Chat/Chat';
import { ModelSelector } from '@/components/ModelSelector/ModelSelector';
import { SettingsModal } from '@/components/Settings/SettingsModal';
import { useChatStore } from '@/stores/chatStore';
import { useModels } from '@/hooks/useModels';
import { useThemeEffect } from '@/hooks/useTheme';

export default function HomePage() {
  useThemeEffect();
  const { models } = useModels();

  const chats = useChatStore((s) => s.chats);
  const activeChatId = useChatStore((s) => s.activeChatId);
  const newChat = useChatStore((s) => s.newChat);
  const setActiveChat = useChatStore((s) => s.setActiveChat);
  const setChatModel = useChatStore((s) => s.setChatModel);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const activeChat = chats.find((c) => c.id === activeChatId);
  const defaultModel = models[0]?.id || '';

  // Ensure there's always an active chat to work with.
  useEffect(() => {
    if (!mounted) return;
    if (!activeChatId && chats.length > 0) {
      setActiveChat(chats[0].id);
    }
  }, [mounted, activeChatId, chats, setActiveChat]);

  const handleNewChat = () => {
    newChat(defaultModel);
    setDrawerOpen(false);
  };

  const currentModel = activeChat?.model || defaultModel;

  const handleModelChange = (model: string) => {
    if (activeChat) {
      setChatModel(activeChat.id, model);
    } else {
      // create a chat with the chosen model
      newChat(model);
    }
  };

  if (!mounted) {
    return <div className="h-screen w-screen" style={{ background: 'var(--bg)' }} />;
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden">
      {/* Desktop sidebar */}
      <aside
        className="hidden w-[280px] shrink-0 border-r md:block"
        style={{ borderColor: 'var(--border)' }}
      >
        <Sidebar
          currentModel={currentModel}
          onNewChat={handleNewChat}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setDrawerOpen(false)} />
          <aside
            className="absolute left-0 top-0 h-full w-[280px] border-r"
            style={{ borderColor: 'var(--border)' }}
          >
            <Sidebar
              currentModel={currentModel}
              onNewChat={handleNewChat}
              onOpenSettings={() => {
                setSettingsOpen(true);
                setDrawerOpen(false);
              }}
              onSelect={() => setDrawerOpen(false)}
            />
          </aside>
        </div>
      )}

      {/* Main */}
      <main className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header
          className="flex h-14 shrink-0 items-center gap-2 border-b px-3"
          style={{ borderColor: 'var(--border)' }}
        >
          <button
            onClick={() => setDrawerOpen(true)}
            type="button"
            className="rounded-lg p-2 transition hover:bg-black/5 dark:hover:bg-white/10 md:hidden"
          >
            <Menu size={20} />
          </button>
          <ModelSelector value={currentModel} onChange={handleModelChange} />
          <div className="flex-1" />
        </header>

        {/* Chat area */}
        <div className="min-h-0 flex-1">
          {activeChat ? (
            <Chat chat={activeChat} />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-4 px-4">
              <h1 className="text-2xl font-semibold">欢迎使用 NovaChat</h1>
              <button
                onClick={handleNewChat}
                type="button"
                className="rounded-xl px-5 py-2.5 text-sm font-medium text-white"
                style={{ background: 'var(--accent)' }}
              >
                开始新对话
              </button>
            </div>
          )}
        </div>
      </main>

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
