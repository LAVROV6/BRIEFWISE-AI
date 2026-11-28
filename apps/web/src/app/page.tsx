import Link from "next/link";
import BriefForm from "@/components/BriefForm";
import { RequireAuth } from "@/lib/auth";

export default function HomePage() {
  return (
    <RequireAuth>
      <NewBrief />
    </RequireAuth>
  );
}

function NewBrief() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-16">
      <header className="mb-12">
        <p className="text-sm font-semibold uppercase tracking-wider">
          Briefwise AI
        </p>

        <h1 className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">
          Turn unclear briefs into actionable requirements.
        </h1>

        <p className="mt-4 max-w-2xl text-gray-600">
          Identify requirements, ambiguities, assumptions,
          technical risks, and stakeholder questions before
          development begins.
        </p>

        <Link
          href="/briefs"
          className="mt-6 inline-block underline"
        >
          View saved briefs
        </Link>
      </header>

      <section>
        <h2 className="mb-4 text-xl font-semibold">
          Analyze a new project
        </h2>

        <BriefForm />
      </section>
    </main>
  );
}