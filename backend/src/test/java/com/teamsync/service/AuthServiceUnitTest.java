package com.teamsync.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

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
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

@ExtendWith(MockitoExtension.class)
class AuthServiceUnitTest {

    @Mock private UserRepository userRepository;
    @Mock private RefreshTokenRepository refreshTokenRepository;
    @Mock private AuthenticationManager authenticationManager;

    private AuthService authService;

    @BeforeEach
    void setUp() {
        PasswordEncoder passwordEncoder = new BCryptPasswordEncoder(4);
        JwtService jwtService = new JwtService("dGVzdC1zZWNyZXQta2V5LWZvci10ZWFtc3luYy1qdW5pdC10ZXN0cy0yMDI2", 900_000L);
        DtoMapper mapper = new DtoMapper(new InMemoryPresenceService());
        authService = new AuthService(
                userRepository,
                refreshTokenRepository,
                passwordEncoder,
                jwtService,
                authenticationManager,
                new AuthRateLimiter(),
                mapper,
                604_800_000L
        );
    }

    @Test
    void registerCreatesUserAndIssuesTokens() {
        when(userRepository.existsByEmailIgnoreCase("alice@teamsync.dev")).thenReturn(false);
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(UUID.randomUUID());
            return u;
        });

        var result = authService.register(
                new RegisterRequest("Alice Smith", "alice@teamsync.dev", "StrongPass1", "Engineer"),
                "127.0.0.1"
        );

        assertThat(result.response().accessToken()).isNotBlank();
        assertThat(result.response().user().email()).isEqualTo("alice@teamsync.dev");
        assertThat(result.rawRefreshToken()).isNotBlank();
        verify(refreshTokenRepository).save(any(RefreshToken.class));
    }

    @Test
    void registerRejectsDuplicateEmail() {
        when(userRepository.existsByEmailIgnoreCase("dup@teamsync.dev")).thenReturn(true);

        assertThatThrownBy(() -> authService.register(
                new RegisterRequest("Dup User", "dup@teamsync.dev", "StrongPass1", null),
                "127.0.0.1"
        )).isInstanceOf(ConflictException.class);
    }

    @Test
    void refreshRotatesTokenAndRejectsRevokedToken() {
        User user = new User();
        user.setId(UUID.randomUUID());
        user.setEmail("alice@teamsync.dev");
        user.setFullName("Alice");
        user.setGlobalRole(GlobalRole.MEMBER);

        String rawToken = "sample-refresh-token";
        RefreshToken stored = new RefreshToken();
        stored.setUser(user);
        stored.setTokenHash(HashUtil.sha256(rawToken));
        stored.setExpiresAt(Instant.now().plusSeconds(3600));
        stored.setRevoked(false);

        when(refreshTokenRepository.findByTokenHash(HashUtil.sha256(rawToken)))
                .thenReturn(Optional.of(stored));

        var result = authService.refresh(rawToken, "127.0.0.1");

        assertThat(stored.isRevoked()).isTrue();
        assertThat(result.response().accessToken()).isNotBlank();
        assertThat(result.rawRefreshToken()).isNotEqualTo(rawToken);

        // Reusing revoked token fails
        assertThatThrownBy(() -> authService.refresh(rawToken, "127.0.0.1"))
                .isInstanceOf(UnauthorizedException.class);
    }
}
