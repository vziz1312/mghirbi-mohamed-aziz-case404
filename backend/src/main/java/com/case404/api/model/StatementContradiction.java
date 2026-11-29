package com.case404.api.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

/**
 * HIDDEN. Says that one piece of evidence contradicts one sentence of a statement,
 * and why. Never returned by a public endpoint.
 */
@Entity
@Table(name = "statement_contradictions",
        uniqueConstraints = @UniqueConstraint(columnNames = {"statement_id", "evidence_id"}))
public class StatementContradiction {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "statement_id")
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Statement statement;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "evidence_id")
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Evidence evidence;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String explanation;

    public Long getId() { return id; }
    public Statement getStatement() { return statement; }
    public void setStatement(Statement statement) { this.statement = statement; }
    public Evidence getEvidence() { return evidence; }
    public void setEvidence(Evidence evidence) { this.evidence = evidence; }
    public String getExplanation() { return explanation; }
    public void setExplanation(String explanation) { this.explanation = explanation; }
}
