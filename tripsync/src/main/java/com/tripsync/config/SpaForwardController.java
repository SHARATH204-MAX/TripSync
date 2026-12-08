package com.tripsync.config;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * Serves the React SPA for client-side routes so that refreshing a deep link
 * such as {@code /trips/5} returns the app shell instead of a 404/403.
 *
 * <p>Only the routes the SPA actually owns are listed here. Static assets
 * ({@code /assets/**}), the API ({@code /api/**}, {@code /auth/**}) and the
 * actuator/swagger endpoints are handled elsewhere and must never be swallowed
 * by this forward. {@code /} is intentionally left to Spring Boot's own
 * welcome-page handling, which serves {@code static/index.html}.
 */
@Controller
public class SpaForwardController {

    @GetMapping({
            "/trips",
            "/trips/{tripId}",
            "/notifications",
            "/invitations/accept",
            "/account",
            "/admin/users",
            "/auth"
    })
    public String forwardToSpa() {
        return "forward:/index.html";
    }
}
