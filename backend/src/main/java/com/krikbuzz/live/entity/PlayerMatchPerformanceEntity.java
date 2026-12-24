package com.krikbuzz.live.entity;

import jakarta.persistence.*;

@Entity
@Table(
    name = "player_match_performances",
    uniqueConstraints = @UniqueConstraint(columnNames = {"player_id", "external_match_id"})
)
public class PlayerMatchPerformanceEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "player_id", nullable = false, length = 80)
    private String playerId;

    @Column(name = "external_match_id", nullable = false, length = 80)
    private String externalMatchId;

    @Column(nullable = false, length = 20)
    private String matchDate;

    @Column(nullable = false, length = 20)
    private String format;

    @Column(nullable = false, length = 200)
    private String tournament;

    @Column(nullable = false, length = 100)
    private String teamPlayedFor;

    @Column(nullable = false, length = 100)
    private String opponent;

    @Column(length = 250)
    private String resultText;

    @Column(nullable = false)
    private boolean playerOfMatch;

    @Column(nullable = false)
    private int batInnings;

    @Column(nullable = false)
    private int runsScored;

    @Column(nullable = false)
    private int ballsFaced;

    @Column(nullable = false)
    private int fours;

    @Column(nullable = false)
    private int sixes;

    @Column(nullable = false)
    private boolean notOut;

    @Column(nullable = false)
    private int bowlBalls;

    @Column(nullable = false)
    private int runsConceded;

    @Column(nullable = false)
    private int wicketsTaken;

    @Column(nullable = false)
    private int catches;

    @Column(nullable = false)
    private int stumpings;

    @Column(nullable = false)
    private int runOuts;

    public Long getId() { return id; }
    public String getPlayerId() { return playerId; }
    public void setPlayerId(String playerId) { this.playerId = playerId; }
    public String getExternalMatchId() { return externalMatchId; }
    public void setExternalMatchId(String externalMatchId) { this.externalMatchId = externalMatchId; }
    public String getMatchDate() { return matchDate; }
    public void setMatchDate(String matchDate) { this.matchDate = matchDate; }
    public String getFormat() { return format; }
    public void setFormat(String format) { this.format = format; }
    public String getTournament() { return tournament; }
    public void setTournament(String tournament) { this.tournament = tournament; }
    public String getTeamPlayedFor() { return teamPlayedFor; }
    public void setTeamPlayedFor(String teamPlayedFor) { this.teamPlayedFor = teamPlayedFor; }
    public String getOpponent() { return opponent; }
    public void setOpponent(String opponent) { this.opponent = opponent; }
    public String getResultText() { return resultText; }
    public void setResultText(String resultText) { this.resultText = resultText; }
    public boolean isPlayerOfMatch() { return playerOfMatch; }
    public void setPlayerOfMatch(boolean playerOfMatch) { this.playerOfMatch = playerOfMatch; }
    public int getBatInnings() { return batInnings; }
    public void setBatInnings(int batInnings) { this.batInnings = batInnings; }
    public int getRunsScored() { return runsScored; }
    public void setRunsScored(int runsScored) { this.runsScored = runsScored; }
    public int getBallsFaced() { return ballsFaced; }
    public void setBallsFaced(int ballsFaced) { this.ballsFaced = ballsFaced; }
    public int getFours() { return fours; }
    public void setFours(int fours) { this.fours = fours; }
    public int getSixes() { return sixes; }
    public void setSixes(int sixes) { this.sixes = sixes; }
    public boolean isNotOut() { return notOut; }
    public void setNotOut(boolean notOut) { this.notOut = notOut; }
    public int getBowlBalls() { return bowlBalls; }
    public void setBowlBalls(int bowlBalls) { this.bowlBalls = bowlBalls; }
    public int getRunsConceded() { return runsConceded; }
    public void setRunsConceded(int runsConceded) { this.runsConceded = runsConceded; }
    public int getWicketsTaken() { return wicketsTaken; }
    public void setWicketsTaken(int wicketsTaken) { this.wicketsTaken = wicketsTaken; }
    public int getCatches() { return catches; }
    public void setCatches(int catches) { this.catches = catches; }
    public int getStumpings() { return stumpings; }
    public void setStumpings(int stumpings) { this.stumpings = stumpings; }
    public int getRunOuts() { return runOuts; }
    public void setRunOuts(int runOuts) { this.runOuts = runOuts; }
}
