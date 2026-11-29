package com.case404.api.model;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

import java.time.Instant;
import java.util.HashSet;
import java.util.Set;

/**
 * One accusation made by one user on one case. Counting the rows of a
 * (user, case) pair gives the number of attempts; grouping by date gives the heatmap.
 */
@Entity
@Table(name = "attempts", indexes = @Index(name = "idx_attempts_user_case", columnList = "user_id, case_id"))
public class Attempt {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private AppUser user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "case_id")
    @OnDelete(action = OnDeleteAction.CASCADE)
    private CaseFile caseFile;

    /** The suspect the user accused. */
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "accused_suspect_id")
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Suspect accused;

    /** Ids of the evidence the user cited to back the accusation. */
    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(name = "attempt_cited_evidence",
            joinColumns = @JoinColumn(name = "attempt_id"))
    @Column(name = "evidence_id")
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Set<Long> citedEvidenceIds = new HashSet<>();

    /** Computed once when the attempt is saved, by comparing with the hidden solution. */
    @Column(nullable = false)
    private boolean correct;

    /** Points earned by this attempt. Null for wrong attempts. */
    private Integer pointsEarned;

    @Column(nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public AppUser getUser() { return user; }
    public void setUser(AppUser user) { this.user = user; }
    public CaseFile getCaseFile() { return caseFile; }
    public void setCaseFile(CaseFile caseFile) { this.caseFile = caseFile; }
    public Suspect getAccused() { return accused; }
    public void setAccused(Suspect accused) { this.accused = accused; }
    public Set<Long> getCitedEvidenceIds() { return citedEvidenceIds; }
    public boolean isCorrect() { return correct; }
    public void setCorrect(boolean correct) { this.correct = correct; }
    public Integer getPointsEarned() { return pointsEarned; }
    public void setPointsEarned(Integer pointsEarned) { this.pointsEarned = pointsEarned; }
    public Instant getCreatedAt() { return createdAt; }
}
