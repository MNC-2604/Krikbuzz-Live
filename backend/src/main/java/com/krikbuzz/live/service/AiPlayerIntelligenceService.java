package com.krikbuzz.live.service;

import com.krikbuzz.live.dto.PlayerDtos.FormatStatDto;
import com.krikbuzz.live.dto.PlayerDtos.PlayerProfileDetailDto;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Service
public class AiPlayerIntelligenceService {

    public record PlayerAiIntelligenceResponse(
            String playerId,
            String playerName,
            String summary,
            boolean aiGenerated,
            String source,
            List<String> tags,
            List<String> contextUsed
    ) {}

    private final PlayerService playerService;
    private final GeminiClientService geminiClient;

    public AiPlayerIntelligenceService(PlayerService playerService, GeminiClientService geminiClient) {
        this.playerService = playerService;
        this.geminiClient = geminiClient;
    }

    public PlayerAiIntelligenceResponse analyzePlayer(String playerId) {
        PlayerProfileDetailDto profile = playerService.getPlayerProfile(playerId, false);

        List<String> context = new ArrayList<>();
        context.add("Player: " + profile.name() + " (" + profile.country() + "), Source: " + profile.dataSource());
        for (FormatStatDto s : profile.formatStats()) {
            if ("BATTING".equals(s.statGroup())) {
                context.add(s.format() + " Batting: " + s.matches() + " mat, " + s.runs()
                        + " runs, Avg " + s.average() + ", SR " + s.strikeRate() + ", HS " + s.highestScore());
            } else if ("BOWLING".equals(s.statGroup())) {
                context.add(s.format() + " Bowling: " + s.matches() + " mat, " + s.wickets()
                        + " wkts, Econ " + s.economy() + ", Best " + s.bestFigures());
            }
        }
        if (profile.playerOfMatchAwards() > 0) {
            context.add("Player of the Match Awards (Cricsheet): " + profile.playerOfMatchAwards());
        }

        List<String> tags = deriveTags(profile);

        String prompt = "Provide a concise 2-sentence cricket scouting summary using ONLY these verified facts. "
                + "Do not invent any statistics or awards:\n" + String.join("\n", context);

        Optional<String> geminiText = geminiClient.generateText(prompt);
        if (geminiText.isPresent()) {
            return new PlayerAiIntelligenceResponse(
                    profile.id(),
                    profile.name(),
                    geminiText.get(),
                    true,
                    "gemini",
                    tags,
                    context
            );
        }

        String fallbackSummary = profile.formatStats().isEmpty()
                ? "Rule-Based Fallback (Gemini unavailable): " + profile.name()
                + " is registered from " + profile.country() + " (" + profile.dataSource()
                + "), with no imported format-wise statistics available yet."
                : "Rule-Based Fallback (Gemini unavailable): Based on verified " + profile.dataSource()
                + " records in Neon PostgreSQL — " + String.join(" | ", context.subList(1, Math.min(context.size(), 4))) + ".";

        return new PlayerAiIntelligenceResponse(
                profile.id(),
                profile.name(),
                fallbackSummary,
                false,
                "rule-based-fallback",
                tags,
                context
        );
    }

    private List<String> deriveTags(PlayerProfileDetailDto profile) {
        List<String> tags = new ArrayList<>();
        boolean hasBat = profile.formatStats().stream().anyMatch(s -> "BATTING".equals(s.statGroup()) && (s.runs() != null && s.runs() > 0));
        boolean hasBowl = profile.formatStats().stream().anyMatch(s -> "BOWLING".equals(s.statGroup()) && (s.wickets() != null && s.wickets() > 0));
        if (hasBat && hasBowl) tags.add("Verified All-Round Contributor");
        else if (hasBat) tags.add("Verified Run Scorer");
        else if (hasBowl) tags.add("Verified Wicket Taker");
        if (profile.playerOfMatchAwards() > 0) tags.add(profile.playerOfMatchAwards() + "x Player of the Match");
        if (!profile.teamsRepresented().isEmpty()) tags.add(profile.teamsRepresented().size() + " Historical Team(s)");
        if (tags.isEmpty()) tags.add("Profile Metadata Only");
        return tags;
    }
}
