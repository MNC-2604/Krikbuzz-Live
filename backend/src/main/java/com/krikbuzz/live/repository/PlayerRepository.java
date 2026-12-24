package com.krikbuzz.live.repository;

import com.krikbuzz.live.entity.PlayerEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PlayerRepository extends JpaRepository<PlayerEntity, String> {
    List<PlayerEntity> findByNameContainingIgnoreCase(String name);
    List<PlayerEntity> findByCountryIgnoreCase(String country);
    Optional<PlayerEntity> findByCricsheetId(String cricsheetId);
    Optional<PlayerEntity> findFirstByNameIgnoreCase(String name);
    Optional<PlayerEntity> findFirstByKeyCricinfo(String keyCricinfo);
}
