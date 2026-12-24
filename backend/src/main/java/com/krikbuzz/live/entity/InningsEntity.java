package com.krikbuzz.live.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "innings")
public class InningsEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "match_id", nullable = false)
    private MatchEntity match;

    @Column(nullable = false)
    private int inningsNumber;

    @Column(nullable = false, length = 30)
    private String battingTeamCode;

    @Column(nullable = false)
    private int totalRuns;

    @Column(nullable = false)
    private int wickets;

    @Column(nullable = false)
    private int legalBalls;

    private Integer maxOvers;
    private Integer targetRuns;
    private Integer firstInningsScore;

    @Column(length = 60)
    private String strikerName;

    @Column(length = 60)
    private String nonStrikerName;

    @Column(length = 60)
    private String currentBowlerName;

    @Column(nullable = false)
    private int extrasWide;

    @Column(nullable = false)
    private int extrasNoBall;

    @Column(nullable = false)
    private int extrasBye;

    @Column(nullable = false)
    private int extrasLegBye;

    @Column(length = 250)
    private String resultNote;

    @Column(nullable = false)
    private boolean completed;

    public Long getId() { return id; }
    public MatchEntity getMatch() { return match; }
    public void setMatch(MatchEntity match) { this.match = match; }
    public int getInningsNumber() { return inningsNumber; }
    public void setInningsNumber(int inningsNumber) { this.inningsNumber = inningsNumber; }
    public String getBattingTeamCode() { return battingTeamCode; }
    public void setBattingTeamCode(String battingTeamCode) { this.battingTeamCode = battingTeamCode; }
    public int getTotalRuns() { return totalRuns; }
    public void setTotalRuns(int totalRuns) { this.totalRuns = totalRuns; }
    public int getWickets() { return wickets; }
    public void setWickets(int wickets) { this.wickets = wickets; }
    public int getLegalBalls() { return legalBalls; }
    public void setLegalBalls(int legalBalls) { this.legalBalls = legalBalls; }
    public Integer getMaxOvers() { return maxOvers; }
    public void setMaxOvers(Integer maxOvers) { this.maxOvers = maxOvers; }
    public Integer getTargetRuns() { return targetRuns; }
    public void setTargetRuns(Integer targetRuns) { this.targetRuns = targetRuns; }
    public Integer getFirstInningsScore() { return firstInningsScore; }
    public void setFirstInningsScore(Integer firstInningsScore) { this.firstInningsScore = firstInningsScore; }
    public String getStrikerName() { return strikerName; }
    public void setStrikerName(String strikerName) { this.strikerName = strikerName; }
    public String getNonStrikerName() { return nonStrikerName; }
    public void setNonStrikerName(String nonStrikerName) { this.nonStrikerName = nonStrikerName; }
    public String getCurrentBowlerName() { return currentBowlerName; }
    public void setCurrentBowlerName(String currentBowlerName) { this.currentBowlerName = currentBowlerName; }
    public int getExtrasWide() { return extrasWide; }
    public void setExtrasWide(int extrasWide) { this.extrasWide = extrasWide; }
    public int getExtrasNoBall() { return extrasNoBall; }
    public void setExtrasNoBall(int extrasNoBall) { this.extrasNoBall = extrasNoBall; }
    public int getExtrasBye() { return extrasBye; }
    public void setExtrasBye(int extrasBye) { this.extrasBye = extrasBye; }
    public int getExtrasLegBye() { return extrasLegBye; }
    public void setExtrasLegBye(int extrasLegBye) { this.extrasLegBye = extrasLegBye; }
    public String getResultNote() { return resultNote; }
    public void setResultNote(String resultNote) { this.resultNote = resultNote; }
    public boolean isCompleted() { return completed; }
    public void setCompleted(boolean completed) { this.completed = completed; }
}
