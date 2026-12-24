import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { cricketApi } from '@/services/cricketApi';
import { ApiError } from '@/services/apiClient';
import { useAuth } from '@/context/AuthContext';
import {
  classifyVoiceIntent,
  clearVoiceHistory,
  getSpeechRecognitionConstructor,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  loadVoiceHistory,
  resolveBestPlayerMatch,
  saveVoiceHistory,
  saveVoiceNavContext,
  speakText,
  SpeechRecognitionLike,
  stopSpeaking,
  summarizeMatchesForIntent,
  VoiceAiTurn,
  VoiceLanguage,
} from '@/services/voiceAssistantService';

export const AskAiPage: React.FC = () => {
  const navigate = useNavigate();
  const { matches, showToast } = useApp();
  const { isAuthenticated, user } = useAuth();
  const [matchId, setMatchId] = useState(matches[0]?.id || 'ind-aus-t20-1');
  const [language, setLanguage] = useState<VoiceLanguage>('en-IN');
  const [turns, setTurns] = useState<VoiceAiTurn[]>(() => loadVoiceHistory([]));
  const [prompt, setPrompt] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [showKeyboard, setShowKeyboard] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [micNotice, setMicNotice] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const autoStartedRef = useRef(false);
  const turnsRef = useRef(turns);
  turnsRef.current = turns;

  const speechRecSupported = isSpeechRecognitionSupported();
  const speechSynthSupported = isSpeechSynthesisSupported();

  useEffect(() => {
    if (matches.length > 0 && !matches.some((m) => m.id === matchId)) {
      setMatchId(matches[0].id);
    }
  }, [matches, matchId]);

  useEffect(() => {
    saveVoiceHistory(turns);
  }, [turns]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      stopSpeaking();
    };
  }, []);

  const speakResponse = useCallback(
    (text: string, lang: VoiceLanguage) => {
      if (isMuted || !speechSynthSupported || !text.trim()) return;
      speakText(text, lang, {
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
        onError: () => setIsSpeaking(false),
      });
    },
    [isMuted, speechSynthSupported],
  );

  const handleStop = () => {
    recognitionRef.current?.stop();
    setIsListening(false);
    stopSpeaking();
    setIsSpeaking(false);
  };

  const handleToggleMute = () => {
    setIsMuted((prev) => {
      const next = !prev;
      if (next) {
        stopSpeaking();
        setIsSpeaking(false);
      }
      return next;
    });
  };

  const handleClose = () => {
    handleStop();
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/');
    }
  };

  const ask = useCallback(
    async (q: string, spokenLang: VoiceLanguage = language) => {
      const clean = q.trim();
      if (!clean || loading) return;

      setMicNotice(null);
      const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const userTurn: VoiceAiTurn = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: clean,
        lang: spokenLang,
        timestamp: nowLabel,
      };
      const priorTurns = turnsRef.current;
      setTurns((prev) => [...prev, userTurn]);
      setPrompt('');
      setInterimTranscript('');
      setLoading(true);

      // 1. Classify actual intent BEFORE calling AI or fallback generators
      const intent = classifyVoiceIntent(clean, spokenLang, priorTurns, user?.username);

      if (intent.type === 'GREETING') {
        setTurns((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: intent.reply,
            lang: spokenLang,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
        setLoading(false);
        speakResponse(intent.reply, spokenLang);
        return;
      }

      // 2. Real backend match count / live matches query (never uses demo/simulated matches)
      if (intent.type === 'MATCH_COUNT') {
        const backendMatches = await cricketApi.getBackendMatchesStrict();
        const reply = summarizeMatchesForIntent(backendMatches, intent.scope, spokenLang);
        setTurns((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: reply,
            lang: spokenLang,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
        setLoading(false);
        speakResponse(reply, spokenLang);
        return;
      }

      // 3. Dedicated PLAYER_LOOKUP (runs BEFORE generic Ask Match AI; never returns match results)
      if (intent.type === 'PLAYER_LOOKUP') {
        try {
          const tokens = intent.playerQuery.trim().split(/\s+/).filter(Boolean);
          const lastToken = tokens.length > 1 ? tokens[tokens.length - 1] : '';
          const [primaryRows, surnameRows] = await Promise.all([
            cricketApi.getBackendPlayers({ search: intent.playerQuery }),
            lastToken
              ? cricketApi.getBackendPlayers({ search: lastToken })
              : Promise.resolve([]),
          ]);
          const resolution = resolveBestPlayerMatch(intent.playerQuery, [
            ...primaryRows,
            ...surnameRows,
          ]);

          if (resolution.status === 'FOUND') {
            const p = resolution.player;
            const tabSuffix =
              intent.subIntent === 'RECENT'
                ? '&tab=matches'
                : intent.subIntent === 'STATS' || intent.subIntent === 'RUNS'
                  ? '&tab=batting'
                  : '';
            const targetRoute = `/player-profile?id=${encodeURIComponent(p.id)}${tabSuffix}`;
            const countryText =
              p.country && p.country !== 'Registered' && p.country !== 'Unknown'
                ? `${p.country} `
                : '';
            const article = /^[aeiou]/i.test(countryText || 'cricketer') ? 'an' : 'a';
            const displayLabel =
              p.name.toLowerCase() === intent.playerQuery.toLowerCase()
                ? p.name
                : `${intent.playerQuery} (${p.name})`;
            const reply =
              spokenLang === 'te-IN'
                ? `అవును! ${displayLabel} ${countryText}క్రికెటర్. నేను ప్రొఫైల్ ఓపెన్ చేశాను.`
                : `Yes! ${displayLabel} is ${article} ${countryText}cricketer. I've opened their profile.`;

            setTurns((prev) => [
              ...prev,
              {
                id: `a-${Date.now()}`,
                role: 'assistant',
                text: reply,
                lang: spokenLang,
                navigatedTo: { route: targetRoute, label: `${p.name} Profile` },
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              },
            ]);
            saveVoiceNavContext({
              question: clean,
              answer: reply,
              targetRoute,
              targetLabel: `${p.name} Profile`,
              createdAt: new Date().toISOString(),
            });
            setLoading(false);
            speakResponse(reply, spokenLang);
            showToast(`Opening ${p.name} Profile`, 'info');
            setTimeout(() => {
              navigate(targetRoute);
            }, 550);
            return;
          }

          if (resolution.status === 'AMBIGUOUS') {
            const names = resolution.options.map((o) => `${o.name} (${o.country})`).join(', ');
            const reply =
              spokenLang === 'te-IN'
                ? `${intent.playerQuery} పేరుతో అనేక మంది ఆటగాళ్లు ఉన్నారు: ${names}. ఎవరి ప్రొఫైల్ చూడాలి?`
                : `I found multiple players matching ${intent.playerQuery}: ${names}. Which one would you like to open?`;
            setTurns((prev) => [
              ...prev,
              {
                id: `a-${Date.now()}`,
                role: 'assistant',
                text: reply,
                lang: spokenLang,
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              },
            ]);
            setLoading(false);
            speakResponse(reply, spokenLang);
            return;
          }

          const notFoundReply =
            spokenLang === 'te-IN'
              ? `మా డేటాబేస్‌లో "${intent.playerQuery}" అనే ఆటగాడి వివరాలు అందుబాటులో లేవు.`
              : `I couldn't find ${intent.playerQuery} in our verified player database.`;
          setTurns((prev) => [
            ...prev,
            {
              id: `a-${Date.now()}`,
              role: 'assistant',
              text: notFoundReply,
              lang: spokenLang,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            },
          ]);
          setLoading(false);
          speakResponse(notFoundReply, spokenLang);
          return;
        } catch {
          const errReply =
            spokenLang === 'te-IN'
              ? 'ప్రస్తుతం ఆటగాడి డేటాబేస్ అందుబాటులో లేదు.'
              : "I can't reach the player database right now. Please try again shortly.";
          setTurns((prev) => [
            ...prev,
            {
              id: `a-${Date.now()}`,
              role: 'assistant',
              text: errReply,
              lang: spokenLang,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            },
          ]);
          setLoading(false);
          speakResponse(errReply, spokenLang);
          return;
        }
      }

      // 4. Smart Page Navigation (only when intent is clear)
      if (intent.type === 'NAVIGATION') {
        const navIntent = intent.intent;
        let targetRoute = navIntent.route;
        let targetLabel = navIntent.label;
        let answerText = `Opening ${targetLabel}.`;

        if (navIntent.playerQuery) {
          try {
            const matchedPlayers = await cricketApi.getBackendPlayers({
              search: navIntent.playerQuery,
            });
            if (matchedPlayers.length > 0) {
              const top = matchedPlayers[0];
              targetRoute = `/player-profile?id=${encodeURIComponent(top.id)}`;
              targetLabel = `${top.name} Profile`;
              answerText = `Here are ${top.name}'s verified stats.`;
            } else {
              targetRoute = '/players';
              targetLabel = 'Players Directory';
              answerText = `I couldn't find ${navIntent.playerQuery} in the verified database. Opening the players directory.`;
            }
          } catch {
            targetRoute = '/players';
            targetLabel = 'Players Directory';
            answerText = `Opening the players directory for ${navIntent.playerQuery}.`;
          }
        }

        setTurns((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: answerText,
            lang: spokenLang,
            navigatedTo: { route: targetRoute, label: targetLabel },
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
        saveVoiceNavContext({
          question: clean,
          answer: answerText,
          targetRoute,
          targetLabel,
          createdAt: new Date().toISOString(),
        });
        setLoading(false);
        speakResponse(answerText, spokenLang);
        showToast(`Opening ${targetLabel}`, 'info');
        setTimeout(() => {
          navigate(targetRoute);
        }, 550);
        return;
      }

      const contextualQuery = intent.query;

      // 4. Cricket Q&A via backend Ask Match (preserving Gemini + rule-based fallback)
      if (isAuthenticated) {
        try {
          const res = await cricketApi.askMatch(matchId, contextualQuery);
          setTurns((prev) => [
            ...prev,
            {
              id: `a-${Date.now()}`,
              role: 'assistant',
              text: res.answer,
              lang: spokenLang,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            },
          ]);
          setLoading(false);
          speakResponse(res.answer, spokenLang);
          return;
        } catch (err) {
          if (err instanceof ApiError && !err.isNetworkError) {
            setTurns((prev) => [
              ...prev,
              {
                id: `a-${Date.now()}`,
                role: 'assistant',
                text: err.message,
                lang: spokenLang,
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              },
            ]);
            setLoading(false);
            speakResponse(err.message, spokenLang);
            return;
          }
        }
      }

      // 5. Honest data-grounded response when unauthenticated (never returns unrelated simulated win probabilities)
      const backendMatches = await cricketApi.getBackendMatchesStrict();
      const selectedMatch = backendMatches?.find((m) => m.id === matchId);
      const reply = selectedMatch
        ? `${selectedMatch.teamA.name} vs ${selectedMatch.teamB.name} (${selectedMatch.format}): ${selectedMatch.statusNote}. Sign in for full Ask Match Q&A.`
        : spokenLang === 'te-IN'
          ? 'ఈ ప్రశ్నకు పూర్తి సమాచారం కోసం దయచేసి సైన్ ఇన్ చేయండి, లేదా లైవ్ మ్యాచ్‌లు లేదా ఆటగాళ్ల గణాంకాల గురించి అడగండి.'
          : 'Please sign in to ask detailed match questions, or ask me about live matches, player profiles, or cricket records.';
      setTurns((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: reply,
          lang: spokenLang,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      setLoading(false);
      speakResponse(reply, spokenLang);
    },
    [isAuthenticated, language, loading, matchId, navigate, showToast, speakResponse, user?.username],
  );

  const startListening = useCallback(() => {
    setMicNotice(null);
    const Ctor = getSpeechRecognitionConstructor();
    if (!Ctor) {
      setShowKeyboard(true);
      setMicNotice('Voice input is unavailable in this browser. You can type below.');
      return;
    }

    try {
      stopSpeaking();
      setIsSpeaking(false);
      const recognition = new Ctor();
      recognition.lang = language;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.continuous = false;

      let finalTranscript = '';

      recognition.onresult = (event: any) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const chunk = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalTranscript += chunk;
          } else {
            interim += chunk;
          }
        }
        setInterimTranscript(interim.trim());
        if (finalTranscript.trim()) {
          setInterimTranscript(finalTranscript.trim());
        }
      };

      recognition.onerror = (event: any) => {
        setIsListening(false);
        setInterimTranscript('');
        const code = event?.error || 'unknown';
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          setShowKeyboard(true);
          setMicNotice('Microphone permission denied. Allow mic access or type below.');
        } else if (code === 'audio-capture') {
          setShowKeyboard(true);
          setMicNotice('No microphone detected. You can type your question below.');
        } else if (code !== 'no-speech' && code !== 'aborted') {
          setMicNotice('Tap the orb to try speaking again, or type below.');
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        setInterimTranscript('');
        if (finalTranscript.trim()) {
          ask(finalTranscript.trim(), language);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      setShowKeyboard(true);
      setMicNotice('Tap the orb to speak, or type below.');
    }
  }, [ask, language]);

  // Automatically start listening when entering Voice Mode if supported
  useEffect(() => {
    if (autoStartedRef.current) return;
    autoStartedRef.current = true;
    if (speechRecSupported) {
      startListening();
    } else {
      setShowKeyboard(true);
    }
  }, [speechRecSupported, startListening]);

  const toggleOrb = () => {
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
      return;
    }
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    startListening();
  };

  const latestUserTurn = [...turns].reverse().find((t) => t.role === 'user');
  const latestAssistantTurn = [...turns].reverse().find((t) => t.role === 'assistant');

  const statusText = isListening
    ? language === 'te-IN'
      ? 'వినబడుతోంది...'
      : 'Listening...'
    : loading
      ? language === 'te-IN'
        ? 'ఆలోచిస్తోంది...'
        : 'Thinking...'
      : isSpeaking
        ? language === 'te-IN'
          ? 'మాట్లాడుతోంది...'
          : 'Speaking...'
        : language === 'te-IN'
          ? 'మాట్లాడటానికి ఆర్బ్ నొక్కండి'
          : 'Tap the orb to speak';

  return (
    <div
      role="dialog"
      aria-label="Ask Krikbuzz Voice Assistant"
      className="fixed inset-0 z-50 flex flex-col justify-between bg-gradient-to-b from-light-surface via-light-surface-secondary to-light-soft-blue/50 dark:from-[#070B16] dark:via-[#0B1224] dark:to-[#111B33] text-light-on-surface dark:text-white p-4 sm:p-6 overflow-y-auto"
    >
      {/* Minimal Top Bar */}
      <div className="max-w-4xl w-full mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-2.5 h-2.5 rounded-full bg-light-secondary shrink-0" />
          <span className="font-headline text-body-md font-semibold tracking-tight truncate">
            Krikbuzz Voice
          </span>
          <select
            value={matchId}
            onChange={(e) => setMatchId(e.target.value)}
            aria-label="Select match context"
            className="hidden sm:block rounded-full bg-light-surface-card/80 dark:bg-white/10 border border-light-outline dark:border-white/15 text-body-sm px-3 py-1 max-w-[200px] truncate"
          >
            {matches.map((m) => (
              <option key={m.id} value={m.id} className="text-light-on-surface bg-white dark:bg-[#0B1224] dark:text-white">
                {m.teamA.code} vs {m.teamB.code} ({m.format})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="Speech language"
            className="inline-flex rounded-full bg-light-surface-card dark:bg-white/10 border border-light-outline dark:border-white/15 p-0.5"
          >
            <button
              type="button"
              onClick={() => setLanguage('en-IN')}
              className={`px-3 py-1 rounded-full font-label text-label-sm transition-colors ${
                language === 'en-IN'
                  ? 'bg-light-primary text-white'
                  : 'text-light-on-surface-variant dark:text-white/75'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLanguage('te-IN')}
              className={`px-3 py-1 rounded-full font-label text-label-sm transition-colors ${
                language === 'te-IN'
                  ? 'bg-light-secondary text-white'
                  : 'text-light-on-surface-variant dark:text-white/75'
              }`}
            >
              తెలుగు
            </button>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close voice assistant"
            className="w-10 h-10 rounded-full bg-light-surface-card dark:bg-white/10 border border-light-outline dark:border-white/15 flex items-center justify-center hover:border-light-secondary transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>
      </div>

      {/* Center Animated Voice Orb + Compact Transcript */}
      <div className="flex-1 flex flex-col items-center justify-center text-center px-4 py-6 max-w-2xl w-full mx-auto space-y-6">
        <div className="relative flex items-center justify-center">
          {/* Outer Reactive Halo */}
          <span
            aria-hidden="true"
            className={`absolute w-52 h-52 sm:w-60 sm:h-60 rounded-full transition-all duration-500 ${
              isListening
                ? 'bg-light-secondary/20 scale-110 animate-ping'
                : isSpeaking
                  ? 'bg-light-primary/25 scale-105 animate-pulse'
                  : loading
                    ? 'bg-light-secondary/15 scale-100 animate-pulse'
                    : 'bg-light-primary/10 scale-95'
            }`}
          />
          <span
            aria-hidden="true"
            className={`absolute w-44 h-44 sm:w-52 sm:h-52 rounded-full border transition-all duration-300 ${
              isListening
                ? 'border-light-secondary/60 scale-105'
                : isSpeaking
                  ? 'border-light-primary/60 scale-105'
                  : 'border-light-primary/20 dark:border-white/15 scale-100'
            }`}
          />

          {/* Main Voice Orb Button */}
          <button
            type="button"
            onClick={toggleOrb}
            aria-label={isListening ? 'Stop listening' : isSpeaking ? 'Stop speaking' : 'Start voice input'}
            className={`relative w-36 h-36 sm:w-44 sm:h-44 rounded-full flex items-center justify-center text-white shadow-2xl transition-transform duration-300 ${
              isListening
                ? 'bg-gradient-to-br from-light-secondary via-[#FF8533] to-light-primary scale-105'
                : isSpeaking
                  ? 'bg-gradient-to-br from-light-primary via-[#2563EB] to-light-secondary scale-105'
                  : loading
                    ? 'bg-gradient-to-br from-light-deep-blue to-light-primary animate-pulse'
                    : 'bg-gradient-to-br from-light-primary to-light-secondary hover:scale-105'
            }`}
          >
            <span className="material-symbols-outlined text-[48px] sm:text-[54px]">
              {isListening ? 'graphic_eq' : isSpeaking ? 'volume_up' : 'mic'}
            </span>
          </button>
        </div>

        <div className="space-y-2 max-w-xl">
          <p className="font-headline text-headline-md sm:text-headline-lg tracking-tight">
            {statusText}
          </p>

          {/* Compact Live Transcript / Latest Reply (shown only when useful) */}
          {interimTranscript ? (
            <p className="text-body-md text-light-on-surface-variant dark:text-white/80 italic">
              “{interimTranscript}”
            </p>
          ) : (
            (latestAssistantTurn || latestUserTurn) && (
              <div className="mt-2 rounded-2xl bg-light-surface-card/85 dark:bg-white/10 backdrop-blur border border-light-outline dark:border-white/15 px-5 py-3.5 space-y-1.5 text-left">
                {latestUserTurn && (
                  <p className="text-body-sm text-light-on-surface-variant dark:text-white/65 truncate">
                    You: {latestUserTurn.text}
                  </p>
                )}
                {latestAssistantTurn && (
                  <p className="text-body-md text-light-on-surface dark:text-white font-medium">
                    {latestAssistantTurn.text}
                  </p>
                )}
              </div>
            )
          )}

          {micNotice && (
            <p className="text-body-sm text-light-secondary">{micNotice}</p>
          )}
        </div>
      </div>

      {/* Minimal Bottom Control Bar */}
      <div className="max-w-xl w-full mx-auto space-y-3">
        {showKeyboard && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(prompt, language);
            }}
            className="flex items-center gap-2 rounded-full bg-light-surface-card dark:bg-white/10 border border-light-outline dark:border-white/15 p-1.5 pl-4 shadow-lg"
          >
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={
                language === 'te-IN'
                  ? 'తెలుగు లేదా ఇంగ్లీష్‌లో అడగండి...'
                  : 'Ask anything about cricket...'
              }
              className="flex-1 bg-transparent border-0 text-body-sm focus:ring-0 focus:outline-none text-light-on-surface dark:text-white placeholder:text-light-on-surface-variant dark:placeholder:text-white/50"
            />
            <button
              type="submit"
              disabled={loading || !prompt.trim()}
              aria-label="Send message"
              className="w-9 h-9 rounded-full bg-light-secondary text-white flex items-center justify-center disabled:opacity-40 shrink-0"
            >
              <span className="material-symbols-outlined text-[18px]">arrow_upward</span>
            </button>
          </form>
        )}

        <div className="flex items-center justify-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={isMuted ? 'Unmute voice output' : 'Mute voice output'}
            className={`inline-flex items-center gap-1.5 px-4 h-11 rounded-full border font-label text-label-sm transition-colors ${
              isMuted
                ? 'bg-light-soft-orange dark:bg-dark-soft-orange border-light-secondary/50 text-light-on-soft-orange dark:text-dark-on-soft-orange'
                : 'bg-light-surface-card dark:bg-white/10 border-light-outline dark:border-white/15 hover:border-light-primary'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">
              {isMuted ? 'volume_off' : 'volume_up'}
            </span>
            <span>{isMuted ? 'Muted' : 'Mute'}</span>
          </button>

          <button
            type="button"
            onClick={handleStop}
            disabled={!isListening && !isSpeaking}
            aria-label="Stop voice"
            className="inline-flex items-center gap-1.5 px-4 h-11 rounded-full bg-light-surface-card dark:bg-white/10 border border-light-outline dark:border-white/15 font-label text-label-sm hover:border-light-live disabled:opacity-40"
          >
            <span className="material-symbols-outlined text-[18px]">stop_circle</span>
            <span>Stop</span>
          </button>

          <button
            type="button"
            onClick={() => setShowKeyboard((v) => !v)}
            aria-label="Toggle text input"
            className={`inline-flex items-center gap-1.5 px-4 h-11 rounded-full border font-label text-label-sm transition-colors ${
              showKeyboard
                ? 'bg-light-soft-blue dark:bg-dark-soft-blue border-light-primary/40 text-light-on-soft-blue dark:text-dark-on-soft-blue'
                : 'bg-light-surface-card dark:bg-white/10 border-light-outline dark:border-white/15 hover:border-light-primary'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">keyboard</span>
            <span>Type</span>
          </button>

          {turns.length > 0 && (
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              aria-label="Toggle conversation history"
              className="inline-flex items-center gap-1.5 px-4 h-11 rounded-full bg-light-surface-card dark:bg-white/10 border border-light-outline dark:border-white/15 font-label text-label-sm hover:border-light-primary"
            >
              <span className="material-symbols-outlined text-[18px]">history</span>
              <span>{turns.length}</span>
            </button>
          )}
        </div>
      </div>

      {/* Optional Compact History Sheet */}
      {showHistory && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
          onClick={() => setShowHistory(false)}
        >
          <div
            className="w-full max-w-lg max-h-[70vh] rounded-2xl bg-light-surface-card dark:bg-[#0F172A] border border-light-outline dark:border-white/15 flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-light-outline dark:border-white/15 flex items-center justify-between">
              <span className="font-title text-body-md font-semibold">Recent Conversation</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTurns(clearVoiceHistory([]));
                    setShowHistory(false);
                  }}
                  className="text-label-sm font-label text-light-secondary hover:underline"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => setShowHistory(false)}
                  aria-label="Close history"
                  className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <span className="material-symbols-outlined text-[18px]">close</span>
                </button>
              </div>
            </div>
            <div className="overflow-y-auto p-4 space-y-2.5 text-left">
              {turns.map((t) => (
                <div
                  key={t.id}
                  className={`px-3.5 py-2.5 rounded-xl text-body-sm ${
                    t.role === 'user'
                      ? 'ml-8 bg-light-primary text-white'
                      : 'mr-8 bg-light-surface dark:bg-white/10 border border-light-outline dark:border-white/10'
                  }`}
                >
                  <p>{t.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
