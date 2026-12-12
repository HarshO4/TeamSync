package com.teamsync.service;

import com.teamsync.dto.ChangePasswordRequest;
import com.teamsync.dto.UpdateProfileRequest;
import com.teamsync.dto.UserDto;
import com.teamsync.entity.User;
import com.teamsync.exception.BadRequestException;
import com.teamsync.mapper.DtoMapper;
import com.teamsync.repository.RefreshTokenRepository;
import com.teamsync.repository.UserRepository;
import java.util.UUID;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final AuthorizationService authorizationService;
    private final PasswordEncoder passwordEncoder;
    private final DtoMapper mapper;

    public UserService(
            UserRepository userRepository,
            RefreshTokenRepository refreshTokenRepository,
            AuthorizationService authorizationService,
            PasswordEncoder passwordEncoder,
            DtoMapper mapper
    ) {
        this.userRepository = userRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.authorizationService = authorizationService;
        this.passwordEncoder = passwordEncoder;
        this.mapper = mapper;
    }

    @Transactional(readOnly = true)
    public UserDto getUser(UUID userId) {
        return mapper.toUserDto(authorizationService.requireUser(userId));
    }

    @Transactional
    public UserDto updateProfile(UUID userId, UpdateProfileRequest request) {
        User user = authorizationService.requireUser(userId);
        user.setFullName(request.fullName().trim());
        user.setAvatarUrl(request.avatarUrl() != null && !request.avatarUrl().isBlank()
                ? request.avatarUrl().trim() : null);
        user.setJobTitle(request.jobTitle() != null && !request.jobTitle().isBlank()
                ? request.jobTitle().trim() : null);
        user.setBio(request.bio() != null && !request.bio().isBlank()
                ? request.bio().trim() : null);
        return mapper.toUserDto(userRepository.save(user));
    }

    @Transactional
    public void changePassword(UUID userId, ChangePasswordRequest request) {
        User user = authorizationService.requireUser(userId);
        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new BadRequestException("Current password is incorrect");
        }
        if (passwordEncoder.matches(request.newPassword(), user.getPasswordHash())) {
            throw new BadRequestException("New password must differ from current password");
        }
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);
        refreshTokenRepository.revokeAllByUserId(userId);
    }
}
