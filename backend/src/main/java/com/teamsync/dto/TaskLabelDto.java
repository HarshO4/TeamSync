package com.teamsync.dto;

import java.util.UUID;

public record TaskLabelDto(
        UUID id,
        String name,
        String color
) {}
