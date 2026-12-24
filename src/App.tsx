import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '@/context/ThemeContext';
import { AuthProvider } from '@/context/AuthContext';
import { AppProvider } from '@/context/AppContext';
import { ScreenShell } from '@/components/ScreenShell';

import { GlobalCricketHomePage } from '@/pages/GlobalCricketHomePage';
import { DashboardPage } from '@/pages/DashboardPage';
import { LiveMatchesPage } from '@/pages/LiveMatchesPage';
import { MatchAnalyticsPage } from '@/pages/MatchAnalyticsPage';
import { GlobalMatchExplorerPage } from '@/pages/GlobalMatchExplorerPage';
import { FormatExplorerPage } from '@/pages/FormatExplorerPage';
import { InternationalCricketPage } from '@/pages/InternationalCricketPage';
import { DomesticCricketPage } from '@/pages/DomesticCricketPage';
import { MensWomensCricketPage } from '@/pages/MensWomensCricketPage';
import { YouthJuniorCricketPage } from '@/pages/YouthJuniorCricketPage';
import { ClubAcademyPage } from '@/pages/ClubAcademyPage';
import { TournamentsPage } from '@/pages/TournamentsPage';
import { CountriesPage } from '@/pages/CountriesPage';
import { RecordsPage } from '@/pages/RecordsPage';
import { PlayerUniversePage } from '@/pages/PlayerUniversePage';
import { InternationalPlayersPage } from '@/pages/InternationalPlayersPage';
import { PlayerPerformancePage } from '@/pages/PlayerPerformancePage';
import { PlayerProfilePage } from '@/pages/PlayerProfilePage';
import { PlayerComparisonPage } from '@/pages/PlayerComparisonPage';
import { HeadToHeadPage } from '@/pages/HeadToHeadPage';
import { AiPlayerIntelligencePage } from '@/pages/AiPlayerIntelligencePage';
import { PredictionsPage } from '@/pages/PredictionsPage';
import { LeaderboardPage } from '@/pages/LeaderboardPage';
import { FanChatPage } from '@/pages/FanChatPage';
import { AskAiPage } from '@/pages/AskAiPage';
import { MyCricketPage } from '@/pages/MyCricketPage';
import { NewsHighlightsPage } from '@/pages/NewsHighlightsPage';
import { AutomationSyncPage } from '@/pages/AutomationSyncPage';
import { SettingsPage } from '@/pages/SettingsPage';

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppProvider>
          <BrowserRouter>
          <ScreenShell>
            <Routes>
              <Route path="/" element={<GlobalCricketHomePage />} />
              <Route path="/home" element={<Navigate to="/" replace />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/live-matches" element={<LiveMatchesPage />} />
              <Route path="/match-analytics" element={<MatchAnalyticsPage />} />
              <Route path="/match-explorer" element={<GlobalMatchExplorerPage />} />
              <Route path="/formats" element={<FormatExplorerPage />} />
              <Route path="/international" element={<InternationalCricketPage />} />
              <Route path="/domestic" element={<DomesticCricketPage />} />
              <Route path="/mens-womens" element={<MensWomensCricketPage />} />
              <Route path="/youth-junior" element={<YouthJuniorCricketPage />} />
              <Route path="/club-academy" element={<ClubAcademyPage />} />
              <Route path="/tournaments" element={<TournamentsPage />} />
              <Route path="/countries" element={<CountriesPage />} />
              <Route path="/records" element={<RecordsPage />} />
              <Route path="/player-universe" element={<PlayerUniversePage />} />
              <Route path="/international-players" element={<InternationalPlayersPage />} />
              <Route path="/players" element={<PlayerPerformancePage />} />
              <Route path="/player-profile" element={<PlayerProfilePage />} />
              <Route path="/player-comparison" element={<PlayerComparisonPage />} />
              <Route path="/head-to-head" element={<HeadToHeadPage />} />
              <Route path="/ai-player-intelligence" element={<AiPlayerIntelligencePage />} />
              <Route path="/predictions" element={<PredictionsPage />} />
              <Route path="/leaderboard" element={<LeaderboardPage />} />
              <Route path="/fan-chat" element={<FanChatPage />} />
              <Route path="/ask-ai" element={<AskAiPage />} />
              <Route path="/my-cricket" element={<MyCricketPage />} />
              <Route path="/news" element={<NewsHighlightsPage />} />
              <Route path="/automation-sync" element={<AutomationSyncPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </ScreenShell>
        </BrowserRouter>
        </AppProvider>
      </AuthProvider>
    </ThemeProvider>
  );
};

export default App;
