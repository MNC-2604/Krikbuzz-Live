package com.krikbuzz.live.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "players")
public class PlayerEntity {

    @Id
    @Column(length = 80)
    private String id;

    @Column(length = 40)
    private String externalProvider;

    @Column(length = 120)
    private String externalPlayerId;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(nullable = false, length = 80)
    private String country;

    @Column(length = 100)
    private String currentTeam;

    @Column(length = 60)
    private String role;

    @Column(length = 80)
    private String battingStyle;

    @Column(length = 80)
    private String bowlingStyle;

    @Column(length = 40)
    private String dateOfBirth;

    @Column(length = 160)
    private String placeOfBirth;

    @Column(length = 300)
    private String playerImg;

    @Column(length = 120)
    private String intlDebut;

    @Column(length = 120)
    private String domesticDebut;

    @Column(nullable = false, length = 30)
    private String dataState = "LIVE";

    private Instant lastSyncedAt;

    @Column(length = 40)
    private String cricsheetId;

    @Column(nullable = false, length = 40)
    private String dataSource = "CRICAPI";

    @Column(length = 120)
    private String uniqueName;

    @Column(length = 40)
    private String keyCricinfo;

    @Column(length = 40)
    private String keyCricbuzz;

    @Column(length = 160)
    private String fullName;

    @Column(length = 80)
    private String nationality;

    @Column(length = 40)
    private String height;

    @Column(length = 40)
    private String testDebutDate;

    @Column(length = 40)
    private String odiDebutDate;

    @Column(length = 40)
    private String t20iDebutDate;

    @Column(columnDefinition = "TEXT")
    private String biographyAwards;

    @Column(length = 120)
    private String biographySource;

    private Instant biographySyncedAt;

    @Column(nullable = false)
    private boolean isInternational = false;

    @Column(length = 16)
    private String gender;

    @Column(length = 20)
    private String activeStatus;

    @Column(nullable = false)
    private int cachedTotalMatches = 0;

    @Column(nullable = false)
    private int cachedTotalRuns = 0;

    @Column(nullable = false)
    private int cachedTotalWickets = 0;

    @Column(length = 80)
    private String cachedFormats;

    @Column(length = 20)
    private String lastIntlMatchDate;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getExternalProvider() { return externalProvider; }
    public void setExternalProvider(String externalProvider) { this.externalProvider = externalProvider; }
    public String getExternalPlayerId() { return externalPlayerId; }
    public void setExternalPlayerId(String externalPlayerId) { this.externalPlayerId = externalPlayerId; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getCountry() { return country; }
    public void setCountry(String country) { this.country = country; }
    public String getCurrentTeam() { return currentTeam; }
    public void setCurrentTeam(String currentTeam) { this.currentTeam = currentTeam; }
    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }
    public String getBattingStyle() { return battingStyle; }
    public void setBattingStyle(String battingStyle) { this.battingStyle = battingStyle; }
    public String getBowlingStyle() { return bowlingStyle; }
    public void setBowlingStyle(String bowlingStyle) { this.bowlingStyle = bowlingStyle; }
    public String getDateOfBirth() { return dateOfBirth; }
    public void setDateOfBirth(String dateOfBirth) { this.dateOfBirth = dateOfBirth; }
    public String getPlaceOfBirth() { return placeOfBirth; }
    public void setPlaceOfBirth(String placeOfBirth) { this.placeOfBirth = placeOfBirth; }
    public String getPlayerImg() { return playerImg; }
    public void setPlayerImg(String playerImg) { this.playerImg = playerImg; }
    public String getIntlDebut() { return intlDebut; }
    public void setIntlDebut(String intlDebut) { this.intlDebut = intlDebut; }
    public String getDomesticDebut() { return domesticDebut; }
    public void setDomesticDebut(String domesticDebut) { this.domesticDebut = domesticDebut; }
    public String getDataState() { return dataState; }
    public void setDataState(String dataState) { this.dataState = dataState; }
    public Instant getLastSyncedAt() { return lastSyncedAt; }
    public void setLastSyncedAt(Instant lastSyncedAt) { this.lastSyncedAt = lastSyncedAt; }
    public String getCricsheetId() { return cricsheetId; }
    public void setCricsheetId(String cricsheetId) { this.cricsheetId = cricsheetId; }
    public String getDataSource() { return dataSource; }
    public void setDataSource(String dataSource) { this.dataSource = dataSource; }
    public String getUniqueName() { return uniqueName; }
    public void setUniqueName(String uniqueName) { this.uniqueName = uniqueName; }
    public String getKeyCricinfo() { return keyCricinfo; }
    public void setKeyCricinfo(String keyCricinfo) { this.keyCricinfo = keyCricinfo; }
    public String getKeyCricbuzz() { return keyCricbuzz; }
    public void setKeyCricbuzz(String keyCricbuzz) { this.keyCricbuzz = keyCricbuzz; }
    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }
    public String getNationality() { return nationality; }
    public void setNationality(String nationality) { this.nationality = nationality; }
    public String getHeight() { return height; }
    public void setHeight(String height) { this.height = height; }
    public String getTestDebutDate() { return testDebutDate; }
    public void setTestDebutDate(String testDebutDate) { this.testDebutDate = testDebutDate; }
    public String getOdiDebutDate() { return odiDebutDate; }
    public void setOdiDebutDate(String odiDebutDate) { this.odiDebutDate = odiDebutDate; }
    public String getT20iDebutDate() { return t20iDebutDate; }
    public void setT20iDebutDate(String t20iDebutDate) { this.t20iDebutDate = t20iDebutDate; }
    public String getBiographyAwards() { return biographyAwards; }
    public void setBiographyAwards(String biographyAwards) { this.biographyAwards = biographyAwards; }
    public String getBiographySource() { return biographySource; }
    public void setBiographySource(String biographySource) { this.biographySource = biographySource; }
    public Instant getBiographySyncedAt() { return biographySyncedAt; }
    public void setBiographySyncedAt(Instant biographySyncedAt) { this.biographySyncedAt = biographySyncedAt; }
    public boolean isInternational() { return isInternational; }
    public void setInternational(boolean international) { isInternational = international; }
    public String getGender() { return gender; }
    public void setGender(String gender) { this.gender = gender; }
    public String getActiveStatus() { return activeStatus; }
    public void setActiveStatus(String activeStatus) { this.activeStatus = activeStatus; }
    public int getCachedTotalMatches() { return cachedTotalMatches; }
    public void setCachedTotalMatches(int cachedTotalMatches) { this.cachedTotalMatches = cachedTotalMatches; }
    public int getCachedTotalRuns() { return cachedTotalRuns; }
    public void setCachedTotalRuns(int cachedTotalRuns) { this.cachedTotalRuns = cachedTotalRuns; }
    public int getCachedTotalWickets() { return cachedTotalWickets; }
    public void setCachedTotalWickets(int cachedTotalWickets) { this.cachedTotalWickets = cachedTotalWickets; }
    public String getCachedFormats() { return cachedFormats; }
    public void setCachedFormats(String cachedFormats) { this.cachedFormats = cachedFormats; }
    public String getLastIntlMatchDate() { return lastIntlMatchDate; }
    public void setLastIntlMatchDate(String lastIntlMatchDate) { this.lastIntlMatchDate = lastIntlMatchDate; }
}
