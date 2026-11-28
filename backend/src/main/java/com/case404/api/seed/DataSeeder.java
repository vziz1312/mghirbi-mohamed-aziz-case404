package com.case404.api.seed;

import com.case404.api.model.CaseFile;
import com.case404.api.model.CaseStatus;
import com.case404.api.model.Difficulty;
import com.case404.api.model.Evidence;
import com.case404.api.model.Suspect;
import com.case404.api.repository.CaseFileRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;

/**
 * Inserts "Case 001 - The Last Photograph" the first time the app starts
 * on an empty database, so there is something to look at right away.
 * The culprit is deliberately not part of the data.
 */
@Component
public class DataSeeder implements CommandLineRunner {

    private final CaseFileRepository cases;

    public DataSeeder(CaseFileRepository cases) {
        this.cases = cases;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (cases.count() > 0) {
            return;
        }

        CaseFile c = new CaseFile();
        c.setCode("001");
        c.setTitle("The Last Photograph");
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

        c.getSuspects().add(suspect(c, "Elena Vale", "Personal Assistant", 29,
                "Managed Moreau's schedule, studio keys and correspondence.",
                "Says she left the studio at 19:00 and went home."));
        c.getSuspects().add(suspect(c, "Victor Hale", "Business Partner", 52,
                "Co-owner of the studio; disagreed with Moreau over an upcoming exhibition contract.",
                "Says he was at a dinner with investors until late."));
        c.getSuspects().add(suspect(c, "Daniel Reed", "Investigative Journalist", 41,
                "Was preparing an article about Moreau's early career.",
                "Says he only spoke to Moreau by phone that week."));
        c.getSuspects().add(suspect(c, "Margaret Whitmore", "Former Client", 63,
                "Commissioned a portrait from Moreau years ago and later fell out with him.",
                "Says she has not been to the studio in months."));

        c.getEvidence().add(evidence(c, "E01", "Vintage Camera",
                "A medium-format camera found on the studio floor, lens cap missing.",
                "Fingerprints partially smudged; film roll still inside, unexposed frames remaining."));
        c.getEvidence().add(evidence(c, "E02", "Torn Photograph",
                "Half of a printed portrait, torn along the middle.",
                "Paper stock matches Moreau's own prints; the other half was not recovered."));
        c.getEvidence().add(evidence(c, "E03", "Scattered Photographs",
                "Dozens of prints spread across the studio floor.",
                "Several prints show handling marks made after they were developed."));
        c.getEvidence().add(evidence(c, "E04", "Studio Access Records",
                "Keycard log for the studio entrance for the previous week.",
                "Shows entries on the evening of 29 October; one entry has no matching card holder."));
        c.getEvidence().add(evidence(c, "E05", "Personal Effects",
                "Wallet, phone and keys belonging to the victim.",
                "Nothing appears to be missing; the phone was unlocked and last used at 21:40."));

        cases.save(c);
    }

    private Suspect suspect(CaseFile c, String name, String role, int age,
                            String connection, String statement) {
        Suspect s = new Suspect();
        s.setCaseFile(c);
        s.setName(name);
        s.setRole(role);
        s.setAge(age);
        s.setConnection(connection);
        s.setStatement(statement);
        return s;
    }

    private Evidence evidence(CaseFile c, String code, String name,
                              String description, String findings) {
        Evidence e = new Evidence();
        e.setCaseFile(c);
        e.setCode(code);
        e.setName(name);
        e.setDescription(description);
        e.setForensicFindings(findings);
        return e;
    }
}
