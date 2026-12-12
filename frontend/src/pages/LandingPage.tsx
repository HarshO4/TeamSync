import { Link } from 'react-router-dom';
import { ArrowRight, BarChart3, CheckCircle2, Kanban, MessageSquare, ShieldCheck, Zap } from 'lucide-react';
import { ThemeToggle } from '@/components/ThemeToggle';

const FEATURES = [
  {
    icon: MessageSquare,
    title: 'Real-Time Team Messaging',
    description: 'Workspace channels, project rooms, direct messages, typing indicators, and read receipts over STOMP WebSockets.',
  },
  {
    icon: Kanban,
    title: 'Collaborative Kanban Boards',
    description: 'Drag-and-drop task workflows persisted in PostgreSQL with instant live synchronization across connected teammates.',
  },
  {
    icon: Zap,
    title: 'Live Presence & Notifications',
    description: 'See who is online or away in real time and receive instant alerts for mentions, assignments, and deadlines.',
  },
  {
    icon: ShieldCheck,
    title: 'Role-Based Access Control',
    description: 'Workspace and project boundaries enforced in Spring Security with BCrypt hashing and refresh-token rotation.',
  },
  {
    icon: BarChart3,
    title: 'Live Workspace Analytics',
    description: 'Track task completion, priority breakdowns, overdue items, and project velocity directly from live records.',
  },
  {
    icon: CheckCircle2,
    title: 'Multi-Workspace Ready',
    description: 'Switch seamlessly between organizations, manage invitations via invite codes, and customize permissions.',
  },
];

export function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="border-b border-slate-200/80 dark:border-slate-800">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white">
              TS
            </div>
            <span className="text-lg font-bold tracking-tight">TeamSync</span>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link
              to="/login"
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-700"
            >
              Get started <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-20 text-center sm:px-6">
          <span className="inline-flex items-center rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 dark:border-brand-900 dark:bg-brand-950/60 dark:text-brand-300">
            Real-Time Collaboration SaaS
          </span>
          <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl">
            Where engineering teams ship projects and talk in real time
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base text-slate-600 dark:text-slate-400 sm:text-lg">
            TeamSync unifies workspace chat, Kanban project boards, live team presence, and actionable
            analytics in one fast, secure platform.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/register"
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-brand-700"
            >
              Create free workspace <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Sign in to TeamSync
            </Link>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="rounded-2xl border border-slate-200 bg-slate-50/50 p-6 transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900/60"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600/10 text-brand-600 dark:bg-brand-500/20 dark:text-brand-400">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {description}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
