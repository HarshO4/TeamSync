package com.teamsync.dto;

import java.util.List;
import java.util.Map;

public record DashboardDto(
        long totalProjects,
        long activeProjects,
        long totalTasks,
        long completedTasks,
        long pendingTasks,
        long overdueTasks,
        long myAssignedTasks,
        Map<String, Long> tasksByStatus,
        Map<String, Long> tasksByPriority,
        List<ProjectDto> projectProgress,
        List<TaskDto> upcomingDeadlines,
        List<ActivityLogDto> recentActivity,
        List<WorkspaceMemberDto> teamOverview
) {}
