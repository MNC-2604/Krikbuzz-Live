package com.krikbuzz.live.provider;

import com.krikbuzz.live.provider.CricketProviderDtos.*;

import java.util.List;
import java.util.Optional;

public interface CricketProviderAdapter {
    String providerName();
    boolean isEnabled();
    boolean isConfigured();
    int dailyHitLimit();
    int hitsUsedToday();
    List<ExternalMatchDto> fetchCurrentMatches();
    Optional<ExternalMatchDto> fetchMatchInfo(String externalMatchId);
    Optional<ExternalScorecardDto> fetchMatchScorecard(String externalMatchId);
    List<ExternalDeliveryDto> fetchBallByBall(String externalMatchId);
    List<ExternalPlayerSummaryDto> searchPlayers(String query, int offset);
    Optional<ExternalPlayerInfoDto> fetchPlayerInfo(String externalPlayerId);
    List<ExternalCountryDto> fetchCountries(int offset);
}
