package com.krikbuzz.live.repository;

import com.krikbuzz.live.entity.AiCommentaryEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface AiCommentaryRepository extends JpaRepository<AiCommentaryEntity, UUID> {
    List<AiCommentaryEntity> findByMatchIdOrderBySequenceNumberAsc(String matchId);
    boolean existsByMatchIdAndSequenceNumber(String matchId, long sequenceNumber);
}
