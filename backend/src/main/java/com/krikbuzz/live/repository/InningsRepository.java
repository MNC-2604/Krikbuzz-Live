package com.krikbuzz.live.repository;

import com.krikbuzz.live.entity.InningsEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface InningsRepository extends JpaRepository<InningsEntity, Long> {
    List<InningsEntity> findByMatchIdOrderByInningsNumberAsc(String matchId);
}
