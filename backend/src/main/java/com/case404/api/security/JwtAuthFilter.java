package com.case404.api.security;

import java.io.IOException;
import java.util.List;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import com.case404.api.repository.UserRepository;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Runs on every request. If it finds a valid "Authorization: Bearer ..." header, it marks the
 * request as authenticated. Otherwise it does nothing and lets the request continue: whether
 * that is allowed is decided later by SecurityConfig.
 * Not a @Component on purpose: SecurityConfig creates it, so it only runs inside the security chain.
 */
public class JwtAuthFilter extends OncePerRequestFilter {

    private static final String BEARER = "Bearer ";

    private final JwtService jwtService;
    private final UserRepository userRepository;

    public JwtAuthFilter(JwtService jwtService, UserRepository userRepository) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith(BEARER)) {
            jwtService.extractUsername(header.substring(BEARER.length()))
                    // the account may have been deleted since the token was issued
                    .flatMap(userRepository::findByUsername)
                    .ifPresent(user -> SecurityContextHolder.getContext().setAuthentication(
                            new UsernamePasswordAuthenticationToken(user.getUsername(), null,
                                    List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole().name())))));
        }
        chain.doFilter(request, response);
    }
}
