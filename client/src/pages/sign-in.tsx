import { useState } from "react";
import { useSignIn } from "@clerk/clerk-react";
import { BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiGoogle } from "react-icons/si";

export default function SignInPage() {
  const { signIn, isLoaded } = useSignIn();
  const [busy, setBusy] = useState(false);

  const signInWithGoogle = async () => {
    if (!signIn) return;
    setBusy(true);
    try {
      await signIn.authenticateWithRedirect({
        strategy: "oauth_google",
        redirectUrl: "/sso-callback",
        redirectUrlComplete: "/",
      });
    } catch (err) {
      console.error("Google sign-in failed:", err);
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-950 dark:to-gray-900 p-6">
      <div className="flex items-center gap-3 mb-8 text-gray-900 dark:text-gray-100">
        <BookOpen className="w-8 h-8 text-indigo-600" />
        <span className="text-2xl font-bold" data-testid="text-app-title">
          Living Book Creator
        </span>
      </div>
      <div className="w-full max-w-sm rounded-xl bg-white dark:bg-gray-900 shadow-lg border border-gray-200 dark:border-gray-800 p-8 text-center">
        <h1 className="text-xl font-semibold mb-2 text-gray-900 dark:text-gray-100">
          Sign in
        </h1>
        <p className="text-sm text-gray-500 mb-6">
          Use your Google account to continue.
        </p>
        <Button
          size="lg"
          className="w-full text-base"
          onClick={signInWithGoogle}
          disabled={!isLoaded || busy}
          data-testid="button-google-login"
        >
          <SiGoogle className="w-4 h-4 mr-2" />
          {busy ? "Redirecting..." : "Continue with Google"}
        </Button>
      </div>
    </div>
  );
}
