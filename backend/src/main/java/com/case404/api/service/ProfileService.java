package com.case404.api.service;

import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.case404.api.dto.ProfileResponse;
import com.case404.api.dto.ProfileResponse.ActivityDay;
import com.case404.api.dto.ProfileResponse.SolvedCase;
import com.case404.api.dto.UpdateProfileRequest;
import com.case404.api.dto.UserResponse;
import com.case404.api.exception.InvalidProfileException;
import com.case404.api.exception.ResourceNotFoundException;
import com.case404.api.model.AppUser;
import com.case404.api.model.Attempt;
import com.case404.api.model.AvatarPresets;
import com.case404.api.repository.AttemptRepository;
import com.case404.api.repository.CaseFileRepository;
import com.case404.api.repository.UserRepository;

/**
 * Builds the account page of one user from the attempts table (correct = true).
 * The username always comes from the JWT, never from a path or a body, and every query is made
 * with that user's id, so nothing of another user can be read here.
 *
 * Rules:
 *  - A day is a UTC day (attempt.createdAt is an Instant, cut with UTC). A player far from UTC may
 *    see a solve on the neighbouring day.
 *  - A case can be solved once per user (AccusationService refuses a second correct attempt), but the
 *    database has no unique constraint. So if several correct attempts ever exist for one case, only the
 *    EARLIEST counts: one solve, its points, its day.
 *  - Activity covers the last 365 days (today - 364 .. today, UTC); the totals and the solved list are all time.
 */
@Service
@Transactional(readOnly = true)
public class ProfileService {

    /** Days shown by the heatmap. Same number as the frontend heatmap window. */
    static final int ACTIVITY_DAYS = 365;

    private final UserRepository userRepository;
    private final AttemptRepository attemptRepository;
    private final CaseFileRepository caseRepository;

    public ProfileService(UserRepository userRepository, AttemptRepository attemptRepository,
                          CaseFileRepository caseRepository) {
        this.userRepository = userRepository;
        this.attemptRepository = attemptRepository;
        this.caseRepository = caseRepository;
    }

    public ProfileResponse profile(String username) {
        return profile(username, LocalDate.now(ZoneOffset.UTC));
    }

    /** `today` is a parameter so the 365-day window can be tested without a clock. */
    ProfileResponse profile(String username, LocalDate today) {
        AppUser user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResourceNotFoundException("User " + username + " not found"));

        // Oldest first, so putIfAbsent keeps the earliest correct attempt of each case
        Map<Long, Attempt> firstSolveByCase = new LinkedHashMap<>();
        for (Attempt attempt : attemptRepository.findByUserIdAndCorrectTrueOrderByCreatedAt(user.getId())) {
            firstSolveByCase.putIfAbsent(attempt.getCaseFile().getId(), attempt);
        }

        List<SolvedCase> solved = firstSolveByCase.values().stream()
                .map(a -> new SolvedCase(a.getCaseFile().getId(), a.getCaseFile().getTitle(),
                        a.getCaseFile().getDifficulty(),
                        a.getPointsEarned() == null ? 0 : a.getPointsEarned(),   // null should not happen on a correct attempt
                        a.getCreatedAt()))
                .sorted(Comparator.comparing(SolvedCase::solvedAt).reversed())
                .toList();

        int totalPoints = solved.stream().mapToInt(SolvedCase::pointsEarned).sum();

        // Count solves per UTC day inside the window. TreeMap keeps the days in order, oldest first.
        LocalDate windowStart = today.minusDays(ACTIVITY_DAYS - 1);
        Map<LocalDate, Integer> perDay = new TreeMap<>();
        for (SolvedCase s : solved) {
            LocalDate day = s.solvedAt().atZone(ZoneOffset.UTC).toLocalDate();
            if (!day.isBefore(windowStart) && !day.isAfter(today)) {
                perDay.merge(day, 1, Integer::sum);
            }
        }
        List<ActivityDay> activity = perDay.entrySet().stream()
                .map(e -> new ActivityDay(e.getKey(), e.getValue()))
                .toList();

        int created = (int) caseRepository.countByAuthorUsername(username);
        return new ProfileResponse(user.getUsername(), user.getDisplayName(), user.getAvatar(),
                totalPoints, solved.size(), created, solved, activity);
    }

    /**
     * Sets the display name and the avatar of the logged-in user, and nothing else.
     * `username` comes from the JWT (never from the body or the path). The method has its own
     * @Transactional because the class is readOnly. Only these two setters are called: the role,
     * username, email and password hash can not change here.
     *  - displayName: trimmed; empty or blank clears it (null). Length and characters are checked by the
     *    request's Bean Validation, so what is stored is always at most 40 characters.
     *  - avatar: must be a key of AvatarPresets, or null (= use the initial).
     */
    @Transactional
    public UserResponse updateProfile(String username, UpdateProfileRequest request) {
        if (request.avatar() != null && !AvatarPresets.isValid(request.avatar())) {
            throw new InvalidProfileException("avatar", "Unknown avatar");
        }
        AppUser user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResourceNotFoundException("User " + username + " not found"));

        String name = request.displayName() == null ? "" : request.displayName().strip();
        user.setDisplayName(name.isEmpty() ? null : name);
        user.setAvatar(request.avatar());
        return UserResponse.from(userRepository.save(user));
    }
}
