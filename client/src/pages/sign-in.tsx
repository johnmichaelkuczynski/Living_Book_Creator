import { BookOpen } from "lucide-react";
import { SiGoogle } from "react-icons/si";

// One button, plain link: click 1 goes straight to /api/auth/google which
// 302s to Google's account chooser (click 2), then the user is in the app.
export default function SignInPage() {
  const href = "/api/auth/google";

  // Google blocks its sign-in page inside iframes (the Replit preview).
  // In that case break out to the top window; on the real site this is a
  // normal same-tab navigation.
  const onClick = (e: React.MouseEvent) => {
    if (window.self !== window.top) {
      e.preventDefault();
      try {
        window.top!.location.href = href;
      } catch {
        window.open(href, "_blank");
      }
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-b from-indigo-50 to-white px-4">
      <div className="flex items-center gap-2 mb-8">
        <BookOpen className="w-8 h-8 text-indigo-600" />
        <h1 className="text-2xl font-bold text-gray-900">Living Book Creator</h1>
      </div>
      <div className="w-full max-w-sm rounded-2xl bg-white shadow-xl border border-gray-100 p-8">
        <h2 className="text-lg font-semibold text-gray-900 mb-2">Sign in</h2>
        <p className="text-sm text-gray-600 mb-6">Use your Google account to continue.</p>
        <a
          href={href}
          onClick={onClick}
          className="flex w-full items-center justify-center gap-3 rounded-lg bg-[#1a90f0] hover:bg-[#1683db] text-white font-medium py-2.5 px-4 transition-colors"
          data-testid="button-google-signin"
        >
          <SiGoogle className="w-4 h-4" />
          Sign in with Google
        </a>
      </div>
    </div>
  );
}
