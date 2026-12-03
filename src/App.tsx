import { useCallback, useEffect, useRef, useState } from 'react';
import { formatSiweMessage } from '../shared/siwe';
import type {
  AuthMode,
  AuthStatus,
  InspectorEntry,
  NonceResponse,
  SessionResponse,
  SiweFields,
  VerificationCheck,
} from '../shared/types';
import { ApiInspector } from './components/ApiInspector';
import { BreakAuthSection } from './components/BreakAuthSection';
import { CommunicationDiagram } from './components/CommunicationDiagram';
import { DemoControls } from './components/DemoControls';
import { HeaderBar } from './components/HeaderBar';
import { StepDetailsPanel } from './components/StepDetailsPanel';
import { AUTH_STEPS } from './constants/steps';
import {
  connectWallet,
  fetchSessionStatus,
  hasMetaMask,
  logoutSession,
  requestNonceFromBackend,
  signWithWallet,
  verifySignatureWithBackend,
} from './services/authClient';

const DEFAULT_CHECKS: VerificationCheck[] = [
  { id: 'receive', label: 'Receive message & signature', status: 'pending', detail: 'Pending' },
  { id: 'structure', label: 'Validate EIP-4361 message structure', status: 'pending', detail: 'Pending' },
  { id: 'domain', label: 'Validate domain binding', status: 'pending', detail: 'Pending' },
  { id: 'nonce', label: 'Validate single-use nonce', status: 'pending', detail: 'Pending' },
  { id: 'expiration', label: 'Check expiration timestamp', status: 'pending', detail: 'Pending' },
  { id: 'recover', label: 'Recover Ethereum address from signature', status: 'pending', detail: 'Pending' },
  { id: 'compare', label: 'Compare recovered vs claimed address', status: 'pending', detail: 'Pending' },
  { id: 'mark_used', label: 'Mark nonce as used (invalidate replay)', status: 'pending', detail: 'Pending' },
];

export function App() {
  const metaMaskDetected = hasMetaMask();
  const [mode, setMode] = useState<AuthMode>(metaMaskDetected ? 'metamask' : 'simulated');
  const [status, setStatus] = useState<AuthStatus>('Disconnected');
  const [address, setAddress] = useState<string | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);

  const [currentStep, setCurrentStep] = useState<number>(1);
  const [completedStep, setCompletedStep] = useState<number>(0);
  const [failedStep, setFailedStep] = useState<number | null>(null);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [autoPlay, setAutoPlay] = useState<boolean>(false);

  const [nonceData, setNonceData] = useState<NonceResponse | null>(null);
  const [siweFields, setSiweFields] = useState<SiweFields | null>(null);
  const [siweMessage, setSiweMessage] = useState<string | null>(null);
  const [signature, setSignature] = useState<string | null>(null);
  const [awaitingSimulatedApproval, setAwaitingSimulatedApproval] = useState<boolean>(false);

  const [verificationChecks, setVerificationChecks] = useState<VerificationCheck[]>(DEFAULT_CHECKS);
  const [sessionData, setSessionData] = useState<SessionResponse | null>(null);
  const [lastValidAuth, setLastValidAuth] = useState<{
    message: string;
    signature: string;
    mode: AuthMode;
  } | null>(null);

  const [inspectorEntries, setInspectorEntries] = useState<InspectorEntry[]>([]);
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);

  const flowEpochRef = useRef<number>(0);

  // Store latest pending verify payload between Step 5 and Step 6/7
  const pendingVerifyResponseRef = useRef<{
    httpStatus: number;
    statusText: string;
    ok: boolean;
    headers: Record<string, string>;
    body: Awaited<ReturnType<typeof verifySignatureWithBackend>>['body'];
  } | null>(null);

  const recordInspectorEntry = useCallback((entry: InspectorEntry) => {
    setInspectorEntries((prev) => [...prev, entry]);
    setSelectedEntryId(entry.id);
  }, []);

  const resetDemo = useCallback(async () => {
    flowEpochRef.current += 1;
    setAutoPlay(false);
    setIsBusy(false);
    setStatus('Disconnected');
    setAddress(null);
    setChainId(null);
    setCurrentStep(1);
    setCompletedStep(0);
    setFailedStep(null);
    setNonceData(null);
    setSiweFields(null);
    setSiweMessage(null);
    setSignature(null);
    setAwaitingSimulatedApproval(false);
    setVerificationChecks(DEFAULT_CHECKS);
    setSessionData(null);
    setInspectorEntries([]);
    setSelectedEntryId(null);
    pendingVerifyResponseRef.current = null;
    try {
      await logoutSession();
    } catch {
      // Ignore if backend wasn't holding a session
    }
  }, []);

  // Step 1: Connect Wallet
  const runStep1 = useCallback(async () => {
    const epoch = flowEpochRef.current;
    setIsBusy(true);
    setFailedStep(null);
    setCurrentStep(1);
    try {
      const result = await connectWallet(mode);
      if (flowEpochRef.current !== epoch) return;
      setAddress(result.address);
      setChainId(result.chainId);
      setStatus('Connected');
      setCompletedStep(1);

      const stepMeta = AUTH_STEPS[0];
      recordInspectorEntry({
        id: `step-1-${Date.now()}`,
        stepNumber: 1,
        stepTitle: stepMeta.title,
        timestamp: new Date().toISOString(),
        sender: 'Frontend',
        receiver: 'MetaMask',
        mode,
        summary: stepMeta.summary,
        whyItMatters: stepMeta.whyItMatters,
        request: {
          method: 'JSON-RPC',
          endpoint: mode === 'simulated' ? 'simulated.ethereum (eth_requestAccounts)' : 'window.ethereum (eth_requestAccounts)',
          headers: {
            'X-Provider': mode === 'simulated' ? 'Simulated MetaMask Provider' : 'EIP-1193 MetaMask',
          },
          body: {
            method: 'eth_requestAccounts',
            params: [],
          },
        },
        response: {
          status: 200,
          statusText: mode === 'simulated' ? 'OK (Simulated)' : 'OK',
          headers: {
            'X-Chain-Id': result.rawChainIdHex,
          },
          body: {
            accounts: result.rawAccounts,
            chainId: result.chainId,
          },
          ok: true,
        },
      });
    } catch (err) {
      if (flowEpochRef.current !== epoch) return;
      const msg = err instanceof Error ? err.message : 'Wallet connection rejected.';
      setStatus('Failed');
      setFailedStep(1);
      setAutoPlay(false);
      recordInspectorEntry({
        id: `step-1-err-${Date.now()}`,
        stepNumber: 1,
        stepTitle: 'Connect Wallet',
        timestamp: new Date().toISOString(),
        sender: 'Frontend',
        receiver: 'MetaMask',
        mode,
        summary: 'User rejected wallet connection or MetaMask returned an error.',
        whyItMatters: AUTH_STEPS[0].whyItMatters,
        request: {
          method: 'JSON-RPC',
          endpoint: 'window.ethereum (eth_requestAccounts)',
          headers: { 'X-Provider': 'EIP-1193 MetaMask' },
          body: { method: 'eth_requestAccounts', params: [] },
        },
        response: {
          status: 4001,
          statusText: 'User Rejected Request',
          headers: {},
          body: { error: { code: 4001, message: msg } },
          ok: false,
        },
      });
    } finally {
      if (flowEpochRef.current === epoch) setIsBusy(false);
    }
  }, [mode, recordInspectorEntry]);

  // Step 2: Request Nonce
  const runStep2 = useCallback(async () => {
    if (!address) return;
    setIsBusy(true);
    setFailedStep(null);
    setCurrentStep(2);
    try {
      const res = await requestNonceFromBackend(address);
      const stepMeta = AUTH_STEPS[1];

      if (!res.ok) {
        setStatus('Failed');
        setFailedStep(2);
        setAutoPlay(false);
      } else {
        setNonceData(res.body);
        setCompletedStep(2);
      }

      recordInspectorEntry({
        id: `step-2-${Date.now()}`,
        stepNumber: 2,
        stepTitle: stepMeta.title,
        timestamp: new Date().toISOString(),
        sender: 'Frontend',
        receiver: 'Backend',
        mode,
        summary: stepMeta.summary,
        whyItMatters: stepMeta.whyItMatters,
        request: {
          method: 'POST',
          endpoint: '/api/auth/nonce',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: { address },
        },
        response: {
          status: res.status,
          statusText: res.statusText,
          headers: res.responseHeaders,
          body: {
            nonce: res.body.nonce,
            expiresAt: res.body.expiresAt,
          },
          ok: res.ok,
        },
      });
    } finally {
      setIsBusy(false);
    }
  }, [address, mode, recordInspectorEntry]);

  // Step 3: Generate Sign-In Message
  const runStep3 = useCallback(() => {
    if (!address || !nonceData) return;
    setFailedStep(null);
    setCurrentStep(3);

    const fields: SiweFields = {
      domain: window.location.host,
      address,
      statement:
        'Sign in to Wallet-Based Authentication Demo. This request will not trigger a blockchain transaction or cost any gas fees.',
      uri: window.location.origin,
      version: '1',
      chainId: chainId ?? 1,
      nonce: nonceData.nonce,
      issuedAt: nonceData.issuedAt,
      expirationTime: nonceData.expiresAt,
    };

    const formatted = formatSiweMessage(fields);
    setSiweFields(fields);
    setSiweMessage(formatted);
    setCompletedStep(3);

    const stepMeta = AUTH_STEPS[2];
    recordInspectorEntry({
      id: `step-3-${Date.now()}`,
      stepNumber: 3,
      stepTitle: stepMeta.title,
      timestamp: new Date().toISOString(),
      sender: 'Frontend',
      receiver: 'Frontend',
      mode,
      summary: stepMeta.summary,
      whyItMatters: stepMeta.whyItMatters,
      request: {
        method: 'LOCAL',
        endpoint: 'formatSiweMessage(fields)',
        headers: { 'X-Standard': 'EIP-4361 (Sign-In with Ethereum)' },
        body: fields,
      },
      response: {
        status: 200,
        statusText: 'Formatted',
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        body: { siweMessage: formatted },
        ok: true,
      },
    });
  }, [address, chainId, mode, nonceData, recordInspectorEntry]);

  // Complete Step 4 signing (used by both real MetaMask and simulated approval)
  const completeStep4Signing = useCallback(
    async (approved: boolean) => {
      if (!address || !siweMessage) return;
      const epoch = flowEpochRef.current;
      setAwaitingSimulatedApproval(false);
      setIsBusy(true);
      const stepMeta = AUTH_STEPS[3];

      try {
        if (!approved) {
          throw new Error('MetaMask Tx Signature: User denied message signature.');
        }

        const sig = await signWithWallet({
          mode,
          message: siweMessage,
          address,
        });
        if (flowEpochRef.current !== epoch) return;

        setSignature(sig);
        setStatus('Connected');
        setCompletedStep(4);
        setFailedStep(null);

        recordInspectorEntry({
          id: `step-4-${Date.now()}`,
          stepNumber: 4,
          stepTitle: stepMeta.title,
          timestamp: new Date().toISOString(),
          sender: 'Frontend',
          receiver: 'MetaMask',
          mode,
          summary: stepMeta.summary,
          whyItMatters: stepMeta.whyItMatters,
          request: {
            method: 'JSON-RPC',
            endpoint: mode === 'simulated' ? 'simulated.ethereum (personal_sign)' : 'window.ethereum (personal_sign)',
            headers: {
              'X-Signing-Method': 'personal_sign',
              'X-Private-Key-Exposure': 'Never leaves wallet',
            },
            body: {
              method: 'personal_sign',
              params: [siweMessage, address],
            },
          },
          response: {
            status: 200,
            statusText: mode === 'simulated' ? 'Signed (Simulated)' : 'Signed',
            headers: {
              'X-Signature-Mode': mode,
            },
            body: {
              signature: sig,
            },
            ok: true,
          },
        });
      } catch (err) {
        if (flowEpochRef.current !== epoch) return;
        const msg = err instanceof Error ? err.message : 'User rejected signature request.';
        setStatus('Failed');
        setFailedStep(4);
        setAutoPlay(false);

        recordInspectorEntry({
          id: `step-4-err-${Date.now()}`,
          stepNumber: 4,
          stepTitle: stepMeta.title,
          timestamp: new Date().toISOString(),
          sender: 'Frontend',
          receiver: 'MetaMask',
          mode,
          summary: 'Wallet signature request was rejected.',
          whyItMatters: stepMeta.whyItMatters,
          request: {
            method: 'JSON-RPC',
            endpoint: 'window.ethereum (personal_sign)',
            headers: { 'X-Signing-Method': 'personal_sign' },
            body: {
              method: 'personal_sign',
              params: [siweMessage, address],
            },
          },
          response: {
            status: 4001,
            statusText: 'User Rejected Request',
            headers: {},
            body: { error: { code: 4001, message: msg } },
            ok: false,
          },
        });
      } finally {
        if (flowEpochRef.current === epoch) setIsBusy(false);
      }
    },
    [address, mode, recordInspectorEntry, siweMessage]
  );

  // Step 4: Request Wallet Signature
  const runStep4 = useCallback(async () => {
    if (!address || !siweMessage) return;
    setCurrentStep(4);
    setStatus('Signing');
    setFailedStep(null);

    if (mode === 'simulated' && !autoPlay) {
      // Show the interactive Simulated MetaMask Approval Window
      setAwaitingSimulatedApproval(true);
      return;
    }

    await completeStep4Signing(true);
  }, [address, autoPlay, completeStep4Signing, mode, siweMessage]);

  // Step 5: Send Signature to Backend
  const runStep5 = useCallback(async () => {
    if (!siweMessage || !signature) return;
    setIsBusy(true);
    setCurrentStep(5);
    setStatus('Verifying');
    setFailedStep(null);

    try {
      const res = await verifySignatureWithBackend({
        message: siweMessage,
        signature,
        mode,
      });

      pendingVerifyResponseRef.current = {
        httpStatus: res.status,
        statusText: res.statusText,
        ok: res.ok,
        headers: res.responseHeaders,
        body: res.body,
      };
      setVerificationChecks(res.body.checks);
      setCompletedStep(5);

      if (res.ok) {
        setLastValidAuth({ message: siweMessage, signature, mode });
      } else {
        setStatus('Failed');
        setFailedStep(5);
        setAutoPlay(false);
      }

      const stepMeta = AUTH_STEPS[4];
      recordInspectorEntry({
        id: `step-5-${Date.now()}`,
        stepNumber: 5,
        stepTitle: stepMeta.title,
        timestamp: new Date().toISOString(),
        sender: 'Frontend',
        receiver: 'Backend',
        mode,
        summary: stepMeta.summary,
        whyItMatters: stepMeta.whyItMatters,
        request: {
          method: 'POST',
          endpoint: '/api/auth/verify',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-Auth-Mode': mode,
          },
          body: {
            message: siweMessage,
            signature,
          },
        },
        response: {
          status: res.status,
          statusText: res.statusText,
          headers: res.responseHeaders,
          body: res.body,
          ok: res.ok,
        },
      });
    } finally {
      setIsBusy(false);
    }
  }, [mode, recordInspectorEntry, signature, siweMessage]);

  // Step 6: Inspect Backend Verification Pipeline
  const runStep6 = useCallback(() => {
    const verifyRes = pendingVerifyResponseRef.current;
    if (!verifyRes) return;
    setCurrentStep(6);
    setCompletedStep(6);

    const stepMeta = AUTH_STEPS[5];
    recordInspectorEntry({
      id: `step-6-${Date.now()}`,
      stepNumber: 6,
      stepTitle: stepMeta.title,
      timestamp: new Date().toISOString(),
      sender: 'Backend',
      receiver: 'Backend',
      mode,
      summary: stepMeta.summary,
      whyItMatters: stepMeta.whyItMatters,
      request: {
        method: 'INTERNAL',
        endpoint: 'verifyAuthPayload({ message, signature })',
        headers: {
          'X-Auth-Mode': mode,
          'X-Crypto-Engine': mode === 'simulated' ? 'Simulated Match' : 'ethers.verifyMessage (secp256k1)',
        },
        body: {
          checksRequested: verifyRes.body.checks.map((c) => c.label),
        },
      },
      response: {
        status: verifyRes.httpStatus,
        statusText: verifyRes.statusText,
        headers: verifyRes.headers,
        body: {
          success: verifyRes.body.success,
          recoveredAddress: verifyRes.body.recoveredAddress,
          claimedAddress: verifyRes.body.claimedAddress,
          checks: verifyRes.body.checks,
        },
        ok: verifyRes.ok,
      },
    });
  }, [mode, recordInspectorEntry]);

  // Step 7: Create Authenticated Session & Confirm Session
  const runStep7 = useCallback(async () => {
    setIsBusy(true);
    setCurrentStep(7);
    try {
      const sessionRes = await fetchSessionStatus();
      setSessionData(sessionRes.body);
      const verifyRes = pendingVerifyResponseRef.current;

      if (sessionRes.body.authenticated) {
        setStatus('Authenticated');
        setCompletedStep(7);
      } else {
        setStatus('Failed');
        setFailedStep(7);
      }

      const stepMeta = AUTH_STEPS[6];
      recordInspectorEntry({
        id: `step-7-${Date.now()}`,
        stepNumber: 7,
        stepTitle: stepMeta.title,
        timestamp: new Date().toISOString(),
        sender: 'Backend',
        receiver: 'Frontend',
        mode,
        summary: stepMeta.summary,
        whyItMatters: stepMeta.whyItMatters,
        request: {
          method: 'GET',
          endpoint: '/api/auth/session',
          headers: {
            Accept: 'application/json',
            Cookie: 'wallet_auth_sid=<HttpOnly session cookie>',
          },
          body: null,
        },
        response: {
          status: verifyRes?.httpStatus ?? sessionRes.status,
          statusText: '200 OK',
          headers: {
            ...sessionRes.responseHeaders,
            'Set-Cookie': 'wallet_auth_sid=<HttpOnly>; Path=/; HttpOnly; SameSite=Lax',
          },
          body: {
            success: true,
            message: verifyRes?.body.message ?? 'Authentication successful',
            user: {
              address: sessionRes.body.user?.address ?? address,
            },
            session: sessionRes.body,
          },
          ok: Boolean(sessionRes.body.authenticated),
        },
      });
    } finally {
      setIsBusy(false);
    }
  }, [address, mode, recordInspectorEntry]);

  // Advance one step forward
  const handleNextStep = useCallback(async () => {
    if (isBusy || awaitingSimulatedApproval) return;

    // If user jumped back to inspect an earlier step that is already done, advance view or execute next incomplete
    if (completedStep === 0) {
      await runStep1();
      return;
    }

    const nextToRun = Math.min(completedStep + 1, 7);
    if (currentStep < completedStep) {
      const targetStep = currentStep + 1;
      setCurrentStep(targetStep);
      const matching = inspectorEntries.find((e) => e.stepNumber === targetStep);
      if (matching) setSelectedEntryId(matching.id);
      return;
    }

    if (nextToRun === 2) await runStep2();
    else if (nextToRun === 3) runStep3();
    else if (nextToRun === 4) await runStep4();
    else if (nextToRun === 5) await runStep5();
    else if (nextToRun === 6) runStep6();
    else if (nextToRun === 7) await runStep7();
  }, [
    awaitingSimulatedApproval,
    completedStep,
    currentStep,
    inspectorEntries,
    isBusy,
    runStep1,
    runStep2,
    runStep3,
    runStep4,
    runStep5,
    runStep6,
    runStep7,
  ]);

  const handlePrevStep = useCallback(() => {
    if (currentStep <= 1) return;
    const prev = currentStep - 1;
    setCurrentStep(prev);
    const matching = inspectorEntries.find((e) => e.stepNumber === prev);
    if (matching) setSelectedEntryId(matching.id);
  }, [currentStep, inspectorEntries]);

  const handleSelectStep = useCallback(
    (stepNumber: number) => {
      setCurrentStep(stepNumber);
      const matching = inspectorEntries.find((e) => e.stepNumber === stepNumber);
      if (matching) setSelectedEntryId(matching.id);
    },
    [inspectorEntries]
  );

  const handleStartDemo = useCallback(async () => {
    if (completedStep > 0) {
      await resetDemo();
    }
    await runStep1();
  }, [completedStep, resetDemo, runStep1]);

  // Auto-play progression effect
  useEffect(() => {
    if (!autoPlay || isBusy || awaitingSimulatedApproval) return;
    if (completedStep >= 7 || failedStep !== null) {
      setAutoPlay(false);
      return;
    }

    const timer = setTimeout(() => {
      void handleNextStep();
    }, 1100);

    return () => clearTimeout(timer);
  }, [autoPlay, awaitingSimulatedApproval, completedStep, failedStep, handleNextStep, isBusy]);

  const handleModeChange = async (nextMode: AuthMode) => {
    if (nextMode === mode) return;
    await resetDemo();
    setMode(nextMode);
  };

  const handleCheckSession = async () => {
    const res = await fetchSessionStatus();
    setSessionData(res.body);
    recordInspectorEntry({
      id: `session-check-${Date.now()}`,
      stepNumber: 7,
      stepTitle: 'Session Check',
      timestamp: new Date().toISOString(),
      sender: 'Frontend',
      receiver: 'Backend',
      mode,
      summary: 'Verified active server session using HttpOnly cookie.',
      whyItMatters: 'Protected endpoints check req.session.user without requiring another wallet signature.',
      request: {
        method: 'GET',
        endpoint: '/api/auth/session',
        headers: { Accept: 'application/json' },
        body: null,
      },
      response: {
        status: res.status,
        statusText: res.statusText,
        headers: res.responseHeaders,
        body: res.body,
        ok: res.ok,
      },
    });
  };

  const handleLogout = async () => {
    const res = await logoutSession();
    setSessionData({ authenticated: false });
    setStatus(address ? 'Connected' : 'Disconnected');
    recordInspectorEntry({
      id: `logout-${Date.now()}`,
      stepNumber: 7,
      stepTitle: 'Logout Session',
      timestamp: new Date().toISOString(),
      sender: 'Frontend',
      receiver: 'Backend',
      mode,
      summary: 'Destroyed authenticated Express session and cleared cookie.',
      whyItMatters: 'Explicit logout invalidates the server-side session immediately.',
      request: {
        method: 'POST',
        endpoint: '/api/auth/logout',
        headers: { Accept: 'application/json' },
        body: {},
      },
      response: {
        status: res.status,
        statusText: res.statusText,
        headers: res.responseHeaders,
        body: res.body,
        ok: res.ok,
      },
    });
  };

  return (
    <div className="min-h-screen bg-white text-neutral-950">
      <HeaderBar
        status={status}
        mode={mode}
        metaMaskDetected={metaMaskDetected}
        address={address}
        chainId={chainId}
        onModeChange={handleModeChange}
        onConnect={runStep1}
        onDisconnect={resetDemo}
        isBusy={isBusy}
      />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <DemoControls
          currentStep={currentStep}
          completedStep={completedStep}
          failedStep={failedStep}
          autoPlay={autoPlay}
          isBusy={isBusy}
          onStartDemo={handleStartDemo}
          onPrevStep={handlePrevStep}
          onNextStep={() => void handleNextStep()}
          onReset={() => void resetDemo()}
          onToggleAutoPlay={() => setAutoPlay((v) => !v)}
          onSelectStep={handleSelectStep}
        />

        <CommunicationDiagram
          currentStep={currentStep}
          completedStep={completedStep}
          mode={mode}
        />

        <StepDetailsPanel
          currentStep={currentStep}
          status={status}
          mode={mode}
          address={address}
          chainId={chainId}
          siweFields={siweFields}
          siweMessage={siweMessage}
          signature={signature}
          awaitingSimulatedApproval={awaitingSimulatedApproval}
          verificationChecks={verificationChecks}
          sessionData={sessionData}
          onApproveSimulatedSign={() => void completeStep4Signing(true)}
          onRejectSimulatedSign={() => void completeStep4Signing(false)}
          onCheckSession={() => void handleCheckSession()}
          onLogout={() => void handleLogout()}
        />

        <ApiInspector
          entries={inspectorEntries}
          selectedEntryId={selectedEntryId}
          onSelectEntry={setSelectedEntryId}
        />

        <BreakAuthSection
          mode={mode}
          address={address}
          chainId={chainId}
          lastValidAuth={lastValidAuth}
          onInspectEntry={recordInspectorEntry}
        />
      </main>
    </div>
  );
}

export default App;
