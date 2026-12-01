import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center px-6 text-center">
      <p className="text-sm font-medium uppercase tracking-wide text-destructive">404</p>
      <h1 className="mt-2 text-xl font-semibold tracking-tight">This list no longer exists.</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        The list may have been deleted, or the address is wrong.
      </p>
      <Link href="/" className="mt-6 text-sm font-medium underline underline-offset-4 hover:text-foreground">
        Go home
      </Link>
    </div>
  );
}
