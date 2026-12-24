package com.krikbuzz.live.repository;

import com.krikbuzz.live.entity.ProviderScorecardEntryEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

public interface ProviderScorecardEntryRepository extends JpaRepository<ProviderScorecardEntryEntity, Long> {
    List<ProviderScorecardEntryEntity> findByMatchIdAndInningsNumberOrderBySortOrderAsc(
            String matchId,
            int inningsNumber
    );

    @Transactional
    void deleteByMatchIdAndInningsNumber(String matchId, int inningsNumber);

    @Transactional
    void deleteByMatchId(String matchId);

    boolean existsByMatchId(String matchId);

    List<ProviderScorecardEntryEntity> findByPlayerNameContainingIgnoreCaseOrderByIdDesc(String playerName);
}
