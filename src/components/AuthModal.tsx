import React, { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/services/apiClient';

export const AuthModal: React.FC = () => {
  const { authModalOpen, setAuthModalOpen, login, signup } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!authModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await signup(username, email, password);
      }
      setPassword('');
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Authentication failed');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => setAuthModalOpen(false)}
    >
      <div
        className="w-full max-w-md bg-light-surface-card dark:bg-dark-surface-card border border-light-outline dark:border-dark-outline rounded-xl p-6 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-title text-headline-md">
              {mode === 'login' ? 'Sign In to Krikbuzz Live' : 'Create Fan Account'}
            </h2>
            <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Connects to Spring Boot JWT Auth (`/api/auth/{mode}`)
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAuthModalOpen(false)}
            className="w-8 h-8 rounded flex items-center justify-center hover:bg-light-surface-elevated dark:hover:bg-dark-surface-elevated"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <div className="inline-flex w-full rounded-lg p-1 bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`flex-1 py-1.5 rounded font-label text-label-sm ${
              mode === 'login' ? 'bg-light-primary text-white' : ''
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError(null);
            }}
            className={`flex-1 py-1.5 rounded font-label text-label-sm ${
              mode === 'signup' ? 'bg-light-primary text-white' : ''
            }`}
          >
            Sign Up
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-light-live-container dark:bg-dark-live-container text-light-on-live-container dark:text-dark-on-live-container text-body-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'signup' && (
            <div>
              <label className="block font-label text-label-sm mb-1">Username</label>
              <input
                type="text"
                required
                minLength={3}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="cricket_fan"
                className="w-full rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline px-3 py-2 text-body-sm"
              />
            </div>
          )}

          <div>
            <label className="block font-label text-label-sm mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="fan@example.com"
              className="w-full rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline px-3 py-2 text-body-sm"
            />
          </div>

          <div>
            <label className="block font-label text-label-sm mb-1">Password</label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 8 characters"
              className="w-full rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline dark:border-dark-outline px-3 py-2 text-body-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-light-primary dark:bg-dark-primary text-white font-label text-label-lg disabled:opacity-60"
          >
            {submitting ? 'Authenticating...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
};
