import { ArrowLeft, ArrowRight, Cpu, Monitor, Server, Wallet } from 'lucide-react';
import type { AuthMode, Participant } from '../../shared/types';
import { AUTH_STEPS } from '../constants/steps';

interface CommunicationDiagramProps {
  currentStep: number;
  completedStep: number;
  mode: AuthMode;
  activeLabel?: string;
}

interface ParticipantBoxProps {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  isActive: boolean;
  roleBadge: string;
}

function ParticipantBox({ title, subtitle, icon, isActive, roleBadge }: ParticipantBoxProps) {
  return (
    <div
      className={`relative flex flex-col justify-between rounded-2xl border p-4 transition-all duration-300 ${
        isActive
          ? 'border-orange-500 bg-white ring-2 ring-orange-500/20'
          : 'border-neutral-200 bg-neutral-50/70'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div
          className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
            isActive ? 'bg-orange-500 text-white' : 'bg-neutral-950 text-white'
          }`}
        >
          {icon}
        </div>
        <span
          className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide ${
            isActive
              ? 'bg-orange-100 text-orange-800'
              : 'bg-neutral-200/80 text-neutral-600'
          }`}
        >
          {roleBadge}
        </span>
      </div>
      <div className="mt-3">
        <h3 className="text-sm font-bold text-neutral-950">{title}</h3>
        <p className="mt-0.5 text-xs text-neutral-500">{subtitle}</p>
      </div>
    </div>
  );
}

interface ChannelArrowProps {
  active: boolean;
  direction: 'left-to-right' | 'right-to-left' | 'idle';
  label: string;
}

function ChannelArrow({ active, direction, label }: ChannelArrowProps) {
  return (
    <div className="flex flex-col items-center justify-center px-1 py-2">
      <div
        className={`mb-2 rounded-full px-2.5 py-0.5 text-center font-mono text-[11px] font-medium transition-colors ${
          active
            ? 'bg-orange-500 text-white'
            : 'border border-neutral-200 bg-neutral-50 text-neutral-500'
        }`}
      >
        {label}
      </div>

      <div className="relative flex h-6 w-full items-center">
        <div
          className={`h-0.5 w-full rounded-full transition-colors ${
            active ? 'bg-orange-500' : 'bg-neutral-200'
          }`}
        />

        {/* Animated data packet */}
        {active && direction === 'left-to-right' && (
          <div className="animate-packet-right absolute left-0 h-2 w-6 rounded-full bg-orange-500" />
        )}
        {active && direction === 'right-to-left' && (
          <div className="animate-packet-left absolute left-0 h-2 w-6 rounded-full bg-orange-500" />
        )}

        {/* Directional icon */}
        <div
          className={`absolute left-1/2 -translate-x-1/2 rounded-full border p-1 transition-colors ${
            active
              ? 'border-orange-500 bg-white text-orange-600'
              : 'border-neutral-200 bg-white text-neutral-400'
          }`}
        >
          {direction === 'right-to-left' ? (
            <ArrowLeft className="h-3.5 w-3.5" />
          ) : (
            <ArrowRight className="h-3.5 w-3.5" />
          )}
        </div>
      </div>
    </div>
  );
}

export function CommunicationDiagram({
  currentStep,
  completedStep,
  mode,
  activeLabel,
}: CommunicationDiagramProps) {
  const stepDef = AUTH_STEPS.find((s) => s.number === currentStep) ?? AUTH_STEPS[0];
  const hasStarted = currentStep >= 1 && (completedStep >= 1 || currentStep === 1);

  const isParticipantActive = (p: Participant) => {
    if (!hasStarted && completedStep === 0) return p === 'Frontend';
    return stepDef.sender === p || stepDef.receiver === p;
  };

  // Layout order: [MetaMask Wallet] <---> [Frontend Application] <---> [Backend Server]
  // So Frontend sits cleanly in the center mediating between Wallet and Backend!
  const walletChannelActive =
    (stepDef.sender === 'Frontend' && stepDef.receiver === 'MetaMask') ||
    (stepDef.sender === 'MetaMask' && stepDef.receiver === 'Frontend');

  const walletDirection: ChannelArrowProps['direction'] = !walletChannelActive
    ? 'idle'
    : stepDef.sender === 'Frontend'
      ? 'right-to-left'
      : 'left-to-right';

  const backendChannelActive =
    (stepDef.sender === 'Frontend' && stepDef.receiver === 'Backend') ||
    (stepDef.sender === 'Backend' && stepDef.receiver === 'Frontend');

  const backendDirection: ChannelArrowProps['direction'] = !backendChannelActive
    ? 'idle'
    : stepDef.sender === 'Frontend'
      ? 'left-to-right'
      : 'right-to-left';

  const isLocalStep = stepDef.sender === stepDef.receiver;

  const walletLabel =
    currentStep === 1
      ? 'eth_requestAccounts'
      : currentStep === 4
        ? 'personal_sign'
        : 'Wallet RPC';

  const backendLabel =
    currentStep === 2
      ? 'POST /api/auth/nonce'
      : currentStep === 5
        ? 'POST /api/auth/verify'
        : currentStep === 7
          ? '200 OK + Session'
          : 'HTTPS / JSON';

  return (
    <section className="rounded-2xl border border-neutral-200 bg-white p-5">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-500">
            Visual Communication Flow
          </h2>
          <p className="text-xs text-neutral-500">
            {activeLabel ||
              `Step ${stepDef.number}: ${stepDef.sender} ${
                isLocalStep ? 'internal operation' : `→ ${stepDef.receiver}`
              } — ${stepDef.title}`}
          </p>
        </div>

        {isLocalStep && (
          <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-orange-300 bg-orange-50 px-3 py-1 font-mono text-xs font-medium text-orange-800">
            <Cpu className="h-3.5 w-3.5 text-orange-600" />
            Internal step on {stepDef.sender}
          </span>
        )}
      </div>

      {/* 3-Participant Architecture Grid */}
      <div className="mt-5 grid grid-cols-1 items-center gap-3 lg:grid-cols-[1fr_0.75fr_1fr_0.75fr_1fr]">
        <ParticipantBox
          title={mode === 'simulated' ? 'MetaMask (Simulated)' : 'MetaMask Wallet'}
          subtitle="Holds private key & signs EIP-4361 challenges"
          icon={<Wallet className="h-5 w-5" />}
          isActive={isParticipantActive('MetaMask')}
          roleBadge={mode === 'simulated' ? 'Simulated' : 'Signer'}
        />

        <ChannelArrow
          active={walletChannelActive}
          direction={walletDirection}
          label={walletLabel}
        />

        <ParticipantBox
          title="Frontend Application"
          subtitle="React client orchestrating wallet & API calls"
          icon={<Monitor className="h-5 w-5" />}
          isActive={isParticipantActive('Frontend')}
          roleBadge={currentStep === 3 ? 'Building SIWE' : 'Client'}
        />

        <ChannelArrow
          active={backendChannelActive}
          direction={backendDirection}
          label={backendLabel}
        />

        <ParticipantBox
          title="Backend Server"
          subtitle="Issues nonces, runs ecrecover & sets session"
          icon={<Server className="h-5 w-5" />}
          isActive={isParticipantActive('Backend')}
          roleBadge={currentStep === 6 ? 'Verifying' : 'Express API'}
        />
      </div>
    </section>
  );
}
