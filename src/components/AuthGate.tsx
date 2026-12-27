import { Moon, ShieldCheck, Sun } from 'lucide-react';

interface AuthGateProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice: string | null;
  darkMode: boolean;
  onToggleTheme: () => void;
}

export function AuthGate({
  onSignIn,
  isSigningIn,
  notice,
  darkMode,
  onToggleTheme,
}: AuthGateProps) {
  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100">
      <div className="flex items-center justify-between px-6 sm:px-8 h-16 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1520]">
        <div className="flex items-center gap-2.5">
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="text-blue-700 dark:text-blue-400 shrink-0"
          >
            <path
              d="M12 3L20 7.5V16.5L12 21L4 16.5V7.5L12 3Z"
              stroke="currentColor"
              strokeWidth="1.75"
            />
            <circle cx="12" cy="12" r="2.75" fill="currentColor" />
            <path
              d="M12 3V9.25M20 7.5L14.4 10.6M4 16.5L9.6 13.4"
              stroke="currentColor"
              strokeWidth="1.4"
            />
          </svg>
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
            ARTEX
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          <span>{darkMode ? 'Light' : 'Dark'}</span>
        </button>
      </div>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-8 space-y-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400">
              <ShieldCheck className="h-4 w-4" />
              Operator Authentication
            </div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              Sign in to ARTEX
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Connect your Google Account to monitor autonomous agent runs, review dual-graph evidence, and approve or modify guarded tool commands.
            </p>
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs text-slate-500 dark:text-slate-400">
            <div className="font-medium text-slate-700 dark:text-slate-300">
              Information requested with your permission
            </div>
            <ul className="space-y-1.5">
              <li>Email address to attribute approval and policy decisions</li>
              <li>Basic profile name and photo displayed in the console sidebar</li>
            </ul>
          </div>

          {notice && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-md border border-amber-200 dark:border-amber-900/70 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-800 dark:text-amber-300"
            >
              {notice}
            </div>
          )}

          <button
            type="button"
            onClick={onSignIn}
            disabled={isSigningIn}
            className="w-full h-11 px-4 rounded-md border border-[#747775] dark:border-slate-600 bg-white dark:bg-[#131314] hover:bg-slate-50 dark:hover:bg-[#1E1F22] disabled:opacity-60 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-3 text-sm font-medium text-[#1F1F1F] dark:text-[#E3E3E3] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 48 48"
              aria-hidden="true"
              className="shrink-0"
            >
              <path
                fill="#EA4335"
                d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
              />
              <path
                fill="#4285F4"
                d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
              />
              <path
                fill="#FBBC05"
                d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
              />
              <path
                fill="#34A853"
                d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
              />
            </svg>
            <span>{isSigningIn ? 'Signing in...' : 'Sign in with Google'}</span>
          </button>

          <p className="text-[11px] text-center text-slate-500 dark:text-slate-400">
            Session tokens remain in browser memory and clear automatically when you sign out or reload.
          </p>
        </div>
      </main>
    </div>
  );
}
