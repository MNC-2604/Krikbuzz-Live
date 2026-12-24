package com.krikbuzz.live.repository;

import com.krikbuzz.live.entity.HistoricalMatchEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface HistoricalMatchRepository extends JpaRepository<HistoricalMatchEntity, String> {
    List<HistoricalMatchEntity> findTop50ByOrderByMatchDateDesc();
    List<HistoricalMatchEntity> findTop50ByFormatOrderByMatchDateDesc(String format);
}
