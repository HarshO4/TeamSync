package com.teamsync.controller;

import com.teamsync.dto.AuthResponse;
import com.teamsync.dto.LoginRequest;
import com.teamsync.dto.RegisterRequest;
import com.teamsync.service.AuthService;
import com.teamsync.service.AuthService.AuthResult;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.time.Duration;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final boolean cookieSecure;
    private final String cookieSameSite;
    private final long refreshExpirationMs;

    public AuthController(
            AuthService authService,
            @Value("${teamsync.cookie.secure}") boolean cookieSecure,
            @Value("${teamsync.cookie.same-site}") String cookieSameSite,
            @Value("${teamsync.jwt.refresh-expiration-ms}") long refreshExpirationMs
    ) {
        this.authService = authService;
        this.cookieSecure = cookieSecure;
        this.cookieSameSite = cookieSameSite;
        this.refreshExpirationMs = refreshExpirationMs;
    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(
            @Valid @RequestBody RegisterRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        AuthResult result = authService.register(request, clientKey(httpRequest));
        setRefreshCookie(httpResponse, result.rawRefreshToken(), Duration.ofMillis(refreshExpirationMs));
        return ResponseEntity.status(HttpStatus.CREATED).body(result.response());
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        AuthResult result = authService.login(request, clientKey(httpRequest));
        setRefreshCookie(httpResponse, result.rawRefreshToken(), Duration.ofMillis(refreshExpirationMs));
        return ResponseEntity.ok(result.response());
    }

    @PostMapping("/refresh")
    public ResponseEntity<AuthResponse> refresh(
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        String rawRefreshToken = extractRefreshCookie(httpRequest);
        AuthResult result = authService.refresh(rawRefreshToken, clientKey(httpRequest));
        setRefreshCookie(httpResponse, result.rawRefreshToken(), Duration.ofMillis(refreshExpirationMs));
        return ResponseEntity.ok(result.response());
    }

    @PostMapping("/logout")
    public ResponseEntity<Map<String, String>> logout(
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        String rawRefreshToken = extractRefreshCookie(httpRequest);
        authService.logout(rawRefreshToken);
        setRefreshCookie(httpResponse, "", Duration.ZERO);
        return ResponseEntity.ok(Map.of("message", "Logged out successfully"));
    }

    private void setRefreshCookie(HttpServletResponse response, String value, Duration maxAge) {
        ResponseCookie cookie = ResponseCookie.from(AuthService.REFRESH_COOKIE_NAME, value)
                .httpOnly(true)
                .secure(cookieSecure)
                .path("/api/auth")
                .maxAge(maxAge)
                .sameSite(cookieSameSite)
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }

    private String extractRefreshCookie(HttpServletRequest request) {
        if (request.getCookies() == null) {
            return null;
        }
        for (Cookie cookie : request.getCookies()) {
            if (AuthService.REFRESH_COOKIE_NAME.equals(cookie.getName())) {
                return cookie.getValue();
            }
        }
        return null;
    }

    private String clientKey(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
