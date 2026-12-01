package com.case404.api.model;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

import java.util.HashSet;
import java.util.Set;

/**
 * HIDDEN. The real answer of a case. Lives in its own table and has no DTO,
 * so it can never be returned by a public endpoint.
 * Rows disappear with their case (database-level ON DELETE CASCADE).
 */
@Entity
@Table(name = "case_solution")
public class CaseSolution {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** One solution per case. */
    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "case_id", unique = true)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private CaseFile caseFile;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "culprit_suspect_id")
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Suspect culprit;

    /** Ids of the evidence that really proves the culprit's guilt. */
    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(name = "case_solution_key_evidence",
            joinColumns = @JoinColumn(name = "case_solution_id"))
    @Column(name = "evidence_id")
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Set<Long> keyEvidenceIds = new HashSet<>();

    @Column(nullable = false, columnDefinition = "TEXT")
    private String explanation;

    public Long getId() { return id; }
    public CaseFile getCaseFile() { return caseFile; }
    public void setCaseFile(CaseFile caseFile) { this.caseFile = caseFile; }
    public Suspect getCulprit() { return culprit; }
    public void setCulprit(Suspect culprit) { this.culprit = culprit; }
    public Set<Long> getKeyEvidenceIds() { return keyEvidenceIds; }

    /** Replaces the content of the set in place (Hibernate tracks this collection instance). */
    public void replaceKeyEvidence(Set<Long> ids) {
        keyEvidenceIds.clear();
        keyEvidenceIds.addAll(ids);
    }
    public String getExplanation() { return explanation; }
    public void setExplanation(String explanation) { this.explanation = explanation; }
}
