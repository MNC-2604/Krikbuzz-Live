package com.krikbuzz.live.repository;

import com.krikbuzz.live.entity.MatchEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface MatchRepository extends JpaRepository<MatchEntity, String> {
    List<MatchEntity> findByStatus(String status);
    Optional<MatchEntity> findByExternalProviderAndExternalMatchId(String externalProvider, String externalMatchId);
    List<MatchEntity> findByExternalProvider(String externalProvider);
}
