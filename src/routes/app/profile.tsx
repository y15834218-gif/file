import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { UserButton } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { getProfile, saveProfile } from "@/lib/taskflow/api";
import { fieldErrors, profileSchema } from "@/lib/taskflow/schemas";
import type { Stats } from "@/lib/taskflow/types";

export const Route = createFileRoute("/app/profile")({
  head: () => ({ meta: [{ title: "Profile · TaskFlow" }] }),
  component: ProfilePage,
});

function ProfilePage() {
  const { user } = useCurrentUserState();
  const [displayName, setDisplayName] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [bio, setBio] = useState("");
  const [stats, setStats] = useState<Stats | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setLoading(true);
    getProfile()
      .then((result) => {
        if (cancelled) return;
        setDisplayName(result.profile.displayName || user.displayName || "");
        setRoleTitle(result.profile.roleTitle);
        setBio(result.profile.bio);
        setStats(result.stats);
        setLoading(false);
      })
      .catch((reason: unknown) => {
        if (cancelled) return;
        setError(reason instanceof Error ? reason.message : "Could not load your profile");
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id, user?.displayName]);

  const save = async () => {
    const parsed = profileSchema.safeParse({ displayName, roleTitle, bio });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setPending(true);
    try {
      await saveProfile({ data: parsed.data });
      toast.success("Profile saved");
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : "Could not save");
    } finally {
      setPending(false);
    }
  };

  if (loading) {
    return <div className="h-72 animate-pulse rounded-[1.75rem] bg-bg-2" />;
  }
  if (error) {
    return <p className="text-sm text-clay">{error}</p>;
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_16rem]">
      <section>
        <p className="text-xs font-medium tracking-[0.16em] text-pine uppercase">Profile</p>
        <h1 className="font-display mt-1 text-4xl">How you show up</h1>
        <p className="mt-2 text-sm text-muted">
          Signed in as {user?.primaryEmail ?? "your account"}. Email stays with your sign-in and is not edited here.
        </p>
        <form
          className="mt-6 max-w-xl space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="display-name">Display name</Label>
            <Input id="display-name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
            {errors.displayName ? <p className="text-sm text-clay">{errors.displayName}</p> : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="role">Role</Label>
            <Input
              id="role"
              value={roleTitle}
              onChange={(event) => setRoleTitle(event.target.value)}
              placeholder="Student, designer, builder"
            />
            {errors.roleTitle ? <p className="text-sm text-clay">{errors.roleTitle}</p> : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bio">Bio</Label>
            <Textarea id="bio" value={bio} onChange={(event) => setBio(event.target.value)} />
            {errors.bio ? <p className="text-sm text-clay">{errors.bio}</p> : null}
          </div>
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Save profile"}
          </Button>
        </form>
      </section>
      <aside className="space-y-4">
        <div className="lift rounded-3xl bg-surface p-4">
          <UserButton />
        </div>
        {stats ? (
          <dl className="lift grid grid-cols-2 gap-3 rounded-3xl bg-surface p-4 text-sm">
            <div>
              <dt className="text-muted">Projects</dt>
              <dd className="font-display text-3xl tabular-nums">{stats.projects}</dd>
            </div>
            <div>
              <dt className="text-muted">Open</dt>
              <dd className="font-display text-3xl tabular-nums">{stats.openTasks}</dd>
            </div>
            <div>
              <dt className="text-muted">Done</dt>
              <dd className="font-display text-3xl tabular-nums">{stats.doneTasks}</dd>
            </div>
            <div>
              <dt className="text-muted">Due soon</dt>
              <dd className="font-display text-3xl tabular-nums">{stats.dueSoon}</dd>
            </div>
          </dl>
        ) : null}
      </aside>
    </div>
  );
}
