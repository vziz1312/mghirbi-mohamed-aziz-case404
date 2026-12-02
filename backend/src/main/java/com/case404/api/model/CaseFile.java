package com.case404.api.model;

import jakarta.persistence.CascadeType;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/**
 * A criminal case. One case has many suspects and many pieces of evidence;
 * deleting the case deletes them too (cascade).
 */
@Entity
@Table(name = "case_files")
public class CaseFile {

    /** Hint limits, used by the request DTOs and by the column below. */
    public static final int MAX_HINTS = 3;
    public static final int MAX_HINT_LENGTH = 200;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Short case number, e.g. "001". Unique. */
    @Column(nullable = false, unique = true, length = 10)
    private String code;

    @Column(nullable = false, length = 120)
    private String title;

    @Column(nullable = false, length = 60)
    private String category;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Difficulty difficulty;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private CaseStatus status;

    @Column(nullable = false, length = 120)
    private String location;

    @Column(nullable = false)
    private LocalDate incidentDate;

    @Column(nullable = false, length = 120)
    private String victimName;

    @Column(columnDefinition = "TEXT")
    private String description;

    /** Who wrote the case. Nullable: old cases and the seeded case have no author (ADMIN-only). */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "author_id")
    private AppUser author;

    @OneToMany(mappedBy = "caseFile", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<Suspect> suspects = new ArrayList<>();

    @OneToMany(mappedBy = "caseFile", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<Evidence> evidence = new ArrayList<>();

    /**
     * HIDDEN from players: the author's hints, in order. They live in their own table (case_hints),
     * so case_files gets no new column. Never put this list in CaseResponse.
     */
    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(name = "case_hints", joinColumns = @JoinColumn(name = "case_id"))
    @OrderColumn(name = "position")   // keeps the author's order
    @Column(name = "hint", nullable = false, length = MAX_HINT_LENGTH)
    private List<String> hints = new ArrayList<>();

    public Long getId() { return id; }
    public String getCode() { return code; }
    public void setCode(String code) { this.code = code; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public Difficulty getDifficulty() { return difficulty; }
    public void setDifficulty(Difficulty difficulty) { this.difficulty = difficulty; }
    public CaseStatus getStatus() { return status; }
    public void setStatus(CaseStatus status) { this.status = status; }
    public String getLocation() { return location; }
    public void setLocation(String location) { this.location = location; }
    public LocalDate getIncidentDate() { return incidentDate; }
    public void setIncidentDate(LocalDate incidentDate) { this.incidentDate = incidentDate; }
    public String getVictimName() { return victimName; }
    public void setVictimName(String victimName) { this.victimName = victimName; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public AppUser getAuthor() { return author; }
    public void setAuthor(AppUser author) { this.author = author; }
    public List<Suspect> getSuspects() { return suspects; }
    public List<Evidence> getEvidence() { return evidence; }
    public List<String> getHints() { return hints; }

    /** Replaces the content of the list in place (Hibernate tracks this collection instance). */
    public void replaceHints(List<String> newHints) {
        hints.clear();
        hints.addAll(newHints);
    }
}
