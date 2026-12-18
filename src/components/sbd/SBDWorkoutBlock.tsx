import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Flame,
  Info,
  Layers,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  SkipForward,
  SlidersHorizontal,
  Square,
  Timer,
  XCircle,
  Zap,
} from 'lucide-react';
import { useFitness } from '../../context/FitnessContext';
import {
  AdjustmentReason,
  AutoregulationEvent,
  CATSetRecord,
  ClusterProtocolConfig,
  ClusterRepRecord,
  MovementQualityRating,
  ReloadSetRecord,
  SBDLiftKey,
  SBDSessionBlockRecord,
} from '../../types';
import {
  ADJUSTMENT_REASONS,
  MOVEMENT_QUALITY_OPTIONS,
  SBD_LIFT_LABELS,
  calculateSBDLoad,
  calculateVelocityLossPercent,
  getCATFatigueWarning,
  getEffectiveReference,
  getEquipmentIncrement,
  getRPEInterpretation,
  getSBDTimerRemainingSec,
} from '../../utils/sbdEngine';
import { getProtocolDisplayName } from '../../data/clusterProtocols';
import {
  buildProtocolExecutionPlan,
  getProtocolSafetyWarnings,
  weekPrescriptionToProtocolConfig,
} from '../../utils/protocolEngine';
import { playTimerFinish, playTimerWarning, vibrateDevice } from '../../utils/audio';
import { PlateCalculatorModal } from '../modals/PlateCalculatorModal';
import { ProtocolLibraryModal } from './ProtocolLibraryModal';
import { useBackHandler } from '../../utils/backNavigation';

interface SBDWorkoutBlockProps {
  onProceedToAccessories?: () => void;
}

const formatCountdown = (totalSec: number): string => {
  const s = Math.max(0, Math.round(totalSec));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return mins > 0 ? `${mins}:${secs.toString().padStart(2, '0')}` : `${secs}s`;
};

const SOURCE_LABELS: Record<string, string> = {
  tested_1rm: 'Tested 1RM',
  estimated_1rm: 'Estimated 1RM',
  training_max: 'Training Max',
  assessment_e1rm: 'Assessment e1RM',
};

export const SBDWorkoutBlock: React.FC<SBDWorkoutBlockProps> = ({
  onProceedToAccessories,
}) => {
  const {
    activeWorkoutSession,
    sbdState,
    sbdTimer,
    allExercises,
    startSbdRestTimer,
    pauseSbdTimerState,
    resumeSbdTimerState,
    skipSbdTimerState,
    resetSbdTimerState,
    adjustSbdTimerState,
    upsertActiveSbdBlock,
    switchActiveBlockProtocol,
    saveCustomProtocol,
    deleteCustomProtocol,
    setSbdReferenceMax,
    profile,
  } = useFitness();

  const blocks = activeWorkoutSession?.sbdBlocks || [];
  const [selectedLift, setSelectedLift] = useState<SBDLiftKey>(
    () => blocks[0]?.lift || 'squat'
  );

  // Sync selectedLift if blocks change
  useEffect(() => {
    if (blocks.length > 0 && !blocks.some((b) => b.lift === selectedLift)) {
      setSelectedLift(blocks[0].lift);
    }
  }, [blocks, selectedLift]);

  const activeBlock: SBDSessionBlockRecord | undefined =
    blocks.find((b) => b.lift === selectedLift) || blocks[0];

  const liftCfg = activeBlock ? sbdState.programme.lifts[activeBlock.lift] : undefined;
  const weekSpec =
    activeBlock && liftCfg
      ? sbdState.activeCycle.weekSnapshots[activeBlock.lift]?.[activeBlock.weekNumber] ||
        liftCfg.weeklyPrescriptions[activeBlock.weekNumber]
      : undefined;

  const increment = useMemo(() => {
    if (!liftCfg) return profile.unit === 'lbs' ? 5 : 2.5;
    return getEquipmentIncrement(sbdState.programme, liftCfg, profile.unit);
  }, [liftCfg, profile.unit, sbdState.programme]);

  const effRef = useMemo(() => {
    if (!liftCfg) return null;
    return getEffectiveReference(liftCfg);
  }, [liftCfg]);

  // Timer tick clock driven from wall-clock timestamps
  const [timerRemaining, setTimerRemaining] = useState<number>(() =>
    getSBDTimerRemainingSec(sbdTimer)
  );
  const lastSoundSecRef = useRef<number>(-1);
  const finishedSoundPlayedRef = useRef<boolean>(false);

  useEffect(() => {
    const updateTick = () => {
      const rem = getSBDTimerRemainingSec(sbdTimer);
      setTimerRemaining(rem);

      if (sbdTimer.isRunning) {
        if (rem > 0 && rem <= 3 && lastSoundSecRef.current !== rem) {
          lastSoundSecRef.current = rem;
          playTimerWarning();
        }
        if (rem === 0 && !finishedSoundPlayedRef.current) {
          finishedSoundPlayedRef.current = true;
          playTimerFinish();
          vibrateDevice([120, 60, 180]);
        }
      }
    };

    if (sbdTimer.isRunning) {
      finishedSoundPlayedRef.current = false;
    }
    updateTick();
    if (!sbdTimer.isRunning) return;
    const id = window.setInterval(updateTick, 250);
    return () => window.clearInterval(id);
  }, [sbdTimer]);

  // Local execution state synchronized to activeBlock
  const [workingLoad, setWorkingLoad] = useState<number>(
    activeBlock?.roundedWorkingLoad || 100
  );
  const [catLoad, setCatLoad] = useState<number>(
    activeBlock?.catWorkingLoadRounded || 70
  );
  const [showPlateModal, setShowPlateModal] = useState<boolean>(false);
  const [plateWeightTarget, setPlateWeightTarget] = useState<number>(100);
  const [showGuidance, setShowGuidance] = useState<boolean>(false);
  const [variationMaxInput, setVariationMaxInput] = useState<string>('');

  // Missed rep / difficulty modals
  const [showMissedModal, setShowMissedModal] = useState<boolean>(false);
  const [missedReason, setMissedReason] = useState<AdjustmentReason>('Insufficient strength');
  const [missedNotes, setMissedNotes] = useState<string>('');
  const [missedOmitCat, setMissedOmitCat] = useState<boolean>(true);
  const [missedEndLift, setMissedEndLift] = useState<boolean>(false);

  const [showDifficultyModal, setShowDifficultyModal] = useState<boolean>(false);
  const [difficultyAction, setDifficultyAction] = useState<AutoregulationEvent['actionTaken']>('reduce_singles');
  const [difficultyReason, setDifficultyReason] = useState<AdjustmentReason>('Technical breakdown');
  const [difficultyNotes, setDifficultyNotes] = useState<string>('');
  const [reducedSinglesTarget, setReducedSinglesTarget] = useState<number>(6);
  const [reducedLoadValue, setReducedLoadValue] = useState<number>(0);

  // CAT stage inputs
  const [catSetRepsInput, setCatSetRepsInput] = useState<number>(3);
  const [catQualityInput, setCatQualityInput] = useState<MovementQualityRating>('fast_consistent');
  const [showVelocityFields, setShowVelocityFields] = useState<boolean>(false);
  const [firstRepVel, setFirstRepVel] = useState<string>('');
  const [avgVel, setAvgVel] = useState<string>('');
  const [bestVel, setBestVel] = useState<string>('');
  const [velocityPromptBanner, setVelocityPromptBanner] = useState<string | null>(null);
  const [catStopPrompt, setCatStopPrompt] = useState<string | null>(null);
  const [forceShowCatInReload, setForceShowCatInReload] = useState<boolean>(false);

  const [switchLibraryOpen, setSwitchLibraryOpen] = useState<boolean>(false);
  const [stepPctEditOpen, setStepPctEditOpen] = useState<boolean>(false);
  const [stepPctInput, setStepPctInput] = useState<string>('');
  const [amrapRepsInput, setAmrapRepsInput] = useState<string>('');
  const [elapsedClockSec, setElapsedClockSec] = useState<number>(0);

  useBackHandler(showMissedModal, () => setShowMissedModal(false));
  useBackHandler(showDifficultyModal, () => setShowDifficultyModal(false));

  useEffect(() => {
    if (!activeBlock) return;
    setWorkingLoad(activeBlock.roundedWorkingLoad);
    setCatLoad(activeBlock.catWorkingLoadRounded || Math.round(activeBlock.referenceMaxSnapshot * 0.6));
    setReducedLoadValue(Math.max(increment, activeBlock.roundedWorkingLoad - increment * 2));
    setReducedSinglesTarget(Math.max(1, activeBlock.completedRepsTotal + 1));
    setCatSetRepsInput(activeBlock.catPrescribedReps || 3);
    setForceShowCatInReload(false);
    setCatStopPrompt(null);
    setVelocityPromptBanner(null);
    setStepPctEditOpen(false);
    setAmrapRepsInput(activeBlock.amrapReps !== undefined ? String(activeBlock.amrapReps) : '');
  }, [activeBlock?.id, increment]);

  useEffect(() => {
    if (!activeBlock?.startedAtMs || activeBlock.terminatedEarly) return;
    const syncElapsed = () => {
      const start = activeBlock.startedAtMs || Date.now();
      setElapsedClockSec(Math.max(0, Math.floor((Date.now() - start) / 1000)));
    };
    syncElapsed();
    const tid = window.setInterval(syncElapsed, 1000);
    return () => window.clearInterval(tid);
  }, [activeBlock?.id, activeBlock?.startedAtMs, activeBlock?.terminatedEarly]);

  if (!activeWorkoutSession || !activeBlock || !weekSpec) {
    return null;
  }

  const activeProtocolConfig: ClusterProtocolConfig =
    activeBlock.performedProtocolConfig || weekPrescriptionToProtocolConfig(weekSpec);

  const plan = buildProtocolExecutionPlan({
    config: activeProtocolConfig,
    referenceMax: activeBlock.referenceMaxSnapshot,
    unit: profile.unit,
    increment,
    stepPercentOverrides: activeBlock.stepPercentOverrides,
    stepLoadOverrides: activeBlock.stepLoadOverrides,
  });

  const exerciseDef = allExercises.find((e) => e.id === activeBlock.exerciseId);
  const protocolWarnings = getProtocolSafetyWarnings({
    config: activeProtocolConfig,
    exercise: exerciseDef,
    isPrimarySbd: true,
  });
  const fatigueWarning = getCATFatigueWarning(weekSpec);

  const isReloadMode =
    activeBlock.protocolUsed === 'reload' ||
    (activeBlock.protocolUsed === 'hcs' && weekSpec.reload.enabled);
  const isCatOnlyMode = activeBlock.protocolUsed === 'cat_only';
  const isMentzerMode = activeBlock.protocolUsed === 'mentzer_cluster';
  const isEccentricMode = activeBlock.protocolUsed === 'eccentric_overload';
  const isGiantMode = activeBlock.protocolUsed === 'giant_cluster';
  const isMaximalSinglesMode = activeBlock.protocolUsed === 'maximal_singles';
  const isHscsMode = activeBlock.protocolUsed === 'hscs';
  const isJscsMode = activeBlock.protocolUsed === 'jscs';

  const mentzerSafetyPending =
    isMentzerMode &&
    (!activeProtocolConfig.extremeRiskAcknowledged || !activeProtocolConfig.supervisionConfirmed);
  const eccentricSafetyPending =
    isEccentricMode &&
    (!activeProtocolConfig.eccentricEquipmentConfirmed ||
      !activeProtocolConfig.eccentricRackConfirmed ||
      !activeProtocolConfig.eccentricSpotterConfirmed);
  const safetyBlocked = mentzerSafetyPending || eccentricSafetyPending;

  const completedSteps = activeBlock.repRecords.filter((r) => r.status === 'completed');
  const missedSteps = activeBlock.repRecords.filter((r) => r.status === 'missed');
  const totalPrescribedSteps = plan.steps.length;
  const currentStepIndex = activeBlock.repRecords.length; // Next 0-based index
  const activeStep = plan.steps[currentStepIndex];

  // Keep local workingLoad synced automatically when stepping through descending / custom-% steps
  const activeStepTargetLoad =
    activeStep && activeStep.roundedLoad > 0 ? activeStep.roundedLoad : workingLoad;

  const isClusterFinished =
    isReloadMode
      ? (activeBlock.reloadSets || []).filter((r) => r.completed).length >= weekSpec.reload.sets
      : isCatOnlyMode
      ? true
      : activeBlock.terminatedEarly ||
        (!plan.isOpenEnded &&
          (activeBlock.completedRepsTotal >= activeBlock.prescribedRepsTotal ||
            currentStepIndex >= totalPrescribedSteps)) ||
        (Boolean(plan.isOpenEnded) && currentStepIndex >= totalPrescribedSteps);

  const isCatAvailable =
    (activeBlock.catEnabledInSession || forceShowCatInReload) && !activeBlock.catTerminationReason;
  const catPrescribedSets = activeBlock.catPrescribedSets || weekSpec.cat.sets || 3;
  const catCompletedCount = activeBlock.catRecords.filter((c) => c.status === 'completed').length;
  const isCatFinished =
    !isCatAvailable ||
    Boolean(activeBlock.catTerminationReason) ||
    activeBlock.catRecords.length >= catPrescribedSets;

  const isBlockComplete = isClusterFinished && isCatFinished;

  // Quick update reference when a variation was selected with no preset 1RM
  const handleSaveVariationReference = () => {
    const val = parseFloat(variationMaxInput);
    if (!Number.isFinite(val) || val <= 0 || !liftCfg) return;
    setSbdReferenceMax(
      activeBlock.lift,
      val,
      'estimated_1rm',
      `Set variation 1RM for ${activeBlock.exerciseName} inside session`
    );
    const recalc = calculateSBDLoad(val, activeBlock.primaryTargetPercent, increment);
    const catRecalc = activeBlock.catTargetPercent
      ? calculateSBDLoad(val, activeBlock.catTargetPercent, increment)
      : null;

    upsertActiveSbdBlock({
      ...activeBlock,
      referenceMaxSnapshot: val,
      referenceSourceSnapshot: 'estimated_1rm',
      calculatedTargetLoadExact: recalc.exactTargetLoad,
      roundedWorkingLoad: recalc.roundedWorkingLoad,
      catTargetLoadExact: catRecalc?.exactTargetLoad,
      catWorkingLoadRounded: catRecalc?.roundedWorkingLoad,
    });
    setWorkingLoad(recalc.roundedWorkingLoad);
    if (catRecalc) setCatLoad(catRecalc.roundedWorkingLoad);
    setVariationMaxInput('');
  };

  // Update performedProtocolConfig mid-session (e.g., safety gates, step-down, open-ended singles)
  const updateActiveProtocolConfig = (patch: Partial<ClusterProtocolConfig>) => {
    upsertActiveSbdBlock({
      ...activeBlock,
      performedProtocolConfig: {
        ...activeProtocolConfig,
        ...patch,
      },
    });
  };

  // Override single-step % or working load cleanly
  const handleSaveCurrentStepPercent = () => {
    if (!activeStep) return;
    const pct = parseFloat(stepPctInput);
    if (!Number.isFinite(pct) || pct < 30 || pct > 120) return;
    const recalc = calculateSBDLoad(activeBlock.referenceMaxSnapshot, pct, increment);
    const nextOverrides = {
      ...(activeBlock.stepPercentOverrides || {}),
      [activeStep.stepNumber]: pct,
    };
    const nextLoadOverrides = { ...(activeBlock.stepLoadOverrides || {}) };
    delete nextLoadOverrides[activeStep.stepNumber];

    // If Mentzer descending, also sync descendingPercents slot so UI reflects the edit
    let nextCfg = activeProtocolConfig;
    if (isMentzerMode) {
      const nextDesc = [...activeProtocolConfig.descendingPercents];
      nextDesc[activeStep.stepNumber - 1] = pct;
      nextCfg = { ...activeProtocolConfig, descendingPercents: nextDesc };
    }

    upsertActiveSbdBlock({
      ...activeBlock,
      performedProtocolConfig: nextCfg,
      stepPercentOverrides: nextOverrides,
      stepLoadOverrides: nextLoadOverrides,
    });
    if (recalc.roundedWorkingLoad > 0) {
      setWorkingLoad(recalc.roundedWorkingLoad);
    }
    setStepPctEditOpen(false);
    setStepPctInput('');
  };

  // Voluntary stop (e.g. Maximal Singles or Giant Cluster completion without waiting for all slots)
  const handleVoluntaryTerminateCluster = (
    category: 'voluntary_termination' | 'time_expired' | 'completed',
    reasonText: string
  ) => {
    const nowIso = new Date().toISOString();
    const autoEvent: AutoregulationEvent = {
      id: `auto-vol-${Date.now()}`,
      sessionId: activeWorkoutSession.id,
      lift: activeBlock.lift,
      cycleNumber: activeBlock.cycleNumber,
      weekNumber: activeBlock.weekNumber,
      blockType: 'protocol',
      trigger: 'voluntary_stop',
      actionTaken: 'stop_cluster',
      reason: 'Voluntary stop to preserve quality',
      notes: reasonText,
      timestamp: nowIso,
    };

    upsertActiveSbdBlock({
      ...activeBlock,
      elapsedDurationSec: elapsedClockSec,
      terminatedEarly: category !== 'completed',
      terminationCategory: category,
      terminationReason: reasonText,
      autoregulationEvents: [autoEvent, ...(activeBlock.autoregulationEvents || [])],
    });
    skipSbdTimerState();
  };

  // Complete an individual single / structured cluster step
  const handleCompleteRepStep = () => {
    if (!activeStep || activeBlock.terminatedEarly || safetyBlocked) return;

    const effectiveStepReps = isHscsMode
      ? activeBlock.hscsCurrentTargetReps || activeStep.repsInStep
      : activeStep.repsInStep;
    const effectiveStepRest = isHscsMode
      ? activeBlock.hscsCurrentRestSec || activeStep.restAfterSec
      : activeStep.restAfterSec;
    const hasCustomLoad = activeBlock.stepLoadOverrides?.[activeStep.stepNumber];
    const usedLoad =
      hasCustomLoad !== undefined
        ? hasCustomLoad
        : isMentzerMode || activeBlock.stepPercentOverrides?.[activeStep.stepNumber]
        ? activeStep.roundedLoad || workingLoad
        : workingLoad;

    const nowIso = new Date().toISOString();
    const rec: ClusterRepRecord = {
      id: `rep-${activeBlock.id}-${activeStep.stepNumber}-${Date.now()}`,
      sessionId: activeWorkoutSession.id,
      lift: activeBlock.lift,
      exerciseId: activeBlock.exerciseId,
      cycleNumber: activeBlock.cycleNumber,
      weekNumber: activeBlock.weekNumber,
      phase: activeBlock.phase,
      protocolId: activeBlock.protocolUsed,
      prescribedPercent: activeStep.targetPercent,
      referenceMax: activeBlock.referenceMaxSnapshot,
      referenceSource: activeBlock.referenceSourceSnapshot,
      calculatedTargetLoad: activeStep.exactLoad || activeBlock.calculatedTargetLoadExact,
      roundedWorkingLoad: activeStep.roundedLoad || activeBlock.roundedWorkingLoad,
      actualLoad: usedLoad,
      eccentricTotalLoad: activeStep.eccentricTotalLoad,
      releaserLoad: activeStep.releaserLoad,
      repIndex: activeStep.stepNumber,
      clusterGroupIndex: activeStep.clusterGroupIndex,
      repsPerformed: effectiveStepReps,
      status: 'completed',
      rpe: activeBlock.blockRpe,
      timestamp: nowIso,
    };

    const nextReps = [...activeBlock.repRecords, rec];
    const nextCompletedTotal = activeBlock.completedRepsTotal + effectiveStepReps;

    // Pre-update local workingLoad to the next step's descending weight if applicable
    const nextStep = plan.steps[currentStepIndex + 1];
    if (isMentzerMode && nextStep && nextStep.roundedLoad > 0) {
      setWorkingLoad(nextStep.roundedLoad);
    }

    upsertActiveSbdBlock({
      ...activeBlock,
      repRecords: nextReps,
      completedRepsTotal: nextCompletedTotal,
      roundedWorkingLoad: usedLoad,
      elapsedDurationSec: elapsedClockSec,
      densitySetsCompleted: isGiantMode
        ? (activeBlock.densitySetsCompleted || 0) + 1
        : activeBlock.densitySetsCompleted,
    });

    vibrateDevice([35]);

    // Giant Cluster never forces artificial rest timers between sets
    if (isGiantMode) {
      return;
    }

    // Trigger appropriate timer cleanly
    if (activeStep.restAfterType === 'intra' && effectiveStepRest > 0) {
      startSbdRestTimer({
        mode: 'timer_a_intra',
        durationSec: effectiveStepRest,
        label: `Timer A · Intra-Cluster Rest (before Step ${activeStep.stepNumber + 1})`,
        lift: activeBlock.lift,
        sessionId: activeWorkoutSession.id,
      });
    } else if (activeStep.restAfterType === 'inter_cluster' && activeStep.restAfterSec > 0) {
      startSbdRestTimer({
        mode: 'timer_c_inter_cluster',
        durationSec: activeStep.restAfterSec,
        label: `Inter-Cluster Recovery (before Cluster ${activeStep.clusterGroupIndex + 1})`,
        lift: activeBlock.lift,
        sessionId: activeWorkoutSession.id,
      });
    } else if (activeStep.restAfterType === 'inter_block' && activeStep.restAfterSec > 0) {
      startSbdRestTimer({
        mode: 'timer_b_inter_block',
        durationSec: activeStep.restAfterSec,
        label: 'Timer B · Inter-Block Recovery before CAT',
        lift: activeBlock.lift,
        sessionId: activeWorkoutSession.id,
      });
    }
  };

  // Complete a Reload straight set (Week 4)
  const handleCompleteReloadSet = (setNum: number) => {
    const existing = activeBlock.reloadSets || [];
    if (existing.some((r) => r.setNumber === setNum && r.completed)) return;

    const newSet: ReloadSetRecord = {
      id: `reload-${activeBlock.id}-${setNum}-${Date.now()}`,
      setNumber: setNum,
      prescribedPercent: activeBlock.primaryTargetPercent,
      calculatedTargetLoad: activeBlock.calculatedTargetLoadExact,
      roundedWorkingLoad: activeBlock.roundedWorkingLoad,
      actualLoad: workingLoad,
      targetReps: weekSpec.reload.repsPerSet,
      completedReps: weekSpec.reload.repsPerSet,
      completed: true,
      rpe: activeBlock.blockRpe,
      timestamp: new Date().toISOString(),
    };

    const nextReloadSets = [...existing.filter((r) => r.setNumber !== setNum), newSet].sort(
      (a, b) => a.setNumber - b.setNumber
    );
    const totalDoneReps = nextReloadSets.reduce((sum, r) => sum + r.completedReps, 0);

    upsertActiveSbdBlock({
      ...activeBlock,
      reloadSets: nextReloadSets,
      completedRepsTotal: totalDoneReps,
    });

    if (setNum < weekSpec.reload.sets && weekSpec.reload.restSec > 0) {
      startSbdRestTimer({
        mode: 'reload_rest',
        durationSec: weekSpec.reload.restSec,
        label: `Reload Straight-Set Recovery (before Set ${setNum + 1})`,
        lift: activeBlock.lift,
        sessionId: activeWorkoutSession.id,
      });
    }
  };

  // Handle missed repetition (Part 8.2: immediate stop, not counted as completed)
  const handleConfirmMissedRep = () => {
    const nowIso = new Date().toISOString();
    const stepNum = activeStep?.stepNumber || activeBlock.repRecords.length + 1;
    const missedRec: ClusterRepRecord = {
      id: `rep-miss-${activeBlock.id}-${stepNum}-${Date.now()}`,
      sessionId: activeWorkoutSession.id,
      lift: activeBlock.lift,
      exerciseId: activeBlock.exerciseId,
      cycleNumber: activeBlock.cycleNumber,
      weekNumber: activeBlock.weekNumber,
      phase: activeBlock.phase,
      prescribedPercent: activeBlock.primaryTargetPercent,
      referenceMax: activeBlock.referenceMaxSnapshot,
      referenceSource: activeBlock.referenceSourceSnapshot,
      calculatedTargetLoad: activeBlock.calculatedTargetLoadExact,
      roundedWorkingLoad: activeBlock.roundedWorkingLoad,
      actualLoad: workingLoad,
      repIndex: stepNum,
      clusterGroupIndex: activeStep?.clusterGroupIndex || 1,
      repsPerformed: 0,
      status: 'missed',
      reason: missedReason,
      notes: missedNotes.trim() || undefined,
      timestamp: nowIso,
    };

    const isPainOrPosition =
      missedReason === 'Pain or discomfort' || missedReason === 'Loss of positioning';

    const autoEvent: AutoregulationEvent = {
      id: `auto-${Date.now()}`,
      sessionId: activeWorkoutSession.id,
      lift: activeBlock.lift,
      cycleNumber: activeBlock.cycleNumber,
      weekNumber: activeBlock.weekNumber,
      blockType: activeBlock.protocolUsed === 'strength_accumulation' ? 'strength_accumulation' : 'hcs',
      trigger: 'missed_rep',
      actionTaken: missedEndLift || isPainOrPosition ? 'end_lift_for_day' : missedOmitCat ? 'omit_cat' : 'stop_cluster',
      reason: missedReason,
      notes: missedNotes.trim() || undefined,
      painFlagged: missedReason === 'Pain or discomfort',
      timestamp: nowIso,
    };

    const omitCatNow = missedOmitCat || missedEndLift || isPainOrPosition;
    const catOmitted =
      omitCatNow && activeBlock.catEnabledInSession
        ? Math.max(0, (activeBlock.catPrescribedSets || 0) - activeBlock.catRecords.length)
        : activeBlock.catOmittedSets;

    upsertActiveSbdBlock({
      ...activeBlock,
      repRecords: [...activeBlock.repRecords, missedRec],
      missedRepsTotal: activeBlock.missedRepsTotal + 1,
      terminatedEarly: true,
      terminationReason: `Missed rep at Step ${stepNum}: ${missedReason}`,
      catEnabledInSession: omitCatNow ? false : activeBlock.catEnabledInSession,
      catOmittedSets: catOmitted,
      catTerminationReason: omitCatNow ? `CAT omitted following missed single (${missedReason})` : activeBlock.catTerminationReason,
      autoregulationEvents: [autoEvent, ...activeBlock.autoregulationEvents],
    });

    skipSbdTimerState();
    setShowMissedModal(false);
    setMissedNotes('');
  };

  // Handle difficulty / autoregulation reporting (Part 8.3)
  const handleConfirmDifficultyAdjustment = () => {
    const nowIso = new Date().toISOString();
    const autoEvent: AutoregulationEvent = {
      id: `auto-diff-${Date.now()}`,
      sessionId: activeWorkoutSession.id,
      lift: activeBlock.lift,
      cycleNumber: activeBlock.cycleNumber,
      weekNumber: activeBlock.weekNumber,
      blockType: activeBlock.protocolUsed === 'strength_accumulation' ? 'strength_accumulation' : 'hcs',
      trigger: 'difficulty_reported',
      actionTaken: difficultyAction,
      reason: difficultyReason,
      notes: difficultyNotes.trim() || undefined,
      rpe: activeBlock.blockRpe,
      painFlagged: difficultyReason === 'Pain or discomfort',
      timestamp: nowIso,
    };

    let nextPrescribed = activeBlock.prescribedRepsTotal;
    let nextTerminated = activeBlock.terminatedEarly;
    let nextTermReason = activeBlock.terminationReason;
    let nextCatEnabled = activeBlock.catEnabledInSession;
    let nextCatOmitted = activeBlock.catOmittedSets || 0;
    let nextCatReason = activeBlock.catTerminationReason;

    if (difficultyAction === 'reduce_singles') {
      nextPrescribed = Math.max(activeBlock.completedRepsTotal, reducedSinglesTarget);
    } else if (difficultyAction === 'reduce_load') {
      setWorkingLoad(reducedLoadValue);
    } else if (difficultyAction === 'omit_cat') {
      nextCatEnabled = false;
      nextCatOmitted = Math.max(0, (activeBlock.catPrescribedSets || 0) - activeBlock.catRecords.length);
      nextCatReason = `CAT omitted by autoregulation (${difficultyReason})`;
    } else if (difficultyAction === 'end_lift_for_day') {
      nextTerminated = true;
      nextTermReason = `Lift ended early: ${difficultyReason}`;
      nextCatEnabled = false;
      nextCatOmitted = Math.max(0, (activeBlock.catPrescribedSets || 0) - activeBlock.catRecords.length);
      nextCatReason = `Lift ended early (${difficultyReason})`;
      skipSbdTimerState();
    }

    upsertActiveSbdBlock({
      ...activeBlock,
      prescribedRepsTotal: nextPrescribed,
      terminatedEarly: nextTerminated,
      terminationReason: nextTermReason,
      catEnabledInSession: nextCatEnabled,
      catOmittedSets: nextCatOmitted,
      catTerminationReason: nextCatReason,
      autoregulationEvents: [autoEvent, ...activeBlock.autoregulationEvents],
    });

    setShowDifficultyModal(false);
    setDifficultyNotes('');
  };

  // Block-end RPE recording (Part 8.1)
  const handleSelectBlockRpe = (rpeVal: number) => {
    upsertActiveSbdBlock({
      ...activeBlock,
      blockRpe: rpeVal,
    });
  };

  // Log a CAT set (Part 4 & 10.5)
  const handleCompleteCatSet = () => {
    const nextSetNumber = activeBlock.catRecords.length + 1;
    const fVel = firstRepVel ? parseFloat(firstRepVel) : undefined;
    const aVel = avgVel ? parseFloat(avgVel) : undefined;
    const bVel = bestVel ? parseFloat(bestVel) : undefined;

    const baselineVel = bVel ?? fVel;
    const computedLoss = calculateVelocityLossPercent(baselineVel, aVel);

    const isDeteriorated =
      catQualityInput === 'significant_speed_drop' || catQualityInput === 'technique_deterioration';

    const thresholdPct = weekSpec.cat.velocityLossThresholdPercent || 12;
    const thresholdCrossed = typeof computedLoss === 'number' && computedLoss >= thresholdPct;

    const catRecord: CATSetRecord = {
      id: `cat-${activeBlock.id}-${nextSetNumber}-${Date.now()}`,
      sessionId: activeWorkoutSession.id,
      lift: activeBlock.lift,
      exerciseId: activeBlock.exerciseId,
      cycleNumber: activeBlock.cycleNumber,
      weekNumber: activeBlock.weekNumber,
      setNumber: nextSetNumber,
      prescribedPercent: activeBlock.catTargetPercent || weekSpec.cat.targetPercent,
      referenceMax: activeBlock.referenceMaxSnapshot,
      calculatedTargetLoad: activeBlock.catTargetLoadExact || catLoad,
      roundedWorkingLoad: activeBlock.catWorkingLoadRounded || catLoad,
      actualLoad: catLoad,
      targetReps: activeBlock.catPrescribedReps || weekSpec.cat.repsPerSet,
      completedReps: catSetRepsInput,
      status: isDeteriorated ? 'terminated_early' : 'completed',
      movementQuality: catQualityInput,
      firstRepVelocity: Number.isFinite(fVel) ? fVel : undefined,
      avgVelocity: Number.isFinite(aVel) ? aVel : undefined,
      bestVelocity: Number.isFinite(bVel) ? bVel : undefined,
      velocityLossPercent: computedLoss,
      timestamp: new Date().toISOString(),
    };

    const remainingSetsAfterThis = Math.max(0, catPrescribedSets - nextSetNumber);
    let catTermReason = activeBlock.catTerminationReason;
    let omittedCount = activeBlock.catOmittedSets || 0;
    const newEvents = [...activeBlock.autoregulationEvents];

    if (isDeteriorated) {
      catTermReason =
        catQualityInput === 'technique_deterioration'
          ? 'Technique deterioration reported'
          : 'Significant speed deterioration reported';
      omittedCount = remainingSetsAfterThis;
      setCatStopPrompt(
        `${catTermReason}. Recommended ending CAT now — ${remainingSetsAfterThis} remaining set${
          remainingSetsAfterThis === 1 ? '' : 's'
        } recorded as omitted.`
      );
      newEvents.unshift({
        id: `auto-cat-${Date.now()}`,
        sessionId: activeWorkoutSession.id,
        lift: activeBlock.lift,
        cycleNumber: activeBlock.cycleNumber,
        weekNumber: activeBlock.weekNumber,
        blockType: 'cat',
        trigger: 'cat_deterioration',
        actionTaken: 'omit_cat',
        reason:
          catQualityInput === 'technique_deterioration'
            ? 'Technical breakdown'
            : 'Insufficient strength',
        notes: catTermReason,
        timestamp: new Date().toISOString(),
      });
    } else if (thresholdCrossed) {
      setVelocityPromptBanner(
        `Measured velocity loss (${computedLoss}%) reached your ${thresholdPct}% reassessment threshold. Stop CAT if bar speed or mechanics drop further.`
      );
    } else {
      setVelocityPromptBanner(null);
    }

    upsertActiveSbdBlock({
      ...activeBlock,
      catRecords: [...activeBlock.catRecords, catRecord],
      catOmittedSets: omittedCount,
      catTerminationReason: catTermReason,
      autoregulationEvents: newEvents,
    });

    if (!isDeteriorated && nextSetNumber < catPrescribedSets && weekSpec.cat.restSec > 0) {
      startSbdRestTimer({
        mode: 'cat_rest',
        durationSec: weekSpec.cat.restSec,
        label: `CAT Rest Interval (before Speed Set ${nextSetNumber + 1})`,
        lift: activeBlock.lift,
        sessionId: activeWorkoutSession.id,
      });
    } else {
      skipSbdTimerState();
    }

    // Clear manual velocity inputs for next set without ever fabricating
    setFirstRepVel('');
    setAvgVel('');
    setBestVel('');
  };

  const handleStopCatEarly = (reason: string) => {
    const remaining = Math.max(0, catPrescribedSets - activeBlock.catRecords.length);
    upsertActiveSbdBlock({
      ...activeBlock,
      catOmittedSets: remaining,
      catTerminationReason: reason,
    });
    skipSbdTimerState();
    setCatStopPrompt(null);
  };

  const rpeInfo = activeBlock.blockRpe ? getRPEInterpretation(activeBlock.blockRpe) : null;
  const totalTonnageCompleted =
    activeBlock.repRecords
      .filter((r) => r.status === 'completed')
      .reduce((acc, r) => acc + r.actualLoad * r.repsPerformed, 0) +
    (activeBlock.reloadSets || [])
      .filter((r) => r.completed)
      .reduce((acc, r) => acc + r.actualLoad * r.completedReps, 0) +
    activeBlock.catRecords
      .filter((c) => c.status === 'completed')
      .reduce((acc, c) => acc + c.actualLoad * c.completedReps, 0);

  return (
    <div className="space-y-4">
      {/* Multi-Lift Selector (when custom splits map more than 1 primary lift to the day) */}
      {blocks.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {blocks.map((blk) => {
            const active = blk.lift === activeBlock.lift;
            const blkDone = blk.completedRepsTotal > 0;
            return (
              <button
                key={blk.id}
                onClick={() => setSelectedLift(blk.lift)}
                className={`px-3.5 py-2 rounded-xl text-xs font-mono font-bold whitespace-nowrap border transition-all flex items-center gap-1.5 min-h-[44px] ${
                  active
                    ? 'bg-cta text-cta-ink border-cta shadow-sm'
                    : 'bg-surface text-ink-2 border-ctrl hover:border-gold'
                }`}
              >
                <span>{SBD_LIFT_LABELS[blk.lift]}</span>
                {blkDone && <CheckCircle2 className="w-3.5 h-3.5 text-ok" />}
              </button>
            );
          })}
        </div>
      )}

      {/* ================================================================
          10.1 SBD WORKOUT PROGRAMMING CARD
         ================================================================ */}
      <section className="bg-surface border border-line rounded-3xl p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex items-start justify-between gap-3 border-b border-line pb-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-gold-text">
                SYSTEM A · CYCLE {activeBlock.cycleNumber} · WEEK {activeBlock.weekNumber} OF 4
              </span>
              <span className="text-[10px] font-mono text-muted">
                · {activeBlock.phase}
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-black uppercase tracking-tight text-ink mt-0.5 leading-none">
              {activeBlock.exerciseName} —{' '}
              <span className="text-gold-text">
                {activeBlock.protocolNameUsed ||
                  (isReloadMode
                    ? 'RELOAD'
                    : activeBlock.protocolUsed === 'strength_accumulation'
                    ? 'STRENGTH ACCUMULATION'
                    : isCatOnlyMode
                    ? 'CAT SPEED FOCUS'
                    : getProtocolDisplayName(activeBlock.protocolUsed))}
              </span>
            </h2>
            <p className="text-[11px] font-mono text-muted mt-1 flex items-center gap-2">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3" /> Block Time: {formatCountdown(elapsedClockSec)}
              </span>
              {activeBlock.stepPercentOverrides &&
                Object.keys(activeBlock.stepPercentOverrides).length > 0 && (
                  <span className="text-gold-text font-bold">· Live Edited</span>
                )}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setSwitchLibraryOpen(true)}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-linen hover:bg-track border border-ctrl text-ink text-xs font-mono font-bold flex items-center gap-1.5"
              title="Switch Cluster Protocol Mid-Session"
            >
              <Layers className="w-4 h-4 text-gold-text" />
              <span className="hidden sm:inline">Switch Protocol</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPlateWeightTarget(workingLoad);
                setShowPlateModal(true);
              }}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-canvas hover:bg-linen border border-ctrl text-ink-2 hover:text-ink text-xs font-mono font-bold flex items-center gap-1.5 shrink-0 active:scale-95 transition-all"
              title="Plate Calculator"
            >
              <Calculator className="w-4 h-4 text-gold-text" />
              <span>Plates</span>
            </button>
          </div>
        </div>

        {/* Protocol-specific Warnings (Poliquin Fatigue, Mentzer Extreme, Eccentric Releasers, HSCS/JSCS SBD Caution) */}
        {protocolWarnings.map((pw, idx) => (
          <div
            key={idx}
            className={`p-3 rounded-2xl border flex items-start gap-2.5 text-xs ${
              pw.severity === 'danger'
                ? 'bg-danger-soft border-danger/30 text-danger'
                : pw.severity === 'warn'
                ? 'bg-gold-soft border-gold/40 text-gold-text'
                : 'bg-info-soft border-info/30 text-info'
            }`}
          >
            {pw.severity === 'danger' ? (
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <div>
              <p className="font-mono font-black uppercase text-[10px]">{pw.title}</p>
              <p className="leading-relaxed mt-0.5">{pw.message}</p>
            </div>
          </div>
        ))}

        {/* Pre-Start Safety Gates for Mentzer Descending & Eccentric Overload */}
        {mentzerSafetyPending && (
          <div className="p-3.5 rounded-2xl bg-danger-soft border border-danger-border space-y-2 text-xs text-ink">
            <p className="font-mono font-black uppercase text-[11px] text-danger">
              Confirmation Required Before Logging Mentzer Descending Cluster
            </p>
            <label className="flex items-start gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(activeProtocolConfig.extremeRiskAcknowledged)}
                onChange={(e) =>
                  updateActiveProtocolConfig({ extremeRiskAcknowledged: e.target.checked })
                }
                className="mt-0.5 w-4 h-4 accent-amber-600"
              />
              <span>
                Acknowledge near-100% descending maximal load risk & immediate stop on miss/pain.
              </span>
            </label>
            <label className="flex items-start gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(activeProtocolConfig.supervisionConfirmed)}
                onChange={(e) =>
                  updateActiveProtocolConfig({ supervisionConfirmed: e.target.checked })
                }
                className="mt-0.5 w-4 h-4 accent-amber-600"
              />
              <span>Confirm spotters, rack safety pins, and rapid plate-stripping readiness.</span>
            </label>
          </div>
        )}

        {eccentricSafetyPending && (
          <div className="p-3.5 rounded-2xl bg-danger-soft border border-danger-border space-y-2 text-xs text-ink">
            <p className="font-mono font-black uppercase text-[11px] text-danger">
              Hardware & Spotter Gate Required (Standard Barbell Auto-Prescription Blocked)
            </p>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(activeProtocolConfig.eccentricEquipmentConfirmed)}
                onChange={(e) =>
                  updateActiveProtocolConfig({ eccentricEquipmentConfirmed: e.target.checked })
                }
                className="w-4 h-4 accent-amber-600"
              />
              <span>Certified weight releasers installed</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(activeProtocolConfig.eccentricRackConfirmed)}
                onChange={(e) =>
                  updateActiveProtocolConfig({ eccentricRackConfirmed: e.target.checked })
                }
                className="w-4 h-4 accent-amber-600"
              />
              <span>Rack safety pins positioned</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(activeProtocolConfig.eccentricSpotterConfirmed)}
                onChange={(e) =>
                  updateActiveProtocolConfig({ eccentricSpotterConfirmed: e.target.checked })
                }
                className="w-4 h-4 accent-amber-600"
              />
              <span>Trained spotters present</span>
            </label>
          </div>
        )}

        {/* Dual Eccentric Overload Telemetry Strip */}
        {isEccentricMode && plan.isEccentricDualLoad && (
          <div className="grid grid-cols-3 gap-2 bg-linen border border-line rounded-2xl p-3 text-center text-xs font-mono">
            <div>
              <span className="text-[10px] text-muted uppercase block">Bar (Concentric ↑)</span>
              <strong className="text-ink text-sm">
                {plan.concentricBarLoad} {profile.unit}
              </strong>
            </div>
            <div>
              <span className="text-[10px] text-muted uppercase block">Releaser Pair +</span>
              <strong className="text-gold-text text-sm">
                {plan.releaserLoad} {profile.unit}
              </strong>
            </div>
            <div>
              <span className="text-[10px] text-muted uppercase block">Total Eccentric ↓</span>
              <strong className="text-danger text-sm">
                {plan.totalEccentricLoad} {profile.unit}
              </strong>
            </div>
          </div>
        )}

        {/* Unset Variation 1RM Guard (Part 9.3) */}
        {effRef?.isVariationUnset && activeBlock.referenceMaxSnapshot <= 0 && (
          <div className="p-3.5 rounded-2xl bg-danger-soft border border-danger-border space-y-2">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-danger shrink-0 mt-0.5" />
              <div className="text-xs text-ink">
                <strong className="font-mono uppercase text-[11px] text-danger block">
                  Variation Strength Reference Required
                </strong>
                You switched to <strong>{activeBlock.exerciseName}</strong>. Primary lift 1RM is not silently copied to variations — enter your reference 1RM/e1RM below to compute working weights.
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                step="0.5"
                value={variationMaxInput}
                onChange={(e) => setVariationMaxInput(e.target.value)}
                placeholder={`Enter ${profile.unit} reference`}
                className="flex-1 px-3 py-2 rounded-xl bg-surface border border-ctrl text-xs font-mono text-ink"
              />
              <button
                type="button"
                onClick={handleSaveVariationReference}
                className="px-4 py-2 rounded-xl bg-cta text-cta-ink font-mono text-xs font-bold min-h-[40px]"
              >
                Set Reference
              </button>
            </div>
          </div>
        )}

        {/* Prescription Overview Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
          <div className="p-2.5 rounded-2xl bg-canvas border border-line">
            <span className="text-[10px] text-muted uppercase block">
              {SOURCE_LABELS[activeBlock.referenceSourceSnapshot] || 'Reference'}
            </span>
            <strong className="text-ink text-sm tabular-nums">
              {activeBlock.referenceMaxSnapshot} {profile.unit}
            </strong>
            <span className="text-[10px] text-gold-text block">
              Target {activeBlock.primaryTargetPercent}% ({activeBlock.calculatedTargetLoadExact} {profile.unit})
            </span>
          </div>

          <div className="p-2.5 rounded-2xl bg-canvas border border-line">
            <span className="text-[10px] text-muted uppercase block">Working Load</span>
            <strong className="text-gold-text text-base tabular-nums font-bold">
              {activeBlock.roundedWorkingLoad} {profile.unit}
            </strong>
            <span className="text-[10px] text-muted block">
              Rounded to {increment} {profile.unit}
            </span>
          </div>

          <div className="p-2.5 rounded-2xl bg-canvas border border-line">
            <span className="text-[10px] text-muted uppercase block">Prescription</span>
            <strong className="text-ink text-sm">{plan.modeLabel}</strong>
            <span className="text-[10px] text-muted block">
              {isReloadMode
                ? `Rest ${weekSpec.reload.restSec}s`
                : isCatOnlyMode
                ? `${catPrescribedSets} × ${weekSpec.cat.repsPerSet} speed`
                : `Intra ${plan.intraRestSec}s${plan.interBlockRestSec > 0 ? ` · Block ${Math.round(plan.interBlockRestSec / 60)}m` : ''}`}
            </span>
          </div>

          <div className="p-2.5 rounded-2xl bg-canvas border border-line">
            <span className="text-[10px] text-muted uppercase block">CAT Follow-Up</span>
            {activeBlock.catEnabledInSession ? (
              <>
                <strong className="text-info text-sm">
                  {catPrescribedSets} × {activeBlock.catPrescribedReps} @ {activeBlock.catTargetPercent}%
                </strong>
                <span className="text-[10px] text-muted block">
                  {activeBlock.catWorkingLoadRounded} {profile.unit} · {weekSpec.cat.restSec}s rest
                </span>
              </>
            ) : (
              <>
                <strong className="text-ink-2 text-sm">
                  {isReloadMode ? 'Omitted (Reload)' : 'Off'}
                </strong>
                <span className="text-[10px] text-muted block">
                  {activeBlock.catTerminationReason || 'Preserves recovery'}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Collapsible Execution Guidance */}
        <div>
          <button
            type="button"
            onClick={() => setShowGuidance((v) => !v)}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-linen/70 hover:bg-linen border border-line text-[11px] font-mono text-ink-2 transition-colors"
          >
            <span className="flex items-center gap-1.5 font-semibold">
              <Info className="w-3.5 h-3.5 text-gold-text" />
              {isReloadMode ? 'Reload & Recovery Standards' : 'Cluster & CAT Execution Standards'}
            </span>
            <ChevronDown className={`w-4 h-4 transition-transform ${showGuidance ? 'rotate-180' : ''}`} />
          </button>

          {showGuidance && (
            <div className="mt-2 p-3 rounded-2xl bg-canvas border border-line text-[11px] text-ink-2 space-y-1.5 leading-relaxed">
              {isReloadMode ? (
                <>
                  <p>• Perform conventional straight sets with submaximal speed and crisp mechanics.</p>
                  <p>• CAT is removed by default so systemic fatigue dissipates before next cycle&apos;s strength assessment.</p>
                </>
              ) : (
                <>
                  <p>• Prioritise crisp setup and consistent technique; do not turn singles into maximal grinders.</p>
                  <p>• Stop the cluster immediately if a repetition is missed or technique breaks down noticeably.</p>
                  <p>• Prescribed singles are adaptive targets, not compulsory targets at the cost of positioning or pain.</p>
                  {activeBlock.catEnabledInSession && (
                    <p>• CAT: Maximal concentric acceleration with submaximal load; controlled eccentric; stop if bar speed degrades.</p>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </section>

      {/* ================================================================
          10.4 PERSISTENT LIVE DUAL TIMER CONSOLE
         ================================================================ */}
      {sbdTimer.mode !== 'idle' && (
        <section
          className={`rounded-3xl p-4 border shadow-sm space-y-3 transition-colors ${
            timerRemaining === 0
              ? 'bg-ok-soft border-ok-border'
              : sbdTimer.mode === 'timer_b_inter_block'
              ? 'bg-info-soft border-info-border'
              : 'bg-surface border-gold/60'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  timerRemaining === 0
                    ? 'bg-ok-solid text-white'
                    : sbdTimer.mode === 'timer_b_inter_block'
                    ? 'bg-info-solid text-white'
                    : 'bg-gold text-gold-ink'
                }`}
              >
                <Timer className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-mono uppercase tracking-wider text-muted block truncate">
                  {sbdTimer.mode === 'timer_a_intra'
                    ? 'Timer A · Intra-Cluster'
                    : sbdTimer.mode === 'timer_b_inter_block'
                    ? 'Timer B · Inter-Block Recovery'
                    : sbdTimer.mode === 'timer_c_inter_cluster'
                    ? 'Inter-Cluster Rest'
                    : sbdTimer.mode === 'cat_rest'
                    ? 'CAT Recovery Timer'
                    : sbdTimer.mode === 'density_window'
                    ? 'Giant Cluster Density Window'
                    : sbdTimer.mode === 'commercial_block'
                    ? 'Commercial Gym Block Timer'
                    : 'Reload Set Recovery'}
                </span>
                <p className="text-xs font-mono font-bold text-ink truncate">
                  {timerRemaining === 0 ? 'Interval Complete — Next Action Ready' : sbdTimer.label}
                </p>
              </div>
            </div>

            <div className="text-right shrink-0">
              <span
                className={`font-display text-4xl font-black tabular-nums leading-none ${
                  timerRemaining === 0
                    ? 'text-ok'
                    : timerRemaining <= 5
                    ? 'text-gold-text'
                    : 'text-ink'
                }`}
              >
                {formatCountdown(timerRemaining)}
              </span>
            </div>
          </div>

          {/* Timer Controls: Pause/Resume, -15s, +15s, Reset, Skip */}
          <div className="grid grid-cols-5 gap-1.5 font-mono text-xs">
            <button
              type="button"
              onClick={() => adjustSbdTimerState(-15)}
              className="min-h-[44px] rounded-xl bg-surface hover:bg-linen border border-ctrl text-ink font-bold active:scale-95 transition-all"
            >
              -15s
            </button>
            <button
              type="button"
              onClick={sbdTimer.isRunning ? pauseSbdTimerState : resumeSbdTimerState}
              disabled={timerRemaining === 0 && !sbdTimer.isRunning}
              className="min-h-[44px] rounded-xl bg-cta text-cta-ink font-bold flex items-center justify-center gap-1 disabled:opacity-40 active:scale-95 transition-all"
            >
              {sbdTimer.isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{sbdTimer.isRunning ? 'Pause' : 'Go'}</span>
            </button>
            <button
              type="button"
              onClick={() => adjustSbdTimerState(15)}
              className="min-h-[44px] rounded-xl bg-surface hover:bg-linen border border-ctrl text-ink font-bold active:scale-95 transition-all"
            >
              +15s
            </button>
            <button
              type="button"
              onClick={() => resetSbdTimerState()}
              className="min-h-[44px] rounded-xl bg-surface hover:bg-linen border border-ctrl text-ink-2 flex items-center justify-center active:scale-95 transition-all"
              title="Reset Timer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={skipSbdTimerState}
              className="min-h-[44px] rounded-xl bg-surface hover:bg-linen border border-ctrl text-gold-text font-bold flex items-center justify-center gap-1 active:scale-95 transition-all"
            >
              <SkipForward className="w-3.5 h-3.5" />
              <span>Skip</span>
            </button>
          </div>
        </section>
      )}

      {/* ================================================================
          STAGE 1A: RELOAD WEEK 4 STRAIGHT SETS MODE
         ================================================================ */}
      {isReloadMode && (
        <section className="bg-surface border border-line rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-info font-bold block">
                Week 4 Fatigue Reduction
              </span>
              <h3 className="font-display text-xl uppercase font-black text-ink">
                Conventional Straight Sets ({weekSpec.reload.sets} × {weekSpec.reload.repsPerSet})
              </h3>
            </div>
            <span className="text-xs font-mono font-bold text-ink-2 tabular-nums">
              {workingLoad} {profile.unit}
            </span>
          </div>

          {/* Load Adjustor */}
          <div className="flex items-center justify-between gap-2 bg-canvas border border-ctrl rounded-2xl p-2.5">
            <button
              type="button"
              onClick={() => setWorkingLoad((w) => Math.max(increment, +(w - increment).toFixed(2)))}
              className="min-w-[48px] min-h-[48px] rounded-xl bg-surface border border-ctrl text-ink flex items-center justify-center active:scale-95"
            >
              <Minus className="w-5 h-5" />
            </button>
            <div className="text-center">
              <span className="text-[10px] font-mono text-muted uppercase block">Reload Load</span>
              <span className="font-display text-3xl font-black text-ink tabular-nums">
                {workingLoad} {profile.unit}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setWorkingLoad((w) => +(w + increment).toFixed(2))}
              className="min-w-[48px] min-h-[48px] rounded-xl bg-surface border border-ctrl text-ink flex items-center justify-center active:scale-95"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>

          <div className="space-y-2">
            {Array.from({ length: weekSpec.reload.sets }).map((_, idx) => {
              const sNum = idx + 1;
              const done = (activeBlock.reloadSets || []).find((r) => r.setNumber === sNum && r.completed);
              return (
                <div
                  key={sNum}
                  className={`flex items-center justify-between p-3 rounded-2xl border transition-all ${
                    done ? 'bg-ok-soft border-ok-border' : 'bg-canvas border-ctrl'
                  }`}
                >
                  <div className="font-mono text-xs">
                    <span className="font-bold text-ink block">
                      Straight Set {sNum} of {weekSpec.reload.sets}
                    </span>
                    <span className="text-muted">
                      {done ? `${done.actualLoad} ${profile.unit} × ${done.completedReps} reps logged` : `${workingLoad} ${profile.unit} × ${weekSpec.reload.repsPerSet} reps @ ${activeBlock.primaryTargetPercent}%`}
                    </span>
                  </div>
                  {done ? (
                    <span className="text-xs font-mono font-bold text-ok flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4" /> Done
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleCompleteReloadSet(sNum)}
                      className="min-h-[44px] px-4 rounded-xl bg-cta text-cta-ink font-mono text-xs font-bold active:scale-95 transition-all"
                    >
                      Complete Set {sNum}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {!activeBlock.catEnabledInSession && !forceShowCatInReload && (
            <div className="flex items-center justify-between text-[11px] font-mono text-muted pt-1">
              <span>CAT omitted by default during Reload week.</span>
              <button
                type="button"
                onClick={() => setForceShowCatInReload(true)}
                className="text-gold-text underline font-semibold"
              >
                Enable Optional CAT
              </button>
            </div>
          )}
        </section>
      )}

      {/* ================================================================
          STAGE 1B: ACTIVE EXTENDED SINGLES / CLUSTER EXECUTION
         ================================================================ */}
      {!isReloadMode && !isCatOnlyMode && (
        <section className="bg-surface border border-line rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
          {/* 10.3 Visual Progress Indicator Dots */}
          <div>
            <div className="flex items-center justify-between text-xs font-mono mb-2">
              <span className="font-bold text-ink">
                Cluster Progress: {activeBlock.completedRepsTotal} / {activeBlock.prescribedRepsTotal} reps
              </span>
              <span className="text-muted tabular-nums">
                {completedSteps.length} done · {Math.max(0, activeBlock.prescribedRepsTotal - activeBlock.completedRepsTotal)} left
                {missedSteps.length > 0 ? ` · ${missedSteps.length} missed` : ''}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {plan.steps.map((st, idx) => {
                const logged = activeBlock.repRecords[idx];
                const isCurrent = !isClusterFinished && idx === currentStepIndex;
                return (
                  <div
                    key={st.stepNumber}
                    title={
                      logged
                        ? `Step ${st.stepNumber}: ${logged.status} (${logged.actualLoad} ${profile.unit})`
                        : `Step ${st.stepNumber}: ${st.repsInStep} rep${st.repsInStep > 1 ? 's' : ''}`
                    }
                    className={`w-7 h-7 rounded-full flex items-center justify-center font-mono text-[11px] font-bold border transition-all ${
                      logged?.status === 'completed'
                        ? 'bg-gold text-gold-ink border-gold-hover shadow-sm'
                        : logged?.status === 'missed'
                        ? 'bg-danger-solid text-white border-danger-border'
                        : isCurrent
                        ? 'bg-cta text-cta-ink border-cta ring-2 ring-gold/50 scale-105'
                        : 'bg-canvas text-muted border-ctrl'
                    }`}
                  >
                    {logged?.status === 'completed' ? (
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    ) : logged?.status === 'missed' ? (
                      '✕'
                    ) : (
                      st.stepNumber
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Giant Cluster Self-Paced Window Controls */}
          {isGiantMode && !isClusterFinished && (
            <div className="p-3 rounded-2xl bg-info-soft border border-info/30 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-mono font-black uppercase text-[10px] text-info">
                  Giant Cluster Window · Self-Paced Readiness Rest
                </p>
                <p className="text-ink font-semibold mt-0.5">
                  Sets completed: {activeBlock.densitySetsCompleted || completedSteps.length} · Goal:{' '}
                  {activeBlock.densityTargetMin || 12}–{activeBlock.densityTargetMax || 15} clean sets
                </p>
              </div>
              <div className="flex items-center gap-2">
                {sbdTimer.mode !== 'density_window' && plan.timeWindowSec && (
                  <button
                    type="button"
                    onClick={() =>
                      startSbdRestTimer({
                        mode: 'density_window',
                        durationSec: plan.timeWindowSec!,
                        label: `Giant Cluster ${Math.round(plan.timeWindowSec! / 60)}m Density Window`,
                        lift: activeBlock.lift,
                        sessionId: activeWorkoutSession.id,
                      })
                    }
                    className="min-h-[40px] px-3 rounded-xl bg-cta text-cta-ink font-mono text-xs font-bold"
                  >
                    Start {Math.round(plan.timeWindowSec / 60)}m Window
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    handleVoluntaryTerminateCluster(
                      'completed',
                      `Giant Cluster completed with ${completedSteps.length} clean sets.`
                    )
                  }
                  className="min-h-[40px] px-3 rounded-xl bg-surface border border-ctrl text-ink font-mono text-xs font-bold"
                >
                  End Window
                </button>
              </div>
            </div>
          )}

          {/* HSCS Adaptive Step-Down & Rest Booster Controls */}
          {isHscsMode && !isClusterFinished && (
            <div className="p-3 rounded-2xl bg-linen border border-line space-y-2 text-xs">
              <p className="font-mono font-black uppercase text-[10px] text-muted">
                HSCS Adaptive Step-Down (5→4→3) & Rest Boost
              </p>
              <div className="flex flex-wrap gap-1.5">
                {[5, 4, 3].map((rVal) => {
                  const selected = (activeBlock.hscsCurrentTargetReps || 5) === rVal;
                  return (
                    <button
                      key={rVal}
                      type="button"
                      onClick={() =>
                        upsertActiveSbdBlock({
                          ...activeBlock,
                          hscsCurrentTargetReps: rVal,
                        })
                      }
                      className={`min-h-[38px] px-3 rounded-lg border font-mono font-bold ${
                        selected
                          ? 'bg-cta text-cta-ink border-cta'
                          : 'bg-surface text-ink border-ctrl'
                      }`}
                    >
                      {rVal} Reps
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() =>
                    upsertActiveSbdBlock({
                      ...activeBlock,
                      hscsCurrentRestSec:
                        (activeBlock.hscsCurrentRestSec || 15) >= 20 ? 15 : 20,
                    })
                  }
                  className="min-h-[38px] px-3 rounded-lg border border-ctrl bg-surface font-mono font-bold text-gold-text"
                >
                  Rest: {activeBlock.hscsCurrentRestSec || 15}s
                </button>
              </div>
            </div>
          )}

          {!isClusterFinished && activeStep ? (
            <div className="p-4 rounded-2xl bg-canvas border border-ctrl space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-widest text-gold-text font-bold block">
                    {activeStep.phaseLabel}
                  </span>
                  <h3 className="font-display text-2xl sm:text-3xl font-black uppercase text-ink leading-tight">
                    {isHscsMode
                      ? `Perform ${activeBlock.hscsCurrentTargetReps || activeStep.repsInStep} Reps`
                      : activeStep.repsInStep === 1
                      ? `Perform Single #${activeStep.stepNumber}`
                      : `Perform ${activeStep.repsInStep} Reps`}
                  </h3>
                </div>
                <div className="text-right font-mono text-[11px] text-muted">
                  <button
                    type="button"
                    onClick={() => {
                      setStepPctInput(String(activeStep.targetPercent));
                      setStepPctEditOpen(!stepPctEditOpen);
                    }}
                    className="underline text-gold-text font-bold block ml-auto"
                    title="Edit this step's % inline"
                  >
                    Step %: {activeStep.targetPercent}%
                  </button>
                  <span>
                    Next:{' '}
                    {isGiantMode
                      ? 'Self-paced readiness'
                      : activeStep.restAfterType === 'intra'
                      ? `${isHscsMode ? activeBlock.hscsCurrentRestSec || activeStep.restAfterSec : activeStep.restAfterSec}s intra-rest`
                      : activeStep.restAfterType === 'inter_cluster'
                      ? `${activeStep.restAfterSec}s cluster rest`
                      : activeStep.restAfterType === 'inter_block'
                      ? `${Math.round(activeStep.restAfterSec / 60)}m before CAT`
                      : 'Complete block'}
                  </span>
                </div>
              </div>

              {/* Inline Single-Step % Override Editor */}
              {stepPctEditOpen && (
                <div className="p-2.5 rounded-xl bg-surface border border-gold/40 flex items-center gap-2 text-xs">
                  <span className="font-mono font-bold text-ink">Step #{activeStep.stepNumber} %:</span>
                  <input
                    type="number"
                    step={0.5}
                    min={30}
                    max={115}
                    value={stepPctInput}
                    onChange={(e) => setStepPctInput(e.target.value)}
                    className="w-20 min-h-[38px] px-2 rounded-lg border border-ctrl bg-linen text-ink font-black"
                  />
                  <button
                    type="button"
                    onClick={handleSaveCurrentStepPercent}
                    className="min-h-[38px] px-3 rounded-lg bg-cta text-cta-ink font-bold"
                  >
                    Update Step
                  </button>
                </div>
              )}

              {/* Load Adjustor */}
              <div className="flex items-center justify-between gap-2 bg-surface border border-line rounded-2xl p-2.5">
                <button
                  type="button"
                  onClick={() =>
                    setWorkingLoad((w) => Math.max(increment, +(w - increment).toFixed(2)))
                  }
                  className="min-w-[52px] min-h-[52px] rounded-xl bg-canvas hover:bg-linen border border-ctrl text-ink flex items-center justify-center active:scale-95"
                  aria-label="Decrease Load"
                >
                  <Minus className="w-5 h-5" />
                </button>
                <div className="text-center">
                  <span className="text-[10px] font-mono uppercase text-muted block">
                    {isMentzerMode ? `Step #${activeStep.stepNumber} Load (${activeStep.targetPercent}%)` : 'Active Load'}
                  </span>
                  <span className="font-display text-4xl font-black text-ink tabular-nums">
                    {isMentzerMode || activeBlock.stepPercentOverrides?.[activeStep.stepNumber]
                      ? activeStepTargetLoad
                      : workingLoad}{' '}
                    <span className="text-lg font-mono text-gold-text">{profile.unit}</span>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setWorkingLoad((w) => +(w + increment).toFixed(2))}
                  className="min-w-[52px] min-h-[52px] rounded-xl bg-canvas hover:bg-linen border border-ctrl text-ink flex items-center justify-center active:scale-95"
                  aria-label="Increase Load"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>

              {/* Primary Execution Action + Autoregulation Triggers */}
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={safetyBlocked}
                  onClick={handleCompleteRepStep}
                  className="w-full min-h-[56px] py-3.5 px-5 rounded-2xl bg-gold hover:bg-gold-hover disabled:opacity-40 active:scale-[0.98] text-gold-ink font-display text-2xl uppercase tracking-wider font-black shadow-md flex items-center justify-center gap-2 transition-all"
                >
                  <CheckCircle2 className="w-6 h-6" />
                  <span>
                    {safetyBlocked
                      ? 'Confirm Safety Gates Above'
                      : isHscsMode
                      ? `Complete ${activeBlock.hscsCurrentTargetReps || activeStep.repsInStep} Reps`
                      : activeStep.repsInStep === 1
                      ? `Complete Single (${activeStep.stepNumber} / ${totalPrescribedSteps})`
                      : `Complete ${activeStep.repsInStep} Reps (${activeStep.cumulativeRepsAfterStep} / ${activeBlock.prescribedRepsTotal})`}
                  </span>
                </button>

                {/* Open-Ended Maximal Singles Controls */}
                {isMaximalSinglesMode && (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateActiveProtocolConfig({
                          openEndedMaxSingles: (activeProtocolConfig.openEndedMaxSingles || 15) + 1,
                        })
                      }
                      className="min-h-[44px] px-3 rounded-xl bg-linen border border-ctrl text-xs font-mono font-bold text-ink"
                    >
                      + Add Extra Single Slot
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleVoluntaryTerminateCluster(
                          'voluntary_termination',
                          `Voluntary stop after ${completedSteps.length} clean 90% singles to preserve quality.`
                        )
                      }
                      className="min-h-[44px] px-3 rounded-xl bg-cta text-cta-ink text-xs font-mono font-bold flex items-center justify-center gap-1.5"
                    >
                      <Square className="w-3.5 h-3.5" />
                      Voluntary Stop
                    </button>
                  </div>
                )}

                {/* HSCS / JSCS Voluntary Stop / Technical Failure Termination */}
                {(isHscsMode || isJscsMode) && completedSteps.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      handleVoluntaryTerminateCluster(
                        isJscsMode ? 'voluntary_termination' : 'completed',
                        `${isJscsMode ? 'JSCS' : 'HSCS'} stopped cleanly after ${completedSteps.length} bouts (${activeBlock.completedRepsTotal} reps).`
                      )
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-linen border border-ctrl text-xs font-mono font-bold text-ink"
                  >
                    Finish {isJscsMode ? 'JSCS (Technical Limit / Stop)' : 'HSCS Window'}
                  </button>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setShowMissedModal(true)}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-danger-soft hover:bg-danger-border/30 border border-danger-border text-danger font-mono text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 transition-all"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>Missed Rep</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDifficultyModal(true)}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-surface hover:bg-linen border border-ctrl text-ink-2 hover:text-ink font-mono text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 transition-all"
                  >
                    <SlidersHorizontal className="w-4 h-4 text-gold-text" />
                    <span>Autoregulate</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div
              className={`p-4 rounded-2xl border flex items-center justify-between gap-3 ${
                activeBlock.terminatedEarly
                  ? 'bg-danger-soft border-danger-border'
                  : 'bg-ok-soft border-ok-border'
              }`}
            >
              <div>
                <span
                  className={`text-[10px] font-mono uppercase font-bold block ${
                    activeBlock.terminatedEarly ? 'text-danger' : 'text-ok'
                  }`}
                >
                  {activeBlock.terminatedEarly ? 'Cluster Terminated Early' : 'Heavy Cluster Complete'}
                </span>
                <p className="text-xs font-mono text-ink font-semibold mt-0.5">
                  {activeBlock.completedRepsTotal} completed reps ·{' '}
                  {totalTonnageCompleted.toLocaleString()} {profile.unit} total tonnage
                </p>
                {activeBlock.terminationReason && (
                  <p className="text-[11px] text-ink-2 mt-0.5">{activeBlock.terminationReason}</p>
                )}
              </div>
              <CheckCircle2
                className={`w-6 h-6 shrink-0 ${
                  activeBlock.terminatedEarly ? 'text-danger' : 'text-ok'
                }`}
              />
            </div>
          )}

          {isClusterFinished &&
            (isHscsMode || isJscsMode) &&
            activeProtocolConfig.allowOptionalAmrap && (
              <div className="p-3.5 rounded-2xl bg-linen border border-line flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <div>
                  <span className="font-bold text-ink block uppercase text-[11px]">
                    Optional Final AMRAP Set ({activeBlock.exerciseName})
                  </span>
                  <span className="text-[10px] text-muted">
                    {activeBlock.amrapReps !== undefined
                      ? `Logged: ${activeBlock.amrapReps} AMRAP reps`
                      : 'Optional hypertrophy burnout after 5-rep clusters'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={amrapRepsInput}
                    onChange={(e) => setAmrapRepsInput(e.target.value)}
                    placeholder="Reps"
                    className="w-20 min-h-[40px] px-2.5 rounded-xl bg-surface border border-ctrl text-ink font-bold text-center"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const val = parseInt(amrapRepsInput, 10);
                      if (!Number.isFinite(val) || val < 0) return;
                      upsertActiveSbdBlock({
                        ...activeBlock,
                        amrapReps: val,
                      });
                    }}
                    className="min-h-[40px] px-3 rounded-xl bg-cta text-cta-ink font-bold"
                  >
                    Save AMRAP
                  </button>
                </div>
              </div>
            )}
        </section>
      )}

      {/* ================================================================
          8.1 BLOCK-END RPE RECORDING (NON-BLOCKING)
         ================================================================ */}
      {(activeBlock.completedRepsTotal > 0 ||
        (activeBlock.reloadSets || []).some((r) => r.completed) ||
        activeBlock.terminatedEarly) && (
        <section className="bg-surface border border-line rounded-3xl p-4 shadow-sm space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono uppercase tracking-wider font-bold text-ink">
              Block Exertion (Optional Block RPE)
            </span>
            {activeBlock.blockRpe && (
              <span className="text-xs font-mono font-bold text-gold-text">
                Recorded: RPE {activeBlock.blockRpe}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {[6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10].map((val) => {
              const selected = activeBlock.blockRpe === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => handleSelectBlockRpe(val)}
                  className={`min-w-[44px] min-h-[44px] px-2.5 rounded-xl font-mono text-xs font-bold border transition-all ${
                    selected
                      ? 'bg-cta text-cta-ink border-cta shadow-sm'
                      : 'bg-canvas text-ink-2 border-ctrl hover:border-gold'
                  }`}
                >
                  {val}
                </button>
              );
            })}
          </div>

          {rpeInfo && (
            <div
              className={`p-2.5 rounded-xl text-xs font-mono border ${
                rpeInfo.severity === 'danger'
                  ? 'bg-danger-soft border-danger-border text-danger'
                  : rpeInfo.severity === 'warn'
                  ? 'bg-gold/15 border-gold/40 text-gold-deep'
                  : 'bg-ok-soft border-ok-border text-ok'
              }`}
            >
              <strong>{rpeInfo.label}:</strong> {rpeInfo.guidance}
            </div>
          )}
        </section>
      )}

      {/* ================================================================
          10.5 CAT (COMPENSATORY ACCELERATION TRAINING) EXECUTION STAGE
         ================================================================ */}
      {isCatAvailable && (isClusterFinished || isCatOnlyMode) && (
        <section className="bg-surface border border-info-border rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
          <div className="flex items-start justify-between gap-2 border-b border-line pb-3">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-widest text-info font-bold flex items-center gap-1">
                <Zap className="w-3.5 h-3.5" />
                Stage 2 · CAT Speed-Strength Block
              </span>
              <h3 className="font-display text-xl sm:text-2xl font-black uppercase text-ink mt-0.5">
                {activeBlock.exerciseName} — {catPrescribedSets} × {activeBlock.catPrescribedReps || weekSpec.cat.repsPerSet} @{' '}
                <span className="text-info">{activeBlock.catTargetPercent || weekSpec.cat.targetPercent}%</span>
              </h3>
            </div>
            <span className="text-xs font-mono font-bold text-ink-2 shrink-0">
              {catCompletedCount} / {catPrescribedSets} Sets
            </span>
          </div>

          {fatigueWarning && (
            <div className="p-3 rounded-2xl bg-gold/15 border border-gold/40 text-xs text-gold-deep flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-gold-text" />
              <span>{fatigueWarning}</span>
            </div>
          )}

          {velocityPromptBanner && (
            <div className="p-3 rounded-2xl bg-gold/15 border border-gold/40 text-xs text-gold-deep flex items-start gap-2">
              <Activity className="w-4 h-4 shrink-0 mt-0.5 text-gold-text" />
              <span>{velocityPromptBanner}</span>
            </div>
          )}

          {catStopPrompt && (
            <div className="p-3 rounded-2xl bg-danger-soft border border-danger-border text-xs text-danger space-y-1">
              <strong className="block font-mono uppercase">CAT Early Termination Recorded</strong>
              <p>{catStopPrompt}</p>
            </div>
          )}

          {/* Logged CAT Sets List */}
          {activeBlock.catRecords.length > 0 && (
            <div className="space-y-1.5">
              {activeBlock.catRecords.map((cs) => (
                <div
                  key={cs.id}
                  className="p-2.5 rounded-xl bg-canvas border border-line flex items-center justify-between text-xs font-mono"
                >
                  <div>
                    <span className="font-bold text-ink">
                      CAT Set {cs.setNumber}: {cs.actualLoad} {profile.unit} × {cs.completedReps} reps
                    </span>
                    <span className="text-[10px] text-muted block">
                      Quality:{' '}
                      {MOVEMENT_QUALITY_OPTIONS.find((o) => o.value === cs.movementQuality)?.label ||
                        cs.movementQuality}
                      {typeof cs.velocityLossPercent === 'number'
                        ? ` · Velocity Loss: ${cs.velocityLossPercent}%`
                        : ''}
                    </span>
                  </div>
                  <span
                    className={`text-[10px] font-bold uppercase ${
                      cs.status === 'terminated_early' ? 'text-danger' : 'text-info'
                    }`}
                  >
                    {cs.status === 'terminated_early' ? 'Stopped Here' : 'Explosive'}
                  </span>
                </div>
              ))}
            </div>
          )}

          {!isCatFinished ? (
            <div className="p-4 rounded-2xl bg-canvas border border-ctrl space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-ink">
                  CAT Set {activeBlock.catRecords.length + 1} of {catPrescribedSets}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCatLoad((l) => Math.max(increment, +(l - increment).toFixed(2)))}
                    className="w-9 h-9 rounded-lg bg-surface border border-ctrl flex items-center justify-center"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-sm font-bold text-info px-2 tabular-nums">
                    {catLoad} {profile.unit}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCatLoad((l) => +(l + increment).toFixed(2))}
                    className="w-9 h-9 rounded-lg bg-surface border border-ctrl flex items-center justify-center"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Reps Performed */}
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-muted">Explosive Reps Completed:</span>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setCatSetRepsInput(r)}
                      className={`w-9 h-9 rounded-lg font-bold border ${
                        catSetRepsInput === r
                          ? 'bg-cta text-cta-ink border-cta'
                          : 'bg-surface text-ink-2 border-ctrl'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              {/* Movement Quality Rating (Part 4.5) */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-mono font-bold uppercase text-muted block">
                  Movement Quality & Bar Speed Assessment
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {MOVEMENT_QUALITY_OPTIONS.map((opt) => {
                    const selected = catQualityInput === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setCatQualityInput(opt.value)}
                        className={`p-2.5 rounded-xl border text-left transition-all ${
                          selected
                            ? opt.recommendStop
                              ? 'bg-danger-soft border-danger-border text-danger'
                              : 'bg-info-soft border-info-border text-info'
                            : 'bg-surface border-ctrl text-ink-2 hover:text-ink'
                        }`}
                      >
                        <span className="font-mono text-xs font-bold block">{opt.label}</span>
                        <span className="text-[10px] opacity-80 block mt-0.5 leading-snug">
                          {opt.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optional Manual Velocity Fields (never fabricated) */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowVelocityFields((v) => !v)}
                  className="text-[11px] font-mono text-gold-text underline"
                >
                  {showVelocityFields
                    ? 'Hide Optional VBT Velocity Inputs'
                    : '+ Optional VBT Velocity Metrics (m/s, if measured)'}
                </button>

                {showVelocityFields && (
                  <div className="grid grid-cols-3 gap-2 mt-2 text-xs font-mono">
                    <div>
                      <label className="text-[10px] text-muted block mb-0.5">First Rep (m/s)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={firstRepVel}
                        onChange={(e) => setFirstRepVel(e.target.value)}
                        placeholder="Optional"
                        className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-ctrl text-ink"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-muted block mb-0.5">Avg (m/s)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={avgVel}
                        onChange={(e) => setAvgVel(e.target.value)}
                        placeholder="Optional"
                        className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-ctrl text-ink"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-muted block mb-0.5">Best (m/s)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={bestVel}
                        onChange={(e) => setBestVel(e.target.value)}
                        placeholder="Optional"
                        className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-ctrl text-ink"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleCompleteCatSet}
                  className="flex-1 min-h-[48px] py-3 px-4 rounded-xl bg-info-solid hover:bg-info-hover text-white font-display text-lg uppercase font-bold active:scale-95 transition-all"
                >
                  {catQualityInput === 'significant_speed_drop' ||
                  catQualityInput === 'technique_deterioration'
                    ? `Log Set & Stop CAT`
                    : `Complete CAT Set (${activeBlock.catRecords.length + 1} / ${catPrescribedSets})`}
                </button>
                <button
                  type="button"
                  onClick={() => handleStopCatEarly('User ended CAT block early')}
                  className="min-h-[48px] px-3 rounded-xl bg-surface hover:bg-danger-soft border border-ctrl text-muted hover:text-danger font-mono text-xs font-bold transition-all"
                >
                  Skip CAT
                </button>
              </div>
            </div>
          ) : (
            <div className="p-3 rounded-2xl bg-ok-soft border border-ok-border text-xs font-mono text-ok flex items-center justify-between">
              <span>
                CAT block completed ({catCompletedCount} sets logged
                {activeBlock.catOmittedSets ? `, ${activeBlock.catOmittedSets} omitted` : ''}).
              </span>
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            </div>
          )}
        </section>
      )}

      {/* Proceed to Mentzer System B Accessories */}
      {onProceedToAccessories && (
        <button
          type="button"
          onClick={onProceedToAccessories}
          className={`w-full min-h-[48px] py-3 px-4 rounded-2xl font-mono text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all active:scale-95 ${
            isBlockComplete
              ? 'bg-cta text-cta-ink shadow-md'
              : 'bg-surface hover:bg-linen border border-ctrl text-ink-2'
          }`}
        >
          <span>
            {isBlockComplete
              ? 'SBD Block Complete · Proceed to Mentzer Accessories'
              : 'Jump to Mentzer Accessories Queue'}
          </span>
          <ArrowRight className="w-4 h-4" />
        </button>
      )}

      {/* Missed Rep Autoregulation Modal */}
      {showMissedModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-scrim backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in"
        >
          <div className="bg-surface border border-line rounded-3xl p-5 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-danger-soft border border-danger-border text-danger flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-xl uppercase font-black text-ink">
                  Missed Single — Stop Cluster
                </h3>
                <p className="text-xs text-ink-2 mt-0.5">
                  The active heavy cluster will stop immediately and this missed attempt will not be counted as completed volume.
                </p>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-mono uppercase text-muted font-bold block mb-1.5">
                Primary Reason
              </label>
              <div className="grid grid-cols-1 gap-1.5">
                {ADJUSTMENT_REASONS.map((reason) => (
                  <button
                    key={reason}
                    type="button"
                    onClick={() => setMissedReason(reason)}
                    className={`px-3 py-2 rounded-xl border text-left text-xs font-mono transition-all ${
                      missedReason === reason
                        ? 'bg-danger-soft border-danger-border text-danger font-bold'
                        : 'bg-canvas border-ctrl text-ink-2'
                    }`}
                  >
                    {reason}
                  </button>
                ))}
              </div>
            </div>

            {(missedReason === 'Pain or discomfort' || missedReason === 'Loss of positioning') && (
              <div className="p-3 rounded-xl bg-danger-soft border border-danger-border text-xs text-danger font-semibold">
                Advisory: Because {missedReason.toLowerCase()} was reported, we advise ending {SBD_LIFT_LABELS[activeBlock.lift]} work for today and omitting CAT.
              </div>
            )}

            <div className="space-y-2 text-xs font-mono">
              <label className="flex items-center gap-2 text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={missedOmitCat}
                  onChange={(e) => setMissedOmitCat(e.target.checked)}
                  className="accent-gold w-4 h-4"
                />
                <span>Omit follow-up CAT block for this lift today</span>
              </label>
              <label className="flex items-center gap-2 text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={missedEndLift}
                  onChange={(e) => setMissedEndLift(e.target.checked)}
                  className="accent-gold w-4 h-4"
                />
                <span>End lift for the day cleanly</span>
              </label>
            </div>

            <textarea
              value={missedNotes}
              onChange={(e) => setMissedNotes(e.target.value)}
              rows={2}
              placeholder="Optional performance notes..."
              className="w-full p-2.5 rounded-xl bg-canvas border border-ctrl text-xs text-ink"
            />

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowMissedModal(false)}
                className="flex-1 py-2.5 rounded-xl bg-linen border border-ctrl text-xs font-mono font-bold text-ink"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmMissedRep}
                className="flex-1 py-2.5 rounded-xl bg-danger-solid hover:bg-danger-hover text-white text-xs font-mono font-bold"
              >
                Record Miss & Stop Cluster
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Autoregulation / Difficulty Modal (Part 8.3) */}
      {showDifficultyModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-scrim backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in"
        >
          <div className="bg-surface border border-line rounded-3xl p-5 max-w-md w-full shadow-2xl space-y-4">
            <div>
              <span className="text-[10px] font-mono uppercase text-gold-text font-bold block">
                Autoregulation Adjustment
              </span>
              <h3 className="font-display text-xl uppercase font-black text-ink">
                Adjust Current Block
              </h3>
            </div>

            <div className="space-y-1.5 text-xs font-mono">
              {[
                { id: 'continue', label: 'Continue as planned (log note only)' },
                { id: 'reduce_singles', label: 'Reduce remaining singles target' },
                { id: 'reduce_load', label: 'Reduce working load for remaining reps' },
                { id: 'omit_cat', label: 'Omit follow-up CAT block' },
                { id: 'end_lift_for_day', label: 'End this lift for the day' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDifficultyAction(opt.id as any)}
                  className={`w-full px-3 py-2.5 rounded-xl border text-left transition-all ${
                    difficultyAction === opt.id
                      ? 'bg-cta text-cta-ink border-cta font-bold'
                      : 'bg-canvas border-ctrl text-ink-2'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {difficultyAction === 'reduce_singles' && (
              <div className="p-3 rounded-xl bg-canvas border border-ctrl flex items-center justify-between text-xs font-mono">
                <span>New total singles target:</span>
                <input
                  type="number"
                  min={activeBlock.completedRepsTotal}
                  max={activeBlock.prescribedRepsTotal}
                  value={reducedSinglesTarget}
                  onChange={(e) => setReducedSinglesTarget(parseInt(e.target.value, 10) || activeBlock.completedRepsTotal)}
                  className="w-20 px-2.5 py-1 rounded-lg bg-surface border border-ctrl text-ink font-bold text-center"
                />
              </div>
            )}

            {difficultyAction === 'reduce_load' && (
              <div className="p-3 rounded-xl bg-canvas border border-ctrl flex items-center justify-between text-xs font-mono">
                <span>New working load ({profile.unit}):</span>
                <input
                  type="number"
                  step={increment}
                  value={reducedLoadValue}
                  onChange={(e) => setReducedLoadValue(parseFloat(e.target.value) || increment)}
                  className="w-24 px-2.5 py-1 rounded-lg bg-surface border border-ctrl text-ink font-bold text-center"
                />
              </div>
            )}

            <div>
              <label className="text-[10px] font-mono uppercase text-muted font-bold block mb-1">
                Adjustment Reason
              </label>
              <select
                value={difficultyReason}
                onChange={(e) => setDifficultyReason(e.target.value as AdjustmentReason)}
                className="w-full px-3 py-2 rounded-xl bg-canvas border border-ctrl text-xs font-mono text-ink"
              >
                {ADJUSTMENT_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <textarea
              value={difficultyNotes}
              onChange={(e) => setDifficultyNotes(e.target.value)}
              rows={2}
              placeholder="Optional performance context..."
              className="w-full p-2.5 rounded-xl bg-canvas border border-ctrl text-xs text-ink"
            />

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowDifficultyModal(false)}
                className="flex-1 py-2.5 rounded-xl bg-linen border border-ctrl text-xs font-mono font-bold text-ink"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDifficultyAdjustment}
                className="flex-1 py-2.5 rounded-xl bg-gold hover:bg-gold-hover text-gold-ink text-xs font-mono font-bold"
              >
                Apply Adjustment
              </button>
            </div>
          </div>
        </div>
      )}

      {showPlateModal && (
        <PlateCalculatorModal
          isOpen={showPlateModal}
          onClose={() => setShowPlateModal(false)}
          initialWeight={plateWeightTarget}
          unit={profile.unit}
        />
      )}

      <ProtocolLibraryModal
        isOpen={switchLibraryOpen}
        onClose={() => setSwitchLibraryOpen(false)}
        initialProtocolId={activeBlock.protocolUsed}
        initialConfig={activeProtocolConfig}
        referenceMax={activeBlock.referenceMaxSnapshot}
        unit={profile.unit}
        increment={increment}
        exercise={exerciseDef}
        allExercises={allExercises}
        isPrimarySbd
        savedCustomProtocols={sbdState.savedCustomProtocols}
        onSaveCustomProtocol={saveCustomProtocol}
        onDeleteCustomProtocol={deleteCustomProtocol}
        onSelectProtocol={(chosenCfg) => {
          switchActiveBlockProtocol(activeBlock.id, chosenCfg.protocolId, chosenCfg);
        }}
      />
    </div>
  );
};
