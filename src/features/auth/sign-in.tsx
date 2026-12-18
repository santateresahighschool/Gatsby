import { signInWithGoogle } from "./actions";
import { Wordmark } from "@/ui/wordmark";
import { GoogleButton } from "./google-button";

function Google() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden>
      <path fill="#4285F4" d="M45 24.5c0-1.6-.1-2.8-.4-4H24v7.6h11.8c-.5 3-2.4 5.6-5.2 7.3v6h8.4c4.9-4.5 6-11 6-16.9z" />
      <path fill="#34A853" d="M24 46c6 0 11-2 14.6-5.4l-8.4-6c-2.3 1.5-5 2.4-6.2 2.4-5.9 0-10.9-4-12.7-9.3H2.6v6.2C6.2 41 14.4 46 24 46z" />
      <path fill="#FBBC05" d="M11.3 27.7c-.5-1.4-.7-2.8-.7-4.2s.3-2.9.7-4.2v-6.2H2.6C.9 16.5 0 19.9 0 23.5s.9 7 2.6 10.4z" />
      <path fill="#EA4335" d="M24 10c3.3 0 6.2 1.1 8.6 3.4l6.4-6.4C35 3.4 30 1 24 1 14.4 1 6.2 6 2.6 13.1l8.7 6.2C13.1 14 18.1 10 24 10z" />
    </svg>
  );
}

export function SignIn() {
  return (
    <div className="student mx-auto flex h-dvh max-w-[430px] flex-col justify-between px-6 pt-[calc(env(safe-area-inset-top)+25dvh)] pb-[calc(env(safe-area-inset-bottom)+32px)]">
      <Wordmark className="text-center text-[28px] indent-[0.32em]" />
      <GoogleButton
        fallback={
          <form action={signInWithGoogle}>
            <button
              type="submit"
              className="flex h-[52px] w-full items-center justify-center gap-3 rounded-sheet border border-line bg-bg font-medium transition-transform duration-150 ease-out-expo active:scale-[0.98]"
            >
              <Google />
              Continue with Google
            </button>
          </form>
        }
      />
    </div>
  );
}
