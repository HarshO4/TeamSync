package com.teamsync.repository;

import static org.assertj.core.api.Assertions.assertThat;

import com.teamsync.entity.User;
import com.teamsync.entity.Workspace;
import com.teamsync.entity.WorkspaceMember;
import com.teamsync.entity.enums.GlobalRole;
import com.teamsync.entity.enums.WorkspaceRole;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.test.context.ActiveProfiles;

@DataJpaTest
@ActiveProfiles("test")
class TeamSyncRepositoryTest {

    @Autowired private UserRepository userRepository;
    @Autowired private WorkspaceRepository workspaceRepository;
    @Autowired private WorkspaceMemberRepository workspaceMemberRepository;

    @Test
    void persistsWorkspaceMembershipAndQueriesByUser() {
        User user = new User();
        user.setEmail("repo@teamsync.dev");
        user.setPasswordHash("hashed");
        user.setFullName("Repo Tester");
        user.setGlobalRole(GlobalRole.MEMBER);
        user = userRepository.save(user);

        Workspace ws = new Workspace();
        ws.setName("Repo Workspace");
        ws.setSlug("repo-workspace");
        ws.setOwner(user);
        ws = workspaceRepository.save(ws);

        WorkspaceMember member = new WorkspaceMember();
        member.setWorkspace(ws);
        member.setUser(user);
        member.setRole(WorkspaceRole.WORKSPACE_ADMIN);
        workspaceMemberRepository.save(member);

        assertThat(workspaceRepository.findAllByMemberUserId(user.getId()))
                .hasSize(1)
                .first()
                .extracting(Workspace::getSlug)
                .isEqualTo("repo-workspace");
    }
}
