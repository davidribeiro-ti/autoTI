import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, KeyRound, Loader2, Lock, ShieldCheck, User, UserPlus } from 'lucide-react';
import type { AuthUser } from '../types';

interface AuthViewProps {
  mode: 'setup' | 'login';
  brandName: string;
  logo?: string;
  onSetup: (payload: {
    name: string;
    username: string;
    email: string;
    password: string;
    organization: string;
  }) => Promise<{ user: AuthUser; onboardingRequired: boolean }>;
  onLogin: (payload: {
    identifier: string;
    password: string;
  }) => Promise<{ user: AuthUser; onboardingRequired: boolean }>;
}

function getPasswordStrength(pwd: string): { label: string; score: number; color: string } {
  if (!pwd) return { label: '', score: 0, color: '#BEC383' };
  let score = 0;
  if (pwd.length >= 6) score++;
  if (pwd.length >= 10) score++;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score++;
  if (/[0-9]/.test(pwd) && /[^A-Za-z0-9]/.test(pwd)) score++;
  if (score <= 1) return { label: 'Fraca', score: 1, color: '#DC2626' };
  if (score <= 2) return { label: 'Média', score: 2, color: '#D97706' };
  if (score === 3) return { label: 'Boa', score: 3, color: '#4EA427' };
  return { label: 'Forte', score: 4, color: '#348315' };
}

export function AuthView({ mode, brandName, logo, onSetup, onLogin }: AuthViewProps) {
  const isSetup = mode === 'setup';

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [organization, setOrganization] = useState('Departamento de TI');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const strength = getPasswordStrength(password);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (isSetup) {
      if (!name.trim()) return setError('Informe seu nome completo.');
      if (username.trim().length < 3) return setError('O usuário deve ter pelo menos 3 caracteres.');
      if (password.length < 6) return setError('A senha deve ter pelo menos 6 caracteres.');
      if (password !== confirmPassword) return setError('As senhas informadas não coincidem.');
    } else {
      if (!identifier.trim() || !password) {
        return setError('Informe seu usuário/e-mail e senha.');
      }
    }

    setSubmitting(true);
    try {
      if (isSetup) {
        await onSetup({
          name: name.trim(),
          username: username.trim(),
          email: email.trim(),
          password,
          organization: organization.trim() || 'Departamento de TI',
        });
      } else {
        await onLogin({
          identifier: identifier.trim(),
          password,
        });
      }
    } catch (err) {
      setError((err as Error).message || 'Falha na autenticação.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#F7F9F1] text-[#1F291A]">
      {/* Left Minimal Dark Panel */}
      <div className="hidden lg:flex lg:w-[42%] flex-col justify-between bg-[#141D13] p-12 text-[#E6EFE2] border-r border-[#223020]">
        <div className="flex items-center gap-3">
          {logo ? (
            <img src={logo} alt={brandName} className="max-h-8 max-w-[140px] object-contain" />
          ) : (
            <>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#4EA427] text-[#141D13]">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="6" cy="6" r="2.5" />
                  <circle cx="18" cy="18" r="2.5" />
                  <circle cx="18" cy="6" r="2.5" />
                  <path d="M8.5 6h7" />
                  <path d="M6 8.5V14a4 4 0 0 0 4 4h5.5" />
                </svg>
              </span>
              <span className="text-lg font-bold tracking-tight text-white">
                {brandName === 'autoTI' ? (
                  <>
                    auto<span className="text-[#D8E987]">TI</span>
                  </>
                ) : (
                  brandName
                )}
              </span>
            </>
          )}
        </div>

        <div className="max-w-sm space-y-3">
          <h2 className="text-2xl font-bold tracking-tight text-white leading-snug">
            Automação visual para equipes de TI.
          </h2>
          <p className="text-xs leading-relaxed text-[#9EB299]">
            Conecte servidores, monitoramento, chamados e alertas em um único fluxo self-hosted.
          </p>
        </div>

        <div className="font-mono text-[11px] text-[#7A9175]">
          Open-source · Self-hosted
        </div>
      </div>

      {/* Right Workspace Form Panel */}
      <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto px-6 py-10 sm:px-10 bg-[#F7F9F1]">
        <div className="w-full max-w-[400px]">
          {/* Mobile-only Brand Header */}
          <div className="mb-6 flex items-center gap-2.5 lg:hidden">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#141D13] text-[#D8E987]">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="6" cy="6" r="2.5" />
                <circle cx="18" cy="18" r="2.5" />
                <circle cx="18" cy="6" r="2.5" />
                <path d="M8.5 6h7" />
                <path d="M6 8.5V14a4 4 0 0 0 4 4h5.5" />
              </svg>
            </span>
            <span className="text-lg font-bold tracking-tight text-[#1F291A]">
              auto<span className="text-[#348315]">TI</span>
            </span>
          </div>

          <div className="mb-6">
            <h1 className="text-2xl font-bold tracking-tight text-[#1F291A]">
              {isSetup ? 'Criar conta' : 'Entrar'}
            </h1>
            <p className="mt-1 text-xs text-[#56634E]">
              {isSetup
                ? 'Configure o administrador inicial.'
                : 'Informe suas credenciais para continuar.'}
            </p>
          </div>

          {error && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {isSetup ? (
              <>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#1F291A]">
                    Nome completo
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#56634E]" />
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ex.: Carlos Henrique"
                      required
                      autoFocus
                      className="w-full rounded-lg border border-[#BEC383] bg-white py-2.5 pl-9 pr-3 text-xs text-[#1F291A] outline-none focus:border-[#348315]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#1F291A]">
                      Usuário
                    </label>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="admin.ti"
                      required
                      className="w-full rounded-lg border border-[#BEC383] bg-white px-3 py-2.5 text-xs text-[#1F291A] outline-none focus:border-[#348315]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#1F291A]">
                      E-mail corporativo
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@empresa.local"
                      className="w-full rounded-lg border border-[#BEC383] bg-white px-3 py-2.5 text-xs text-[#1F291A] outline-none focus:border-[#348315]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#1F291A]">
                    Equipe ou Departamento
                  </label>
                  <input
                    type="text"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    placeholder="Ex.: Infraestrutura & NOC"
                    className="w-full rounded-lg border border-[#BEC383] bg-white px-3 py-2.5 text-xs text-[#1F291A] outline-none focus:border-[#348315]"
                  />
                </div>
              </>
            ) : (
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#1F291A]">
                  Usuário ou E-mail
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#56634E]" />
                  <input
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="admin.ti ou admin@empresa.local"
                    required
                    autoFocus
                    className="w-full rounded-lg border border-[#BEC383] bg-white py-2.5 pl-9 pr-3 text-xs text-[#1F291A] outline-none focus:border-[#348315]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1F291A]">
                Senha
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#56634E]" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isSetup ? 'Mínimo de 6 caracteres' : 'Digite sua senha'}
                  required
                  className="w-full rounded-lg border border-[#BEC383] bg-white py-2.5 pl-9 pr-9 text-xs text-[#1F291A] outline-none focus:border-[#348315]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#56634E] hover:text-[#1F291A]"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
              {isSetup && password && (
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <div className="flex flex-1 gap-1">
                    {[1, 2, 3, 4].map((lvl) => (
                      <div
                        key={lvl}
                        className="h-1 flex-1 rounded-full transition-colors"
                        style={{
                          backgroundColor: strength.score >= lvl ? strength.color : '#E2E7CE',
                        }}
                      />
                    ))}
                  </div>
                  <span className="font-mono text-[10px] font-semibold" style={{ color: strength.color }}>
                    {strength.label}
                  </span>
                </div>
              )}
            </div>

            {isSetup && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#1F291A]">
                  Confirmar senha
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#56634E]" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repita a senha"
                    required
                    className="w-full rounded-lg border border-[#BEC383] bg-white py-2.5 pl-9 pr-3 text-xs text-[#1F291A] outline-none focus:border-[#348315]"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-[#141D13] px-4 py-2.5 text-xs font-bold text-[#D8E987] transition-colors hover:bg-[#348315] hover:text-white disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : isSetup ? (
                <UserPlus className="h-4 w-4" />
              ) : (
                <Lock className="h-4 w-4" />
              )}
              {isSetup ? 'Inicializar instância e continuar' : 'Acessar workspace'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
