package com.case404.api.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import com.case404.api.repository.UserRepository;
import com.case404.api.security.JwtAuthFilter;
import com.case404.api.security.JwtService;

/**
 * Needs a token: GET /api/auth/me, GET /api/cases/mine, GET /api/cases/{id}/my-status,
 * GET /api/cases/{id}/my-solution, GET /api/cases/{id}/my-flags, GET /api/cases/{id}/solution,
 * GET /api/cases/{id}/contradictions, GET /api/cases/{id}/hints (the author's drafts; PUT on the same
 * paths is covered by PUT /api/cases/**), GET /api/cases/{id}/my-hints,
 * everything under /api/users/me
 * (GET and PUT /api/users/me/profile) and POST/PUT/DELETE on /api/cases
 * (which includes POST /api/cases/{id}/accuse, /flag and /hints/reveal),
 * and POST/PUT/DELETE on /api/suspects and /api/evidence.
 * Everything else stays open: GET cases, suspects, evidence, Swagger and register/login.
 * Who may change a given case or its content (author or ADMIN) is decided in CaseOwnership,
 * called by the services, not here.
 */
@Configuration
public class SecurityConfig {

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http, JwtService jwtService,
                                                   UserRepository userRepository) throws Exception {
        http
                // No cookies or sessions: the token is sent on every request, so CSRF does not apply
                .csrf(AbstractHttpConfigurer::disable)
                .cors(Customizer.withDefaults())   // reuses the rules of CorsConfig
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        // Order matters: the first matching rule wins
                        .requestMatchers("/api/auth/me").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/cases/mine").authenticated()   // above the public GETs
                        .requestMatchers(HttpMethod.GET, "/api/cases/*/my-status").authenticated()   // above the public GETs
                        .requestMatchers(HttpMethod.GET, "/api/cases/*/my-solution").authenticated() // above the public GETs
                        .requestMatchers(HttpMethod.GET, "/api/cases/*/my-flags").authenticated()    // above the public GETs
                        .requestMatchers(HttpMethod.GET, "/api/cases/*/solution").authenticated()    // the author's draft: never public
                        .requestMatchers(HttpMethod.GET, "/api/cases/*/contradictions").authenticated() // the author's hidden pairs: never public
                        .requestMatchers(HttpMethod.GET, "/api/cases/*/hints").authenticated()      // all the hints: author only
                        .requestMatchers(HttpMethod.GET, "/api/cases/*/my-hints").authenticated()   // one player's revealed hints
                        .requestMatchers("/api/users/me/**").authenticated()   // the profile: own data only, no public profiles
                        .requestMatchers(HttpMethod.POST, "/api/cases/**").authenticated()          // also covers /accuse, /flag and /hints/reveal
                        .requestMatchers(HttpMethod.PUT, "/api/cases/**").authenticated()
                        .requestMatchers(HttpMethod.DELETE, "/api/cases/**").authenticated()
                        // Suspects and evidence belong to a case: writing them needs a login too
                        .requestMatchers(HttpMethod.POST, "/api/suspects/**", "/api/evidence/**").authenticated()
                        .requestMatchers(HttpMethod.PUT, "/api/suspects/**", "/api/evidence/**").authenticated()
                        .requestMatchers(HttpMethod.DELETE, "/api/suspects/**", "/api/evidence/**").authenticated()
                        // Swagger stays open (paths come from application.properties)
                        .requestMatchers("/swagger", "/swagger-ui/**", "/api-docs", "/api-docs/**").permitAll()
                        .anyRequest().permitAll())
                .exceptionHandling(e -> e.authenticationEntryPoint((request, response, ex) -> {
                    // Same ProblemDetail shape as GlobalExceptionHandler (that one cannot see filter errors)
                    response.setStatus(401);
                    response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
                    response.getWriter().write("{\"type\":\"about:blank\",\"title\":\"Unauthorized\","
                            + "\"status\":401,\"detail\":\"Authentication required\","
                            + "\"instance\":\"" + request.getRequestURI() + "\"}");
                }))
                .addFilterBefore(new JwtAuthFilter(jwtService, userRepository),
                        UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }
}
