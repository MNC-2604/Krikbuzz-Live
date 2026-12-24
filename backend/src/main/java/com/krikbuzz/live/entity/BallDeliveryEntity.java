package com.krikbuzz.live.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(
    name = "ball_deliveries",
    uniqueConstraints = @UniqueConstraint(columnNames = {"match_id", "sequence_number"})
)
public class BallDeliveryEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "match_id", nullable = false, length = 80)
    private String matchId;

    @Column(name = "sequence_number", nullable = false)
    private long sequenceNumber;

    @Column(nullable = false)
    private int inningsNumber;

    @Column(nullable = false)
    private int overNumber;

    @Column(nullable = false)
    private int ballNumber;

    @Column(nullable = false, length = 12)
    private String outcome;

    @Column(nullable = false)
    private int runsScored;

    @Column(nullable = false)
    private int batRuns;

    @Column(length = 10)
    private String extraType;

    @Column(nullable = false)
    private int extraRuns;

    @Column(nullable = false)
    private boolean legalDelivery;

    @Column(nullable = false)
    private boolean wicket;

    @Column(length = 60)
    private String strikerName;

    @Column(length = 60)
    private String nonStrikerName;

    @Column(length = 60)
    private String bowlerName;

    @Column(nullable = false)
    private int totalScoreRuns;

    @Column(nullable = false)
    private int totalScoreWickets;

    @Column(nullable = false, length = 16)
    private String oversDisplay;

    @Column(nullable = false, length = 500)
    private String commentary;

    @Column(nullable = false)
    private Instant deliveryTimestamp;

    @Column(length = 120)
    private String externalBallKey;

    public Long getId() { return id; }
    public String getMatchId() { return matchId; }
    public void setMatchId(String matchId) { this.matchId = matchId; }
    public long getSequenceNumber() { return sequenceNumber; }
    public void setSequenceNumber(long sequenceNumber) { this.sequenceNumber = sequenceNumber; }
    public int getInningsNumber() { return inningsNumber; }
    public void setInningsNumber(int inningsNumber) { this.inningsNumber = inningsNumber; }
    public int getOverNumber() { return overNumber; }
    public void setOverNumber(int overNumber) { this.overNumber = overNumber; }
    public int getBallNumber() { return ballNumber; }
    public void setBallNumber(int ballNumber) { this.ballNumber = ballNumber; }
    public String getOutcome() { return outcome; }
    public void setOutcome(String outcome) { this.outcome = outcome; }
    public int getRunsScored() { return runsScored; }
    public void setRunsScored(int runsScored) { this.runsScored = runsScored; }
    public int getBatRuns() { return batRuns; }
    public void setBatRuns(int batRuns) { this.batRuns = batRuns; }
    public String getExtraType() { return extraType; }
    public void setExtraType(String extraType) { this.extraType = extraType; }
    public int getExtraRuns() { return extraRuns; }
    public void setExtraRuns(int extraRuns) { this.extraRuns = extraRuns; }
    public boolean isLegalDelivery() { return legalDelivery; }
    public void setLegalDelivery(boolean legalDelivery) { this.legalDelivery = legalDelivery; }
    public boolean isWicket() { return wicket; }
    public void setWicket(boolean wicket) { this.wicket = wicket; }
    public String getStrikerName() { return strikerName; }
    public void setStrikerName(String strikerName) { this.strikerName = strikerName; }
    public String getNonStrikerName() { return nonStrikerName; }
    public void setNonStrikerName(String nonStrikerName) { this.nonStrikerName = nonStrikerName; }
    public String getBowlerName() { return bowlerName; }
    public void setBowlerName(String bowlerName) { this.bowlerName = bowlerName; }
    public int getTotalScoreRuns() { return totalScoreRuns; }
    public void setTotalScoreRuns(int totalScoreRuns) { this.totalScoreRuns = totalScoreRuns; }
    public int getTotalScoreWickets() { return totalScoreWickets; }
    public void setTotalScoreWickets(int totalScoreWickets) { this.totalScoreWickets = totalScoreWickets; }
    public String getOversDisplay() { return oversDisplay; }
    public void setOversDisplay(String oversDisplay) { this.oversDisplay = oversDisplay; }
    public String getCommentary() { return commentary; }
    public void setCommentary(String commentary) { this.commentary = commentary; }
    public Instant getDeliveryTimestamp() { return deliveryTimestamp; }
    public void setDeliveryTimestamp(Instant deliveryTimestamp) { this.deliveryTimestamp = deliveryTimestamp; }
    public String getExternalBallKey() { return externalBallKey; }
    public void setExternalBallKey(String externalBallKey) { this.externalBallKey = externalBallKey; }
}
