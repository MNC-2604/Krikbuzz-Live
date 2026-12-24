package com.krikbuzz.live.repository;

import com.krikbuzz.live.entity.PlayerFormatStatEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

public interface PlayerFormatStatRepository extends JpaRepository<PlayerFormatStatEntity, Long> {
    List<PlayerFormatStatEntity> findByPlayerIdOrderByFormatAscStatGroupAsc(String playerId);

    @Transactional
    void deleteByPlayerId(String playerId);
}
