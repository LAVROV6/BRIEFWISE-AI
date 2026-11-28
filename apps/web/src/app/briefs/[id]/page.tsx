import { Suspense } from "react";
import BriefDetail from "@/components/BriefDetail";
import LoadingState from "@/components/LoadingState";
import { RequireAuth } from "@/lib/auth";

// With cacheComponents enabled, useParams on a dynamic route suspends
// during prerendering, so it must sit inside a Suspense boundary.
export default function BriefPage() {
  return (
    <Suspense fallback={<LoadingState message="Loading brief..." />}>
      <RequireAuth>
        <BriefDetail />
      </RequireAuth>
    </Suspense>
  );
}
