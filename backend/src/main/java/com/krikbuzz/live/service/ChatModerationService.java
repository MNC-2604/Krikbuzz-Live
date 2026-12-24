package com.krikbuzz.live.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;

@Service
public class ChatModerationService {

    public record ModerationDecision(
            boolean allowed,
            String reason,
            String source,
            boolean aiProviderUsed
    ) {}

    private static final List<String> BLOCKED_TERMS = List.of(
            "idiot", "moron", "stupid", "loser", "trash", "hate", "kill", "die",
            "abuse", "harass", "scam", "fraud", "fix match", "betting link"
    );

    private static final Pattern URL_PATTERN = Pattern.compile("(?i)(https?://|www\\.)\\S+");
    private static final Pattern REPEATED_CHAR_PATTERN = Pattern.compile("(.)\\1{6,}");

    private final ObjectMapper objectMapper;
    private final RestClient restClient;

    @Value("${app.moderation.gemini.enabled:false}")
    private boolean geminiEnabled;

    @Value("${app.moderation.gemini.api-key:}")
    private String geminiApiKey;

    @Value("${app.moderation.gemini.endpoint:https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent}")
    private String geminiEndpoint;

    public ChatModerationService(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
        this.restClient = RestClient.builder().build();
    }

    public ModerationDecision moderate(String message) {
        if (geminiEnabled && geminiApiKey != null && !geminiApiKey.isBlank()) {
            try {
                return callGeminiModeration(message);
            } catch (Exception ex) {
                // Provider unavailable: fall back explicitly to rule-based moderation
                return ruleBasedFallback(message);
            }
        }
        return ruleBasedFallback(message);
    }

    private ModerationDecision callGeminiModeration(String message) throws Exception {
        String prompt = "Classify this cricket fan chat message as ALLOW or BLOCK (abuse, harassment, spam, inappropriate). "
                + "Reply with JSON {\"decision\":\"ALLOW\"|\"BLOCK\",\"reason\":\"...\"}. Message: " + message;

        Map<String, Object> body = Map.of(
                "contents", List.of(Map.of("parts", List.of(Map.of("text", prompt))))
        );

        String responseJson = restClient.post()
                .uri(geminiEndpoint + "?key=" + geminiApiKey)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .body(String.class);

        JsonNode root = objectMapper.readTree(responseJson);
        String text = root.path("candidates").path(0).path("content").path("parts").path(0).path("text").asText("");
        if (text.isBlank()) {
            throw new IllegalStateException("Empty Gemini response");
        }
        boolean blocked = text.toUpperCase(Locale.ROOT).contains("BLOCK");
        return new ModerationDecision(
                !blocked,
                blocked ? "Blocked by Gemini AI moderation" : "Approved by Gemini AI moderation",
                "gemini-ai",
                true
        );
    }

    public ModerationDecision ruleBasedFallback(String message) {
        String lower = message.toLowerCase(Locale.ROOT);

        for (String term : BLOCKED_TERMS) {
            if (lower.contains(term)) {
                return new ModerationDecision(
                        false,
                        "Blocked by rule-based fallback: abusive or inappropriate language",
                        "rule-based-fallback",
                        false
                );
            }
        }

        if (URL_PATTERN.matcher(message).find() || REPEATED_CHAR_PATTERN.matcher(message).find()) {
            return new ModerationDecision(
                    false,
                    "Blocked by rule-based fallback: spam or promotional link detected",
                    "rule-based-fallback",
                    false
            );
        }

        String[] words = lower.trim().split("\\s+");
        if (words.length >= 6) {
            long distinct = java.util.Arrays.stream(words).distinct().count();
            if (distinct <= 2) {
                return new ModerationDecision(
                        false,
                        "Blocked by rule-based fallback: repetitive spam detected",
                        "rule-based-fallback",
                        false
                );
            }
        }

        return new ModerationDecision(
                true,
                "Approved by rule-based fallback (AI provider unavailable)",
                "rule-based-fallback",
                false
        );
    }
}
