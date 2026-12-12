package com.teamsync.config;

import com.teamsync.entity.*;
import com.teamsync.entity.enums.*;
import com.teamsync.repository.*;
import java.time.LocalDate;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Profile("dev")
@ConditionalOnProperty(name = "teamsync.seed.enabled", havingValue = "true")
public class DevDataSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DevDataSeeder.class);

    private final UserRepository userRepository;
    private final WorkspaceRepository workspaceRepository;
    private final WorkspaceMemberRepository workspaceMemberRepository;
    private final ProjectRepository projectRepository;
    private final ProjectMemberRepository projectMemberRepository;
    private final TaskLabelRepository taskLabelRepository;
    private final TaskRepository taskRepository;
    private final TaskCommentRepository taskCommentRepository;
    private final ChatChannelRepository chatChannelRepository;
    private final ChannelMemberRepository channelMemberRepository;
    private final DirectConversationRepository directConversationRepository;
    private final DirectConversationMemberRepository directConversationMemberRepository;
    private final MessageRepository messageRepository;
    private final NotificationRepository notificationRepository;
    private final ActivityLogRepository activityLogRepository;
    private final PasswordEncoder passwordEncoder;

    public DevDataSeeder(
            UserRepository userRepository,
            WorkspaceRepository workspaceRepository,
            WorkspaceMemberRepository workspaceMemberRepository,
            ProjectRepository projectRepository,
            ProjectMemberRepository projectMemberRepository,
            TaskLabelRepository taskLabelRepository,
            TaskRepository taskRepository,
            TaskCommentRepository taskCommentRepository,
            ChatChannelRepository chatChannelRepository,
            ChannelMemberRepository channelMemberRepository,
            DirectConversationRepository directConversationRepository,
            DirectConversationMemberRepository directConversationMemberRepository,
            MessageRepository messageRepository,
            NotificationRepository notificationRepository,
            ActivityLogRepository activityLogRepository,
            PasswordEncoder passwordEncoder
    ) {
        this.userRepository = userRepository;
        this.workspaceRepository = workspaceRepository;
        this.workspaceMemberRepository = workspaceMemberRepository;
        this.projectRepository = projectRepository;
        this.projectMemberRepository = projectMemberRepository;
        this.taskLabelRepository = taskLabelRepository;
        this.taskRepository = taskRepository;
        this.taskCommentRepository = taskCommentRepository;
        this.chatChannelRepository = chatChannelRepository;
        this.channelMemberRepository = channelMemberRepository;
        this.directConversationRepository = directConversationRepository;
        this.directConversationMemberRepository = directConversationMemberRepository;
        this.messageRepository = messageRepository;
        this.notificationRepository = notificationRepository;
        this.activityLogRepository = activityLogRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (userRepository.count() > 0) {
            return;
        }
        log.info("Seeding TeamSync development demo data...");
        String demoPasswordHash = passwordEncoder.encode("Demo@1234");

        User alex = saveUser("alex@teamsync.dev", "Alex Rivera", "VP of Engineering",
                "Leading platform architecture and real-time systems.", GlobalRole.SUPER_ADMIN, demoPasswordHash);
        User maya = saveUser("maya@teamsync.dev", "Maya Chen", "Product Lead",
                "Driving product roadmap and sprint execution.", GlobalRole.MEMBER, demoPasswordHash);
        User liam = saveUser("liam@teamsync.dev", "Liam Patel", "Senior Backend Engineer",
                "Spring Boot, PostgreSQL, and distributed messaging.", GlobalRole.MEMBER, demoPasswordHash);
        User sofia = saveUser("sofia@teamsync.dev", "Sofia Kim", "Staff Product Designer",
                "Design systems, accessibility, and motion.", GlobalRole.MEMBER, demoPasswordHash);

        Workspace acme = new Workspace();
        acme.setName("Acme Engineering");
        acme.setSlug("acme-engineering");
        acme.setDescription("Core product engineering, design, and release coordination workspace.");
        acme.setOwner(alex);
        acme = workspaceRepository.save(acme);

        addWsMember(acme, alex, WorkspaceRole.WORKSPACE_ADMIN);
        addWsMember(acme, maya, WorkspaceRole.PROJECT_MANAGER);
        addWsMember(acme, liam, WorkspaceRole.MEMBER);
        addWsMember(acme, sofia, WorkspaceRole.MEMBER);

        Project core = createProject(acme, "Platform Core v2", "CORE",
                "Next-generation real-time messaging and Kanban workflow engine.",
                ProjectStatus.ACTIVE, LocalDate.now().minusDays(20), LocalDate.now().plusDays(25), alex, alex);
        Project mobile = createProject(acme, "Mobile Companion App", "MOB",
                "Cross-platform iOS & Android companion for notifications and quick replies.",
                ProjectStatus.ACTIVE, LocalDate.now().minusDays(10), LocalDate.now().plusDays(40), maya, alex);
        Project analytics = createProject(acme, "Analytics Pipeline", "DATA",
                "Workspace productivity telemetry and SLA reporting.",
                ProjectStatus.PLANNING, LocalDate.now().plusDays(5), LocalDate.now().plusDays(60), liam, maya);

        addProjectMember(core, maya, ProjectRole.PROJECT_MANAGER);
        addProjectMember(core, liam, ProjectRole.MEMBER);
        addProjectMember(core, sofia, ProjectRole.MEMBER);
        addProjectMember(mobile, sofia, ProjectRole.MEMBER);

        TaskLabel lblBackend = createLabel(core, "Backend", "#6366f1");
        TaskLabel lblFrontend = createLabel(core, "Frontend", "#0ea5e9");
        TaskLabel lblBug = createLabel(core, "Bug", "#ef4444");
        TaskLabel lblSecurity = createLabel(core, "Security", "#10b981");

        Task t1 = createTask(core, "Implement STOMP WebSocket reconnection backoff",
                "Ensure clients gracefully resubscribe after temporary network drops without duplicate messages.",
                TaskStatus.IN_PROGRESS, TaskPriority.HIGH, 0, liam, alex, LocalDate.now().plusDays(3), Set.of(lblBackend));
        Task t2 = createTask(core, "Design responsive Kanban drag-and-drop cards",
                "Add keyboard accessibility, priority badges, and live assignee avatars.",
                TaskStatus.IN_REVIEW, TaskPriority.MEDIUM, 0, sofia, maya, LocalDate.now().plusDays(2), Set.of(lblFrontend));
        Task t3 = createTask(core, "Audit JWT refresh cookie rotation across origins",
                "Verify SameSite=None and Secure flags when frontend runs on Vercel and API on Render.",
                TaskStatus.DONE, TaskPriority.URGENT, 0, alex, alex, LocalDate.now().minusDays(2), Set.of(lblSecurity));
        Task t4 = createTask(core, "Fix unread counter race condition on channel switch",
                "Debounce markChannelRead so rapid channel switches never show stale unread badges.",
                TaskStatus.TODO, TaskPriority.URGENT, 0, liam, maya, LocalDate.now().minusDays(1), Set.of(lblBug, lblFrontend));
        createTask(core, "Add workspace CSV export for sprint retrospective",
                "Allow project managers to export filtered tasks for weekly reviews.",
                TaskStatus.TODO, TaskPriority.LOW, 1, maya, alex, LocalDate.now().plusDays(12), Set.of(lblFrontend));
        createTask(mobile, "Push notification deep-linking to task drawer",
                "Tapping an assignment notification opens the task detail view directly.",
                TaskStatus.IN_PROGRESS, TaskPriority.HIGH, 0, sofia, maya, LocalDate.now().plusDays(5), Set.of());
        createTask(analytics, "Define PostgreSQL materialized view for weekly velocity",
                "Track completed story tasks per week across active workspace projects.",
                TaskStatus.TODO, TaskPriority.MEDIUM, 0, liam, maya, LocalDate.now().plusDays(18), Set.of());

        addComment(t1, alex, "Make sure heartbeats are configured for 10s so idle connections stay warm behind proxies.");
        addComment(t1, liam, "Added exponential backoff and subscription state recovery. Ready for review soon @Maya.");
        addComment(t2, maya, "Looks super crisp in both light and dark themes!");

        ChatChannel general = createChannel(acme, null, "general", "Workspace-wide discussion and updates", ChannelType.WORKSPACE, alex);
        ChatChannel announcements = createChannel(acme, null, "announcements", "Release notes and milestones", ChannelType.WORKSPACE, alex);
        ChatChannel projCore = createChannel(acme, core, "proj-core", "Platform Core v2 engineering chat", ChannelType.PROJECT, alex);
        createChannel(acme, mobile, "proj-mob", "Mobile Companion App coordination", ChannelType.PROJECT, maya);

        addChannelMember(general, alex);
        addChannelMember(general, maya);
        addChannelMember(general, liam);
        addChannelMember(general, sofia);

        saveChannelMessage(general, alex, "Welcome to TeamSync! Feel free to test real-time chat, Kanban updates, and notifications.");
        saveChannelMessage(general, maya, "Morning team! Sprint review starts at 3 PM—check the Platform Core v2 board for open items.");
        saveChannelMessage(general, liam, "WebSocket STOMP broker and PostgreSQL Flyway migrations are live.");
        saveChannelMessage(announcements, alex, "Release v1.0 readiness checklist is now tracked in #proj-core.");
        saveChannelMessage(projCore, sofia, "Updated the Kanban card contrast tokens for dark mode.");

        DirectConversation dm = new DirectConversation();
        dm.setWorkspace(acme);
        dm.setGroup(false);
        dm = directConversationRepository.save(dm);
        addDmMember(dm, alex);
        addDmMember(dm, maya);
        saveDmMessage(dm, maya, "Hey Alex, can you review the Platform Core v2 due dates before standup?");
        saveDmMessage(dm, alex, "Sure thing, taking a look right now!");

        saveNotification(alex, acme, NotificationType.NEW_MESSAGE, "New message from Maya Chen",
                "Hey Alex, can you review the Platform Core v2 due dates before standup?", "DM", dm.getId());
        saveNotification(liam, acme, NotificationType.TASK_ASSIGNED, "New task assigned",
                "Maya Chen assigned 'Fix unread counter race condition on channel switch' to you", "TASK", t4.getId());
        saveNotification(maya, acme, NotificationType.USER_MENTIONED, "You were mentioned",
                "Liam Patel mentioned you in task 'Implement STOMP WebSocket reconnection backoff'", "TASK", t1.getId());

        logActivity(acme, core, alex, EntityType.PROJECT, core.getId(), "CREATED_PROJECT", "Created project Platform Core v2 (CORE)");
        logActivity(acme, core, liam, EntityType.TASK, t1.getId(), "UPDATED_TASK", "Moved 'Implement STOMP WebSocket reconnection backoff' to IN_PROGRESS");
        logActivity(acme, core, alex, EntityType.TASK, t3.getId(), "MOVED_TASK", "Completed 'Audit JWT refresh cookie rotation across origins'");

        log.info("TeamSync development demo data seeded successfully.");
    }

    private User saveUser(String email, String fullName, String jobTitle, String bio, GlobalRole role, String hash) {
        User u = new User();
        u.setEmail(email);
        u.setFullName(fullName);
        u.setJobTitle(jobTitle);
        u.setBio(bio);
        u.setGlobalRole(role);
        u.setPasswordHash(hash);
        u.setActive(true);
        return userRepository.save(u);
    }

    private void addWsMember(Workspace ws, User user, WorkspaceRole role) {
        WorkspaceMember m = new WorkspaceMember();
        m.setWorkspace(ws);
        m.setUser(user);
        m.setRole(role);
        workspaceMemberRepository.save(m);
    }

    private Project createProject(Workspace ws, String name, String key, String desc, ProjectStatus status,
                                  LocalDate start, LocalDate due, User lead, User creator) {
        Project p = new Project();
        p.setWorkspace(ws);
        p.setName(name);
        p.setProjectKey(key);
        p.setDescription(desc);
        p.setStatus(status);
        p.setStartDate(start);
        p.setDueDate(due);
        p.setLead(lead);
        p.setCreatedBy(creator);
        Project saved = projectRepository.save(p);
        addProjectMember(saved, lead, ProjectRole.PROJECT_MANAGER);
        return saved;
    }

    private void addProjectMember(Project p, User u, ProjectRole role) {
        if (!projectMemberRepository.existsByProjectIdAndUserId(p.getId(), u.getId())) {
            ProjectMember pm = new ProjectMember();
            pm.setProject(p);
            pm.setUser(u);
            pm.setRole(role);
            projectMemberRepository.save(pm);
        }
    }

    private TaskLabel createLabel(Project p, String name, String color) {
        TaskLabel l = new TaskLabel();
        l.setProject(p);
        l.setName(name);
        l.setColor(color);
        return taskLabelRepository.save(l);
    }

    private Task createTask(Project p, String title, String desc, TaskStatus status, TaskPriority priority,
                            int pos, User assignee, User reporter, LocalDate due, Set<TaskLabel> labels) {
        Task t = new Task();
        t.setProject(p);
        t.setTitle(title);
        t.setDescription(desc);
        t.setStatus(status);
        t.setPriority(priority);
        t.setPosition(pos);
        t.setAssignee(assignee);
        t.setReporter(reporter);
        t.setDueDate(due);
        t.setLabels(labels);
        return taskRepository.save(t);
    }

    private void addComment(Task t, User author, String content) {
        TaskComment c = new TaskComment();
        c.setTask(t);
        c.setAuthor(author);
        c.setContent(content);
        taskCommentRepository.save(c);
    }

    private ChatChannel createChannel(Workspace ws, Project p, String name, String desc, ChannelType type, User creator) {
        ChatChannel c = new ChatChannel();
        c.setWorkspace(ws);
        c.setProject(p);
        c.setName(name);
        c.setDescription(desc);
        c.setType(type);
        c.setPrivate(false);
        c.setCreatedBy(creator);
        return chatChannelRepository.save(c);
    }

    private void addChannelMember(ChatChannel ch, User u) {
        ChannelMember cm = new ChannelMember();
        cm.setChannel(ch);
        cm.setUser(u);
        channelMemberRepository.save(cm);
    }

    private void saveChannelMessage(ChatChannel ch, User sender, String content) {
        Message m = new Message();
        m.setChannel(ch);
        m.setSender(sender);
        m.setContent(content);
        messageRepository.save(m);
    }

    private void addDmMember(DirectConversation dc, User u) {
        DirectConversationMember m = new DirectConversationMember();
        m.setConversation(dc);
        m.setUser(u);
        directConversationMemberRepository.save(m);
    }

    private void saveDmMessage(DirectConversation dc, User sender, String content) {
        Message m = new Message();
        m.setDirectConversation(dc);
        m.setSender(sender);
        m.setContent(content);
        messageRepository.save(m);
    }

    private void saveNotification(User recipient, Workspace ws, NotificationType type, String title, String msg, String refType, java.util.UUID refId) {
        Notification n = new Notification();
        n.setRecipient(recipient);
        n.setWorkspace(ws);
        n.setType(type);
        n.setTitle(title);
        n.setMessage(msg);
        n.setReferenceType(refType);
        n.setReferenceId(refId);
        n.setRead(false);
        notificationRepository.save(n);
    }

    private void logActivity(Workspace ws, Project p, User actor, EntityType type, java.util.UUID entityId, String action, String details) {
        ActivityLog a = new ActivityLog();
        a.setWorkspace(ws);
        a.setProject(p);
        a.setActor(actor);
        a.setEntityType(type);
        a.setEntityId(entityId);
        a.setAction(action);
        a.setDetails(details);
        activityLogRepository.save(a);
    }
}
