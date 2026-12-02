package com.case404.api.model;

import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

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

/**
 * How many hints one user has revealed on one case: one row per (user, case).
 * Hints are revealed in order, so a number is enough (2 means hints 1 and 2).
 * The row disappears with its case (ON DELETE CASCADE). The app cannot delete user
 * accounts, so there is nothing to do on that side.
 */
@Entity
@Table(name = "hint_progress",
        uniqueConstraints = @UniqueConstraint(columnNames = {"user_id", "case_id"}))
public class HintProgress {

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

    @Column(nullable = false)
    private int revealedCount;

    public Long getId() { return id; }
    public AppUser getUser() { return user; }
    public void setUser(AppUser user) { this.user = user; }
    public CaseFile getCaseFile() { return caseFile; }
    public void setCaseFile(CaseFile caseFile) { this.caseFile = caseFile; }
    public int getRevealedCount() { return revealedCount; }
    public void setRevealedCount(int revealedCount) { this.revealedCount = revealedCount; }
}
