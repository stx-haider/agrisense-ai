import React, { useState } from 'react';
import { Eye, EyeOff, Sprout } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

const USERS_KEY = 'agrisense_users';
const SESSION_KEY = 'agrisense_current_user';

function normalizeIdentifier(identifier) {
	return identifier.trim().toLowerCase().replace(/[\s()-]/g, '');
}

function makeId() {
	return globalThis.crypto?.randomUUID?.() || `user-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function readUsers() {
	try {
		const users = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
		return Array.isArray(users) ? users : [];
	} catch {
		return [];
	}
}

export default function Login({ onLoginSuccess }) {
	const { lang, toggleLanguage, t } = useLanguage();
	const [mode, setMode] = useState('login');
	const [fullName, setFullName] = useState('');
	const [identifier, setIdentifier] = useState('');
	const [password, setPassword] = useState('');
	const [showPassword, setShowPassword] = useState(false);
	const [rememberMe, setRememberMe] = useState(true);
	const [error, setError] = useState('');
	const [isSubmitting, setIsSubmitting] = useState(false);

	const isRegister = mode === 'register';

	const handleSubmit = (event) => {
		event.preventDefault();
		setError('');
		const cleanIdentifier = identifier.trim();
		const normalizedIdentifier = normalizeIdentifier(cleanIdentifier);
		if (!normalizedIdentifier || !password.trim()) {
			setError(t('Enter your email/phone and password.', 'اپنا ای میل/فون نمبر اور پاس ورڈ درج کریں۔'));
			return;
		}
		if (isRegister && !fullName.trim()) {
			setError(t('Enter your full name to create an account.', 'اکاؤنٹ بنانے کے لیے اپنا پورا نام درج کریں۔'));
			return;
		}
		if (password.length < 6) {
			setError(t('Password must be at least 6 characters.', 'پاس ورڈ کم از کم 6 حروف کا ہونا چاہیے۔'));
			return;
		}

		setIsSubmitting(true);
		try {
			const users = readUsers();
			let account;
			if (isRegister) {
				const existing = users.some((user) => normalizeIdentifier(user.identifier || '') === normalizedIdentifier);
				if (existing) {
					setError(t('An account already exists for that email or phone number. Please log in.', 'اس ای میل یا فون نمبر پر اکاؤنٹ پہلے سے موجود ہے۔ براہِ کرم لاگ اِن کریں۔'));
					return;
				}
				account = {
					id: makeId(),
					fullName: fullName.trim(),
					identifier: cleanIdentifier,
					password,
					createdAt: new Date().toISOString(),
				};
				localStorage.setItem(USERS_KEY, JSON.stringify([...users, account]));
			} else {
				account = users.find((user) => (
					normalizeIdentifier(user.identifier || '') === normalizedIdentifier && user.password === password
				));
				if (!account) {
					setError(t('We could not find a matching account and password.', 'یہ ای میل/فون نمبر اور پاس ورڈ کسی اکاؤنٹ سے مطابقت نہیں رکھتے۔'));
					return;
				}
			}

			const session = {
				id: account.id,
				fullName: account.fullName,
				identifier: account.identifier,
				rememberMe,
				signedInAt: new Date().toISOString(),
			};
			localStorage.setItem(SESSION_KEY, JSON.stringify(session));
			onLoginSuccess?.(session);
		} catch {
			setError(t('Your browser could not save the account. Check local storage and try again.', 'براؤزر اکاؤنٹ محفوظ نہیں کر سکا۔ لوکل اسٹوریج چیک کر کے دوبارہ کوشش کریں۔'));
		} finally {
			setIsSubmitting(false);
		}
	};

	const switchMode = () => {
		setMode((current) => current === 'login' ? 'register' : 'login');
		setError('');
		setPassword('');
	};

	return (
		<main className="fixed inset-0 h-screen w-screen overflow-hidden bg-[#102c1f] bg-cover bg-center bg-no-repeat" style={{ backgroundImage: "url('/login-bg.png')" }}>
			<div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-[#06170f]/30 via-[#071a11]/50 to-[#06170f]/75 lg:from-[#06170f]/10 lg:via-[#06170f]/35 lg:to-[#06170f]/75" />

			<div className="absolute right-4 top-4 z-20 sm:right-6 sm:top-6">
				<button type="button" onClick={toggleLanguage} className="rounded-full border border-emerald-100/25 bg-[#0b2b1d]/75 px-4 py-2 text-xs font-bold text-white shadow-lg backdrop-blur-md transition hover:bg-[#0b2b1d]" aria-label="Toggle language">
					{lang === 'en' ? 'English | اردو' : 'اردو | English'}
				</button>
			</div>

			<section className="relative z-10 flex h-full min-h-0 items-center justify-center px-4 py-4 sm:px-8 lg:ml-auto lg:mr-6 lg:justify-end lg:px-0">
				<div className="w-full max-w-[430px] rounded-[28px] border border-emerald-300/25 bg-[#0b2b1d]/80 px-6 py-6 text-white shadow-2xl backdrop-blur-xl sm:px-8 sm:py-6">
					<div className="mb-5 text-center">
						<div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-200/20 bg-emerald-300/10">
							<Sprout className="h-7 w-7 text-[#7ef263]" />
						</div>
						<p className="text-sm font-extrabold tracking-wide text-emerald-100">AgriSense AI</p>
						<h1 className="mt-2 text-3xl font-black tracking-tight">{isRegister ? t('Create Account', 'اکاؤنٹ بنائیں') : t('Welcome Back!', 'خوش آمدید!')}</h1>
						<p className="mt-2 text-sm text-emerald-50/70">{isRegister ? t('Start your personal smart farming space.', 'اپنی ذاتی اسمارٹ فارمنگ جگہ شروع کریں۔') : t('Sign in to continue to your farm.', 'اپنے فارم پر جانے کے لیے سائن اِن کریں۔')}</p>
					</div>

					<form onSubmit={handleSubmit} className="space-y-3">
						{isRegister && (
							<label className="block">
								<span className="mb-1.5 block text-xs font-bold text-emerald-50/90">{t('Full Name', 'پورا نام')}</span>
								<input autoComplete="name" type="text" value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder={t('Your full name', 'آپ کا پورا نام')} className="w-full rounded-xl border border-emerald-100/15 bg-black/20 px-4 py-3 text-sm text-white outline-none placeholder:text-emerald-50/40 focus:border-emerald-300/60 focus:ring-2 focus:ring-emerald-300/15" />
							</label>
						)}

						<label className="block">
							<span className="mb-1.5 block text-xs font-bold text-emerald-50/90">{t('Email Address or Phone Number', 'ای میل یا فون نمبر')}</span>
							<input autoComplete="username" type="text" inputMode="email" value={identifier} onChange={(event) => setIdentifier(event.target.value)} placeholder="name@example.com / 03xx..." className="w-full rounded-xl border border-emerald-100/15 bg-black/20 px-4 py-3 text-sm text-white outline-none placeholder:text-emerald-50/40 focus:border-emerald-300/60 focus:ring-2 focus:ring-emerald-300/15" />
						</label>

						<label className="block">
							<span className="mb-1.5 block text-xs font-bold text-emerald-50/90">{t('Password', 'پاس ورڈ')}</span>
							<span className="relative block">
								<input autoComplete={isRegister ? 'new-password' : 'current-password'} type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={t('At least 6 characters', 'کم از کم 6 حروف')} className="w-full rounded-xl border border-emerald-100/15 bg-black/20 px-4 py-3 pr-12 text-sm text-white outline-none placeholder:text-emerald-50/40 focus:border-emerald-300/60 focus:ring-2 focus:ring-emerald-300/15" />
								<button type="button" onClick={() => setShowPassword((shown) => !shown)} className="absolute inset-y-0 right-0 flex items-center px-4 text-emerald-100/70 hover:text-white" aria-label={showPassword ? 'Hide password' : 'Show password'}>
									{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
								</button>
							</span>
						</label>

						{!isRegister && (
							<label className="flex cursor-pointer items-center gap-2.5 py-1 text-xs font-medium text-emerald-50/80">
								<input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} className="h-4 w-4 rounded border-emerald-100/30 accent-[#7ef263]" />
								{t('Remember Me', 'مجھے یاد رکھیں')}
							</label>
						)}

						{error && <p role="alert" className="rounded-xl border border-rose-300/30 bg-rose-950/40 px-3.5 py-3 text-xs font-semibold text-rose-100">{error}</p>}

						<button type="submit" disabled={isSubmitting} className="w-full rounded-full bg-gradient-to-r from-[#7ef263] to-[#4ade80] px-5 py-3.5 text-sm font-extrabold text-[#072215] shadow-[0_8px_24px_rgba(74,222,128,0.2)] transition hover:brightness-105 disabled:cursor-wait disabled:opacity-70">
							{isSubmitting ? t('Please wait...', 'انتظار کریں...') : isRegister ? t('Create Account', 'اکاؤنٹ بنائیں') : t('Login', 'لاگ اِن')}
						</button>
					</form>

					<p className="mt-4 text-center text-xs text-emerald-50/75">
						{isRegister ? t('Already have an account?', 'پہلے سے اکاؤنٹ ہے؟') : t("Don't have an account?", 'اکاؤنٹ نہیں ہے؟')}{' '}
						<button type="button" onClick={switchMode} className="font-extrabold text-[#8af777] underline-offset-4 hover:underline">
							{isRegister ? t('Login', 'لاگ اِن') : t('Create Account', 'اکاؤنٹ بنائیں')}
						</button>
					</p>
				</div>
			</section>
		</main>
	);
}
