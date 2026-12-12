package com.teamsync.service;

import com.teamsync.dto.NotificationDto;
import com.teamsync.dto.PageResponse;
import com.teamsync.entity.Notification;
import com.teamsync.entity.Task;
import com.teamsync.entity.User;
import com.teamsync.entity.Workspace;
import com.teamsync.entity.enums.NotificationType;
import com.teamsync.exception.ForbiddenException;
import com.teamsync.exception.ResourceNotFoundException;
import com.teamsync.mapper.DtoMapper;
import com.teamsync.repository.NotificationRepository;
import com.teamsync.repository.TaskRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final TaskRepository taskRepository;
    private final SimpMessagingTemplate messagingTemplate;
    private final DtoMapper mapper;

    public NotificationService(
            NotificationRepository notificationRepository,
            TaskRepository taskRepository,
            SimpMessagingTemplate messagingTemplate,
            DtoMapper mapper
    ) {
        this.notificationRepository = notificationRepository;
        this.taskRepository = taskRepository;
        this.messagingTemplate = messagingTemplate;
        this.mapper = mapper;
    }

    @Transactional
    public NotificationDto notifyUser(
            User recipient,
            Workspace workspace,
            NotificationType type,
            String title,
            String message,
            String referenceType,
            UUID referenceId
    ) {
        Notification notification = new Notification();
        notification.setRecipient(recipient);
        notification.setWorkspace(workspace);
        notification.setType(type);
        notification.setTitle(title);
        notification.setMessage(message);
        notification.setReferenceType(referenceType);
        notification.setReferenceId(referenceId);
        notification.setRead(false);

        Notification saved = notificationRepository.save(notification);
        NotificationDto dto = mapper.toNotificationDto(saved);
        messagingTemplate.convertAndSend("/topic/user." + recipient.getId() + ".notifications", dto);
        return dto;
    }

    @Transactional(readOnly = true)
    public PageResponse<NotificationDto> getMyNotifications(UUID userId, int page, int size) {
        Page<Notification> result = notificationRepository.findByRecipientIdOrderByCreatedAtDesc(
                userId, PageRequest.of(page, Math.min(size, 50)));
        List<NotificationDto> content = result.getContent().stream().map(mapper::toNotificationDto).toList();
        return new PageResponse<>(content, result.getNumber(), result.getSize(),
                result.getTotalElements(), result.getTotalPages(), result.isLast());
    }

    @Transactional(readOnly = true)
    public long getUnreadCount(UUID userId) {
        return notificationRepository.countByRecipientIdAndIsReadFalse(userId);
    }

    @Transactional
    public NotificationDto markAsRead(UUID notificationId, UUID userId) {
        Notification notification = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found"));
        if (!notification.getRecipient().getId().equals(userId)) {
            throw new ForbiddenException("Cannot access another user's notification");
        }
        notification.setRead(true);
        return mapper.toNotificationDto(notificationRepository.save(notification));
    }

    @Transactional
    public int markAllAsRead(UUID userId) {
        return notificationRepository.markAllAsRead(userId);
    }

    @Scheduled(cron = "0 0 9 * * *")
    @Transactional
    public void sendUpcomingDeadlineNotifications() {
        LocalDate tomorrow = LocalDate.now().plusDays(1);
        List<Task> tasks = taskRepository.findTasksWithDueDateAndAssignee(tomorrow);
        for (Task task : tasks) {
            notifyUser(
                    task.getAssignee(),
                    task.getProject().getWorkspace(),
                    NotificationType.TASK_DEADLINE,
                    "Task deadline approaching",
                    "Task '" + task.getTitle() + "' is due tomorrow (" + tomorrow + ")",
                    "TASK",
                    task.getId()
            );
        }
    }
}
