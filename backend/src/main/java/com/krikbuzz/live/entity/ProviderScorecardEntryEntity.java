package com.krikbuzz.live.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "provider_scorecard_entries")
public class ProviderScorecardEntryEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "match_id", nullable = false, length = 80)
    private String matchId;

    @Column(nullable = false)
    private int inningsNumber;

    @Column(nullable = false, length = 20)
    private String entryType; // BATTER | BOWLER

    @Column(nullable = false, length = 80)
    private String playerName;

    @Column(nullable = false)
    private int runs;

    @Column(nullable = false)
    private int balls;

    @Column(nullable = false)
    private int fours;

    @Column(nullable = false)
    private int sixes;

    @Column(length = 16)
    private String strikeRate;

    @Column(length = 16)
    private String overs;

    @Column(nullable = false)
    private int wickets;

    @Column(length = 16)
    private String economy;

    @Column(length = 120)
    private String dismissal;

    @Column(nullable = false)
    private int sortOrder;

    public Long getId() { return id; }
    public String getMatchId() { return matchId; }
    public void setMatchId(String matchId) { this.matchId = matchId; }
    public int getInningsNumber() { return inningsNumber; }
    public void setInningsNumber(int inningsNumber) { this.inningsNumber = inningsNumber; }
    public String getEntryType() { return entryType; }
    public void setEntryType(String entryType) { this.entryType = entryType; }
    public String getPlayerName() { return playerName; }
    public void setPlayerName(String playerName) { this.playerName = playerName; }
    public int getRuns() { return runs; }
    public void setRuns(int runs) { this.runs = runs; }
    public int getBalls() { return balls; }
    public void setBalls(int balls) { this.balls = balls; }
    public int getFours() { return fours; }
    public void setFours(int fours) { this.fours = fours; }
    public int getSixes() { return sixes; }
    public void setSixes(int sixes) { this.sixes = sixes; }
    public String getStrikeRate() { return strikeRate; }
    public void setStrikeRate(String strikeRate) { this.strikeRate = strikeRate; }
    public String getOvers() { return overs; }
    public void setOvers(String overs) { this.overs = overs; }
    public int getWickets() { return wickets; }
    public void setWickets(int wickets) { this.wickets = wickets; }
    public String getEconomy() { return economy; }
    public void setEconomy(String economy) { this.economy = economy; }
    public String getDismissal() { return dismissal; }
    public void setDismissal(String dismissal) { this.dismissal = dismissal; }
    public int getSortOrder() { return sortOrder; }
    public void setSortOrder(int sortOrder) { this.sortOrder = sortOrder; }
}
