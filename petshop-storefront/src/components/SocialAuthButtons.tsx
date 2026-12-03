'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import apiClient, { BACKEND_BASE_URL } from '@/lib/axios';
import { useCustomerAuth } from '@/context/CustomerAuthContext';
import { OAuthProviderKey } from '@/types';
import { X, Loader2, AlertCircle, ShieldCheck } from 'lucide-react';

interface ProviderEntry {
  configured: boolean;
  redirect_url?: string;
}

interface ProviderStatus {
  google?: ProviderEntry;
  facebook?: ProviderEntry;
  apple?: ProviderEntry;
}

interface SocialAuthButtonsProps {
  mode?: 'login' | 'register';
  onError?: (msg: string) => void;
}

const PROVIDER_META: Record<
  OAuthProviderKey,
  { label: string; placeholderEmail: string; badge: string }
> = {
  google: {
    label: 'Gmail',
    placeholderEmail: 'votre.nom@gmail.com',
    badge: 'Google / Gmail',
  },
  facebook: {
    label: 'Facebook',
    placeholderEmail: 'votre.nom@facebook.com',
    badge: 'Facebook',
  },
  apple: {
    label: 'iCloud',
    placeholderEmail: 'votre.nom@icloud.com',
    badge: 'Apple / iCloud',
  },
};

export default function SocialAuthButtons({
  mode = 'login',
  onError,
}: SocialAuthButtonsProps) {
  const router = useRouter();
  const { oauthDemoLogin } = useCustomerAuth();

  const [providers, setProviders] = useState<ProviderStatus>({});
  const [providersLoaded, setProvidersLoaded] = useState(false);
  const [demoAllowed, setDemoAllowed] = useState(false);
  const [demoModalProvider, setDemoModalProvider] = useState<OAuthProviderKey | null>(null);
  const [demoName, setDemoName] = useState('');
  const [demoEmail, setDemoEmail] = useState('');
  const [demoError, setDemoError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiClient
      .get('/shop/auth/oauth/providers')
      .then((res) => {
        if (res.data?.data) {
          setProviders(res.data.data.providers || {});
          setDemoAllowed(Boolean(res.data.data.demo_mode_allowed));
        }
      })
      .catch(() => {
        // fallback gracefully
      })
      .finally(() => {
        setProvidersLoaded(true);
      });
  }, []);

  const handleProviderClick = (provider: OAuthProviderKey) => {
    const providerInfo = providers[provider];
    const isConfigured = Boolean(providerInfo?.configured);

    if (isConfigured) {
      const targetRedirect =
        providerInfo?.redirect_url || `${BACKEND_BASE_URL}/auth/${provider}/redirect`;
      window.location.href = targetRedirect;
      return;
    }

    if (providersLoaded && demoAllowed) {
      setDemoError('');
      setDemoName('');
      setDemoEmail('');
      setDemoModalProvider(provider);
      return;
    }

    if (!providersLoaded) {
      window.location.href = `${BACKEND_BASE_URL}/auth/${provider}/redirect`;
      return;
    }

    onError?.(
      `La connexion via ${PROVIDER_META[provider].label} n'est pas encore activée (clés OAuth manquantes dans .env).`
    );
  };

  const handleDemoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!demoModalProvider) return;
    setDemoError('');
    setSubmitting(true);

    try {
      await oauthDemoLogin(demoModalProvider, demoName.trim(), demoEmail.trim());
      setDemoModalProvider(null);
      router.push('/account');
    } catch (err: any) {
      setDemoError(err?.message || 'Erreur lors de la connexion sociale.');
    } finally {
      setSubmitting(false);
    }
  };

  const verb = mode === 'register' ? "S'inscrire avec" : 'Continuer avec';

  return (
    <>
      <div className="space-y-2.5">
        {/* Gmail / Google */}
        <button
          type="button"
          onClick={() => handleProviderClick('google')}
          className="w-full flex items-center justify-center gap-3 py-3 px-4 bg-white hover:bg-slate-50 active:scale-[0.99] text-slate-800 border border-slate-200 rounded-xl text-xs font-bold shadow-xs transition cursor-pointer"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            />
            <path
              fill="#4285F4"
              d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.7 2.87c2.16-1.99 3.72-4.93 3.72-8.69z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.7-2.87c-.98.66-2.23 1.06-3.58 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
          </svg>
          <span>{verb} Gmail</span>
        </button>

        {/* Facebook */}
        <button
          type="button"
          onClick={() => handleProviderClick('facebook')}
          className="w-full flex items-center justify-center gap-3 py-3 px-4 bg-[#1877F2] hover:bg-[#166FE5] active:scale-[0.99] text-white rounded-xl text-xs font-bold shadow-xs transition cursor-pointer"
        >
          <svg className="w-4 h-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.235 2.686.235v2.97h-1.513c-1.491 0-1.956.93-1.956 1.886v2.269h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z" />
          </svg>
          <span>{verb} Facebook</span>
        </button>

        {/* iCloud / Apple */}
        <button
          type="button"
          onClick={() => handleProviderClick('apple')}
          className="w-full flex items-center justify-center gap-3 py-3 px-4 bg-slate-950 hover:bg-slate-900 active:scale-[0.99] text-white rounded-xl text-xs font-bold shadow-xs transition cursor-pointer"
        >
          <svg className="w-4 h-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
          </svg>
          <span>{verb} iCloud (Apple)</span>
        </button>
      </div>

      {/* Local Development OAuth Sandbox Modal (shown only when APP_ENV=local and keys are empty) */}
      {demoModalProvider && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submitting) setDemoModalProvider(null);
          }}
        >
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-black text-slate-900">
                  Connexion {PROVIDER_META[demoModalProvider].badge}
                </h3>
                <p className="text-[11px] text-amber-700 font-semibold">
                  Mode démo local (clés OAuth non renseignées dans .env)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDemoModalProvider(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleDemoSubmit} className="p-6 space-y-4">
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100 text-[11px] text-emerald-900 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>
                  En production, configurez les clés OAuth dans le fichier <code>.env</code> pour la
                  redirection officielle. En local, simulez votre compte{' '}
                  <strong>{PROVIDER_META[demoModalProvider].label}</strong> ci-dessous.
                </span>
              </div>

              {demoError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{demoError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Nom complet</label>
                <input
                  type="text"
                  required
                  value={demoName}
                  onChange={(e) => setDemoName(e.target.value)}
                  placeholder="Ex: Karim Alami"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Email {PROVIDER_META[demoModalProvider].label}
                </label>
                <input
                  type="email"
                  required
                  value={demoEmail}
                  onChange={(e) => setDemoEmail(e.target.value)}
                  placeholder={PROVIDER_META[demoModalProvider].placeholderEmail}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDemoModalProvider(null)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#14532d] hover:bg-[#0f3e21] transition cursor-pointer disabled:opacity-50"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Continuer</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
