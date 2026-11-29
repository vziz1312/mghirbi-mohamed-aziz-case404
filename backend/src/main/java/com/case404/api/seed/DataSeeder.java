package com.case404.api.seed;

import com.case404.api.model.CaseFile;
import com.case404.api.model.CaseSolution;
import com.case404.api.model.CaseStatus;
import com.case404.api.model.Difficulty;
import com.case404.api.model.Evidence;
import com.case404.api.model.EvidenceType;
import com.case404.api.model.ReactionType;
import com.case404.api.model.Statement;
import com.case404.api.model.StatementContradiction;
import com.case404.api.model.Suspect;
import com.case404.api.model.SuspectReaction;
import com.case404.api.repository.CaseFileRepository;
import com.case404.api.repository.CaseSolutionRepository;
import com.case404.api.repository.StatementContradictionRepository;
import com.case404.api.repository.SuspectReactionRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

/**
 * Puts "Case 001 - The Last Photograph" in the database, with its playable content:
 * typed evidence, one row per statement sentence, and the HIDDEN tables
 * (case_solution, suspect_reactions, statement_contradictions).
 *
 * Two situations are handled by the same code:
 *  - empty database: the case is created from scratch;
 *  - database that already holds the old seeded case 001 (no author, no solution yet):
 *    the case is upgraded in place, so its ids stay the same.
 * Once case_solution has a row for the case, nothing happens (safe to restart).
 */
@Component
public class DataSeeder implements CommandLineRunner {

    private static final String CASE_CODE = "001";
    private static final String CASE_TITLE = "The Last Photograph";
    private static final String ELENA = "Elena Vale";
    private static final String VICTOR = "Victor Hale";
    private static final String DANIEL = "Daniel Reed";
    private static final String MARGARET = "Margaret Whitmore";
    private static final String ELENA_LIE = "I left the studio at ten.";

    private final CaseFileRepository cases;
    private final CaseSolutionRepository solutions;
    private final SuspectReactionRepository reactions;
    private final StatementContradictionRepository contradictions;

    public DataSeeder(CaseFileRepository cases, CaseSolutionRepository solutions,
                      SuspectReactionRepository reactions, StatementContradictionRepository contradictions) {
        this.cases = cases;
        this.solutions = solutions;
        this.reactions = reactions;
        this.contradictions = contradictions;
    }

    @Override
    @Transactional
    public void run(String... args) {
        CaseFile c = cases.findByCode(CASE_CODE).orElse(null);
        if (c != null) {
            // Only touch the seeded case: no author, right title, not upgraded yet.
            boolean seededCase = c.getAuthor() == null && CASE_TITLE.equals(c.getTitle());
            if (!seededCase || solutions.findByCaseFileId(c.getId()).isPresent()) {
                return;
            }
        } else if (cases.count() > 0) {
            return;   // other cases exist but not 001: do not invent it
        } else {
            c = newCase();
        }

        fillSuspects(c);
        fillEvidence(c);
        cases.saveAndFlush(c);        // gives ids to the new rows; the hidden tables below need them
        fillHiddenContent(c);
    }

    // ---------------------------------------------------------------- case

    private CaseFile newCase() {
        CaseFile c = new CaseFile();
        c.setCode(CASE_CODE);
        c.setTitle(CASE_TITLE);
        c.setCategory("Homicide");
        c.setDifficulty(Difficulty.MEDIUM);
        c.setStatus(CaseStatus.IN_PROGRESS);
        c.setLocation("Studio A, Paris, France");
        c.setIncidentDate(LocalDate.of(2026, 10, 30));
        c.setVictimName("Arthur Moreau");
        c.setDescription("Arthur Moreau, a renowned photographer, was found dead in his own studio "
                + "on the morning of 30 October. The studio shows signs of a struggle and several "
                + "of his prints are missing or damaged. Four people had reasons to be near him "
                + "in the days before his death.");
        return c;
    }

    // ------------------------------------------------------------- suspects

    private void fillSuspects(CaseFile c) {
        suspect(c, ELENA, "Personal Assistant", 29,
                "Managed Moreau's schedule, studio keys and correspondence.",
                List.of(ELENA_LIE,
                        "Arthur was alive and working when I walked out.",
                        "I handle his keys, his schedule and his post, nothing more."));
        suspect(c, VICTOR, "Business Partner", 52,
                "Co-owner of the studio; disagreed with Moreau over an upcoming exhibition contract.",
                List.of("I was at a dinner with investors that evening.",
                        "I stayed until late."));
        suspect(c, DANIEL, "Investigative Journalist", 41,
                "Was preparing an article about Moreau's early career.",
                List.of("I only spoke to Moreau by phone that week."));
        suspect(c, MARGARET, "Former Client", 63,
                "Commissioned a portrait from Moreau years ago and later fell out with him.",
                List.of("I have not been to the studio in months."));
    }

    /** Finds the suspect by name (upgrade) or creates it (fresh), then replaces its statements. */
    private void suspect(CaseFile c, String name, String role, int age, String connection, List<String> sentences) {
        Suspect s = c.getSuspects().stream().filter(x -> x.getName().equals(name)).findFirst().orElse(null);
        if (s == null) {
            s = new Suspect();
            s.setCaseFile(c);
            s.setName(name);
            c.getSuspects().add(s);
        }
        s.setRole(role);
        s.setAge(age);
        s.setConnection(connection);

        s.getStatements().clear();   // orphanRemoval deletes the old rows
        for (int i = 0; i < sentences.size(); i++) {
            Statement st = new Statement();
            st.setSuspect(s);
            st.setPosition(i);
            st.setText(sentences.get(i));
            s.getStatements().add(st);
        }
        // The old single-text column stays filled, so existing screens and endpoints keep working.
        s.setStatement(String.join(" ", sentences));
    }

    // ------------------------------------------------------------- evidence

    private void fillEvidence(CaseFile c) {
        evidence(c, "E01", "Last Camera Frame", EvidenceType.PHOTO,
                "Final frame saved by the studio security camera.",
                "Timestamp on the frame: 22:31.",
                """
                {"caption":"Last frame saved by the studio camera. Timestamp: 22:31.","timestamp":"22:31"}
                """);
        evidence(c, "E02", "Studio Door Log", EvidenceType.TABLE,
                "Key-tag log of the studio entrance for the evening of 29 October.",
                "Three movements between 22:05 and 22:40. Key tag #2 is Elena Vale's.",
                """
                {"columns":["time","key_tag","event"],
                 "rows":[["22:05","#3","exit"],["22:20","#4","entry"],["22:40","#2","entry"]],
                 "note":"Key tag #2 is the one issued to Elena Vale."}
                """);
        evidence(c, "E03", "Broken Flash", EvidenceType.DOCUMENT,
                "Flash unit from the victim's camera, found broken.",
                "Damage consistent with a struggle.",
                """
                {"text":"Flash unit from the victim's camera. The housing is cracked and the bulb is shattered. The damage is consistent with the unit being hit or dropped during a struggle."}
                """);
        evidence(c, "E04", "Phone Records", EvidenceType.RECORD,
                "Call log of the victim's phone for the evening of 29 October.",
                "One call from Arthur Moreau to Elena Vale at 22:12, about 4 minutes.",
                """
                {"columns":["time","from","to","duration"],
                 "rows":[["22:12","Arthur Moreau","Elena Vale","about 4 min"]]}
                """);
        evidence(c, "E05", "Reflection Photograph", EvidenceType.PHOTO,
                "A photograph found in the studio in which a reflection can be seen.",
                "The reflection shows the figure of a person in a pale coat.",
                """
                {"caption":"A reflection in the picture shows the figure of a person in a pale coat."}
                """);
    }

    private void evidence(CaseFile c, String code, String name, EvidenceType type,
                          String description, String findings, String contentJson) {
        Evidence e = c.getEvidence().stream().filter(x -> x.getCode().equals(code)).findFirst().orElse(null);
        if (e == null) {
            e = new Evidence();
            e.setCaseFile(c);
            e.setCode(code);
            c.getEvidence().add(e);
        }
        e.setName(name);
        e.setType(type);
        e.setDescription(description);
        e.setForensicFindings(findings);
        e.setContent(contentJson.strip());
    }

    // -------------------------------------------------------- hidden content

    private void fillHiddenContent(CaseFile c) {
        // --- the solution: culprit + the evidence that proves it ---
        CaseSolution solution = new CaseSolution();
        solution.setCaseFile(c);
        solution.setCulprit(suspectOf(c, ELENA));
        solution.getKeyEvidenceIds().add(evidenceOf(c, "E02").getId());
        solution.getKeyEvidenceIds().add(evidenceOf(c, "E04").getId());
        solution.setExplanation("Elena Vale says she left the studio at ten. Arthur phoned her at 22:12 "
                + "and they spoke for about four minutes (E04), so she was in contact with him after "
                + "the time she gave. At 22:40, nine minutes after the last camera frame (E01), her own "
                + "key tag #2 opened the studio door again (E02). The broken flash (E03) and the "
                + "pale-coat reflection (E05) fit a struggle, but only the door log and the phone "
                + "records tie it to her.");
        solutions.save(solution);

        // --- how each suspect reacts to each piece of evidence ---
        react(c, ELENA, "E01", ReactionType.DENIAL,
                "A frame from a camera proves nothing about me.");
        react(c, ELENA, "E02", ReactionType.PARTIAL_ADMISSION,
                "All right, I came back to the studio. I had left something there. That is all it was.");
        react(c, ELENA, "E03", ReactionType.DENIAL,
                "I never touched his equipment.");
        react(c, ELENA, "E04", ReactionType.NERVOUS,
                "He called me, yes. It was about tomorrow's schedule. Why are you reading his phone records?");
        react(c, ELENA, "E05", ReactionType.DENIAL,
                "Half of Paris wears a pale coat.");

        react(c, VICTOR, "E01", ReactionType.DENIAL,
                "I have never seen that frame. I was at dinner.");
        react(c, VICTOR, "E02", ReactionType.DENIAL,
                "Those key tags mean nothing to me.");
        react(c, VICTOR, "E03", ReactionType.NERVOUS,
                "We argued about the contract, yes. It never came to blows.");
        react(c, VICTOR, "E04", ReactionType.DENIAL,
                "That call is between Arthur and his assistant. Not me.");
        react(c, VICTOR, "E05", ReactionType.DENIAL,
                "Ask whoever was there. I was with the investors.");

        react(c, DANIEL, "E01", ReactionType.DENIAL,
                "I was never in that studio that night.");
        react(c, DANIEL, "E02", ReactionType.DENIAL,
                "I do not have a key tag. Check your list.");
        react(c, DANIEL, "E03", ReactionType.DENIAL,
                "I only ever talked to him by phone.");
        react(c, DANIEL, "E04", ReactionType.NERVOUS,
                "I phoned him that week, I told you. Not that night.");
        react(c, DANIEL, "E05", ReactionType.DENIAL,
                "I do not own a pale coat.");

        react(c, MARGARET, "E01", ReactionType.DENIAL,
                "I have not set foot in that studio in months.");
        react(c, MARGARET, "E02", ReactionType.DENIAL,
                "I never had a key.");
        react(c, MARGARET, "E03", ReactionType.DENIAL,
                "I do not know anything about his equipment.");
        react(c, MARGARET, "E04", ReactionType.DENIAL,
                "I have not spoken to Arthur in years.");
        react(c, MARGARET, "E05", ReactionType.NERVOUS,
                "I own a pale coat, like many women my age. That proves nothing.");

        // --- which evidence contradicts which sentence ---
        Statement lie = suspectOf(c, ELENA).getStatements().stream()
                .filter(s -> s.getText().equals(ELENA_LIE)).findFirst().orElseThrow();
        contradict(lie, evidenceOf(c, "E04"),
                "The phone records show Arthur calling Elena at 22:12 for about four minutes, "
                        + "twelve minutes after the time she says she left.");
        contradict(lie, evidenceOf(c, "E02"),
                "The door log shows Elena's own key tag, #2, entering the studio at 22:40, "
                        + "forty minutes after the time she says she left.");
    }

    private void react(CaseFile c, String suspectName, String evidenceCode, ReactionType type, String text) {
        SuspectReaction r = new SuspectReaction();
        r.setSuspect(suspectOf(c, suspectName));
        r.setEvidence(evidenceOf(c, evidenceCode));
        r.setType(type);
        r.setText(text);
        reactions.save(r);
    }

    private void contradict(Statement statement, Evidence evidence, String explanation) {
        StatementContradiction sc = new StatementContradiction();
        sc.setStatement(statement);
        sc.setEvidence(evidence);
        sc.setExplanation(explanation);
        contradictions.save(sc);
    }

    private Suspect suspectOf(CaseFile c, String name) {
        return c.getSuspects().stream().filter(s -> s.getName().equals(name)).findFirst().orElseThrow();
    }

    private Evidence evidenceOf(CaseFile c, String code) {
        return c.getEvidence().stream().filter(e -> e.getCode().equals(code)).findFirst().orElseThrow();
    }
}
