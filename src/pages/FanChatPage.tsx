import React, { useEffect, useState } from 'react';
import { MOCK_FAN_CHAT } from '@/data/mockCricketData';
import { storageService } from '@/services/storageService';
import { cricketApi } from '@/services/cricketApi';
import { ApiError } from '@/services/apiClient';
import { stompService } from '@/services/stompClient';
import { useAuth } from '@/context/AuthContext';
import { FanChatMessage } from '@/types/cricket';

const DEMO_ROOMS = [
  { id: 'ind-aus-t20-1', label: 'IND vs AUS • 3rd T20I', isDemo: true },
  { id: 'eng-sa-test-2', label: 'ENG vs SA • 2nd Test', isDemo: true },
  { id: 'indw-ausw-odi-1', label: 'IND-W vs AUS-W • 1st ODI', isDemo: true },
];

interface ChatRoomOption {
  id: string;
  label: string;
  isDemo?: boolean;
}

export const FanChatPage: React.FC = () => {
  const { isAuthenticated, setAuthModalOpen } = useAuth();
  const [rooms, setRooms] = useState<ChatRoomOption[]>(DEMO_ROOMS);
  const [room, setRoom] = useState<ChatRoomOption>(DEMO_ROOMS[0]);
  const [messages, setMessages] = useState<FanChatMessage[]>(() =>
    storageService.getFanChatMessages(MOCK_FAN_CHAT),
  );
  const [draft, setDraft] = useState('');
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [backendLive, setBackendLive] = useState(false);

  useEffect(() => {
    let active = true;
    cricketApi
      .getMatches()
      .then((allMatches) => {
        if (!active) return;
        const backendMatches = allMatches.filter(
          (m) => m.id.startsWith('cricapi-') || (m.dataState && m.dataState !== 'DEMO'),
        );
        if (!backendMatches.length) return;
        const liveRooms: ChatRoomOption[] = backendMatches.slice(0, 5).map((m) => ({
          id: m.id,
          label: m.series ? `${m.teamA.shortName} vs ${m.teamB.shortName} • ${m.format}` : `${m.teamA.name} vs ${m.teamB.name}`,
          isDemo: false,
        }));
        setRooms(liveRooms);
        setRoom(liveRooms[0]);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setErrorBanner(null);

    if (room.isDemo) {
      setBackendLive(false);
      return;
    }

    cricketApi
      .getMatchChat(room.id)
      .then((list) => {
        if (!active) return;
        setBackendLive(true);
        setMessages(
          list.map((m) => ({
            id: m.id,
            room: room.label,
            author: m.username,
            initials: m.username.slice(0, 2).toUpperCase(),
            badge: m.moderationSource,
            text: m.message,
            timestamp: new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            likes: 0,
          })),
        );

        stompService.connect({
          onConnect: () => {
            if (!active) return;
            stompService.subscribeJson<{
              id: string;
              matchId: string;
              username: string;
              message: string;
              timestamp: string;
              moderationSource: string;
            }>(`/topic/matches/${room.id}/chat`, (incoming) => {
              setMessages((prev) => {
                if (prev.some((m) => m.id === incoming.id)) return prev;
                return [
                  ...prev,
                  {
                    id: incoming.id,
                    room: room.label,
                    author: incoming.username,
                    initials: incoming.username.slice(0, 2).toUpperCase(),
                    badge: incoming.moderationSource,
                    text: incoming.message,
                    timestamp: new Date(incoming.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    }),
                    likes: 0,
                  },
                ];
              });
            });
          },
        });
      })
      .catch(() => {
        if (active) setBackendLive(false);
      });

    return () => {
      active = false;
    };
  }, [room]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setErrorBanner(null);

    if (backendLive) {
      if (!isAuthenticated) {
        setAuthModalOpen(true);
        return;
      }
      try {
        const sent = await cricketApi.sendMatchChat(room.id, text);
        setMessages((prev) => {
          if (prev.some((m) => m.id === sent.id)) return prev;
          return [
            ...prev,
            {
              id: sent.id,
              room: room.label,
              author: sent.username,
              initials: sent.username.slice(0, 2).toUpperCase(),
              badge: sent.moderationSource,
              text: sent.message,
              timestamp: new Date(sent.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              likes: 0,
              isUser: true,
            },
          ];
        });
        setDraft('');
      } catch (err) {
        if (err instanceof ApiError) {
          if (err.status === 422) {
            setErrorBanner(`Moderation Rejected (422): ${err.message}`);
          } else if (err.status === 429) {
            setErrorBanner(`Rate Limit Exceeded (429): ${err.message}`);
          } else {
            setErrorBanner(err.message);
          }
        }
      }
      return;
    }

    const nextMsg: FanChatMessage = {
      id: `msg-${Date.now()}`,
      room: room.label,
      author: 'You (Demo)',
      initials: 'ME',
      badge: 'Local',
      text,
      timestamp: 'Just now',
      likes: 0,
      isUser: true,
    };
    const next = [...messages, nextMsg];
    setMessages(next);
    storageService.setFanChatMessages(next);
    setDraft('');
  };

  const likeMessage = (id: string) => {
    const next = messages.map((m) => (m.id === id ? { ...m, likes: m.likes + 1 } : m));
    setMessages(next);
    if (!backendLive) storageService.setFanChatMessages(next);
  };

  const roomMessages = messages.filter((m) => m.room === room.label);

  return (
    <div className="space-y-5">
      <div>
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="font-headline text-display-md-mobile sm:text-display-md">Fan Chat</h1>
          <span className="font-label text-[11px] uppercase px-2.5 py-0.5 rounded-full bg-light-soft-orange dark:bg-dark-soft-orange text-light-on-soft-orange dark:text-dark-on-soft-orange">
            {backendLive ? 'Live Backend + AI Moderation' : 'Local Demo Chat'}
          </span>
        </div>
        <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Matchday supporter rooms with Spring Boot STOMP &amp; AI moderation fallback.
        </p>
      </div>

      {errorBanner && (
        <div className="p-3 rounded-lg bg-light-live-container dark:bg-dark-live-container text-light-on-live-container dark:text-dark-on-live-container text-body-sm font-medium">
          {errorBanner}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <aside className="lg:col-span-3 bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-xl p-4 space-y-2">
          <p className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Match Rooms
          </p>
          <div className="flex lg:flex-col gap-1.5 overflow-x-auto no-scrollbar">
            {rooms.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRoom(r)}
                className={`px-3 py-2 rounded-lg text-left font-label text-label-sm whitespace-nowrap ${
                  room.id === r.id
                    ? 'bg-light-soft-blue dark:bg-dark-soft-blue text-light-on-soft-blue dark:text-dark-on-soft-blue'
                    : 'hover:bg-light-surface-elevated dark:hover:bg-dark-surface-elevated'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </aside>

        <section className="lg:col-span-9 bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-xl flex flex-col h-[520px]">
          <div className="px-5 py-3.5 border-b border-light-outline dark:border-dark-outline flex items-center justify-between">
            <h2 className="font-title text-title-md">{room.label}</h2>
            <span className="font-mono text-[11px] text-light-on-soft-success dark:text-dark-on-soft-success">
              {backendLive ? '● Connected (/ws-cricket)' : '● Local Demo Active'}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {roomMessages.length === 0 ? (
              <div className="h-full flex items-center justify-center text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-center p-6">
                No messages in {room.label} yet. Start the conversation below!
              </div>
            ) : (
              roomMessages.map((m) => (
                <div
                  key={m.id}
                  className={`p-3.5 rounded-xl border ${
                    m.isUser
                      ? 'bg-light-soft-blue/50 dark:bg-dark-soft-blue/40 border-light-primary/30 ml-6'
                      : 'bg-light-surface dark:bg-dark-surface border-light-outline dark:border-dark-outline mr-6'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2">
                      <span className="w-7 h-7 rounded-full bg-light-primary dark:bg-dark-deep-blue text-white font-mono text-[11px] flex items-center justify-center">
                        {m.initials}
                      </span>
                      <span className="font-title text-body-sm font-semibold">{m.author}</span>
                      {m.badge && (
                        <span className="text-[10px] font-label px-2 py-0.5 rounded-full bg-light-soft-orange dark:bg-dark-soft-orange text-light-on-soft-orange dark:text-dark-on-soft-orange">
                          {m.badge}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-light-on-surface-variant">{m.timestamp}</span>
                  </div>
                  <p className="text-body-sm">{m.text}</p>
                  <button
                    type="button"
                    onClick={() => likeMessage(m.id)}
                    className="mt-2 inline-flex items-center gap-1 text-[11px] font-mono text-light-on-surface-variant hover:text-light-secondary"
                  >
                    <span className="material-symbols-outlined text-[14px]">thumb_up</span>
                    <span>{m.likes}</span>
                  </button>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={sendMessage}
            className="p-3 border-t border-light-outline dark:border-dark-outline flex items-center gap-2"
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={backendLive ? 'Send a moderated fan message...' : 'Write a local demo fan message...'}
              className="flex-1 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline text-body-sm px-3.5 py-2 focus:border-light-primary focus:ring-0"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-light-primary dark:bg-dark-primary text-white dark:text-dark-on-primary font-label text-label-sm"
            >
              Send
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};
