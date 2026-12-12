package com.teamsync.dto;

import java.util.List;

public record SearchResultDto(
        List<ProjectDto> projects,
        List<TaskDto> tasks,
        List<WorkspaceMemberDto> members
) {}
