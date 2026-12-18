import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ListOrdered,
  Plus,
  Minus,
  CheckCircle2,
  Timer,
  Activity,
  Calculator,
  Flame,
  AlertCircle,
  X,
  TrendingUp,
  BookOpen,
  PauseCircle,
  Play,
  Trash2,
  Target,
  ArrowLeftRight,
} from 'lucide-react';
import { useFitness } from '../../context/FitnessContext';
import { HonestyGateModal } from './HonestyGateModal';
import { QueueReorderModal, QueueEntryItem } from './QueueReorderModal';
import { ExerciseSubstitutionModal } from './ExerciseSubstitutionModal';
import { RestTimerModal } from '../modals/RestTimerModal';
import { TempoCoachModal } from '../modals/TempoCoachModal';
import { PlateCalculatorModal } from '../modals/PlateCalculatorModal';
import { WorkoutDebriefModal } from '../modals/WorkoutDebriefModal';
import { PreWorkoutView } from './PreWorkoutView';
import { SBDWorkoutBlock } from '../sbd/SBDWorkoutBlock';
import { ProtocolExecutionView } from '../sbd/ProtocolExecutionView';
import { ProtocolLibraryModal } from '../sbd/ProtocolLibraryModal';
import { HIT_TECHNIQUES_LIBRARY } from '../../data/hitTechniquesData';
import { generateHITWarmupSets, WarmupSetSpec } from '../../utils/warmup';
import { getLatestExerciseLog, calculateTargetWeight } from '../../utils/storage';
import { getProtocolDisplayName } from '../../data/clusterProtocols';
import { hasPerformedWorkingWork } from '../../utils/recoveryEngine';
import { useBackHandler } from '../../utils/backNavigation';
import {
  WorkoutSession,
  SetLog,
  ProtocolRunRecord,
  HITTechniqueType,
  SetType,
  WorkoutDraftSet,
  WorkoutEntryDraft,
  WorkoutSessionStatus,
  ExerciseSessionLog,
} from '../../types';

function extractTechniquesFromSet(setLog?: SetLog): string[] {
  if (!setLog) return [];
  if (Array.isArray(setLog.techniques) && setLog.techniques.length > 0) {
    return Array.from(new Set(setLog.techniques));
  }
  const found: string[] = [];
  const single = setLog.technique || setLog.hitTechnique;
  if (single && single !== 'standard') {
    found.push(single);
  }
  if (setLog.isNegativeOnly && !found.includes('negative-only')) {
    found.push('negative-only');
  }
  return found;
}

function getEntryKey(ex: ExerciseSessionLog | undefined, fallbackIdx: number): string {
  if (!ex) return `entry-${fallbackIdx}`;
  return ex.exerciseEntryId || `${ex.exerciseId}-${fallbackIdx}`;
}

function parseNumericWeight(input: string): number {
  const n = parseFloat(input);
  if (!Number.isFinite(n) || n < 0) return 0;
  return +n.toFixed(1);
}

function parseNumericReps(input: string): number {
  const n = parseInt(input, 10);
  if (!Number.isFinite(n) || n < 1) return 1;
  return n;
}

function buildInitialDraftForEntry(
  ex: ExerciseSessionLog,
  entryKey: string,
  defaultCadence: string,
  defaultRepsFallback: number
): WorkoutEntryDraft {
  const workingSets = (ex.sets || []).filter((s) => !s.isWarmup);
  const s1 = workingSets[0];
  const initialWeight =
    s1?.weight ?? (typeof ex.workingWeight === 'number' && ex.workingWeight > 0 ? ex.workingWeight : 0);
  const initialReps =
    s1?.reps ?? (typeof ex.workingReps === 'number' && ex.workingReps > 0 ? ex.workingReps : defaultRepsFallback);
  const initialTempo = s1?.tempo || ex.prescribed?.tempo || defaultCadence || '4-0-2-0';
  const initialSetType: SetType = s1?.setType || ex.prescribed?.setType || 'failure';

  let extraWorkingSets: WorkoutDraftSet[] = [];
  if (workingSets.length > 1) {
    extraWorkingSets = workingSets.slice(1).map((s, idx) => ({
      id: s.id || `draft-set-${entryKey}-${idx + 2}`,
      setNumber: idx + 2,
      setType: s.setType || (s.reachedFailure ? 'failure' : 'working'),
      weightInput: String(s.weight ?? initialWeight),
      repsInput: String(s.reps ?? Math.max(1, initialReps)),
      rir: s.rir ?? 0,
      rpe: s.rpe ?? 10,
      tempo: s.tempo || initialTempo,
      notes: s.notes || '',
      painDetected: Boolean(s.isPainOrDiscomfort),
      intensityTechniques: extractTechniquesFromSet(s),
      completed: s.reachedFailure,
    }));
  } else if ((ex.prescribed?.prescribedSets ?? 1) > 1 && workingSets.length === 0) {
    const count = Math.min(20, ex.prescribed!.prescribedSets!);
    extraWorkingSets = Array.from({ length: count - 1 }, (_, idx) => ({
      id: `draft-set-${entryKey}-${idx + 2}`,
      setNumber: idx + 2,
      setType: ex.prescribed?.setType || 'working',
      weightInput: String(initialWeight),
      repsInput: String(initialReps),
      rir: idx === count - 2 ? 0 : 1,
      rpe: idx === count - 2 ? 10 : 9,
      tempo: initialTempo,
      notes: '',
      painDetected: false,
      intensityTechniques: [],
      completed: idx === count - 2,
    }));
  }

  return {
    exerciseEntryId: entryKey,
    exerciseId: ex.exerciseId,
    weightInput: String(initialWeight),
    repsInput: String(initialReps),
    rir: s1?.rir ?? ex.prescribed?.rirTarget ?? 0,
    rpe: s1?.rpe ?? ex.prescribed?.rpeTarget ?? 10,
    tempo: initialTempo,
    setType: initialSetType,
    notes: s1?.notes || ex.performedNotes || '',
    painDetected: Boolean(s1?.isPainOrDiscomfort ?? s1?.notes?.includes('Discomfort')),
    intensityTechniques: extractTechniquesFromSet(s1),
    extraWorkingSets,
    updatedAt: new Date().toISOString(),
  };
}

export const WorkoutRunner: React.FC = () => {
  const {
    activeWorkoutSession,
    profile,
    restDaysTarget,
    setActiveTab,
  } = useFitness();

  const [completedDebriefSession, setCompletedDebriefSession] = useState<WorkoutSession | null>(null);
  const [showDebriefModal, setShowDebriefModal] = useState(false);

  const handleSessionFinished = (finished: WorkoutSession) => {
    setCompletedDebriefSession(finished);
    setShowDebriefModal(true);
  };

  return (
    <>
      {activeWorkoutSession ? (
        <ActiveWorkoutRunner
          key={activeWorkoutSession.id}
          session={activeWorkoutSession}
          onSessionFinished={handleSessionFinished}
        />
      ) : (
        <PreWorkoutView />
      )}

      <WorkoutDebriefModal
        isOpen={showDebriefModal}
        onClose={() => {
          setShowDebriefModal(false);
          setActiveTab('home');
        }}
        onViewHistory={() => {
          setShowDebriefModal(false);
          setActiveTab('ledger');
        }}
        session={completedDebriefSession}
        unit={profile.unit}
        recoveryDaysTarget={restDaysTarget}
      />
    </>
  );
};

interface ActiveWorkoutRunnerProps {
  session: WorkoutSession;
  onSessionFinished: (finished: WorkoutSession) => void;
}

const ActiveWorkoutRunner: React.FC<ActiveWorkoutRunnerProps> = ({
  session,
  onSessionFinished,
}) => {
  const {
    updateActiveWorkoutSession,
    finishActiveWorkoutSession,
    cancelActiveWorkoutSession,
    exercises,
    allExercises,
    sessions,
    profile,
    sbdState,
    upsertActiveProtocolRun,
    saveCustomProtocol,
    deleteCustomProtocol,
    activeExerciseIndex,
    setActiveExerciseIndex,
    substituteActiveExercise,
    setActiveTab,
    customExerciseRatios,
  } = useFitness();

  const routineExercises = session.exercises;
  const safeIndex =
    routineExercises.length > 0
      ? Math.min(Math.max(0, activeExerciseIndex), routineExercises.length - 1)
      : 0;
  const currentSessionEx = routineExercises[safeIndex];
  const currentExerciseId = currentSessionEx?.exerciseId || '';
  const currentEntryKey = getEntryKey(currentSessionEx, safeIndex);

  const activeDef = allExercises.find((e) => e.id === currentExerciseId);
  const activeEx = exercises.find((e) => e.id === currentExerciseId) || {
    id: currentExerciseId || 'exercise-1',
    name: currentSessionEx?.exerciseName || 'Exercise',
    muscle: activeDef?.category || 'General',
    cadence: currentSessionEx?.prescribed?.tempo || '4-0-2-0',
    defaultWeight: 0,
    defaultReps: 8,
    instructions: activeDef?.instructions || 'Lower the weight under controlled eccentric tension.',
    mentzerPrinciple: 'Focus on clean form and steady tension.',
  };

  const previousLog = currentExerciseId
    ? getLatestExerciseLog(sessions, currentExerciseId, currentSessionEx?.exerciseEntryId)
    : undefined;

  // Modals & UI drawers
  const [showHonestyModal, setShowHonestyModal] = useState(false);
  const [showQueueModal, setShowQueueModal] = useState(false);
  const [showRestTimer, setShowRestTimer] = useState(false);
  const [showTempoCoach, setShowTempoCoach] = useState(false);
  const [showPlateCalc, setShowPlateCalc] = useState(false);
  const [showWarmupModal, setShowWarmupModal] = useState(false);
  const [showInstructionsDrawer, setShowInstructionsDrawer] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [showAccessoryProtocolModal, setShowAccessoryProtocolModal] = useState(false);
  const [showSubstitutionModal, setShowSubstitutionModal] = useState(false);
  const [isFinishing, setIsFinishing] = useState(false);
  const isFinishingRef = useRef(false);

  const hasSbdBlocks = Boolean(session.sbdBlocks && session.sbdBlocks.length > 0);
  const hasProtocolRuns = Boolean(session.protocolRuns && session.protocolRuns.length > 0);
  const [runnerMode, setRunnerMode] = useState<'sbd' | 'protocols' | 'accessories'>(() =>
    session.sbdBlocks && session.sbdBlocks.length > 0
      ? 'sbd'
      : session.protocolRuns && session.protocolRuns.length > 0
      ? 'protocols'
      : 'accessories'
  );

  // Persistent draft map synced to session.draftsByEntryId (keyed by unique exerciseEntryId)
  const [draftsByEntryId, setDraftsByEntryId] = useState<Record<string, WorkoutEntryDraft>>(
    () => session.draftsByEntryId || {}
  );
  const draftsRef = useRef<Record<string, WorkoutEntryDraft>>(session.draftsByEntryId || {});
  const sessionRef = useRef<WorkoutSession>(session);
  sessionRef.current = session;

  const activeDraft: WorkoutEntryDraft | null = useMemo(() => {
    if (!currentSessionEx) return null;
    return (
      draftsByEntryId[currentEntryKey] ||
      buildInitialDraftForEntry(
        currentSessionEx,
        currentEntryKey,
        activeEx.cadence || '4-0-2-0',
        activeEx.defaultReps || 8
      )
    );
  }, [draftsByEntryId, currentSessionEx, currentEntryKey, activeEx.cadence, activeEx.defaultReps]);

  const [showAdvancedMetrics, setShowAdvancedMetrics] = useState(() =>
    Boolean(
      (currentSessionEx?.prescribed?.prescribedSets ?? 1) > 1 ||
        (currentSessionEx?.sets?.length ?? 0) > 1
    )
  );

  // Sync draft updates into React ref and debounce persistence to localStorage/Firestore
  const syncTimerRef = useRef<number | null>(null);
  const persistDraftsSnapshot = (nextMap: Record<string, WorkoutEntryDraft>, immediate = false) => {
    draftsRef.current = nextMap;
    setDraftsByEntryId(nextMap);
    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    const commit = () => {
      updateActiveWorkoutSession({
        ...sessionRef.current,
        draftsByEntryId: draftsRef.current,
      });
    };
    if (immediate) {
      commit();
    } else {
      syncTimerRef.current = window.setTimeout(commit, 250);
    }
  };

  useEffect(() => {
    return () => {
      if (syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current);
      }
    };
  }, []);

  // Re-expand advanced metrics automatically when navigating to an exercise that already has multiple working sets
  useEffect(() => {
    if (!activeDraft) return;
    if (activeDraft.extraWorkingSets.length > 0 || activeDraft.notes.trim().length > 0) {
      setShowAdvancedMetrics(true);
    }
  }, [currentEntryKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useBackHandler(showWarmupModal, () => setShowWarmupModal(false));
  useBackHandler(showExitConfirm, () => setShowExitConfirm(false));

  useEffect(() => {
    if (!showWarmupModal && !showExitConfirm) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showWarmupModal) setShowWarmupModal(false);
        if (showExitConfirm) setShowExitConfirm(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showWarmupModal, showExitConfirm]);

  const updateCurrentDraft = (updater: (prev: WorkoutEntryDraft) => WorkoutEntryDraft, immediate = false) => {
    if (!currentSessionEx || !activeDraft) return;
    const updated: WorkoutEntryDraft = {
      ...updater(activeDraft),
      exerciseEntryId: currentEntryKey,
      exerciseId: currentExerciseId,
      updatedAt: new Date().toISOString(),
    };
    persistDraftsSnapshot(
      {
        ...draftsRef.current,
        [currentEntryKey]: updated,
      },
      immediate
    );
  };

  const weightInput = activeDraft?.weightInput ?? '0';
  const repsInput = activeDraft?.repsInput ?? String(activeEx.defaultReps || 8);
  const weight = parseNumericWeight(weightInput);
  const reps = parseNumericReps(repsInput);
  const rir = activeDraft?.rir ?? 0;
  const rpe = activeDraft?.rpe ?? 10;
  const tempo = activeDraft?.tempo ?? activeEx.cadence ?? '4-0-2-0';
  const setType: SetType = activeDraft?.setType ?? 'failure';
  const set1Notes = activeDraft?.notes ?? '';
  const painDetected = activeDraft?.painDetected ?? false;
  const selectedTechniques = activeDraft?.intensityTechniques ?? [];
  const extraWorkingSets = activeDraft?.extraWorkingSets ?? [];

  const weightStep =
    profile.unit === 'lbs'
      ? activeDef?.isDumbbell
        ? 2.5
        : 5
      : activeDef?.isDumbbell
      ? 2
      : 2.5;

  const warmupSets: WarmupSetSpec[] =
    weight > 0
      ? generateHITWarmupSets(weight, profile.unit, activeDef?.isDumbbell || false)
      : [];

  const setSessionStatus = (status: WorkoutSessionStatus) => {
    updateActiveWorkoutSession({
      ...sessionRef.current,
      status,
      draftsByEntryId: draftsRef.current,
    });
  };

  const handleNextExercise = () => {
    if (safeIndex < routineExercises.length - 1) {
      persistDraftsSnapshot(draftsRef.current, true);
      setActiveExerciseIndex(safeIndex + 1);
    }
  };

  const handlePrevExercise = () => {
    if (safeIndex > 0) {
      persistDraftsSnapshot(draftsRef.current, true);
      setActiveExerciseIndex(safeIndex - 1);
    }
  };

  const currentHasCompletedWork = Boolean(
    currentSessionEx && hasPerformedWorkingWork(currentSessionEx, sessionRef.current)
  );

  const handleSelectSubstituteExercise = (newExerciseId: string) => {
    if (!currentSessionEx) return;
    if (!currentHasCompletedWork) {
      const nextDrafts = { ...draftsRef.current };
      delete nextDrafts[currentEntryKey];
      draftsRef.current = nextDrafts;
      setDraftsByEntryId(nextDrafts);
    }
    setShowInstructionsDrawer(false);
    substituteActiveExercise(safeIndex, newExerciseId);
  };

  const toggleTechnique = (id: string) => {
    updateCurrentDraft((prev) => ({
      ...prev,
      intensityTechniques: prev.intensityTechniques.includes(id)
        ? prev.intensityTechniques.filter((t) => t !== id)
        : [...prev.intensityTechniques, id],
    }));
  };

  const handleAddWorkingSet = () => {
    setShowAdvancedMetrics(true);
    updateCurrentDraft((prev) => {
      const nextNum = prev.extraWorkingSets.length + 2;
      const newSet: WorkoutDraftSet = {
        id: `draft-set-${currentEntryKey}-${Date.now()}-${nextNum}`,
        setNumber: nextNum,
        setType: prev.setType === 'failure' ? 'working' : prev.setType,
        weightInput: String(parseNumericWeight(prev.weightInput)),
        repsInput: String(Math.max(1, parseNumericReps(prev.repsInput) - 1)),
        rir: 0,
        rpe: 10,
        tempo: prev.tempo || '4-0-2-0',
        notes: '',
        painDetected: false,
        intensityTechniques: [],
        completed: true,
      };
      return {
        ...prev,
        extraWorkingSets: [...prev.extraWorkingSets, newSet],
      };
    });
  };

  const handleUpdateExtraSet = (
    setId: string,
    updater: (setItem: WorkoutDraftSet) => WorkoutDraftSet
  ) => {
    updateCurrentDraft((prev) => ({
      ...prev,
      extraWorkingSets: prev.extraWorkingSets.map((s) => (s.id === setId ? updater(s) : s)),
    }));
  };

  const handleRemoveExtraSet = (setId: string) => {
    updateCurrentDraft((prev) => {
      const filtered = prev.extraWorkingSets
        .filter((s) => s.id !== setId)
        .map((s, idx) => ({ ...s, setNumber: idx + 2 }));
      return {
        ...prev,
        extraWorkingSets: filtered,
      };
    }, true);
  };

  const handleFinalizeSet = (isTrueFailure: boolean) => {
    if (!currentSessionEx || !activeDraft) return;

    const updatedExercises = [...routineExercises];
    const existingSets = currentSessionEx.sets || [];
    const primaryTech1 = (selectedTechniques[0] as HITTechniqueType | undefined) || 'standard';
    const noteTrimmed = set1Notes.trim();
    const set1CombinedNotes = painDetected
      ? noteTrimmed
        ? `${noteTrimmed} · Discomfort noted`
        : 'Discomfort noted in joints'
      : noteTrimmed || undefined;

    const workingSet1: SetLog = {
      id: existingSets[0]?.id || `set-${Date.now()}-1`,
      setNumber: 1,
      setType: isTrueFailure && setType === 'working' ? 'failure' : setType,
      isWarmup: false,
      isAdditionalWorkingSet: false,
      weight,
      reps,
      rir: isTrueFailure ? 0 : Math.max(1, rir),
      rpe: isTrueFailure ? 10 : rpe,
      tempo,
      reachedFailure: isTrueFailure,
      isNegativeOnly: selectedTechniques.includes('negative-only'),
      technique: primaryTech1,
      techniques: selectedTechniques.length > 0 ? [...selectedTechniques] : undefined,
      isPainOrDiscomfort: painDetected,
      timestamp: existingSets[0]?.timestamp || new Date().toISOString(),
      notes: set1CombinedNotes,
    };

    const finalSets: SetLog[] = [workingSet1];

    extraWorkingSets.forEach((extra, idx) => {
      const w = parseNumericWeight(extra.weightInput);
      const r = parseNumericReps(extra.repsInput);
      const techPrimary =
        (extra.intensityTechniques[0] as HITTechniqueType | undefined) || 'standard';
      const extraFailure = extra.completed ?? (extra.setType === 'failure' || extra.rir === 0);
      finalSets.push({
        id: existingSets[idx + 1]?.id || `set-${Date.now()}-${idx + 2}`,
        setNumber: idx + 2,
        setType: extra.setType,
        isWarmup: false,
        isAdditionalWorkingSet: true,
        weight: w,
        reps: r,
        rir: extraFailure ? 0 : extra.rir,
        rpe: extraFailure ? 10 : extra.rpe,
        tempo: extra.tempo || tempo,
        reachedFailure: extraFailure,
        isNegativeOnly: extra.intensityTechniques.includes('negative-only'),
        technique: techPrimary,
        techniques:
          extra.intensityTechniques.length > 0 ? [...extra.intensityTechniques] : undefined,
        isPainOrDiscomfort: extra.painDetected,
        timestamp: existingSets[idx + 1]?.timestamp || new Date().toISOString(),
        notes: extra.notes.trim() || `Working set ${idx + 2}`,
      });
    });

    const workingVolume = finalSets.reduce((sum, s) => sum + s.weight * s.reps, 0);

    updatedExercises[safeIndex] = {
      ...currentSessionEx,
      exerciseEntryId: currentEntryKey,
      workingWeight: weight,
      workingReps: reps,
      totalVolume: workingVolume,
      performedNotes: noteTrimmed || currentSessionEx.performedNotes,
      sets: finalSets,
    };

    // Clear saved draft for this entry now that its sets are committed
    const nextDrafts = { ...draftsRef.current };
    delete nextDrafts[currentEntryKey];
    draftsRef.current = nextDrafts;
    setDraftsByEntryId(nextDrafts);
    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }

    updateActiveWorkoutSession({
      ...sessionRef.current,
      status: 'RESTING',
      exercises: updatedExercises,
      draftsByEntryId: nextDrafts,
    });

    setShowHonestyModal(false);
    setShowRestTimer(true);

    if (safeIndex < routineExercises.length - 1) {
      setActiveExerciseIndex(safeIndex + 1);
    }
  };

  const handleFinishSession = () => {
    if (isFinishingRef.current || isFinishing) return;
    isFinishingRef.current = true;
    setIsFinishing(true);
    try {
      const finished = finishActiveWorkoutSession({
        ...sessionRef.current,
        draftsByEntryId: draftsRef.current,
      });
      onSessionFinished(finished);
    } finally {
      isFinishingRef.current = false;
      setIsFinishing(false);
    }
  };

  const completedCount = routineExercises.filter((e) => e.sets && e.sets.length > 0).length;
  const sbdWorkLogged = Boolean(
    session.sbdBlocks?.some(
      (b) =>
        b.completedRepsTotal > 0 ||
        (b.reloadSets || []).some((r) => r.completed) ||
        b.catRecords.length > 0 ||
        b.terminatedEarly
    )
  );
  const protocolWorkLogged = Boolean(
    session.protocolRuns?.some((r) => r.repSequence.length > 0)
  );
  const canConcludeSession = completedCount > 0 || sbdWorkLogged || protocolWorkLogged;
  const isCurrentExerciseLogged = Boolean(
    currentSessionEx?.sets && currentSessionEx.sets.length > 0
  );

  const handleJumpToAccessories = () => {
    setRunnerMode('accessories');
    if (currentSessionEx?.isSBDPrimary) {
      const firstAccessoryIdx = routineExercises.findIndex((ex) => !ex.isSBDPrimary);
      if (firstAccessoryIdx >= 0) {
        setActiveExerciseIndex(firstAccessoryIdx);
      }
    }
  };

  const prevWeight = previousLog?.workingWeight;
  const prevReps = previousLog?.workingReps;
  const deltaWeight = prevWeight !== undefined ? +(weight - prevWeight).toFixed(1) : null;
  const deltaReps = prevReps !== undefined ? reps - prevReps : null;

  const instructionsList = Array.isArray(activeEx.instructions)
    ? activeEx.instructions
    : [activeEx.instructions];

  const queueEntries: QueueEntryItem[] = routineExercises.map((e, idx) => ({
    entryId: getEntryKey(e, idx),
    exerciseId: e.exerciseId,
    exerciseName: e.exerciseName,
  }));

  const completedEntryIds = new Set(
    routineExercises
      .map((e, idx) => ({ key: getEntryKey(e, idx), done: Boolean(e.sets && e.sets.length > 0) }))
      .filter((x) => x.done)
      .map((x) => x.key)
  );

  if (!currentSessionEx && !hasSbdBlocks && !hasProtocolRuns) {
    return (
      <div className="flex flex-col min-h-screen px-4 pt-6 pb-10 max-w-lg mx-auto w-full justify-center">
        <div className="bg-surface border border-line rounded-3xl p-6 text-center space-y-4 shadow-sm">
          <h2 className="font-display text-2xl uppercase font-black text-ink">
            No Exercises in This Routine
          </h2>
          <p className="text-xs text-ink-2 font-sans">
            Add exercises in Split Settings or discard this empty session.
          </p>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('splits')}
              className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-cta text-cta-ink font-mono text-xs font-bold uppercase"
            >
              Configure Splits
            </button>
            <button
              type="button"
              onClick={() => {
                cancelActiveWorkoutSession();
                setActiveTab('home');
              }}
              className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-danger-soft border border-danger-border text-danger font-mono text-xs font-bold"
            >
              Discard Empty Session
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen px-4 pt-3.5 pb-10 max-w-lg mx-auto w-full">
      {/* Focus-Mode Top Header */}
      <header className="flex items-center justify-between pb-3 border-b border-line mb-3.5 gap-2">
        {/* Pagination Controls */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handlePrevExercise}
            disabled={safeIndex === 0}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-surface border border-ctrl text-ink disabled:opacity-30 disabled:pointer-events-none hover:bg-linen shadow-sm active:scale-95 transition-all"
            aria-label="Previous Exercise"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <span className="font-mono text-xs font-semibold px-1.5 text-ink-2 whitespace-nowrap">
            {routineExercises.length > 0 ? `${safeIndex + 1} / ${routineExercises.length}` : '0 / 0'}
          </span>
          <button
            type="button"
            onClick={handleNextExercise}
            disabled={safeIndex >= routineExercises.length - 1}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-surface border border-ctrl text-ink disabled:opacity-30 disabled:pointer-events-none hover:bg-linen shadow-sm active:scale-95 transition-all"
            aria-label="Next Exercise"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {/* Utility Tray */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setSessionStatus('RESTING');
              setShowRestTimer(true);
            }}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-surface hover:bg-linen border border-ctrl text-gold-text shadow-sm active:scale-95 transition-all"
            title="Rest Timer"
            aria-label="Rest Timer"
          >
            <Timer className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowTempoCoach(true)}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-surface hover:bg-info-soft border border-ctrl text-info shadow-sm active:scale-95 transition-all"
            title="Tempo Metronome"
            aria-label="Tempo Metronome"
          >
            <Activity className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowPlateCalc(true)}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-surface hover:bg-linen border border-ctrl text-ink-2 shadow-sm active:scale-95 transition-all"
            title="Plate Calculator"
            aria-label="Plate Calculator"
          >
            <Calculator className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowQueueModal(true)}
            className="min-h-[44px] px-2.5 py-2 rounded-xl bg-surface hover:bg-linen border border-ctrl text-ink shadow-sm flex items-center gap-1 active:scale-95 transition-all text-xs font-mono font-semibold"
            aria-label="Exercise Queue"
            title="View & Reorder Queue"
          >
            <ListOrdered className="w-4 h-4 text-gold-text" />
            <span>
              {completedCount}/{routineExercises.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowExitConfirm(true)}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-surface hover:bg-linen border border-ctrl text-ink-2 hover:text-ink shadow-sm active:scale-95 transition-all"
            title="Pause or Exit Workout"
            aria-label="Pause or Exit Workout"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Paused Session Status Banner */}
      {session.status === 'PAUSED' && (
        <div className="mb-3 px-3.5 py-2.5 rounded-xl bg-warn-soft border border-warn-border flex items-center justify-between gap-2 text-xs font-mono">
          <div className="text-warn font-semibold">
            Session Paused · Progress Saved Locally
          </div>
          <button
            type="button"
            onClick={() => setSessionStatus('ACTIVE')}
            className="px-2.5 py-1 rounded-lg bg-cta text-cta-ink font-bold flex items-center gap-1 shrink-0"
          >
            <Play className="w-3 h-3" />
            <span>Resume</span>
          </button>
        </div>
      )}

      {session.isExtraUnscheduled && (
        <div className="mb-3 px-3 py-2 rounded-xl bg-info-soft border border-info/30 text-xs font-mono font-semibold text-info text-center">
          Extra Unscheduled Session · Split Rotation Preserved
        </div>
      )}

      {/* System A / Protocol / Accessory Switcher */}
      {(hasSbdBlocks || hasProtocolRuns) && (
        <div
          className={`mb-4 p-1 rounded-2xl bg-surface border border-line shadow-sm grid gap-1 font-mono text-xs ${
            hasSbdBlocks && hasProtocolRuns ? 'grid-cols-3' : 'grid-cols-2'
          }`}
        >
          {hasSbdBlocks && (
            <button
              type="button"
              onClick={() => setRunnerMode('sbd')}
              className={`min-h-[44px] px-2.5 py-2 rounded-xl font-bold transition-all ${
                runnerMode === 'sbd' ? 'bg-cta text-cta-ink shadow-sm' : 'text-ink-2 hover:text-ink'
              }`}
            >
              SBD Primary
            </button>
          )}
          {hasProtocolRuns && (
            <button
              type="button"
              onClick={() => setRunnerMode('protocols')}
              className={`min-h-[44px] px-2.5 py-2 rounded-xl font-bold transition-all ${
                runnerMode === 'protocols'
                  ? 'bg-cta text-cta-ink shadow-sm'
                  : 'text-ink-2 hover:text-ink'
              }`}
            >
              Protocols ({session.protocolRuns?.length || 0})
            </button>
          )}
          <button
            type="button"
            onClick={handleJumpToAccessories}
            className={`min-h-[44px] px-2.5 py-2 rounded-xl font-bold transition-all ${
              runnerMode === 'accessories'
                ? 'bg-cta text-cta-ink shadow-sm'
                : 'text-ink-2 hover:text-ink'
            }`}
          >
            Exercises ({completedCount}/{routineExercises.length})
          </button>
        </div>
      )}

      {/* Execution Zone */}
      {hasSbdBlocks && runnerMode === 'sbd' ? (
        <div className="flex-1 flex flex-col justify-between py-1 space-y-4">
          <SBDWorkoutBlock
            onProceedToAccessories={() =>
              setRunnerMode(hasProtocolRuns ? 'protocols' : 'accessories')
            }
          />

          <div className="space-y-2.5 pt-2">
            {canConcludeSession && (
              <button
                type="button"
                disabled={isFinishing}
                onClick={handleFinishSession}
                className="w-full min-h-[50px] py-3.5 px-4 rounded-xl bg-ok-soft hover:bg-ok-soft/80 border border-ok-border text-ok font-display text-lg uppercase font-bold transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <CheckCircle2 className="w-5 h-5" />
                <span>{isFinishing ? 'Saving Workout...' : 'Finish & Save Workout'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowExitConfirm(true)}
              className="min-h-[44px] px-4 text-xs font-mono text-muted hover:text-ink block mx-auto transition-colors"
            >
              Save for Later or Discard
            </button>
          </div>
        </div>
      ) : hasProtocolRuns && runnerMode === 'protocols' ? (
        <div className="flex-1 flex flex-col justify-between py-1 space-y-4">
          <div className="space-y-4">
            {(session.protocolRuns || []).map((runItem) => {
              const runEx = allExercises.find((e) => e.id === runItem.exerciseId);
              const runIncrement =
                profile.unit === 'lbs'
                  ? runEx?.isDumbbell
                    ? 2.5
                    : 5
                  : runEx?.isDumbbell
                  ? 2
                  : 2.5;
              return (
                <ProtocolExecutionView
                  key={runItem.id}
                  run={runItem}
                  onUpdateRun={upsertActiveProtocolRun}
                  unit={profile.unit}
                  increment={runIncrement}
                  allExercises={allExercises}
                />
              );
            })}
          </div>

          <div className="space-y-2.5 pt-2">
            {canConcludeSession && (
              <button
                type="button"
                disabled={isFinishing}
                onClick={handleFinishSession}
                className="w-full min-h-[50px] py-3.5 px-4 rounded-xl bg-ok-soft hover:bg-ok-soft/80 border border-ok-border text-ok font-display text-lg uppercase font-bold transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <CheckCircle2 className="w-5 h-5" />
                <span>{isFinishing ? 'Saving Workout...' : 'Finish & Save Workout'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowExitConfirm(true)}
              className="min-h-[44px] px-4 text-xs font-mono text-muted hover:text-ink block mx-auto transition-colors"
            >
              Save for Later or Discard
            </button>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col justify-between py-1">
          {/* Exercise Info & Instructions Drawer */}
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[11px] font-mono uppercase tracking-wider text-gold-text font-bold px-2.5 py-0.5 rounded bg-gold/15 border border-gold/40">
                {activeEx.muscle}
              </span>
              <span className="text-[11px] font-mono text-muted">
                Exercise {safeIndex + 1} of {routineExercises.length}
              </span>
              {isCurrentExerciseLogged && (
                <span className="text-[11px] font-mono font-bold text-ok flex items-center gap-1 ml-auto">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Logged
                </span>
              )}
            </div>

            <h2 className="font-display text-3xl sm:text-4xl uppercase font-black tracking-tight text-ink leading-tight my-1">
              {activeEx.name}
            </h2>

            {currentSessionEx?.substitutedFromName && (
              <span className="text-[11px] font-mono text-gold-text font-semibold block mb-1">
                Substituted for {currentSessionEx.substitutedFromName}
              </span>
            )}

            {/* Prescription Target Chip Row & Secondary Replace Action */}
            <div className="flex flex-wrap items-center justify-between gap-2 mt-1">
              {currentSessionEx?.prescribed ? (
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-ink-2">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-surface border border-line">
                    <Target className="w-3 h-3 text-gold-text" />
                    Target: {currentSessionEx.prescribed.prescribedSets || 1} ×{' '}
                    {currentSessionEx.prescribed.prescribedReps || '6-10'}
                  </span>
                  {currentSessionEx.prescribed.tempo && (
                    <span className="px-2 py-0.5 rounded-lg bg-surface border border-line">
                      Tempo {currentSessionEx.prescribed.tempo}
                    </span>
                  )}
                  {currentSessionEx.prescribed.restIntervalSec !== undefined && (
                    <span className="px-2 py-0.5 rounded-lg bg-surface border border-line">
                      Rest {currentSessionEx.prescribed.restIntervalSec}s
                    </span>
                  )}
                </div>
              ) : (
                <div />
              )}

              {!currentSessionEx?.isSBDPrimary && (
                <button
                  type="button"
                  onClick={() => setShowSubstitutionModal(true)}
                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-surface hover:bg-linen border border-ctrl hover:border-gold text-[11px] font-mono font-bold uppercase tracking-wider text-ink-2 hover:text-ink inline-flex items-center gap-1.5 transition-colors shrink-0"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 text-gold-text" />
                  <span>Replace Exercise</span>
                </button>
              )}
            </div>

            {/* Previous Performance Card */}
            <div className="p-3.5 rounded-2xl bg-surface border border-line shadow-sm my-2.5 flex items-center justify-between font-mono text-xs gap-3">
              <div>
                <span className="text-[10px] uppercase text-muted block">Previous Session</span>
                {previousLog ? (
                  <span className="text-ink font-bold text-sm">
                    {previousLog.workingWeight} {profile.unit} × {previousLog.workingReps} reps
                  </span>
                ) : (
                  <span className="text-ink-2 font-sans text-xs">
                    First recorded session for this exercise
                  </span>
                )}
              </div>

              {previousLog && deltaWeight !== null && deltaReps !== null && (
                <div className="text-right shrink-0">
                  <span className="text-[10px] uppercase text-muted block">Change</span>
                  <span
                    className={`font-bold flex items-center gap-1 justify-end ${
                      deltaWeight > 0 || (deltaWeight === 0 && deltaReps > 0)
                        ? 'text-ok'
                        : deltaWeight === 0 && deltaReps === 0
                        ? 'text-muted'
                        : 'text-danger'
                    }`}
                  >
                    <TrendingUp className="w-3 h-3" />
                    {deltaWeight > 0 ? `+${deltaWeight}` : deltaWeight} {profile.unit},{' '}
                    {deltaReps > 0 ? `+${deltaReps}` : deltaReps} reps
                  </span>
                </div>
              )}
            </div>

            {/* Non-blocking Exercise Instructions & Form Accordion */}
            <div className="mb-2">
              <button
                type="button"
                onClick={() => setShowInstructionsDrawer((v) => !v)}
                className="w-full min-h-[42px] flex items-center justify-between px-3.5 py-2 rounded-xl bg-surface hover:bg-linen border border-ctrl text-xs font-sans font-semibold text-ink-2 hover:text-ink transition-colors"
              >
                <span className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-gold-text" />
                  <span>
                    {showInstructionsDrawer
                      ? 'Hide Exercise Instructions'
                      : 'View Exercise Instructions & Form'}
                  </span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${
                    showInstructionsDrawer ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {showInstructionsDrawer && (
                <div className="mt-2 p-3.5 rounded-2xl bg-surface border border-line text-xs font-sans space-y-2.5 animate-in fade-in">
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-wider text-gold-text font-bold block mb-1">
                      Form Steps
                    </span>
                    <ul className="space-y-1 text-ink-2 list-disc list-inside">
                      {instructionsList.map((line, i) => (
                        <li key={i} className="leading-relaxed">
                          {line}
                        </li>
                      ))}
                    </ul>
                  </div>

                  {activeEx.mentzerPrinciple && (
                    <p className="text-xs text-ink-2 italic pt-2 border-t border-line">
                      &ldquo;{activeEx.mentzerPrinciple}&rdquo;
                    </p>
                  )}

                  {activeDef?.commonMistakes && activeDef.commonMistakes.length > 0 && (
                    <div className="pt-2 border-t border-line">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-muted font-bold block mb-1">
                        Avoid
                      </span>
                      <p className="text-xs text-ink-2">{activeDef.commonMistakes[0]}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Primary Simple Logging Inputs: Weight & Reps */}
          <div className="space-y-3 my-3">
            {/* Weight */}
            <div className="bg-surface border border-line rounded-3xl p-4 sm:p-5 shadow-sm">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-mono uppercase tracking-wider text-ink-2 font-semibold">
                  Weight ({profile.unit})
                </span>
                {weight === 0 ? (
                  <span className="text-[11px] font-mono text-gold-text font-semibold">
                    Enter load (or 0 for bodyweight)
                  </span>
                ) : activeDef?.isDumbbell ? (
                  <span className="text-[11px] font-mono text-muted">Per Dumbbell</span>
                ) : null}
              </div>

              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() =>
                    updateCurrentDraft((prev) => ({
                      ...prev,
                      weightInput: String(
                        Math.max(0, +(parseNumericWeight(prev.weightInput) - weightStep).toFixed(1))
                      ),
                    }))
                  }
                  className="min-w-[56px] min-h-[56px] rounded-2xl bg-canvas hover:bg-linen border border-ctrl active:scale-90 text-ink flex items-center justify-center transition-all shadow-sm"
                  aria-label={`Decrease weight by ${weightStep}`}
                >
                  <Minus className="w-6 h-6" />
                </button>

                <div className="flex-1 text-center">
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={weightInput}
                    onFocus={(e) => {
                      if (e.target.value === '0') {
                        e.target.select();
                      }
                    }}
                    onChange={(e) =>
                      updateCurrentDraft((prev) => ({
                        ...prev,
                        weightInput: e.target.value,
                      }))
                    }
                    onBlur={() =>
                      updateCurrentDraft((prev) => ({
                        ...prev,
                        weightInput: String(parseNumericWeight(prev.weightInput)),
                      }))
                    }
                    aria-label="Working set weight"
                    className="font-display text-5xl sm:text-6xl font-black text-center text-ink bg-transparent w-full focus:outline-none tabular-nums"
                  />
                </div>

                <button
                  type="button"
                  onClick={() =>
                    updateCurrentDraft((prev) => ({
                      ...prev,
                      weightInput: String(
                        +(parseNumericWeight(prev.weightInput) + weightStep).toFixed(1)
                      ),
                    }))
                  }
                  className="min-w-[56px] min-h-[56px] rounded-2xl bg-canvas hover:bg-linen border border-ctrl active:scale-90 text-ink flex items-center justify-center transition-all shadow-sm"
                  aria-label={`Increase weight by ${weightStep}`}
                >
                  <Plus className="w-6 h-6" />
                </button>
              </div>
            </div>

            {/* Reps */}
            <div className="bg-surface border border-line rounded-3xl p-4 sm:p-5 shadow-sm">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-mono uppercase tracking-wider text-ink-2 font-semibold">
                  Repetitions
                </span>
                <span className="text-[11px] font-mono text-muted">
                  Working Set 1 {extraWorkingSets.length > 0 ? `(+${extraWorkingSets.length} more)` : ''}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() =>
                    updateCurrentDraft((prev) => ({
                      ...prev,
                      repsInput: String(Math.max(1, parseNumericReps(prev.repsInput) - 1)),
                    }))
                  }
                  className="min-w-[56px] min-h-[56px] rounded-2xl bg-canvas hover:bg-linen border border-ctrl active:scale-90 text-ink flex items-center justify-center transition-all shadow-sm"
                  aria-label="Decrease reps"
                >
                  <Minus className="w-6 h-6" />
                </button>

                <div className="flex-1 text-center">
                  <input
                    type="number"
                    min="1"
                    value={repsInput}
                    onChange={(e) =>
                      updateCurrentDraft((prev) => ({
                        ...prev,
                        repsInput: e.target.value,
                      }))
                    }
                    onBlur={() =>
                      updateCurrentDraft((prev) => ({
                        ...prev,
                        repsInput: String(parseNumericReps(prev.repsInput)),
                      }))
                    }
                    aria-label="Working set repetitions"
                    className="font-display text-5xl sm:text-6xl font-black text-center text-ink bg-transparent w-full focus:outline-none tabular-nums"
                  />
                </div>

                <button
                  type="button"
                  onClick={() =>
                    updateCurrentDraft((prev) => ({
                      ...prev,
                      repsInput: String(parseNumericReps(prev.repsInput) + 1),
                    }))
                  }
                  className="min-w-[56px] min-h-[56px] rounded-2xl bg-canvas hover:bg-linen border border-ctrl active:scale-90 text-ink flex items-center justify-center transition-all shadow-sm"
                  aria-label="Increase reps"
                >
                  <Plus className="w-6 h-6" />
                </button>
              </div>
            </div>

            {/* Primary Set Completion CTA + Finish CTA */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => setShowHonestyModal(true)}
                className="w-full min-h-[54px] py-4 px-6 rounded-2xl bg-gold hover:bg-gold-hover active:scale-[0.98] text-gold-ink font-display text-2xl uppercase tracking-wider font-black shadow-lg transition-all flex items-center justify-center gap-2"
              >
                <span>Complete Set{extraWorkingSets.length > 0 ? 's' : ''}</span>
                <Flame className="w-6 h-6 fill-gold-ink" />
              </button>

              {canConcludeSession && (
                <button
                  type="button"
                  disabled={isFinishing}
                  onClick={handleFinishSession}
                  className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-ok-soft hover:bg-ok-soft/80 border border-ok-border text-ok font-display text-lg uppercase font-bold transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  <span>
                    {isFinishing
                      ? 'Saving Workout...'
                      : `Finish Workout (${completedCount}/${routineExercises.length} Logged)`}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Collapsible Advanced Set Details, Additional Working Sets, Warmups & Cluster */}
          <div className="mt-2 mb-3">
            <button
              type="button"
              onClick={() => setShowAdvancedMetrics((prev) => !prev)}
              className="w-full min-h-[44px] flex items-center justify-between py-2.5 px-3.5 rounded-xl bg-surface border border-line text-xs font-sans font-semibold text-ink-2 hover:text-ink shadow-sm transition-colors"
            >
              <span>
                {showAdvancedMetrics
                  ? 'Hide Advanced Set Details'
                  : 'Advanced Set Details (Add Sets, Warmups, RIR, Tempo, Notes)'}
              </span>
              <ChevronDown
                className={`w-4 h-4 shrink-0 transition-transform ${
                  showAdvancedMetrics ? 'rotate-180' : ''
                }`}
              />
            </button>

            {showAdvancedMetrics && (
              <div className="p-4 mt-2 rounded-2xl bg-surface border border-line shadow-sm space-y-4 animate-in fade-in duration-150">
                {/* Warmup & Cluster Protocol Launchers */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowWarmupModal(true)}
                    className="min-h-[40px] text-xs font-mono font-semibold text-gold-text flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-canvas border border-ctrl shadow-sm active:scale-95 transition-all"
                  >
                    <span>
                      Warmup Sequence {warmupSets.length > 0 ? `(${warmupSets.length} Sets)` : ''}
                    </span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAccessoryProtocolModal(true)}
                    className="min-h-[40px] text-xs font-mono font-semibold text-info flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-info-soft border border-info/30 active:scale-95 transition-all"
                  >
                    <span>Cluster Protocol</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* 1RM Calibration Reference */}
                {profile.showPercentages && (
                  <div className="flex items-center justify-between text-xs font-mono text-ink-2 bg-canvas border border-ctrl rounded-xl px-3 py-2">
                    <span className="text-muted text-[11px] uppercase">1RM Target:</span>
                    <span
                      className={`font-semibold text-right ${
                        calculateTargetWeight(activeDef || (activeEx as any), profile, customExerciseRatios).isCalibrated
                          ? 'text-gold-text'
                          : 'text-muted'
                      }`}
                    >
                      {calculateTargetWeight(activeDef || (activeEx as any), profile, customExerciseRatios).displayText}
                    </span>
                  </div>
                )}

                {/* Flexible Additional Working Sets */}
                <div className="space-y-3">
                  {extraWorkingSets.map((extra, idx) => {
                    const setLabel = `Working Set ${idx + 2}`;
                    const extraWeightVal = parseNumericWeight(extra.weightInput);
                    const extraRepsVal = parseNumericReps(extra.repsInput);
                    const isExtraFailure = extra.completed ?? (extra.setType === 'failure' || extra.rir === 0);

                    return (
                      <div key={extra.id} className="p-3.5 rounded-2xl bg-canvas border-2 border-gold space-y-3">
                        <div className="flex items-center justify-between border-b border-line pb-2">
                          <span className="text-xs font-mono font-bold text-gold-text uppercase">
                            {setLabel}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveExtraSet(extra.id)}
                            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg bg-surface hover:bg-danger-soft text-muted hover:text-danger border border-ctrl"
                            aria-label={`Remove ${setLabel}`}
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <div className="bg-surface border border-ctrl rounded-xl p-2.5 text-center">
                            <span className="text-[10px] font-mono uppercase text-muted block mb-1">
                              Weight ({profile.unit})
                            </span>
                            <div className="flex items-center justify-between gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateExtraSet(extra.id, (s) => ({
                                    ...s,
                                    weightInput: String(
                                      Math.max(0, +(extraWeightVal - weightStep).toFixed(1))
                                    ),
                                  }))
                                }
                                className="w-8 h-8 rounded-lg bg-canvas border border-ctrl text-ink font-bold shrink-0"
                                aria-label={`Decrease ${setLabel} Weight`}
                              >
                                -
                              </button>
                              <input
                                type="number"
                                step="0.5"
                                min="0"
                                value={extra.weightInput}
                                onChange={(e) =>
                                  handleUpdateExtraSet(extra.id, (s) => ({
                                    ...s,
                                    weightInput: e.target.value,
                                  }))
                                }
                                onBlur={() =>
                                  handleUpdateExtraSet(extra.id, (s) => ({
                                    ...s,
                                    weightInput: String(parseNumericWeight(s.weightInput)),
                                  }))
                                }
                                aria-label={`${setLabel} Weight`}
                                className="font-display text-xl font-black text-center text-ink bg-transparent w-full focus:outline-none tabular-nums"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateExtraSet(extra.id, (s) => ({
                                    ...s,
                                    weightInput: String(+(extraWeightVal + weightStep).toFixed(1)),
                                  }))
                                }
                                className="w-8 h-8 rounded-lg bg-canvas border border-ctrl text-ink font-bold shrink-0"
                                aria-label={`Increase ${setLabel} Weight`}
                              >
                                +
                              </button>
                            </div>
                          </div>

                          <div className="bg-surface border border-ctrl rounded-xl p-2.5 text-center">
                            <span className="text-[10px] font-mono uppercase text-muted block mb-1">
                              Reps
                            </span>
                            <div className="flex items-center justify-between gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateExtraSet(extra.id, (s) => ({
                                    ...s,
                                    repsInput: String(Math.max(1, extraRepsVal - 1)),
                                  }))
                                }
                                className="w-8 h-8 rounded-lg bg-canvas border border-ctrl text-ink font-bold shrink-0"
                                aria-label={`Decrease ${setLabel} Reps`}
                              >
                                -
                              </button>
                              <input
                                type="number"
                                min="1"
                                value={extra.repsInput}
                                onChange={(e) =>
                                  handleUpdateExtraSet(extra.id, (s) => ({
                                    ...s,
                                    repsInput: e.target.value,
                                  }))
                                }
                                onBlur={() =>
                                  handleUpdateExtraSet(extra.id, (s) => ({
                                    ...s,
                                    repsInput: String(parseNumericReps(s.repsInput)),
                                  }))
                                }
                                aria-label={`${setLabel} Reps`}
                                className="font-display text-xl font-black text-center text-ink bg-transparent w-full focus:outline-none tabular-nums"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateExtraSet(extra.id, (s) => ({
                                    ...s,
                                    repsInput: String(extraRepsVal + 1),
                                  }))
                                }
                                className="w-8 h-8 rounded-lg bg-canvas border border-ctrl text-ink font-bold shrink-0"
                                aria-label={`Increase ${setLabel} Reps`}
                              >
                                +
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                          <select
                            value={extra.setType}
                            onChange={(e) =>
                              handleUpdateExtraSet(extra.id, (s) => ({
                                ...s,
                                setType: e.target.value as SetType,
                              }))
                            }
                            aria-label={`${setLabel} Type`}
                            className="bg-surface border border-ctrl rounded-lg px-2 py-1.5 text-ink text-xs font-mono"
                          >
                            <option value="working">Working</option>
                            <option value="failure">Failure</option>
                            <option value="dropset">Dropset</option>
                            <option value="partial">Partial</option>
                            <option value="cluster">Cluster</option>
                          </select>

                          <select
                            value={extra.rir}
                            onChange={(e) =>
                              handleUpdateExtraSet(extra.id, (s) => ({
                                ...s,
                                rir: parseInt(e.target.value, 10),
                              }))
                            }
                            aria-label={`${setLabel} RIR`}
                            className="bg-surface border border-ctrl rounded-lg px-2 py-1.5 text-ink text-xs font-mono"
                          >
                            <option value={0}>0 RIR</option>
                            <option value={1}>1 RIR</option>
                            <option value={2}>2 RIR</option>
                            <option value={3}>3+ RIR</option>
                          </select>

                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateExtraSet(extra.id, (s) => ({
                                ...s,
                                completed: !isExtraFailure,
                              }))
                            }
                            className={`px-2 py-1.5 rounded-lg text-[11px] font-mono font-bold ${
                              isExtraFailure
                                ? 'bg-cta text-cta-ink'
                                : 'bg-linen text-ink-2 border border-ctrl'
                            }`}
                          >
                            {isExtraFailure ? 'Failure' : 'Submax'}
                          </button>
                        </div>

                        <input
                          type="text"
                          value={extra.notes}
                          onChange={(e) =>
                            handleUpdateExtraSet(extra.id, (s) => ({
                              ...s,
                              notes: e.target.value,
                            }))
                          }
                          placeholder={`${setLabel} notes (optional)...`}
                          className="w-full bg-surface border border-ctrl rounded-lg px-2.5 py-1.5 text-ink text-xs font-sans placeholder:text-faint"
                        />

                        <div className="flex flex-wrap gap-1.5">
                          {HIT_TECHNIQUES_LIBRARY.slice(0, 4).map((tech) => {
                            const active = extra.intensityTechniques.includes(tech.id);
                            return (
                              <button
                                key={tech.id}
                                type="button"
                                onClick={() =>
                                  handleUpdateExtraSet(extra.id, (s) => ({
                                    ...s,
                                    intensityTechniques: active
                                      ? s.intensityTechniques.filter((t) => t !== tech.id)
                                      : [...s.intensityTechniques, tech.id],
                                  }))
                                }
                                className={`py-1 px-2 rounded-lg text-[10px] font-mono ${
                                  active
                                    ? 'bg-cta text-cta-ink font-bold'
                                    : 'bg-surface text-ink-2 border border-ctrl'
                                }`}
                              >
                                {tech.name}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}

                  <div className="flex items-center justify-between p-3 rounded-xl bg-canvas border border-ctrl">
                    <span className="text-xs font-sans text-ink-2">
                      {extraWorkingSets.length === 0
                        ? 'Add another working set?'
                        : `${extraWorkingSets.length + 1} working sets configured`}
                    </span>
                    <button
                      type="button"
                      onClick={handleAddWorkingSet}
                      className="min-h-[40px] py-1.5 px-3 rounded-xl bg-surface hover:bg-linen border border-ctrl text-gold-text font-mono text-xs font-bold flex items-center gap-1 active:scale-95 transition-all shadow-sm"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>+ ADD WORKING SET</span>
                    </button>
                  </div>
                </div>

                {/* Set 1 Type, RIR, RPE & Tempo */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
                  <div>
                    <label className="text-muted text-[11px] block mb-1">Set Type</label>
                    <select
                      value={setType}
                      onChange={(e) =>
                        updateCurrentDraft((prev) => ({
                          ...prev,
                          setType: e.target.value as SetType,
                        }))
                      }
                      className="w-full bg-canvas border border-ctrl rounded-xl px-2 py-2 text-ink text-xs font-mono"
                    >
                      <option value="failure">Failure</option>
                      <option value="working">Working</option>
                      <option value="dropset">Dropset</option>
                      <option value="partial">Partial</option>
                      <option value="cluster">Cluster</option>
                      <option value="warmup">Warmup</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-muted text-[11px] block mb-1">RIR</label>
                    <select
                      value={rir}
                      onChange={(e) =>
                        updateCurrentDraft((prev) => ({
                          ...prev,
                          rir: parseInt(e.target.value, 10),
                        }))
                      }
                      className="w-full bg-canvas border border-ctrl rounded-xl px-2 py-2 text-ink text-xs font-mono"
                    >
                      <option value={0}>0 RIR</option>
                      <option value={1}>1 RIR</option>
                      <option value={2}>2 RIR</option>
                      <option value={3}>3+ RIR</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-muted text-[11px] block mb-1">RPE</label>
                    <select
                      value={rpe}
                      onChange={(e) =>
                        updateCurrentDraft((prev) => ({
                          ...prev,
                          rpe: parseInt(e.target.value, 10),
                        }))
                      }
                      className="w-full bg-canvas border border-ctrl rounded-xl px-2 py-2 text-ink text-xs font-mono"
                    >
                      {[10, 9, 8, 7, 6].map((val) => (
                        <option key={val} value={val}>
                          RPE {val}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-muted text-[11px] block mb-1">Tempo</label>
                    <input
                      type="text"
                      value={tempo}
                      onChange={(e) =>
                        updateCurrentDraft((prev) => ({
                          ...prev,
                          tempo: e.target.value,
                        }))
                      }
                      className="w-full bg-canvas border border-ctrl rounded-xl px-2 py-2 text-ink text-xs font-mono"
                      placeholder="4-0-2-0"
                    />
                  </div>
                </div>

                {/* Set 1 Notes */}
                <div>
                  <label className="text-muted text-xs font-mono block mb-1">
                    Set / Exercise Notes
                  </label>
                  <input
                    type="text"
                    value={set1Notes}
                    onChange={(e) =>
                      updateCurrentDraft((prev) => ({
                        ...prev,
                        notes: e.target.value,
                      }))
                    }
                    placeholder="Seat pin, grip cue, paused reps, equipment notes..."
                    className="w-full bg-canvas border border-ctrl rounded-xl px-3 py-2 text-ink text-xs font-sans placeholder:text-faint"
                  />
                </div>

                {/* Joint Pain / Discomfort Toggle */}
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-canvas border border-ctrl">
                  <span className="text-xs font-sans text-ink-2">Joint Discomfort Flag</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateCurrentDraft((prev) => ({
                        ...prev,
                        painDetected: !prev.painDetected,
                      }))
                    }
                    className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-mono font-bold transition-all ${
                      painDetected
                        ? 'bg-danger-solid text-white'
                        : 'bg-linen text-ink-2 border border-ctrl hover:text-ink'
                    }`}
                  >
                    {painDetected ? 'DISCOMFORT NOTED' : 'CLEAN FORM'}
                  </button>
                </div>

                {/* HIT Intensity Techniques */}
                <div>
                  <label className="text-muted text-xs font-mono block mb-1.5">
                    Intensity Techniques:
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {HIT_TECHNIQUES_LIBRARY.map((tech) => {
                      const active = selectedTechniques.includes(tech.id);
                      return (
                        <button
                          key={tech.id}
                          type="button"
                          onClick={() => toggleTechnique(tech.id)}
                          className={`min-h-[40px] py-2 px-3 rounded-xl text-xs font-mono font-medium transition-all text-left flex items-center justify-between ${
                            active
                              ? 'bg-cta text-cta-ink font-bold border border-cta shadow-sm'
                              : 'bg-canvas text-ink-2 border border-ctrl hover:text-ink'
                          }`}
                        >
                          <span className="truncate">{tech.name}</span>
                          {active && (
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 ml-1 text-cta-accent" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Save & Exit / Pause Footer Link */}
          <div className="text-center pt-1">
            <button
              type="button"
              onClick={() => setShowExitConfirm(true)}
              className="min-h-[44px] px-4 text-xs font-mono text-muted hover:text-ink transition-colors"
            >
              Pause &amp; Return Home or Discard Session
            </button>
          </div>
        </div>
      )}

      {/* Modals & Tools */}
      <HonestyGateModal
        isOpen={showHonestyModal}
        onClose={() => setShowHonestyModal(false)}
        exerciseName={activeEx.name}
        weight={weight}
        reps={reps}
        unit={profile.unit}
        onConfirmTrueFailure={() => handleFinalizeSet(true)}
        onConfirmSubmaximal={() => handleFinalizeSet(false)}
      />

      <QueueReorderModal
        isOpen={showQueueModal}
        onClose={() => setShowQueueModal(false)}
        exercises={exercises}
        entries={queueEntries}
        activeIndex={safeIndex}
        onSelectIndex={(idx) => {
          persistDraftsSnapshot(draftsRef.current, true);
          setActiveExerciseIndex(idx);
        }}
        onReorder={(newOrderEntryIds) => {
          const activeEntryKey = currentEntryKey;
          const byKey = new Map(
            routineExercises.map((e, idx) => [getEntryKey(e, idx), e])
          );
          const reordered = newOrderEntryIds
            .map((key) => byKey.get(key))
            .filter(Boolean) as ExerciseSessionLog[];
          updateActiveWorkoutSession({
            ...sessionRef.current,
            exercises: reordered,
            draftsByEntryId: draftsRef.current,
          });
          const newActiveIdx = reordered.findIndex(
            (e, idx) => getEntryKey(e, idx) === activeEntryKey
          );
          if (newActiveIdx >= 0) {
            setActiveExerciseIndex(newActiveIdx);
          }
        }}
        completedEntryIds={completedEntryIds}
      />

      <RestTimerModal
        isOpen={showRestTimer}
        onClose={() => {
          setShowRestTimer(false);
          if (sessionRef.current.status === 'RESTING') {
            setSessionStatus('ACTIVE');
          }
        }}
        defaultSeconds={currentSessionEx?.prescribed?.restIntervalSec ?? 180}
      />

      <TempoCoachModal isOpen={showTempoCoach} onClose={() => setShowTempoCoach(false)} />

      <PlateCalculatorModal
        isOpen={showPlateCalc}
        onClose={() => setShowPlateCalc(false)}
        initialWeight={weight}
        unit={profile.unit}
      />

      {/* Warmup Modal */}
      {showWarmupModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim backdrop-blur-md animate-in fade-in duration-150"
          onClick={() => setShowWarmupModal(false)}
        >
          <div
            className="bg-surface border border-line w-full max-w-md rounded-3xl p-5 shadow-2xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-line mb-3">
              <div>
                <span className="text-[11px] font-mono uppercase tracking-widest text-gold-text font-bold block">
                  Recommended Warmup Sets
                </span>
                <h3 className="font-display text-xl uppercase font-black text-ink">
                  {activeEx.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowWarmupModal(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-linen border border-ctrl text-ink-2 hover:text-ink"
                aria-label="Close warmup sets"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {warmupSets.length === 0 ? (
              <div className="p-4 rounded-2xl bg-canvas border border-ctrl text-xs font-sans text-ink-2 my-3">
                Enter your target working weight first to calculate progressive warmup sets.
              </div>
            ) : (
              <div className="space-y-2.5 my-3">
                {warmupSets.map((s) => (
                  <div
                    key={s.setNumber}
                    className="p-3 rounded-2xl bg-canvas border border-ctrl font-mono text-xs flex items-center justify-between gap-2"
                  >
                    <div>
                      <span className="text-muted text-[10px] uppercase block">
                        Warmup {s.setNumber} ({s.percentage}%)
                      </span>
                      <span className="font-display text-lg font-bold text-ink">
                        {s.weight} {profile.unit} × {s.reps} Reps
                      </span>
                    </div>
                    <div className="text-right max-w-[160px]">
                      <span className="text-[11px] text-ink-2 block leading-tight">{s.purpose}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowWarmupModal(false)}
              className="w-full min-h-[48px] mt-4 py-3 rounded-xl bg-cta hover:bg-cta-hover text-cta-ink font-display text-base uppercase font-bold transition-colors"
            >
              Back to Workout
            </button>
          </div>
        </div>
      )}

      {/* Save & Pause vs Discard Confirmation Modal */}
      {showExitConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-scrim backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in"
          onClick={() => setShowExitConfirm(false)}
        >
          <div
            className="bg-surface border border-line rounded-3xl p-6 max-w-sm w-full shadow-2xl text-ink space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gold/15 border border-gold/40 text-gold-text flex items-center justify-center shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-xl uppercase font-bold text-ink">
                  Leave Workout Screen?
                </h3>
                <p className="text-xs text-ink-2 font-sans mt-1 leading-relaxed">
                  You can save your current progress to resume later from the Home screen, or discard this session completely.
                </p>
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  persistDraftsSnapshot(draftsRef.current, true);
                  setSessionStatus('PAUSED');
                  setShowExitConfirm(false);
                  setActiveTab('home');
                }}
                className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-cta hover:bg-cta-hover text-cta-ink font-mono text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all"
              >
                <PauseCircle className="w-4 h-4 text-cta-accent" />
                <span>Pause &amp; Return Home</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (sessionRef.current.status === 'PAUSED') {
                    setSessionStatus('ACTIVE');
                  }
                  setShowExitConfirm(false);
                }}
                className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-linen hover:bg-track border border-ctrl text-ink font-mono text-xs font-semibold transition-all"
              >
                Keep Training
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowExitConfirm(false);
                  cancelActiveWorkoutSession();
                  setActiveTab('home');
                }}
                className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-danger-soft hover:bg-danger-border/40 border border-danger-border text-danger font-mono text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
              >
                <Trash2 className="w-4 h-4" />
                <span>Discard Session</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Optional Cluster Protocol Selector */}
      <ProtocolLibraryModal
        isOpen={showAccessoryProtocolModal}
        onClose={() => setShowAccessoryProtocolModal(false)}
        initialProtocolId={currentSessionEx?.protocolConfig?.protocolId || 'hscs'}
        initialConfig={currentSessionEx?.protocolConfig}
        referenceMax={weight > 0 ? weight : 0}
        unit={profile.unit}
        increment={weightStep}
        exercise={activeDef}
        allExercises={allExercises}
        savedCustomProtocols={sbdState.savedCustomProtocols}
        onSaveCustomProtocol={saveCustomProtocol}
        onDeleteCustomProtocol={deleteCustomProtocol}
        onSelectProtocol={(chosenConfig) => {
          const isTimedHypertrophy =
            chosenConfig.protocolId === 'hscs' || chosenConfig.protocolId === 'jscs';
          const newRun: ProtocolRunRecord = {
            id: `run-acc-${currentExerciseId}-${Date.now()}`,
            sessionId: session.id,
            exerciseId: currentExerciseId,
            exerciseName: activeEx.name,
            protocolId: chosenConfig.protocolId,
            protocolName: chosenConfig.customName || getProtocolDisplayName(chosenConfig.protocolId),
            prescribedConfig: JSON.parse(JSON.stringify(chosenConfig)),
            performedConfig: JSON.parse(JSON.stringify(chosenConfig)),
            referenceStrength: weight,
            referenceSource: 'estimated_1rm',
            workingLoad: chosenConfig.fixedLoad || weight,
            prescribedRepsTotal: isTimedHypertrophy
              ? 40
              : Math.max(1, chosenConfig.clustersCount) *
                Math.max(1, chosenConfig.repsPerCluster || 5),
            completedRepsTotal: 0,
            clustersOrSetsCompleted: 0,
            missedRepsTotal: 0,
            repSequence: [],
            elapsedDurationSec: 0,
            timeWindowSec: chosenConfig.hypertrophyDurationMin
              ? chosenConfig.hypertrophyDurationMin * 60
              : chosenConfig.timeWindowMin
              ? chosenConfig.timeWindowMin * 60
              : undefined,
            terminationCategory: 'completed',
            totalVolume: 0,
            completedAt: '',
          };
          upsertActiveProtocolRun(newRun);
          setRunnerMode('protocols');
        }}
      />

      <ExerciseSubstitutionModal
        isOpen={showSubstitutionModal}
        onClose={() => setShowSubstitutionModal(false)}
        currentExerciseId={currentExerciseId}
        currentExerciseName={activeEx.name}
        currentHasCompletedWork={currentHasCompletedWork}
        allExercises={allExercises}
        alreadyInSessionIds={routineExercises.map((e) => e.exerciseId)}
        onSelectSubstitute={handleSelectSubstituteExercise}
      />
    </div>
  );
};
