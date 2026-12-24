package com.krikbuzz.live.repository;

import com.krikbuzz.live.entity.PredictionEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface PredictionRepository extends JpaRepository<PredictionEntity, UUID> {
    List<PredictionEntity> findByUserId(UUID userId);

    List<PredictionEntity> findByMatchIdAndUserIdOrderByInningsNumberAscOverNumberAsc(String matchId, UUID userId);

    List<PredictionEntity> findByMatchIdOrderByInningsNumberAscOverNumberAscCreatedAtAsc(String matchId);

    boolean existsByUserIdAndMatchIdAndInningsNumberAndOverNumber(
            UUID userId,
            String matchId,
            int inningsNumber,
            int overNumber
    );

    List<PredictionEntity> findByMatchIdAndInningsNumberAndOverNumberAndScoredFalse(
            String matchId,
            int inningsNumber,
            int overNumber
    );
}
