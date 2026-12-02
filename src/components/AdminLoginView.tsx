import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { motion } from 'motion/react';

interface AdminLoginViewProps {
  onPasswordLogin: (password: string) => Promise<void>;
  onGoStorefront: () => void;
}

export const AdminLoginView: React.FC<AdminLoginViewProps> = ({
  onPasswordLogin,
  onGoStorefront,
}) => {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = password.trim();
    if (!trimmed) {
      setErrorMsg('Please enter the administrator password.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onPasswordLogin(trimmed);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Incorrect administrator password. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-zinc-900 flex flex-col justify-center py-12 px-4 sm:px-6">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
        className="max-w-md w-full mx-auto space-y-6"
      >
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onGoStorefront}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-[#0F5C58] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Storefront</span>
          </button>
          <span className="font-mono text-xs text-zinc-400">/admin</span>
        </div>

        <div className="bg-white border border-zinc-200 rounded-2xl overflow-hidden shadow-xs">
          <div className="h-1 w-full bg-gradient-to-r from-[#0F5C58] via-[#D94A32] to-[#F89F8D]" />

          <div className="p-6 sm:p-8 space-y-6">
            <div className="space-y-2 border-b border-zinc-100 pb-5">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F5C58]">
                <Lock className="w-4 h-4" />
                <span>Password-Protected Portal</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900">
                DreamMart Admin Login
              </h1>
              <p className="text-sm text-zinc-600 leading-relaxed">
                Enter the administrator password to add, edit, or delete products and manage store delivery settings.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-password-input"
                  className="block text-xs font-semibold text-zinc-700 mb-1.5"
                >
                  Administrator Password
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="admin-password-input"
                    type={showPassword ? 'text' : 'password'}
                    autoFocus
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="Enter admin password"
                    className="w-full pl-10 pr-10 py-3 bg-[#FAF8F5] border border-zinc-200 rounded-xl text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#0F5C58] focus:bg-white transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-xs text-red-800 flex items-start gap-2.5"
                >
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <motion.button
                type="submit"
                whileTap={{ scale: 0.98 }}
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 bg-[#0F5C58] hover:bg-[#0B4643] text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer disabled:opacity-60 shadow-xs"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {submitting ? 'Verifying Password...' : 'Unlock Admin Dashboard'}
                </span>
              </motion.button>
            </form>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
