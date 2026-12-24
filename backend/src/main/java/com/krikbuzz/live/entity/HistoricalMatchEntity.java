package com.krikbuzz.live.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "historical_matches")
public class HistoricalMatchEntity {

    @Id
    @Column(length = 80)
    private String id;

    @Column(nullable = false, length = 20)
    private String matchDate;

    @Column(nullable = false)
    private int matchYear;

    @Column(nullable = false, length = 20)
    private String format;

    @Column(nullable = false, length = 200)
    private String tournament;

    @Column(length = 200)
    private String venue;

    @Column(name = "team_a", nullable = false, length = 120)
    private String teamA;

    @Column(name = "team_b", nullable = false, length = 120)
    private String teamB;

    @Column(length = 250)
    private String resultText;

    @Column(length = 120)
    private String playerOfMatch;

    @Column(nullable = false, length = 40)
    private String dataSource = "CRICSHEET";

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getMatchDate() { return matchDate; }
    public void setMatchDate(String matchDate) { this.matchDate = matchDate; }
    public int getMatchYear() { return matchYear; }
    public void setMatchYear(int matchYear) { this.matchYear = matchYear; }
    public String getFormat() { return format; }
    public void setFormat(String format) { this.format = format; }
    public String getTournament() { return tournament; }
    public void setTournament(String tournament) { this.tournament = tournament; }
    public String getVenue() { return venue; }
    public void setVenue(String venue) { this.venue = venue; }
    public String getTeamA() { return teamA; }
    public void setTeamA(String teamA) { this.teamA = teamA; }
    public String getTeamB() { return teamB; }
    public void setTeamB(String teamB) { this.teamB = teamB; }
    public String getResultText() { return resultText; }
    public void setResultText(String resultText) { this.resultText = resultText; }
    public String getPlayerOfMatch() { return playerOfMatch; }
    public void setPlayerOfMatch(String playerOfMatch) { this.playerOfMatch = playerOfMatch; }
    public String getDataSource() { return dataSource; }
    public void setDataSource(String dataSource) { this.dataSource = dataSource; }
}
