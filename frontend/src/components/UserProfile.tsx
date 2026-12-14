import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Crown,
  History,
  LogIn,
  LogOut,
  User,
  X,
  ChevronRight,
  CheckCircle2,
  CreditCard,
  Landmark,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { ScanHistoryItem } from '../types';

interface Props {
  history: ScanHistoryItem[];
  onClearHistory: () => void;
  onSelectHistoryItem: (item: ScanHistoryItem) => void;
}

export default function UserProfile({ history, onClearHistory, onSelectHistoryItem }: Props) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [user, setUser] = useState<{ name: string; email: string } | null>(null);

  const [showAuth, setShowAuth] = useState(false);
  const [showPremium, setShowPremium] = useState(false);
  const [showPlans, setShowPlans] = useState(false);
  const [showCheckout, setShowCheckout] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<'monthly' | 'quarterly' | 'yearly'>('quarterly');
  const [showHistory, setShowHistory] = useState(false);

  const [isSignUp, setIsSignUp] = useState(false);
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');

  useEffect(() => {
    const savedUser = localStorage.getItem('truth_lens_user');
    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser));
      } catch {
        // Ignore invalid JSON
      }
    }
  }, []);

  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newUser = {
      name: isSignUp ? authName : authEmail.split('@')[0] || 'User',
      email: authEmail,
    };
    setUser(newUser);
    localStorage.setItem('truth_lens_user', JSON.stringify(newUser));
    setShowAuth(false);
    setDropdownOpen(false);
  };

  const handleSignOut = () => {
    setUser(null);
    localStorage.removeItem('truth_lens_user');
    setDropdownOpen(false);
  };

  const handleCheckout = () => {
    setShowPlans(false);
    setShowCheckout(true);
  };

  return (
    <div className="relative">
      <button
        onClick={() => setDropdownOpen(!dropdownOpen)}
        aria-label="Account menu"
        className="relative w-9 h-9 rounded-lg border border-gray-200 dark:border-[#262930] bg-white dark:bg-[#14161A] flex items-center justify-center hover:bg-gray-50 dark:hover:bg-zinc-800 transition-colors"
      >
        <User className="w-4 h-4 text-gray-700 dark:text-zinc-300" />
        {user && (
          <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-600 rounded-full border-2 border-white dark:border-[#0D0E11]" />
        )}
      </button>

      {dropdownOpen && (
        <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-[#14161A] border border-gray-200 dark:border-[#262930] rounded-xl shadow-lg overflow-hidden z-[200]">
          {user && (
            <div className="px-4 py-3 border-b border-gray-200 dark:border-[#262930] bg-gray-50 dark:bg-[#0F1014]">
              <p className="text-sm font-semibold text-gray-900 dark:text-zinc-100 truncate">
                {user.name}
              </p>
              <p className="text-xs font-mono text-gray-500 dark:text-zinc-400 truncate">
                {user.email}
              </p>
            </div>
          )}

          <div className="py-1">
            <button
              onClick={() => {
                setShowHistory(true);
                setDropdownOpen(false);
              }}
              className="w-full px-4 py-2 text-left flex items-center justify-between text-gray-700 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800/70 transition-colors"
            >
              <span className="flex items-center gap-2.5 text-sm">
                <History className="w-4 h-4 text-gray-500 dark:text-zinc-400" />
                Scan History
              </span>
              <span className="text-xs font-mono text-gray-500 dark:text-zinc-400">
                {history.length}
              </span>
            </button>

            <button
              onClick={() => {
                setShowPremium(true);
                setDropdownOpen(false);
              }}
              className="w-full px-4 py-2 text-left flex items-center gap-2.5 text-gray-700 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800/70 transition-colors"
            >
              <Crown className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <span className="text-sm">Enterprise Plans</span>
            </button>

            <div className="h-px w-full bg-gray-200 dark:bg-[#262930] my-1" />

            {user ? (
              <button
                onClick={handleSignOut}
                className="w-full px-4 py-2 text-left flex items-center gap-2.5 text-rose-600 dark:text-rose-400 hover:bg-gray-50 dark:hover:bg-zinc-800/70 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span className="text-sm">Sign Out</span>
              </button>
            ) : (
              <button
                onClick={() => {
                  setShowAuth(true);
                  setDropdownOpen(false);
                }}
                className="w-full px-4 py-2 text-left flex items-center gap-2.5 text-teal-700 dark:text-teal-400 hover:bg-gray-50 dark:hover:bg-zinc-800/70 transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span className="text-sm font-medium">Sign In</span>
              </button>
            )}
          </div>
        </div>
      )}

      {typeof document !== 'undefined' &&
        createPortal(
          <>
            {showAuth && (
              <div className="fixed inset-0 z-[100] flex items-center justify-center px-4 bg-black/50 backdrop-blur-sm overflow-y-auto">
                <div className="bg-white dark:bg-[#14161A] border border-gray-200 dark:border-[#262930] p-6 rounded-xl w-full max-w-sm shadow-xl relative m-auto">
                  <button
                    onClick={() => setShowAuth(false)}
                    className="absolute top-4 right-4 text-gray-400 hover:text-gray-700 dark:hover:text-zinc-200 p-1"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <h3 className="text-lg font-bold text-gray-900 dark:text-zinc-100 mb-4">
                    {isSignUp ? 'Create Account' : 'Sign In'}
                  </h3>
                  <form onSubmit={handleAuthSubmit} className="space-y-3.5">
                    {isSignUp && (
                      <div>
                        <label className="block text-xs font-medium text-gray-600 dark:text-zinc-400 mb-1">
                          Full Name
                        </label>
                        <input
                          required
                          type="text"
                          value={authName}
                          onChange={(e) => setAuthName(e.target.value)}
                          className="w-full bg-gray-50 dark:bg-[#0F1014] border border-gray-300 dark:border-[#2A2D36] rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-400"
                        />
                      </div>
                    )}
                    <div>
                      <label className="block text-xs font-medium text-gray-600 dark:text-zinc-400 mb-1">
                        Email
                      </label>
                      <input
                        required
                        type="email"
                        value={authEmail}
                        onChange={(e) => setAuthEmail(e.target.value)}
                        className="w-full bg-gray-50 dark:bg-[#0F1014] border border-gray-300 dark:border-[#2A2D36] rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-400"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 dark:text-zinc-400 mb-1">
                        Password
                      </label>
                      <input
                        required
                        type="password"
                        value={authPassword}
                        onChange={(e) => setAuthPassword(e.target.value)}
                        className="w-full bg-gray-50 dark:bg-[#0F1014] border border-gray-300 dark:border-[#2A2D36] rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-400"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full bg-gray-900 hover:bg-gray-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 font-medium text-sm py-2.5 rounded-lg transition-colors"
                    >
                      {isSignUp ? 'Create Account' : 'Continue'}
                    </button>
                  </form>
                  <p className="text-center text-xs text-gray-500 dark:text-zinc-400 mt-4">
                    {isSignUp ? 'Already have an account?' : 'Need an account?'}{' '}
                    <button
                      onClick={() => setIsSignUp(!isSignUp)}
                      className="text-teal-700 dark:text-teal-400 font-medium hover:underline"
                    >
                      {isSignUp ? 'Sign In' : 'Register'}
                    </button>
                  </p>
                </div>
              </div>
            )}

            {showHistory && (
              <div className="fixed inset-0 z-[100] flex items-start justify-center px-4 py-10 bg-black/50 backdrop-blur-sm overflow-y-auto">
                <div className="bg-white dark:bg-[#14161A] border border-gray-200 dark:border-[#262930] rounded-xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-xl relative overflow-hidden m-auto">
                  <div className="p-5 border-b border-gray-200 dark:border-[#262930] flex justify-between items-center">
                    <div className="flex items-center gap-2.5">
                      <History className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                      <h3 className="text-base font-bold text-gray-900 dark:text-zinc-100">
                        Scan History
                      </h3>
                    </div>
                    <div className="flex items-center gap-2">
                      {history.length > 0 && (
                        <button
                          onClick={onClearHistory}
                          className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline px-2 py-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Clear all
                        </button>
                      )}
                      <button
                        onClick={() => setShowHistory(false)}
                        className="text-gray-400 hover:text-gray-700 dark:hover:text-zinc-200 p-1"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="p-5 overflow-y-auto flex-1 custom-scrollbar">
                    {history.length === 0 ? (
                      <div className="text-center py-10 text-gray-500 dark:text-zinc-500 text-sm">
                        No scan history found.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {history.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            disabled={!item.result}
                            onClick={() => {
                              if (item.result) {
                                onSelectHistoryItem(item);
                                setShowHistory(false);
                              }
                            }}
                            className="w-full text-left bg-gray-50 hover:bg-gray-100 dark:bg-[#0F1014] dark:hover:bg-zinc-900 border border-gray-200 dark:border-[#22252C] p-3.5 rounded-lg flex flex-wrap gap-3 items-center justify-between transition-colors"
                          >
                            <div className="flex-1 min-w-[200px]">
                              <p className="font-medium text-sm text-gray-900 dark:text-zinc-100 truncate">
                                {item.filename}
                              </p>
                              <p className="text-xs text-gray-500 dark:text-zinc-500 mt-0.5">
                                {new Date(item.date).toLocaleString()} · {item.type.toUpperCase()}
                              </p>
                            </div>
                            <div className="flex items-center gap-3">
                              <span
                                className={`px-2 py-0.5 rounded text-xs font-medium border ${
                                  item.verdict === 'AI'
                                    ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-900/60'
                                    : item.verdict === 'Real'
                                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/60'
                                    : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-900/60'
                                }`}
                              >
                                {item.verdict}
                              </span>
                              <span className="font-mono font-semibold tabular-nums text-sm text-gray-900 dark:text-zinc-100 min-w-[40px] text-right">
                                {item.score}%
                              </span>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {showPremium && !showPlans && (
              <div className="fixed inset-0 z-[100] flex items-center justify-center px-4 bg-black/50 backdrop-blur-sm overflow-y-auto">
                <div className="bg-white dark:bg-[#14161A] border border-gray-200 dark:border-[#262930] p-7 rounded-xl w-full max-w-md shadow-xl relative text-center m-auto">
                  <button
                    onClick={() => setShowPremium(false)}
                    className="absolute top-4 right-4 text-gray-400 hover:text-gray-700 dark:hover:text-zinc-200 p-1"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <div className="w-12 h-12 mx-auto bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 rounded-xl flex items-center justify-center mb-4">
                    <Crown className="w-6 h-6 text-amber-600 dark:text-amber-400" />
                  </div>
                  <h2 className="text-xl font-bold text-gray-900 dark:text-zinc-100 mb-2">
                    TruthLens Enterprise
                  </h2>
                  <p className="text-sm text-gray-600 dark:text-zinc-400 mb-6 leading-relaxed">
                    Batch verification APIs, higher upload limits, and team audit trails for organizations.
                  </p>
                  <button
                    onClick={() => setShowPlans(true)}
                    className="bg-gray-900 hover:bg-gray-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 font-medium text-sm px-6 py-2.5 rounded-lg inline-flex items-center gap-1.5"
                  >
                    View Plans <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {showPlans && (
              <div className="fixed inset-0 z-[100] flex items-start justify-center px-4 py-10 bg-black/50 backdrop-blur-sm overflow-y-auto">
                <div className="bg-white dark:bg-[#14161A] border border-gray-200 dark:border-[#262930] p-6 md:p-8 rounded-xl w-full max-w-3xl shadow-xl relative m-auto">
                  <button
                    onClick={() => {
                      setShowPlans(false);
                      setShowPremium(false);
                    }}
                    className="absolute top-4 right-4 text-gray-400 hover:text-gray-700 dark:hover:text-zinc-200 p-1"
                  >
                    <X className="w-5 h-5" />
                  </button>
                  <div className="mb-6">
                    <h2 className="text-2xl font-bold text-gray-900 dark:text-zinc-100">
                      Verification Plans
                    </h2>
                    <p className="text-sm text-gray-600 dark:text-zinc-400 mt-1">
                      Select a plan tailored to your team&apos;s monthly verification volume.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                    {(['monthly', 'quarterly', 'yearly'] as const).map((plan) => {
                      const price =
                        plan === 'monthly' ? '₹4,999' : plan === 'quarterly' ? '₹12,999' : '₹44,999';
                      const period = plan === 'monthly' ? '/mo' : plan === 'quarterly' ? '/3 mo' : '/yr';
                      const active = selectedPlan === plan;
                      return (
                        <div
                          key={plan}
                          onClick={() => setSelectedPlan(plan)}
                          className={`bg-gray-50 dark:bg-[#0F1014] border rounded-lg p-5 cursor-pointer transition-colors ${
                            active
                              ? 'border-teal-700 dark:border-teal-400'
                              : 'border-gray-200 dark:border-[#22252C] hover:border-gray-300 dark:hover:border-zinc-700'
                          }`}
                        >
                          <div className="flex justify-between items-center mb-2">
                            <span className="capitalize font-semibold text-sm text-gray-900 dark:text-zinc-100">
                              {plan}
                            </span>
                            {active && <CheckCircle2 className="w-4 h-4 text-teal-700 dark:text-teal-400" />}
                          </div>
                          <div className="mb-3">
                            <span className="text-2xl font-bold font-mono text-gray-900 dark:text-zinc-100">
                              {price}
                            </span>
                            <span className="text-xs text-gray-500">{period}</span>
                          </div>
                          <p className="text-xs text-gray-600 dark:text-zinc-400">
                            {plan === 'monthly'
                              ? '500 scans / month · API access'
                              : plan === 'quarterly'
                              ? '2,000 scans / quarter · Priority queue'
                              : 'Unlimited scans · Dedicated support'}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex justify-end">
                    <button
                      onClick={handleCheckout}
                      className="bg-gray-900 hover:bg-gray-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 font-medium text-sm px-6 py-2.5 rounded-lg inline-flex items-center gap-1.5"
                    >
                      Continue <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {showCheckout && (
              <div className="fixed inset-0 z-[100] flex items-center justify-center px-4 bg-black/50 backdrop-blur-sm overflow-y-auto">
                <div className="bg-white dark:bg-[#14161A] border border-gray-200 dark:border-[#262930] rounded-xl w-full max-w-md shadow-xl relative overflow-hidden m-auto">
                  <div className="p-5 border-b border-gray-200 dark:border-[#262930] flex justify-between items-center">
                    <h3 className="text-base font-bold text-gray-900 dark:text-zinc-100">
                      Checkout
                    </h3>
                    <button
                      onClick={() => setShowCheckout(false)}
                      className="text-gray-400 hover:text-gray-700 dark:hover:text-zinc-200 p-1"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="p-5 space-y-2.5">
                    {[
                      { icon: CreditCard, title: 'Credit / Debit Card', sub: 'Visa, MasterCard, RuPay' },
                      { icon: Smartphone, title: 'UPI', sub: 'GPay, PhonePe, Paytm' },
                      { icon: Landmark, title: 'Net Banking', sub: 'HDFC, SBI, ICICI, Axis' },
                    ].map((m, idx) => {
                      const Icon = m.icon;
                      return (
                        <button
                          key={idx}
                          className="w-full flex items-center justify-between p-3 border border-gray-200 dark:border-[#22252C] bg-gray-50 dark:bg-[#0F1014] rounded-lg hover:border-teal-700 dark:hover:border-teal-400 transition-colors"
                        >
                          <div className="flex items-center gap-3">
                            <Icon className="w-4 h-4 text-gray-600 dark:text-zinc-400" />
                            <div className="text-left">
                              <p className="text-sm font-medium text-gray-900 dark:text-zinc-100">
                                {m.title}
                              </p>
                              <p className="text-xs text-gray-500 dark:text-zinc-500">{m.sub}</p>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-gray-400" />
                        </button>
                      );
                    })}
                    <button
                      onClick={() => setShowCheckout(false)}
                      className="w-full mt-3 bg-gray-900 hover:bg-gray-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 font-medium text-sm py-2.5 rounded-lg"
                    >
                      Close
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>,
          document.body
        )}
    </div>
  );
}
