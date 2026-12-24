package com.krikbuzz.live.repository;

import com.krikbuzz.live.entity.PlayerMatchPerformanceEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

public interface PlayerMatchPerformanceRepository extends JpaRepository<PlayerMatchPerformanceEntity, Long> {
    List<PlayerMatchPerformanceEntity> findByPlayerIdOrderByMatchDateDesc(String playerId);
    boolean existsByPlayerIdAndExternalMatchId(String playerId, String externalMatchId);

    @Transactional
    void deleteByPlayerId(String playerId);
}
