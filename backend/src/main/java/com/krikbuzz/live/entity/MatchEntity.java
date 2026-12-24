package com.krikbuzz.live.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "matches")
public class MatchEntity {

    @Id
    @Column(length = 80)
    private String id;

    @Column(nullable = false, length = 200)
    private String series;

    @Column(nullable = false, length = 20)
    private String format;

    @Column(nullable = false, length = 30)
    private String category;

    @Column(nullable = false, length = 20)
    private String status;

    @Column(nullable = false, length = 120)
    private String teamACode;

    @Column(nullable = false, length = 120)
    private String teamAName;

    @Column(nullable = false, length = 120)
    private String teamBCode;

    @Column(nullable = false, length = 120)
    private String teamBName;

    @Column(length = 160)
    private String venue;

    private Instant startTime;

    @Column(length = 40)
    private String externalProvider;

    @Column(length = 120)
    private String externalMatchId;

    @Column(nullable = false, length = 30)
    private String dataState = "DEMO";

    private Instant lastSyncedAt;

    @Column(length = 250)
    private String providerMessage;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getSeries() { return series; }
    public void setSeries(String series) { this.series = series; }
    public String getFormat() { return format; }
    public void setFormat(String format) { this.format = format; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getTeamACode() { return teamACode; }
    public void setTeamACode(String teamACode) { this.teamACode = teamACode; }
    public String getTeamAName() { return teamAName; }
    public void setTeamAName(String teamAName) { this.teamAName = teamAName; }
    public String getTeamBCode() { return teamBCode; }
    public void setTeamBCode(String teamBCode) { this.teamBCode = teamBCode; }
    public String getTeamBName() { return teamBName; }
    public void setTeamBName(String teamBName) { this.teamBName = teamBName; }
    public String getVenue() { return venue; }
    public void setVenue(String venue) { this.venue = venue; }
    public Instant getStartTime() { return startTime; }
    public void setStartTime(Instant startTime) { this.startTime = startTime; }
    public String getExternalProvider() { return externalProvider; }
    public void setExternalProvider(String externalProvider) { this.externalProvider = externalProvider; }
    public String getExternalMatchId() { return externalMatchId; }
    public void setExternalMatchId(String externalMatchId) { this.externalMatchId = externalMatchId; }
    public String getDataState() { return dataState; }
    public void setDataState(String dataState) { this.dataState = dataState; }
    public Instant getLastSyncedAt() { return lastSyncedAt; }
    public void setLastSyncedAt(Instant lastSyncedAt) { this.lastSyncedAt = lastSyncedAt; }
    public String getProviderMessage() { return providerMessage; }
    public void setProviderMessage(String providerMessage) { this.providerMessage = providerMessage; }
}
