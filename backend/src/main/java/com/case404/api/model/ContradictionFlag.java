package com.case404.api.model;

import java.time.Instant;

import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

/**
 * One contradiction a player flagged: "this statement is contradicted by this evidence".
 * `correct` is computed once, when the flag is saved, by comparing with the hidden
 * statement_contradictions table. The unique constraint means a pair is stored once per
 * player, so repeating a flag can never use up another of the 5 wrong flags.
 * The table is created by Hibernate (ddl-auto=update), like every other table.
 */
@Entity
@Table(name = "contradiction_flags",
        uniqueConstraints = @UniqueConstraint(columnNames = {"user_id", "case_id", "statement_id", "evidence_id"}),
        indexes = @Index(name = "idx_flags_user_case", columnList = "user_id, case_id"))
public class ContradictionFlag {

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

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "statement_id")
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Statement statement;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "evidence_id")
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Evidence evidence;

    @Column(nullable = false)
    private boolean correct;

    @Column(nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public AppUser getUser() { return user; }
    public void setUser(AppUser user) { this.user = user; }
    public CaseFile getCaseFile() { return caseFile; }
    public void setCaseFile(CaseFile caseFile) { this.caseFile = caseFile; }
    public Statement getStatement() { return statement; }
    public void setStatement(Statement statement) { this.statement = statement; }
    public Evidence getEvidence() { return evidence; }
    public void setEvidence(Evidence evidence) { this.evidence = evidence; }
    public boolean isCorrect() { return correct; }
    public void setCorrect(boolean correct) { this.correct = correct; }
    public Instant getCreatedAt() { return createdAt; }
}
