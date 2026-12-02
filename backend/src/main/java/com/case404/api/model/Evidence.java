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

/** A physical item collected for one case. */
@Entity
@Table(name = "evidence")
public class Evidence {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "case_id")
    private CaseFile caseFile;

    /** Exhibit tag, e.g. "E01". */
    @Column(nullable = false, length = 10)
    private String code;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(columnDefinition = "TEXT")
    private String description;

    /** Result of the (fictional) forensic examination. */
    @Column(columnDefinition = "TEXT")
    private String forensicFindings;

    /** How the evidence is displayed. Nullable: evidence created before this field existed has none. */
    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private EvidenceType type;

    /**
     * What the player reads, as JSON text so every case can reuse it.
     * TABLE/RECORD: {"columns":["time","key_tag","event"],"rows":[["22:05","#3","exit"]]}
     * DOCUMENT: {"text":"..."}   PHOTO: {"caption":"..."}
     */
    @Column(columnDefinition = "TEXT")
    private String content;

    /**
     * HIDDEN until solved: true when the item is a false lead. The Boolean wrapper (nullable column
     * with a default) lets ddl-auto=update add it to a table that already has rows.
     */
    @Column(name = "red_herring", columnDefinition = "boolean default false")
    private Boolean redHerring = false;

    /** A null (a row written without the column) counts as false. */
    public boolean isRedHerring() { return Boolean.TRUE.equals(redHerring); }
    public void setRedHerring(boolean redHerring) { this.redHerring = redHerring; }

    public Long getId() { return id; }
    public CaseFile getCaseFile() { return caseFile; }
    public void setCaseFile(CaseFile caseFile) { this.caseFile = caseFile; }
    public EvidenceType getType() { return type; }
    public void setType(EvidenceType type) { this.type = type; }
    public String getContent() { return content; }
    public void setContent(String content) { this.content = content; }
    public String getCode() { return code; }
    public void setCode(String code) { this.code = code; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getForensicFindings() { return forensicFindings; }
    public void setForensicFindings(String forensicFindings) { this.forensicFindings = forensicFindings; }
}
