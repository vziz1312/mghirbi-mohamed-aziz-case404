package com.case404.api.model;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;

import java.util.ArrayList;
import java.util.List;

/** A person of interest in one case. */
@Entity
@Table(name = "suspects")
public class Suspect {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "case_id")
    private CaseFile caseFile;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(nullable = false, length = 100)
    private String role;

    private Integer age;

    /** How this person is connected to the victim. */
    @Column(length = 300)
    private String connection;

    @Column(columnDefinition = "TEXT")
    private String description;

    /** What the suspect declared during questioning. */
    @Column(columnDefinition = "TEXT")
    private String statement;

    /** The same testimony, one sentence per row, each with its own id. */
    @OneToMany(mappedBy = "suspect", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("position")
    private List<Statement> statements = new ArrayList<>();

    public List<Statement> getStatements() { return statements; }
    public Long getId() { return id; }
    public CaseFile getCaseFile() { return caseFile; }
    public void setCaseFile(CaseFile caseFile) { this.caseFile = caseFile; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }
    public Integer getAge() { return age; }
    public void setAge(Integer age) { this.age = age; }
    public String getConnection() { return connection; }
    public void setConnection(String connection) { this.connection = connection; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getStatement() { return statement; }
    public void setStatement(String statement) { this.statement = statement; }
}
