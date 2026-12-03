'use client';

import React, { useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import apiClient, { getMediaUrl } from '@/lib/axios';
import { useCustomerAuth } from '@/context/CustomerAuthContext';
import { useWishlist } from '@/context/WishlistContext';
import { useCart } from '@/context/CartContext';
import { ClientDashboardData, ClientOrder } from '@/types';
import {
  LayoutDashboard,
  ShoppingBag,
  User,
  Heart,
  KeyRound,
  LogOut,
  Package,
  Clock,
  CheckCircle2,
  Truck,
  Store as StoreIcon,
  MapPin,
  Phone,
  Mail,
  Loader2,
  AlertCircle,
  ArrowRight,
  Trash2,
  Eye,
  EyeOff,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

type TabKey = 'overview' | 'orders' | 'profile' | 'wishlist' | 'security';

const CITIES = [
  'Marrakech',
  'Casablanca',
  'Rabat',
  'Agadir',
  'Tanger',
  'Fès',
  'Meknès',
  'Autre ville',
];

const STATUS_BADGE: Record<string, { label: string; classes: string }> = {
  PENDING: { label: 'En attente', classes: 'bg-amber-50 text-amber-800 border-amber-200' },
  PROCESSING: { label: 'En préparation', classes: 'bg-blue-50 text-blue-800 border-blue-200' },
  COMPLETED: { label: 'Confirmée', classes: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  DELIVERED: { label: 'Livrée', classes: 'bg-emerald-100 text-emerald-900 border-emerald-300' },
  CANCELLED: { label: 'Annulée', classes: 'bg-rose-50 text-rose-700 border-rose-200' },
};

const OAUTH_LABEL: Record<string, string> = {
  google: 'Gmail (Google)',
  facebook: 'Facebook',
  apple: 'iCloud (Apple)',
};

function ClientAccountContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    customer,
    isAuthenticated,
    isHydrated,
    logout,
    updateLocalCustomer,
    completeOAuthExchange,
  } = useCustomerAuth();
  const { wishlist: wishlistItems, removeFromWishlist } = useWishlist();
  const { addItem, openDrawer } = useCart();

  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [dashboard, setDashboard] = useState<ClientDashboardData | null>(null);
  const [loadingDash, setLoadingDash] = useState(true);
  const [exchangingOAuth, setExchangingOAuth] = useState(false);

  // Profile form state
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileCity, setProfileCity] = useState('Marrakech');
  const [profileAddress, setProfileAddress] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{ type: string; message: string }>({
    type: '',
    message: '',
  });

  // Password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{ type: string; message: string }>({
    type: '',
    message: '',
  });

  // 1. Complete OAuth callback exchange if ?oauth_exchange=... is present
  useEffect(() => {
    const code = searchParams.get('oauth_exchange');
    if (!code) return;

    setExchangingOAuth(true);
    completeOAuthExchange(code)
      .then(() => {
        router.replace('/account');
      })
      .catch((err) => {
        router.replace(`/login?oauth_error=${encodeURIComponent(err?.message || 'Session OAuth invalide')}`);
      })
      .finally(() => {
        setExchangingOAuth(false);
      });
  }, [searchParams, completeOAuthExchange, router]);

  // 2. Redirect to /login if not authenticated after hydration
  useEffect(() => {
    const hasExchange = Boolean(searchParams.get('oauth_exchange'));
    if (isHydrated && !exchangingOAuth && !hasExchange && !isAuthenticated) {
      router.replace('/login');
    }
  }, [isHydrated, exchangingOAuth, isAuthenticated, router, searchParams]);

  // 3. Load dashboard data when authenticated
  useEffect(() => {
    if (!isAuthenticated) return;

    let mounted = true;
    setLoadingDash(true);
    apiClient
      .get('/shop/account/dashboard')
      .then((res) => {
        if (!mounted) return;
        const data: ClientDashboardData = res.data?.data;
        if (data) {
          setDashboard(data);
          updateLocalCustomer(data.user);
          setProfileName(data.user.name || '');
          setProfilePhone(data.user.phone || '');
          setProfileCity(data.user.city || 'Marrakech');
          setProfileAddress(data.user.address || '');
        }
      })
      .catch(() => {
        // handled by auth state
      })
      .finally(() => {
        if (mounted) setLoadingDash(false);
      });

    return () => {
      mounted = false;
    };
  }, [isAuthenticated, updateLocalCustomer]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileFeedback({ type: '', message: '' });
    setProfileSaving(true);

    try {
      const res = await apiClient.put('/shop/account/profile', {
        name: profileName.trim(),
        phone: profilePhone.trim() || null,
        city: profileCity,
        address: profileAddress.trim() || null,
      });
      if (res.data?.data) {
        updateLocalCustomer(res.data.data);
        setDashboard((prev) => (prev ? { ...prev, user: res.data.data } : prev));
      }
      setProfileFeedback({
        type: 'success',
        message: res.data?.message || 'Profil mis à jour avec succès !',
      });
    } catch (err: any) {
      setProfileFeedback({
        type: 'error',
        message: err?.message || 'Erreur lors de la mise à jour du profil.',
      });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback({ type: '', message: '' });

    if (newPassword.length < 6) {
      setPasswordFeedback({
        type: 'error',
        message: 'Le nouveau mot de passe doit contenir au moins 6 caractères.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordFeedback({
        type: 'error',
        message: 'La confirmation du mot de passe ne correspond pas.',
      });
      return;
    }

    setPasswordSaving(true);
    try {
      const payload: Record<string, string> = {
        new_password: newPassword,
        new_password_confirmation: confirmPassword,
      };
      if (customer?.has_local_password !== false) {
        payload.current_password = currentPassword;
      }

      const res = await apiClient.post('/shop/account/change-password', payload);
      if (res.data?.data) {
        updateLocalCustomer(res.data.data);
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordFeedback({
        type: 'success',
        message: res.data?.message || 'Mot de passe modifié avec succès !',
      });
    } catch (err: any) {
      setPasswordFeedback({
        type: 'error',
        message: err?.message || 'Impossible de modifier le mot de passe.',
      });
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.push('/');
  };

  if (!isHydrated || exchangingOAuth || !customer) {
    return (
      <div className="min-h-screen flex flex-col bg-[#f8fafc]">
        <Header activePage="account" />
        <main className="flex-1 flex items-center justify-center p-8">
          <div className="flex items-center gap-3 text-slate-500 text-sm font-bold">
            <Loader2 className="w-5 h-5 animate-spin text-[#14532d]" />
            <span>Chargement de votre espace client...</span>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const orders: ClientOrder[] = dashboard?.orders || [];
  const stats = dashboard?.stats || {
    total_orders: 0,
    pending_orders: 0,
    completed_orders: 0,
    total_spent: 0,
  };

  const initials = (customer.name || 'CL')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .substring(0, 2)
    .toUpperCase();

  const tabs: { key: TabKey; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
    { key: 'overview', label: "Vue d'ensemble", icon: LayoutDashboard },
    { key: 'orders', label: 'Mes Commandes', icon: ShoppingBag, badge: stats.total_orders },
    { key: 'profile', label: 'Mon Profil', icon: User },
    { key: 'wishlist', label: 'Mes Favoris', icon: Heart, badge: wishlistItems.length },
    { key: 'security', label: 'Sécurité', icon: KeyRound },
  ];

  const renderOrderCard = (order: ClientOrder) => {
    const status = STATUS_BADGE[order.status] || {
      label: order.status,
      classes: 'bg-slate-100 text-slate-700 border-slate-200',
    };

    return (
      <div
        key={order.id}
        className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 space-y-4 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono font-black text-sm text-slate-900">
                #{order.reference}
              </span>
              <span
                className={`px-2.5 py-0.5 text-[11px] font-bold rounded-full border ${status.classes}`}
              >
                {status.label}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded-full bg-slate-100 text-slate-600">
                {order.delivery_type === 'PICKUP_STORE' ? (
                  <>
                    <StoreIcon className="w-3 h-3" /> Retrait magasin
                  </>
                ) : (
                  <>
                    <Truck className="w-3 h-3" /> Livraison COD
                  </>
                )}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-medium">
              Passée le{' '}
              {new Date(order.created_at).toLocaleDateString('fr-FR', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </p>
          </div>

          <div className="text-right">
            <span className="text-base font-black text-[#14532d] block">
              {order.total_amount.toFixed(2)} DH
            </span>
            <Link
              href={`/track?order=${encodeURIComponent(order.reference)}`}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:underline"
            >
              Suivre <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

        <div className="space-y-2">
          {order.items.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-slate-50 border border-slate-100 p-1 flex items-center justify-center shrink-0">
                  {item.image ? (
                    <img
                      src={getMediaUrl(item.image)}
                      alt={item.title}
                      className="max-h-full max-w-full object-contain"
                    />
                  ) : (
                    <Package className="w-4 h-4 text-slate-300" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-slate-800 truncate">{item.title}</p>
                  <p className="text-[11px] text-slate-400">
                    Qté : {item.quantity} × {item.unit_price.toFixed(2)} DH
                  </p>
                </div>
              </div>
              <span className="font-extrabold text-slate-900 shrink-0">
                {item.total.toFixed(2)} DH
              </span>
            </div>
          ))}
        </div>

        {(order.store?.name || order.city) && (
          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-4 text-[11px] text-slate-500">
            {order.store?.name && (
              <span className="inline-flex items-center gap-1">
                <StoreIcon className="w-3.5 h-3.5 text-emerald-700" />
                {order.store.name}
              </span>
            )}
            {order.city && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                {order.city}
                {order.address ? ` — ${order.address}` : ''}
              </span>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f8fafc]">
      <Header activePage="account" />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        {/* Top Welcome Banner */}
        <div className="bg-gradient-to-r from-[#14532d] to-emerald-700 rounded-3xl p-5 sm:p-7 text-white shadow-lg mb-6 sm:mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center text-xl font-black shrink-0 overflow-hidden">
              {(customer.avatar || customer.avatar_url) ? (
                <img
                  src={customer.avatar || customer.avatar_url || ''}
                  alt={customer.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                initials
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-black tracking-tight truncate">
                  Bonjour, {customer.name}
                </h1>
                <span className="px-2.5 py-0.5 text-[10px] font-black uppercase rounded-full bg-white/20 border border-white/25">
                  Client
                </span>
              </div>
              <p className="text-xs sm:text-sm text-emerald-100 truncate mt-0.5">
                {customer.email}
                {(customer.provider_name || customer.oauth_provider) && (
                  <span className="ml-2 text-emerald-200">
                    • Connecté via{' '}
                    {OAUTH_LABEL[(customer.provider_name || customer.oauth_provider) as string] ||
                      customer.provider_name ||
                      customer.oauth_provider}
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/products"
              className="px-4 py-2.5 rounded-xl bg-white text-[#14532d] hover:bg-emerald-50 text-xs font-extrabold transition shadow-xs"
            >
              Voir la Boutique
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-bold transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Déconnexion</span>
            </button>
          </div>
        </div>

        {/* Mobile Horizontal Tab Selector */}
        <div className="flex lg:hidden items-center gap-2 overflow-x-auto pb-3 mb-4">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-[#14532d] text-white shadow-sm'
                    : 'bg-white text-slate-700 border border-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {tab.badge !== undefined && tab.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                      active ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-800'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Main Grid: Desktop Sidebar + Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Desktop Sidebar */}
          <aside className="hidden lg:block lg:col-span-3 bg-white rounded-3xl border border-slate-200/80 p-4 shadow-xs space-y-1.5 sticky top-24">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl text-xs font-bold transition cursor-pointer ${
                    active
                      ? 'bg-emerald-50 text-[#14532d] font-extrabold border border-emerald-200/70'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4" />
                    <span>{tab.label}</span>
                  </div>
                  {tab.badge !== undefined && tab.badge > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-[#14532d] text-white">
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}

            <div className="pt-3 mt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2.5 px-4 py-3 rounded-2xl text-xs font-bold text-rose-600 hover:bg-rose-50 transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Se déconnecter</span>
              </button>
            </div>
          </aside>

          {/* Content Panel */}
          <section className="lg:col-span-9 space-y-6">
            {/* TAB 1: OVERVIEW */}
            {activeTab === 'overview' && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                  <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
                    <div className="flex items-center justify-between text-slate-400 mb-2">
                      <span className="text-[11px] font-bold uppercase">Commandes</span>
                      <ShoppingBag className="w-4 h-4 text-emerald-700" />
                    </div>
                    <p className="text-2xl font-black text-slate-900">{stats.total_orders}</p>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
                    <div className="flex items-center justify-between text-slate-400 mb-2">
                      <span className="text-[11px] font-bold uppercase">En cours</span>
                      <Clock className="w-4 h-4 text-amber-600" />
                    </div>
                    <p className="text-2xl font-black text-slate-900">{stats.pending_orders}</p>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
                    <div className="flex items-center justify-between text-slate-400 mb-2">
                      <span className="text-[11px] font-bold uppercase">Total dépensé</span>
                      <Sparkles className="w-4 h-4 text-emerald-700" />
                    </div>
                    <p className="text-xl sm:text-2xl font-black text-[#14532d]">
                      {stats.total_spent.toFixed(0)} <span className="text-xs font-bold">DH</span>
                    </p>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
                    <div className="flex items-center justify-between text-slate-400 mb-2">
                      <span className="text-[11px] font-bold uppercase">Favoris</span>
                      <Heart className="w-4 h-4 text-rose-500" />
                    </div>
                    <p className="text-2xl font-black text-slate-900">{wishlistItems.length}</p>
                  </div>
                </div>

                {/* Recent Orders Preview */}
                <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-black text-slate-900">
                      Dernières commandes
                    </h2>
                    {orders.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('orders')}
                        className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
                      >
                        Tout voir ({orders.length})
                      </button>
                    )}
                  </div>

                  {loadingDash ? (
                    <div className="py-10 flex items-center justify-center text-slate-400 text-xs font-bold gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" /> Chargement...
                    </div>
                  ) : orders.length === 0 ? (
                    <div className="py-10 text-center space-y-3">
                      <Package className="w-10 h-10 mx-auto text-slate-300" />
                      <p className="text-sm font-bold text-slate-700">
                        Vous n&apos;avez pas encore passé de commande.
                      </p>
                      <Link
                        href="/products"
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#14532d] text-white text-xs font-bold hover:bg-[#0f3e21] transition"
                      >
                        Découvrir nos produits <ArrowRight className="w-4 h-4" />
                      </Link>
                    </div>
                  ) : (
                    <div className="space-y-3">{orders.slice(0, 3).map(renderOrderCard)}</div>
                  )}
                </div>
              </>
            )}

            {/* TAB 2: ALL ORDERS */}
            {activeTab === 'orders' && (
              <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-black text-slate-900">
                    Historique de mes commandes
                  </h2>
                  <Link
                    href="/track"
                    className="text-xs font-bold text-emerald-700 hover:underline"
                  >
                    Suivre par numéro
                  </Link>
                </div>

                {loadingDash ? (
                  <div className="py-10 flex items-center justify-center text-slate-400 text-xs font-bold gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" /> Chargement...
                  </div>
                ) : orders.length === 0 ? (
                  <div className="py-12 text-center space-y-3">
                    <ShoppingBag className="w-10 h-10 mx-auto text-slate-300" />
                    <p className="text-sm font-bold text-slate-700">Aucune commande enregistrée.</p>
                    <Link
                      href="/products"
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#14532d] text-white text-xs font-bold"
                    >
                      Commencer mes achats
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-4">{orders.map(renderOrderCard)}</div>
                )}
              </div>
            )}

            {/* TAB 3: PROFILE */}
            {activeTab === 'profile' && (
              <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-5">
                <div>
                  <h2 className="text-lg font-black text-slate-900">Mon Profil & Livraison</h2>
                  <p className="text-xs text-slate-500">
                    Ces informations pré-remplissent automatiquement votre formulaire de commande.
                  </p>
                </div>

                {profileFeedback.message && (
                  <div
                    className={`p-3.5 rounded-xl text-xs font-bold flex items-center gap-2 border ${
                      profileFeedback.type === 'success'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-rose-50 border-rose-200 text-rose-700'
                    }`}
                  >
                    {profileFeedback.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{profileFeedback.message}</span>
                  </div>
                )}

                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Nom complet
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          value={profileName}
                          onChange={(e) => setProfileName(e.target.value)}
                          className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:border-emerald-700 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Email
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          disabled
                          value={customer.email}
                          className="w-full pl-10 pr-4 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-sm text-slate-500 cursor-not-allowed"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Téléphone
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="tel"
                          value={profilePhone}
                          onChange={(e) => setProfilePhone(e.target.value)}
                          placeholder="06 00 00 00 00"
                          className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:border-emerald-700 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Ville
                      </label>
                      <div className="relative">
                        <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <select
                          value={profileCity}
                          onChange={(e) => setProfileCity(e.target.value)}
                          className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:border-emerald-700 focus:outline-none"
                        >
                          {CITIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Adresse complète de livraison
                    </label>
                    <textarea
                      rows={3}
                      value={profileAddress}
                      onChange={(e) => setProfileAddress(e.target.value)}
                      placeholder="Quartier, rue, immeuble, appartement..."
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:border-emerald-700 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={profileSaving}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#14532d] hover:bg-[#0f3e21] text-white text-xs font-bold shadow-sm transition cursor-pointer disabled:opacity-50"
                  >
                    {profileSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>Enregistrer les modifications</span>
                  </button>
                </form>
              </div>
            )}

            {/* TAB 4: WISHLIST */}
            {activeTab === 'wishlist' && (
              <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4">
                <h2 className="text-lg font-black text-slate-900">Mes Produits Favoris</h2>

                {wishlistItems.length === 0 ? (
                  <div className="py-12 text-center space-y-3">
                    <Heart className="w-10 h-10 mx-auto text-slate-300" />
                    <p className="text-sm font-bold text-slate-700">
                      Votre liste de favoris est vide.
                    </p>
                    <Link
                      href="/products"
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#14532d] text-white text-xs font-bold"
                    >
                      Explorer la boutique
                    </Link>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {wishlistItems.map((product) => (
                      <div
                        key={product.id}
                        className="flex items-center gap-3 p-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/60"
                      >
                        <div className="w-16 h-16 rounded-xl bg-white border border-slate-100 p-1.5 flex items-center justify-center shrink-0">
                          {product.image ? (
                            <img
                              src={getMediaUrl(product.image)}
                              alt={product.title}
                              className="max-h-full max-w-full object-contain"
                            />
                          ) : (
                            <Package className="w-6 h-6 text-slate-300" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <Link
                            href={`/products/${product.id}`}
                            className="text-xs font-extrabold text-slate-900 hover:text-[#14532d] line-clamp-1"
                          >
                            {product.title}
                          </Link>
                          <p className="text-xs font-black text-[#14532d] mt-0.5">
                            {parseFloat(String(product.price_sell)).toFixed(2)} DH
                          </p>
                          <div className="flex items-center gap-2 mt-2">
                            <button
                              type="button"
                              onClick={() => {
                                addItem(product, 1);
                                openDrawer();
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#14532d] text-white text-[11px] font-bold hover:bg-[#0f3e21] cursor-pointer"
                            >
                              Ajouter au panier
                            </button>
                            <button
                              type="button"
                              onClick={() => removeFromWishlist(product.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Retirer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 5: SECURITY & PASSWORD */}
            {activeTab === 'security' && (
              <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-5">
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <div>
                    <h2 className="text-lg font-black text-slate-900">
                      Sécurité & Mot de passe
                    </h2>
                    <p className="text-xs text-slate-500">
                      {customer.has_local_password === false
                        ? 'Votre compte a été créé via connexion sociale. Vous pouvez définir un mot de passe local ci-dessous.'
                        : 'Modifiez votre mot de passe de connexion client.'}
                    </p>
                  </div>
                  {customer.oauth_provider && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                      <ShieldCheck className="w-4 h-4" />
                      Lié à {OAUTH_LABEL[customer.oauth_provider] || customer.oauth_provider}
                    </span>
                  )}
                </div>

                {passwordFeedback.message && (
                  <div
                    className={`p-3.5 rounded-xl text-xs font-bold flex items-center gap-2 border ${
                      passwordFeedback.type === 'success'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-rose-50 border-rose-200 text-rose-700'
                    }`}
                  >
                    {passwordFeedback.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{passwordFeedback.message}</span>
                  </div>
                )}

                <form onSubmit={handleChangePassword} className="space-y-4 max-w-md">
                  {customer.has_local_password !== false && (
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Mot de passe actuel
                      </label>
                      <div className="relative">
                        <input
                          type={showPasswords ? 'text' : 'password'}
                          required
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:border-emerald-700 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPasswords((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                          tabIndex={-1}
                        >
                          {showPasswords ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Nouveau mot de passe
                    </label>
                    <input
                      type={showPasswords ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 6 caractères"
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:border-emerald-700 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Confirmer le nouveau mot de passe
                    </label>
                    <input
                      type={showPasswords ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Répéter le nouveau mot de passe"
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:border-emerald-700 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={passwordSaving}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#14532d] hover:bg-[#0f3e21] text-white text-xs font-bold shadow-sm transition cursor-pointer disabled:opacity-50"
                  >
                    {passwordSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>Mettre à jour le mot de passe</span>
                  </button>
                </form>
              </div>
            )}
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default function ClientAccountPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#f8fafc]" />}>
      <ClientAccountContent />
    </Suspense>
  );
}
