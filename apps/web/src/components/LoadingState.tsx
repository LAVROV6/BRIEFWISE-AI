export default function LoadingState({
  message = "Loading..."
}: {
  message?: string;
}) {
  return (
    <div
      role="status"
      className="mx-auto max-w-5xl px-6 py-12 text-gray-600"
    >
      {message}
    </div>
  );
}
