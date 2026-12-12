package com.teamsync.service;

import com.teamsync.dto.AuthResponse;
import com.teamsync.dto.LoginRequest;
import com.teamsync.dto.RegisterRequest;
import com.teamsync.entity.RefreshToken;
import com.teamsync.entity.User;
import com.teamsync.entity.enums.GlobalRole;
import com.teamsync.exception.ConflictException;
import com.teamsync.exception.UnauthorizedException;
import com.teamsync.mapper.DtoMapper;
import com.teamsync.repository.RefreshTokenRepository;
import com.teamsync.repository.UserRepository;
import com.teamsync.security.JwtService;
import com.teamsync.util.AuthRateLimiter;
import com.teamsync.util.HashUtil;
import java.time.Instant;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    public static final String REFRESH_COOKIE_NAME = "teamsync_refresh_token";

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuthenticationManager authenticationManager;
    private final AuthRateLimiter authRateLimiter;
    private final DtoMapper mapper;
    private final long refreshExpirationMs;

    public AuthService(
            UserRepository userRepository,
            RefreshTokenRepository refreshTokenRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            AuthenticationManager authenticationManager,
            AuthRateLimiter authRateLimiter,
            DtoMapper mapper,
            @Value("${teamsync.jwt.refresh-expiration-ms}") long refreshExpirationMs
    ) {
        this.userRepository = userRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.authenticationManager = authenticationManager;
        this.authRateLimiter = authRateLimiter;
        this.mapper = mapper;
        this.refreshExpirationMs = refreshExpirationMs;
    }

    public record AuthResult(AuthResponse response, String rawRefreshToken) {}

    @Transactional
    public AuthResult register(RegisterRequest request, String clientKey) {
        authRateLimiter.checkAllowed("register:" + clientKey);
        if (userRepository.existsByEmailIgnoreCase(request.email().trim())) {
            throw new ConflictException("An account with this email already exists");
        }

        User user = new User();
        user.setFullName(request.fullName().trim());
        user.setEmail(request.email().trim().toLowerCase());
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setJobTitle(request.jobTitle() != null ? request.jobTitle().trim() : null);
        user.setGlobalRole(GlobalRole.MEMBER);
        user.setActive(true);

        User saved = userRepository.save(user);
        return issueTokens(saved);
    }

    @Transactional
    public AuthResult login(LoginRequest request, String clientKey) {
        authRateLimiter.checkAllowed("login:" + clientKey);
        String email = request.email().trim().toLowerCase();
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(email, request.password())
        );

        User user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new UnauthorizedException("Invalid email or password"));
        if (!user.isActive()) {
            throw new UnauthorizedException("Account is disabled");
        }
        return issueTokens(user);
    }

    @Transactional
    public AuthResult refresh(String rawRefreshToken, String clientKey) {
        authRateLimiter.checkAllowed("refresh:" + clientKey);
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            throw new UnauthorizedException("Refresh token is missing");
        }

        String hash = HashUtil.sha256(rawRefreshToken);
        RefreshToken stored = refreshTokenRepository.findByTokenHash(hash)
                .orElseThrow(() -> new UnauthorizedException("Invalid refresh token"));

        if (stored.isRevoked() || stored.getExpiresAt().isBefore(Instant.now())) {
            throw new UnauthorizedException("Refresh token has expired or been revoked");
        }

        // Rotate refresh token on each use
        stored.setRevoked(true);
        refreshTokenRepository.save(stored);

        return issueTokens(stored.getUser());
    }

    @Transactional
    public void logout(String rawRefreshToken) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            return;
        }
        String hash = HashUtil.sha256(rawRefreshToken);
        refreshTokenRepository.findByTokenHash(hash).ifPresent(token -> {
            token.setRevoked(true);
            refreshTokenRepository.save(token);
        });
    }

    private AuthResult issueTokens(User user) {
        String accessToken = jwtService.generateAccessToken(user);
        String rawRefreshToken = HashUtil.generateSecureToken(48);

        RefreshToken refreshEntity = new RefreshToken();
        refreshEntity.setUser(user);
        refreshEntity.setTokenHash(HashUtil.sha256(rawRefreshToken));
        refreshEntity.setExpiresAt(Instant.now().plusMillis(refreshExpirationMs));
        refreshEntity.setRevoked(false);
        refreshTokenRepository.save(refreshEntity);

        AuthResponse response = new AuthResponse(
                accessToken,
                "Bearer",
                jwtService.getAccessExpirationMs(),
                mapper.toUserDto(user)
        );
        return new AuthResult(response, rawRefreshToken);
    }
}
