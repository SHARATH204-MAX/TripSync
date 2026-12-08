package com.tripsync.auth.security;

import com.tripsync.auth.service.CustomUserDetailService;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

/**
 * Stateless JWT security for the API <b>and</b> the React SPA that is served
 * from the same origin (single port 8080).
 *
 * <p>The rule set is deliberately split:
 * <ul>
 *   <li>{@code /api/**} and {@code /auth/change-password} require a Bearer token
 *       (they need a real {@code UserDetails} principal).</li>
 *   <li>Actuator info/metrics stay ADMIN-only.</li>
 *   <li>Everything else is public: the SPA shell, its static assets
 *       ({@code /assets/**}), {@code /auth/login}, {@code /auth/register},
 *       swagger, health and {@code /error}.</li>
 * </ul>
 *
 * <p>{@code @EnableMethodSecurity} is required to make the
 * {@code @PreAuthorize} annotations on {@code AdminUserController} actually
 * take effect — without it any authenticated user could call the admin API.
 */
@Configuration
@RequiredArgsConstructor
@EnableMethodSecurity
public class SecurityConfig {
    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final CustomUserDetailService customUserDetailService;

    @Bean
    public PasswordEncoder passwordEncoder(){
        return new BCryptPasswordEncoder();
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration configuration) throws Exception{
        return configuration.getAuthenticationManager();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http)throws Exception{
        http
                .csrf(csrf -> csrf.disable())
                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .userDetailsService(customUserDetailService)
                .authorizeHttpRequests(auth -> auth

                        // ---------- protected API ----------
                        .requestMatchers("/api/**", "/auth/change-password").authenticated()

                        // ---------- admin-only actuator endpoints ----------
                        // must stay before anyRequest(): matchers are evaluated in order
                        .requestMatchers(
                                "/actuator/info",
                                "/actuator/metrics",
                                "/actuator/metrics/**"
                        ).hasRole("ADMIN")

                        // ---------- public: SPA shell, static assets, auth entry ----------
                        // Covers "/", "/index.html", "/assets/**", client-side routes
                        // ("/trips/5", "/notifications", ...), "/auth/login",
                        // "/auth/register", swagger, health, "/error".
                        .anyRequest().permitAll())

                // Anonymous requests to the API must answer 401 (not 403) so the
                // frontend can clear the stored token and bounce to the sign-in page.
                .exceptionHandling(exception -> exception
                        .authenticationEntryPoint((request, response, authException) -> {
                            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                            response.getWriter().write(
                                    "{\"status\":401,\"error\":\"Unauthorized\","
                                            + "\"message\":\"Authentication required\"}");
                        }))

                .addFilterBefore(
                        jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class
                );
        return http.build();
    }
}
