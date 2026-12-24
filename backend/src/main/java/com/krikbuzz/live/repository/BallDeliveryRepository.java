package com.krikbuzz.live.repository;

import com.krikbuzz.live.entity.BallDeliveryEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface BallDeliveryRepository extends JpaRepository<BallDeliveryEntity, Long> {
    List<BallDeliveryEntity> findByMatchIdAndSequenceNumberGreaterThanOrderBySequenceNumberAsc(
            String matchId,
            long sequenceNumber
    );

    List<BallDeliveryEntity> findByMatchIdOrderBySequenceNumberAsc(String matchId);

    boolean existsByMatchIdAndSequenceNumber(String matchId, long sequenceNumber);

    boolean existsByMatchIdAndExternalBallKey(String matchId, String externalBallKey);

    @Query("SELECT MAX(b.sequenceNumber) FROM BallDeliveryEntity b WHERE b.matchId = :matchId")
    Optional<Long> findMaxSequenceNumberByMatchId(@Param("matchId") String matchId);
}
