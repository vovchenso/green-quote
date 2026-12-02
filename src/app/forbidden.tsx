import Link from "next/link";

export default function Forbidden() {
  return (
    <div className="card space-y-3">
      <h1 className="text-2xl font-semibold">Access denied</h1>
      <p>You don&apos;t have access to this page.</p>
      <Link href="/quotes" className="link">
        Go to my quotes
      </Link>
    </div>
  );
}
