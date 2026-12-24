package com.krikbuzz.live.repository;

import com.krikbuzz.live.entity.ChatMessageEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ChatMessageRepository extends JpaRepository<ChatMessageEntity, UUID> {
    List<ChatMessageEntity> findByMatchIdOrderByCreatedAtAsc(String matchId);
    List<ChatMessageEntity> findByUserIdOrderByCreatedAtDesc(UUID userId);
}
