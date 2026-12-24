package com.krikbuzz.live.repository;

import com.krikbuzz.live.entity.CountryCacheEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CountryCacheRepository extends JpaRepository<CountryCacheEntity, String> {
}
