import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion } from "framer-motion";
import { Wordmark } from "@/components/logo";
import { ThemeToggle } from "@/components/theme";
import { Button } from "@/components/ui/button";
import { useCurrentUserState } from "@/lib/auth/use-current-user";

const PREVIEW = [
  {
    title: "To do",
    items: [
      { name: "Write the case study opener", tag: "High" },
      { name: "Collect two peer notes", tag: "Medium" },
    ],
  },
  {
    title: "In progress",
    items: [{ name: "Capture the board in motion", tag: "Medium" }],
  },
  {
    title: "Done",
    items: [{ name: "Publish the public story", tag: "High" }],
  },
];

const POINTS = [
  {
    index: "01",
    title: "Accounts that stay yours",
    body: "Email and password, Google, or X. Every project and task is stored against your account and no one else’s.",
  },
  {
    index: "02",
    title: "A line you can drag",
    body: "To do, in progress, done. Reorder inside a column or move work across. The order is saved, not guessed.",
  },
  {
    index: "03",
    title: "Progress without the noise",
    body: "Completion, due dates, and a short activity log. Enough to see the shape of the week.",
  },
];

export function Landing() {
  const reduce = useReducedMotion();
  return (
    <div className="min-h-dvh bg-bg text-fg">
      <div className="h-1 bg-pine" />
      <header className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
        <Wordmark />
        <div className="ml-auto flex items-center gap-1">
          <ThemeToggle />
          <AuthActions />
        </div>
      </header>
      <main className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-8 pb-16 lg:grid-cols-[1.05fr_0.95fr] lg:pt-14">
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
        >
          <p className="text-xs font-medium tracking-[0.18em] text-pine uppercase">Project operations</p>
          <h1 className="font-display mt-3 text-5xl leading-[1.05] text-fg sm:text-6xl">
            Keep the work moving, not the meetings.
          </h1>
          <p className="mt-4 max-w-xl text-lg text-muted">
            TaskFlow is a quiet board for projects you actually finish. Sign in, make a board, and drag work from to do to done.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <HeroCta />
            <a href="#how" className="inline-flex h-11 items-center px-2 text-sm font-medium text-fg">
              How it works
            </a>
          </div>
        </motion.div>
        <BoardPreview />
      </main>
      <section id="how" className="border-t border-line">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 md:grid-cols-3">
          {POINTS.map((point) => (
            <article key={point.index}>
              <p className="font-display text-3xl text-pine tabular-nums">{point.index}</p>
              <h2 className="mt-2 text-lg font-medium">{point.title}</h2>
              <p className="mt-2 text-sm text-muted">{point.body}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

function AuthActions() {
  const { user, isPending } = useCurrentUserState();
  if (isPending) return <div className="h-11 w-24 animate-pulse rounded-full bg-bg-2" />;
  if (user) {
    return (
      <Button asChild variant="secondary">
        <Link to="/app">Open board</Link>
      </Button>
    );
  }
  return (
    <Button asChild variant="secondary">
      <Link to="/login">Sign in</Link>
    </Button>
  );
}

function HeroCta() {
  const { user, isPending } = useCurrentUserState();
  if (isPending) return <div className="h-11 w-40 animate-pulse rounded-full bg-bg-2" />;
  if (user) {
    return (
      <Button asChild>
        <Link to="/app">Open your board</Link>
      </Button>
    );
  }
  return (
    <Button asChild>
      <Link to="/login">Create your board</Link>
    </Button>
  );
}

function BoardPreview() {
  return (
    <div className="lift rounded-[1.75rem] bg-bg-2 p-3 sm:p-4" aria-hidden="true">
      <div className="mb-3 flex items-center justify-between px-1">
        <p className="text-sm font-medium">Studio case study</p>
        <p className="text-xs text-muted tabular-nums">3 of 4 moving</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        {PREVIEW.map((column) => (
          <div key={column.title} className="rounded-2xl bg-bg p-2">
            <p className="px-1 py-1 text-xs font-medium text-muted">{column.title}</p>
            <div className="space-y-2">
              {column.items.map((item) => (
                <div key={item.name} className="lift rounded-xl bg-surface p-3">
                  <p className="text-sm leading-snug">{item.name}</p>
                  <p className="mt-2 text-xs text-pine">{item.tag}</p>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
