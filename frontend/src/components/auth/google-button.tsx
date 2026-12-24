import { signInAction } from "@/app/actions";
import { Button } from "@/components/ui/button";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4">
      <path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.57-5.15 3.57-8.8Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.87-3a7.16 7.16 0 0 1-10.67-3.77H1.4v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.4 14.32a7.2 7.2 0 0 1 0-4.64v-3.1H1.4a12 12 0 0 0 0 10.84l4-3.1Z" />
      <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.43-3.43A11.5 11.5 0 0 0 12 0 12 12 0 0 0 1.4 6.58l4 3.1A7.16 7.16 0 0 1 12 4.77Z" />
    </svg>
  );
}

export function GoogleButton({ callbackUrl }: { callbackUrl: string }) {
  return (
    <form action={signInAction.bind(null, "google", callbackUrl)}>
      <Button type="submit" variant="outline" className="h-11 w-full">
        <GoogleIcon /> Continue with Google
      </Button>
    </form>
  );
}
