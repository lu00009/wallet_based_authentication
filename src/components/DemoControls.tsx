import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { AUTH_STEPS } from '../constants/steps';

interface DemoControlsProps {
  currentStep: number;
  completedStep: number;
  failedStep: number | null;
  autoPlay: boolean;
  isBusy: boolean;
  onStartDemo: () => void;
  onPrevStep: () => void;
  onNextStep: () => void;
  onReset: () => void;
  onToggleAutoPlay: () => void;
  onSelectStep: (stepNumber: number) => void;
}

export function DemoControls({
  currentStep,
  completedStep,
  failedStep,
  autoPlay,
  isBusy,
  onStartDemo,
  onPrevStep,
  onNextStep,
  onReset,
  onToggleAutoPlay,
  onSelectStep,
}: DemoControlsProps) {
  return (
    <section className="rounded-2xl border border-neutral-200 bg-white p-5">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-500">
            Authentication Lifecycle Controls
          </h2>
          <p className="mt-0.5 text-xs text-neutral-500">
            Step through each stage manually, enable Auto-Play, or click any step below to inspect its exact payload.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onStartDemo}
            disabled={isBusy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-orange-600 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {completedStep === 0 ? 'Start Demo' : 'Restart Flow'}
          </button>

          <button
            type="button"
            onClick={onPrevStep}
            disabled={isBusy || currentStep <= 1}
            className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs font-medium text-neutral-800 transition hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Previous Step
          </button>

          <button
            type="button"
            onClick={onNextStep}
            disabled={isBusy || currentStep >= 7}
            className="inline-flex items-center gap-1 rounded-lg bg-neutral-950 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next Step
            <ChevronRight className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onToggleAutoPlay}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition ${
              autoPlay
                ? 'border-orange-500 bg-orange-50 text-orange-700'
                : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
            }`}
          >
            {autoPlay ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {autoPlay ? 'Auto-Play: On' : 'Auto-Play'}
          </button>

          <button
            type="button"
            onClick={onReset}
            disabled={isBusy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs font-medium text-neutral-600 transition hover:bg-neutral-50 hover:text-neutral-950 disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Demo
          </button>
        </div>
      </div>

      {/* 7-Step Progress Bar */}
      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {AUTH_STEPS.map((step) => {
          const isCurrent = currentStep === step.number;
          const isDone = completedStep >= step.number && failedStep !== step.number;
          const isFailed = failedStep === step.number;
          const isReachable = step.number <= completedStep + 1;

          return (
            <button
              key={step.number}
              type="button"
              onClick={() => onSelectStep(step.number)}
              className={`group relative flex flex-col items-start rounded-xl border p-3 text-left transition ${
                isCurrent
                  ? 'border-orange-500 bg-orange-50/70'
                  : isFailed
                    ? 'border-red-300 bg-red-50/60'
                    : isDone
                      ? 'border-neutral-900 bg-neutral-950 text-white'
                      : isReachable
                        ? 'border-neutral-200 bg-white hover:border-neutral-300 hover:bg-neutral-50'
                        : 'border-neutral-200 bg-neutral-50/70 text-neutral-400 hover:border-neutral-300'
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <span
                  className={`inline-flex h-5 w-5 items-center justify-center rounded-full font-mono text-[11px] font-bold ${
                    isCurrent
                      ? 'bg-orange-500 text-white'
                      : isFailed
                        ? 'bg-red-600 text-white'
                        : isDone
                          ? 'bg-white text-neutral-950'
                          : 'bg-neutral-200 text-neutral-600'
                  }`}
                >
                  {step.number}
                </span>
                <span
                  className={`text-[10px] font-medium uppercase tracking-wide ${
                    isCurrent
                      ? 'text-orange-700'
                      : isFailed
                        ? 'text-red-700'
                        : isDone
                          ? 'text-neutral-300'
                          : 'text-neutral-400'
                  }`}
                >
                  {isFailed ? 'Failed' : isDone ? 'Done' : isCurrent ? 'Active' : 'Pending'}
                </span>
              </div>
              <span
                className={`mt-2 text-xs font-semibold leading-snug ${
                  isDone && !isCurrent && !isFailed ? 'text-white' : 'text-neutral-900'
                }`}
              >
                {step.title}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
