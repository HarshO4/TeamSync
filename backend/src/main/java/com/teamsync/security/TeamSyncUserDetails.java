package com.teamsync.security;

import com.teamsync.entity.User;
import com.teamsync.entity.enums.GlobalRole;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

public class TeamSyncUserDetails implements UserDetails {

    private final UUID id;
    private final String email;
    private final String passwordHash;
    private final GlobalRole globalRole;
    private final boolean active;

    public TeamSyncUserDetails(User user) {
        this.id = user.getId();
        this.email = user.getEmail();
        this.passwordHash = user.getPasswordHash();
        this.globalRole = user.getGlobalRole();
        this.active = user.isActive();
    }

    public UUID getId() { return id; }
    public GlobalRole getGlobalRole() { return globalRole; }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return List.of(new SimpleGrantedAuthority("ROLE_" + globalRole.name()));
    }

    @Override
    public String getPassword() { return passwordHash; }

    @Override
    public String getUsername() { return email; }

    @Override
    public boolean isAccountNonExpired() { return true; }

    @Override
    public boolean isAccountNonLocked() { return active; }

    @Override
    public boolean isCredentialsNonExpired() { return true; }

    @Override
    public boolean isEnabled() { return active; }
}
