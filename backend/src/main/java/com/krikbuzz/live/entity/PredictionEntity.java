package com.krikbuzz.live.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(
    name = "predictions",
    uniqueConstraints = @UniqueConstraint(columnNames = {"user_id", "match_id", "innings_number", "over_number"})
)
public class PredictionEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "match_id", nullable = false, length = 80)
    private String matchId;

    @Column(name = "innings_number", nullable = false)
    private int inningsNumber;

    @Column(name = "over_number", nullable = false)
    private int overNumber;

    @Column(nullable = false, length = 16)
    private String predictedBucket;

    @Column(nullable = false)
    private int pointsAwarded;

    private Integer actualRuns;

    @Column(nullable = false)
    private boolean scored = false;

    @Column(nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public void setUserId(UUID userId) { this.userId = userId; }
    public String getMatchId() { return matchId; }
    public void setMatchId(String matchId) { this.matchId = matchId; }
    public int getInningsNumber() { return inningsNumber; }
    public void setInningsNumber(int inningsNumber) { this.inningsNumber = inningsNumber; }
    public int getOverNumber() { return overNumber; }
    public void setOverNumber(int overNumber) { this.overNumber = overNumber; }
    public String getPredictedBucket() { return predictedBucket; }
    public void setPredictedBucket(String predictedBucket) { this.predictedBucket = predictedBucket; }
    public int getPointsAwarded() { return pointsAwarded; }
    public void setPointsAwarded(int pointsAwarded) { this.pointsAwarded = pointsAwarded; }
    public Integer getActualRuns() { return actualRuns; }
    public void setActualRuns(Integer actualRuns) { this.actualRuns = actualRuns; }
    public boolean isScored() { return scored; }
    public void setScored(boolean scored) { this.scored = scored; }
    public Instant getCreatedAt() { return createdAt; }
}
