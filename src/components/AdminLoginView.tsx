import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { motion } from 'motion/react';
import { ADMIN_EMAIL, DEFAULT_STORE_LOGO_URL } from '../types/ecommerce';

interface AdminLoginViewProps {
  onPasswordLogin: (password: string) => Promise<void>;
  onGoogleOwnerLogin: () => Promise<void>;
  onChangePasswordWithCurrent: (
    currentPassword: string,
    newPassword: string
  ) => Promise<void>;
  onResetPasswordWithGoogle: (newPassword: string) => Promise<void>;
  onGoStorefront: () => void;
}

type ResetMode = 'none' | 'current' | 'google';

export const AdminLoginView: React.FC<AdminLoginViewProps> = ({
  onPasswordLogin,
  onGoogleOwnerLogin,
  onChangePasswordWithCurrent,
  onResetPasswordWithGoogle,
  onGoStorefront,
}) => {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Change / Reset Password Drawer State
  const [resetMode, setResetMode] = useState<ResetMode>('none');
  const [currentPasswordInput, setCurrentPasswordInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [showNewPass, setShowNewPass] = useState(false);
  const [resetSubmitting, setResetSubmitting] = useState(false);
  const [resetFeedback, setResetFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = password.replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '').trim();
    if (!cleaned) {
      setErrorMsg('Please enter the administrator password.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onPasswordLogin(cleaned);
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

  const handleGoogleUnlock = async () => {
    setGoogleLoading(true);
    setErrorMsg(null);
    try {
      await onGoogleOwnerLogin();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : `Could not verify Google account. Sign in with ${ADMIN_EMAIL}.`
      );
    } finally {
      setGoogleLoading(false);
    }
  };

  const handlePasswordChangeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetFeedback(null);

    const cleanNew = newPasswordInput
      .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '')
      .trim();
    const cleanConfirm = confirmPasswordInput
      .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '')
      .trim();

    if (cleanNew.length < 6) {
      setResetFeedback({
        type: 'error',
        text: 'New password must be at least 6 characters long.',
      });
      return;
    }
    if (cleanNew !== cleanConfirm) {
      setResetFeedback({
        type: 'error',
        text: 'New password and confirmation do not match.',
      });
      return;
    }

    setResetSubmitting(true);
    try {
      if (resetMode === 'current') {
        if (!currentPasswordInput.trim()) {
          setResetFeedback({
            type: 'error',
            text: 'Please enter your current password.',
          });
          setResetSubmitting(false);
          return;
        }
        await onChangePasswordWithCurrent(currentPasswordInput, cleanNew);
      } else if (resetMode === 'google') {
        await onResetPasswordWithGoogle(cleanNew);
      }
    } catch (err) {
      setResetFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Could not update the administrator password.',
      });
    } finally {
      setResetSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-zinc-900 flex flex-col justify-center py-10 px-4 sm:px-6">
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
            <div className="space-y-3 border-b border-zinc-100 pb-5">
              <div className="flex items-center gap-3.5">
                <motion.div
                  initial={{ scale: 0.85, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                  whileHover={{ rotate: [0, -5, 5, 0], scale: 1.05 }}
                  className="w-12 h-12 rounded-full overflow-hidden border border-[#0F5C58]/20 shadow-xs shrink-0 bg-[#E6F4F3] flex items-center justify-center"
                >
                  <img
                    src={DEFAULT_STORE_LOGO_URL}
                    alt="DreamMart"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover scale-[1.36]"
                  />
                </motion.div>
                <div className="space-y-0.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F5C58]">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Password-Protected Portal</span>
                  </div>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900">
                    DreamMart Admin Login
                  </h1>
                </div>
              </div>
              <p className="text-sm text-zinc-600 leading-relaxed">
                Enter your administrator password or sign in with your verified store owner Google account to manage products and settings.
              </p>
            </div>

            {resetMode === 'none' ? (
              <div className="space-y-5">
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
                    disabled={submitting || googleLoading}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 bg-[#0F5C58] hover:bg-[#0B4643] text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer disabled:opacity-60 shadow-xs"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>
                      {submitting ? 'Verifying Password...' : 'Unlock Admin Dashboard'}
                    </span>
                  </motion.button>
                </form>

                {/* Divider & Instant Owner Google Sign-In */}
                <div className="space-y-3 pt-1">
                  <div className="flex items-center gap-3 text-[11px] text-zinc-400">
                    <span className="h-px flex-1 bg-zinc-200" />
                    <span>or unlock anytime as owner</span>
                    <span className="h-px flex-1 bg-zinc-200" />
                  </div>

                  <button
                    type="button"
                    disabled={googleLoading || submitting}
                    onClick={handleGoogleUnlock}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 bg-[#FAF8F5] hover:bg-zinc-100 border border-zinc-200 text-zinc-800 text-xs font-semibold rounded-xl transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#0F5C58]" />
                    <span>
                      {googleLoading
                        ? 'Verifying Google Account...'
                        : 'Sign in with Owner Google Account'}
                    </span>
                  </button>
                </div>

                {/* Change / Reset Password Trigger Links */}
                <div className="pt-2 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setResetMode('google');
                      setResetFeedback(null);
                      setErrorMsg(null);
                    }}
                    className="inline-flex items-center gap-1.5 text-[#D94A32] hover:underline font-medium cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Forgot / Reset Password via Google</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setResetMode('current');
                      setResetFeedback(null);
                      setErrorMsg(null);
                    }}
                    className="text-zinc-600 hover:text-zinc-900 hover:underline font-medium cursor-pointer"
                  >
                    Change Password
                  </button>
                </div>
              </div>
            ) : (
              /* Inline Change / Reset Admin Password Form */
              <form onSubmit={handlePasswordChangeSubmit} className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-zinc-900">
                    {resetMode === 'google'
                      ? 'Reset Password via Owner Google'
                      : 'Change Admin Password'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setResetMode('none');
                      setResetFeedback(null);
                    }}
                    className="text-xs font-medium text-zinc-500 hover:text-zinc-900 cursor-pointer"
                  >
                    ← Back to Login
                  </button>
                </div>

                <div className="flex items-center gap-1 p-1 bg-[#FAF8F5] border border-zinc-200 rounded-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setResetMode('google');
                      setResetFeedback(null);
                    }}
                    className={`flex-1 py-1.5 px-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      resetMode === 'google'
                        ? 'bg-white text-zinc-900 shadow-2xs'
                        : 'text-zinc-500 hover:text-zinc-800'
                    }`}
                  >
                    Via Google ({ADMIN_EMAIL.split('@')[0]})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setResetMode('current');
                      setResetFeedback(null);
                    }}
                    className={`flex-1 py-1.5 px-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      resetMode === 'current'
                        ? 'bg-white text-zinc-900 shadow-2xs'
                        : 'text-zinc-500 hover:text-zinc-800'
                    }`}
                  >
                    Via Current Password
                  </button>
                </div>

                {resetMode === 'current' ? (
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Current Password *
                    </label>
                    <input
                      type={showNewPass ? 'text' : 'password'}
                      required
                      value={currentPasswordInput}
                      onChange={(e) => setCurrentPasswordInput(e.target.value)}
                      placeholder="Enter current admin password"
                      className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-zinc-200 rounded-xl text-sm focus:outline-none focus:border-[#0F5C58] focus:bg-white"
                    />
                  </div>
                ) : (
                  <p className="text-xs text-zinc-600 bg-[#FAF8F5] border border-zinc-200 rounded-xl p-3 leading-relaxed">
                    You will verify ownership with{' '}
                    <span className="font-mono font-semibold text-zinc-900">
                      {ADMIN_EMAIL}
                    </span>{' '}
                    via Google Sign-In, then your new password saves immediately.
                  </p>
                )}

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    New Admin Password (min 6 chars) *
                  </label>
                  <div className="relative">
                    <input
                      type={showNewPass ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={newPasswordInput}
                      onChange={(e) => setNewPasswordInput(e.target.value)}
                      placeholder="Enter new password"
                      className="w-full pl-3.5 pr-10 py-2.5 bg-[#FAF8F5] border border-zinc-200 rounded-xl text-sm focus:outline-none focus:border-[#0F5C58] focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPass((p) => !p)}
                      aria-label={showNewPass ? 'Hide passwords' : 'Show passwords'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                    >
                      {showNewPass ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Confirm New Password *
                  </label>
                  <input
                    type={showNewPass ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={confirmPasswordInput}
                    onChange={(e) => setConfirmPasswordInput(e.target.value)}
                    placeholder="Re-enter new password"
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-zinc-200 rounded-xl text-sm focus:outline-none focus:border-[#0F5C58] focus:bg-white"
                  />
                </div>

                {resetFeedback && (
                  <div
                    role="alert"
                    className={`rounded-xl px-4 py-3 text-xs flex items-start gap-2.5 border ${
                      resetFeedback.type === 'success'
                        ? 'bg-teal-50 border-teal-200 text-[#0F5C58]'
                        : 'bg-red-50 border-red-200 text-red-800'
                    }`}
                  >
                    {resetFeedback.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    )}
                    <span>{resetFeedback.text}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={resetSubmitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#D94A32] hover:bg-[#C03D27] text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer disabled:opacity-60"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>
                    {resetSubmitting
                      ? 'Saving New Password...'
                      : resetMode === 'google'
                      ? 'Verify Google & Save New Password'
                      : 'Update Password & Unlock'}
                  </span>
                </button>
              </form>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};
