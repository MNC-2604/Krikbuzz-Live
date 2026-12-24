package com.krikbuzz.live.entity;

import jakarta.persistence.*;

@Entity
@Table(
    name = "player_format_stats",
    uniqueConstraints = @UniqueConstraint(columnNames = {"player_id", "format", "stat_group"})
)
public class PlayerFormatStatEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "player_id", nullable = false, length = 80)
    private String playerId;

    @Column(nullable = false, length = 20)
    private String format; // TEST, ODI, T20I, IPL, DOMESTIC

    @Column(name = "stat_group", nullable = false, length = 20)
    private String statGroup; // BATTING, BOWLING, FIELDING

    private Integer matches;
    private Integer innings;
    private Integer runs;

    @Column(length = 20)
    private String average;

    @Column(length = 20)
    private String strikeRate;

    @Column(length = 20)
    private String highestScore;

    private Integer fifties;
    private Integer hundreds;
    private Integer fours;
    private Integer sixes;

    @Column(length = 20)
    private String overs;

    private Integer wickets;

    @Column(length = 20)
    private String economy;

    @Column(length = 20)
    private String bowlingStrikeRate;

    @Column(length = 20)
    private String bestFigures;

    private Integer fourWickets;
    private Integer fiveWickets;
    private Integer catches;
    private Integer stumpings;
    private Integer runOuts;

    public Long getId() { return id; }
    public String getPlayerId() { return playerId; }
    public void setPlayerId(String playerId) { this.playerId = playerId; }
    public String getFormat() { return format; }
    public void setFormat(String format) { this.format = format; }
    public String getStatGroup() { return statGroup; }
    public void setStatGroup(String statGroup) { this.statGroup = statGroup; }
    public Integer getMatches() { return matches; }
    public void setMatches(Integer matches) { this.matches = matches; }
    public Integer getInnings() { return innings; }
    public void setInnings(Integer innings) { this.innings = innings; }
    public Integer getRuns() { return runs; }
    public void setRuns(Integer runs) { this.runs = runs; }
    public String getAverage() { return average; }
    public void setAverage(String average) { this.average = average; }
    public String getStrikeRate() { return strikeRate; }
    public void setStrikeRate(String strikeRate) { this.strikeRate = strikeRate; }
    public String getHighestScore() { return highestScore; }
    public void setHighestScore(String highestScore) { this.highestScore = highestScore; }
    public Integer getFifties() { return fifties; }
    public void setFifties(Integer fifties) { this.fifties = fifties; }
    public Integer getHundreds() { return hundreds; }
    public void setHundreds(Integer hundreds) { this.hundreds = hundreds; }
    public Integer getFours() { return fours; }
    public void setFours(Integer fours) { this.fours = fours; }
    public Integer getSixes() { return sixes; }
    public void setSixes(Integer sixes) { this.sixes = sixes; }
    public String getOvers() { return overs; }
    public void setOvers(String overs) { this.overs = overs; }
    public Integer getWickets() { return wickets; }
    public void setWickets(Integer wickets) { this.wickets = wickets; }
    public String getEconomy() { return economy; }
    public void setEconomy(String economy) { this.economy = economy; }
    public String getBowlingStrikeRate() { return bowlingStrikeRate; }
    public void setBowlingStrikeRate(String bowlingStrikeRate) { this.bowlingStrikeRate = bowlingStrikeRate; }
    public String getBestFigures() { return bestFigures; }
    public void setBestFigures(String bestFigures) { this.bestFigures = bestFigures; }
    public Integer getFourWickets() { return fourWickets; }
    public void setFourWickets(Integer fourWickets) { this.fourWickets = fourWickets; }
    public Integer getFiveWickets() { return fiveWickets; }
    public void setFiveWickets(Integer fiveWickets) { this.fiveWickets = fiveWickets; }
    public Integer getCatches() { return catches; }
    public void setCatches(Integer catches) { this.catches = catches; }
    public Integer getStumpings() { return stumpings; }
    public void setStumpings(Integer stumpings) { this.stumpings = stumpings; }
    public Integer getRunOuts() { return runOuts; }
    public void setRunOuts(Integer runOuts) { this.runOuts = runOuts; }
}
