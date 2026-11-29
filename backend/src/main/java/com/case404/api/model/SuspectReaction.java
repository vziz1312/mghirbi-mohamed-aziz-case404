package com.case404.api.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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
 * HIDDEN. What a suspect does when a piece of evidence is presented to them.
 * Not part of the public GET; a later endpoint will serve one reaction at a time.
 */
@Entity
@Table(name = "suspect_reactions",
        uniqueConstraints = @UniqueConstraint(columnNames = {"suspect_id", "evidence_id"}))
public class SuspectReaction {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "suspect_id")
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Suspect suspect;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "evidence_id")
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Evidence evidence;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private ReactionType type;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String text;

    public Long getId() { return id; }
    public Suspect getSuspect() { return suspect; }
    public void setSuspect(Suspect suspect) { this.suspect = suspect; }
    public Evidence getEvidence() { return evidence; }
    public void setEvidence(Evidence evidence) { this.evidence = evidence; }
    public ReactionType getType() { return type; }
    public void setType(ReactionType type) { this.type = type; }
    public String getText() { return text; }
    public void setText(String text) { this.text = text; }
}
