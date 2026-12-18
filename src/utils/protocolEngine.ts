import {
  ClusterProtocolConfig,
  ClusterProtocolId,
  ExerciseDefinition,
  ProtocolExecutionPlan,
  ProtocolPlanStep,
  ProtocolRunRecord,
  SBDSessionBlockRecord,
  SBDWeekLiftPrescription,
  WeightUnit,
} from '../types';
import {
  CLUSTER_PROTOCOLS_CATALOG,
  createBaseConfig,
  getProtocolCatalogEntry,
  getProtocolDisplayName,
} from '../data/clusterProtocols';
import { buildClusterSteps, calculateSBDLoad, roundToEquipmentIncrement } from './sbdEngine';

export interface ProtocolWarningItem {
  severity: 'info' | 'warn' | 'danger';
  title: string;
  message: string;
  blocksStandardPrescription?: boolean;
}

export interface EccentricLoadBreakdown {
  concentricPercent: number;
  totalEccentricPercent: number;
  concentricBarLoad: number;
  releaserLoad: number;
  totalEccentricLoad: number;
}

export function calculateEccentricOverloadLoads(params: {
  referenceMax: number;
  concentricPercent: number;
  totalEccentricPercent: number;
  increment: number;
  manualBarLoad?: number;
  manualReleaserLoad?: number;
}): EccentricLoadBreakdown {
  const safeInc = params.increment > 0 ? params.increment : 2.5;
  const concentricPct = Math.min(100, Math.max(50, params.concentricPercent || 85));
  const totalEccPct = Math.max(concentricPct, Math.min(130, params.totalEccentricPercent || 107.5));

  if (
    typeof params.manualBarLoad === 'number' &&
    params.manualBarLoad > 0 &&
    typeof params.manualReleaserLoad === 'number' &&
    params.manualReleaserLoad >= 0
  ) {
    const bar = Math.round(params.manualBarLoad * 100) / 100;
    const rel = Math.round(params.manualReleaserLoad * 100) / 100;
    const tot = Math.round((bar + rel) * 100) / 100;
    return {
      concentricPercent: params.referenceMax > 0 ? Math.round((bar / params.referenceMax) * 1000) / 10 : concentricPct,
      totalEccentricPercent: params.referenceMax > 0 ? Math.round((tot / params.referenceMax) * 1000) / 10 : totalEccPct,
      concentricBarLoad: bar,
      releaserLoad: rel,
      totalEccentricLoad: tot,
    };
  }

  const concentricBarLoad =
    params.referenceMax > 0
      ? calculateSBDLoad(params.referenceMax, concentricPct, safeInc).roundedWorkingLoad
      : 0;
  const desiredTotalEcc =
    params.referenceMax > 0
      ? roundToEquipmentIncrement(params.referenceMax * (totalEccPct / 100), safeInc)
      : 0;
  const rawReleaser = Math.max(safeInc, desiredTotalEcc - concentricBarLoad);
  const releaserLoad =
    params.referenceMax > 0 ? roundToEquipmentIncrement(rawReleaser, safeInc) : 0;
  const totalEccentricLoad = Math.round((concentricBarLoad + releaserLoad) * 100) / 100;

  return {
    concentricPercent: concentricPct,
    totalEccentricPercent: totalEccPct,
    concentricBarLoad,
    releaserLoad,
    totalEccentricLoad,
  };
}

export function resolveStepLoad(params: {
  config: ClusterProtocolConfig;
  referenceMax: number;
  stepPercent: number;
  increment: number;
  stepOverridePercent?: number;
  stepOverrideLoad?: number;
}): { targetPercent: number; exactLoad: number; roundedLoad: number } {
  const { config, referenceMax, stepPercent, increment, stepOverridePercent, stepOverrideLoad } = params;
  const safeInc = increment > 0 ? increment : 2.5;

  if (typeof stepOverrideLoad === 'number' && stepOverrideLoad > 0) {
    const pct = referenceMax > 0 ? Math.round((stepOverrideLoad / referenceMax) * 1000) / 10 : stepPercent;
    return {
      targetPercent: pct,
      exactLoad: stepOverrideLoad,
      roundedLoad: Math.round(stepOverrideLoad * 100) / 100,
    };
  }

  const effectivePercent =
    typeof stepOverridePercent === 'number' && stepOverridePercent > 0
      ? stepOverridePercent
      : stepPercent;

  if (
    config.loadingBasis === 'fixed_load' &&
    typeof config.fixedLoad === 'number' &&
    config.fixedLoad > 0 &&
    typeof stepOverridePercent !== 'number'
  ) {
    return {
      targetPercent: referenceMax > 0 ? Math.round((config.fixedLoad / referenceMax) * 1000) / 10 : effectivePercent,
      exactLoad: config.fixedLoad,
      roundedLoad: Math.round(config.fixedLoad * 100) / 100,
    };
  }

  const calc = calculateSBDLoad(referenceMax, effectivePercent, safeInc);
  return {
    targetPercent: calc.targetPercent,
    exactLoad: calc.exactTargetLoad,
    roundedLoad: calc.roundedWorkingLoad,
  };
}

/**
 * Generates an exact step-by-step execution sequence for any of the 14+ methodologies
 * without flattening descending loads, 5-to-8 sequences, Giant time windows, or dual eccentric loads.
 */
export function buildProtocolExecutionPlan(params: {
  config: ClusterProtocolConfig;
  referenceMax: number;
  unit: WeightUnit;
  increment: number;
  stepPercentOverrides?: Record<number, number>;
  stepLoadOverrides?: Record<number, number>;
}): ProtocolExecutionPlan {
  const { config, referenceMax, increment, stepPercentOverrides, stepLoadOverrides } = params;
  const entry = getProtocolCatalogEntry(config.protocolId);
  const protocolName = getProtocolDisplayName(config.protocolId);
  const executionPattern = entry?.executionPattern || 'repeated_clusters';
  const safeInc = increment > 0 ? increment : 2.5;

  const steps: ProtocolPlanStep[] = [];
  let cumReps = 0;

  // 1. MENTZER DESCENDING-LOAD CLUSTER SETS (individual % per repetition)
  if (config.protocolId === 'mentzer_cluster') {
    const percents =
      config.descendingPercents && config.descendingPercents.length > 0
        ? config.descendingPercents
        : [100, 98, 95, 90, 87];
    const restSec = Math.max(5, config.intraRestSec || 20);

    percents.forEach((rawPct, idx) => {
      const stepNum = idx + 1;
      const resolved = resolveStepLoad({
        config,
        referenceMax,
        stepPercent: rawPct,
        increment: safeInc,
        stepOverridePercent: stepPercentOverrides?.[stepNum],
        stepOverrideLoad: stepLoadOverrides?.[stepNum],
      });
      cumReps += 1;
      const isLast = idx === percents.length - 1;
      steps.push({
        stepNumber: stepNum,
        clusterGroupIndex: 1,
        repsInStep: 1,
        targetPercent: resolved.targetPercent,
        exactLoad: resolved.exactLoad,
        roundedLoad: resolved.roundedLoad,
        phaseLabel: `Descending Rep ${stepNum} (${resolved.targetPercent}%)`,
        cumulativeRepsAfterStep: cumReps,
        restAfterType: isLast ? 'none' : 'intra',
        restAfterSec: isLast ? 0 : restSec,
      });
    });

    return {
      protocolId: 'mentzer_cluster',
      protocolName,
      modeLabel: `Descending Cluster (${percents.map((p) => `${p}%`).join(' → ')})`,
      executionPattern: 'descending_sequence',
      targetPercent: percents[0] || 100,
      steps,
      totalPrescribedReps: percents.length,
      intraRestSec: restSec,
      interClusterRestSec: 0,
      interBlockRestSec: 0,
      isTimeWindowMode: false,
    };
  }

  // 2. ECCENTRIC OVERLOAD CLUSTERS (Weight Releasers - Dual Concentric/Eccentric Loads)
  if (config.protocolId === 'eccentric_overload') {
    const singles = Math.max(1, Math.min(20, config.repsPerCluster || 10));
    const restSec = Math.max(30, config.intraRestSec || 105);
    const ecc = calculateEccentricOverloadLoads({
      referenceMax,
      concentricPercent: config.eccentricConcentricPercent || 85,
      totalEccentricPercent: config.eccentricTotalPercent || 107.5,
      increment: safeInc,
      manualBarLoad: config.eccentricManualBarLoad,
      manualReleaserLoad: config.eccentricManualReleaserLoad,
    });

    for (let i = 1; i <= singles; i++) {
      const overrideLoad = stepLoadOverrides?.[i];
      const barLoad = typeof overrideLoad === 'number' && overrideLoad > 0 ? overrideLoad : ecc.concentricBarLoad;
      const totEcc = Math.round((barLoad + ecc.releaserLoad) * 100) / 100;
      cumReps += 1;
      const isLast = i === singles;
      steps.push({
        stepNumber: i,
        clusterGroupIndex: 1,
        repsInStep: 1,
        targetPercent: ecc.concentricPercent,
        exactLoad: barLoad,
        roundedLoad: barLoad,
        eccentricTotalLoad: totEcc,
        releaserLoad: ecc.releaserLoad,
        phaseLabel: `Eccentric Single ${i} (↓${totEcc} / ↑${barLoad})`,
        cumulativeRepsAfterStep: cumReps,
        restAfterType: isLast ? 'none' : 'intra',
        restAfterSec: isLast ? 0 : restSec,
      });
    }

    return {
      protocolId: 'eccentric_overload',
      protocolName,
      modeLabel: `Eccentric Overload (${singles} Singles · ↑${ecc.concentricPercent}% / ↓${ecc.totalEccentricPercent}%)`,
      executionPattern: 'eccentric_overload_singles',
      targetPercent: ecc.concentricPercent,
      steps,
      totalPrescribedReps: singles,
      intraRestSec: restSec,
      interClusterRestSec: 0,
      interBlockRestSec: 0,
      isTimeWindowMode: false,
      isEccentricDualLoad: true,
      concentricBarLoad: ecc.concentricBarLoad,
      releaserLoad: ecc.releaserLoad,
      totalEccentricLoad: ecc.totalEccentricLoad,
    };
  }

  // 3. THE 5 TO 8 METHOD (5 -> 15s -> 1 -> 15s -> 1 -> 15s -> 1 per sequence)
  if (config.protocolId === 'five_to_eight') {
    const initialReps = Math.max(1, config.initialReps || 5);
    const singlesCount = Math.max(1, config.followupSingles || 3);
    const sequences = Math.max(1, config.clustersCount || 4);
    const intraRest = Math.max(5, config.intraRestSec || 15);
    const interSeqRest = Math.max(30, config.interClusterRestSec || 180);
    const seqPattern = [initialReps, ...Array.from({ length: singlesCount }, () => 1)];

    let stepNum = 0;
    for (let s = 1; s <= sequences; s++) {
      seqPattern.forEach((repsInStep, idx) => {
        stepNum += 1;
        cumReps += repsInStep;
        const resolved = resolveStepLoad({
          config,
          referenceMax,
          stepPercent: config.targetPercent,
          increment: safeInc,
          stepOverridePercent: stepPercentOverrides?.[stepNum],
          stepOverrideLoad: stepLoadOverrides?.[stepNum],
        });
        const isLastInSeq = idx === seqPattern.length - 1;
        const isFinalSeq = s === sequences;
        const restAfterType = isLastInSeq
          ? isFinalSeq
            ? 'none'
            : 'inter_cluster'
          : 'intra';
        const restAfterSec = isLastInSeq ? (isFinalSeq ? 0 : interSeqRest) : intraRest;

        steps.push({
          stepNumber: stepNum,
          clusterGroupIndex: s,
          repsInStep,
          targetPercent: resolved.targetPercent,
          exactLoad: resolved.exactLoad,
          roundedLoad: resolved.roundedLoad,
          phaseLabel:
            idx === 0
              ? `Sequence ${s}: Initial ${repsInStep} Reps`
              : `Sequence ${s}: Rest-Pause Single ${idx}`,
          cumulativeRepsAfterStep: cumReps,
          restAfterType,
          restAfterSec,
        });
      });
    }

    return {
      protocolId: 'five_to_eight',
      protocolName,
      modeLabel: `5 to 8 Method (${sequences} × [${seqPattern.join('+')}])`,
      executionPattern: 'five_to_eight_rest_pause',
      targetPercent: config.targetPercent,
      steps,
      totalPrescribedReps: cumReps,
      intraRestSec: intraRest,
      interClusterRestSec: interSeqRest,
      interBlockRestSec: 0,
      isTimeWindowMode: false,
    };
  }

  // 4. MAXIMAL SINGLES CLUSTER (90% 1RM, 1 rep, 60s between singles, open-ended until stop)
  if (config.protocolId === 'maximal_singles') {
    const softMax = Math.max(3, Math.min(25, config.openEndedMaxSingles || 15));
    const restSec = Math.max(15, config.intraRestSec || 60);
    for (let i = 1; i <= softMax; i++) {
      const resolved = resolveStepLoad({
        config,
        referenceMax,
        stepPercent: config.targetPercent || 90,
        increment: safeInc,
        stepOverridePercent: stepPercentOverrides?.[i],
        stepOverrideLoad: stepLoadOverrides?.[i],
      });
      cumReps += 1;
      steps.push({
        stepNumber: i,
        clusterGroupIndex: 1,
        repsInStep: 1,
        targetPercent: resolved.targetPercent,
        exactLoad: resolved.exactLoad,
        roundedLoad: resolved.roundedLoad,
        phaseLabel: `Maximal Single #${i}`,
        cumulativeRepsAfterStep: cumReps,
        restAfterType: 'intra',
        restAfterSec: restSec,
      });
    }

    return {
      protocolId: 'maximal_singles',
      protocolName,
      modeLabel: `Maximal Singles (${config.targetPercent || 90}% · ${restSec}s · Open-Ended)`,
      executionPattern: 'individual_singles',
      targetPercent: config.targetPercent || 90,
      steps,
      totalPrescribedReps: softMax,
      intraRestSec: restSec,
      interClusterRestSec: 0,
      interBlockRestSec: 0,
      isTimeWindowMode: false,
      isOpenEnded: true,
    };
  }

  // 5. DOUBLE CLUSTER (6-10 x 2 @ 5-8RM load, 15-30s between doubles)
  if (config.protocolId === 'double_cluster') {
    const clusters = Math.max(1, Math.min(16, config.clustersCount || 8));
    const reps = Math.max(1, config.repsPerCluster || 2);
    const restSec = Math.max(5, config.intraRestSec || 20);

    for (let c = 1; c <= clusters; c++) {
      const resolved = resolveStepLoad({
        config,
        referenceMax,
        stepPercent: config.targetPercent,
        increment: safeInc,
        stepOverridePercent: stepPercentOverrides?.[c],
        stepOverrideLoad: stepLoadOverrides?.[c],
      });
      cumReps += reps;
      const isLast = c === clusters;
      steps.push({
        stepNumber: c,
        clusterGroupIndex: c,
        repsInStep: reps,
        targetPercent: resolved.targetPercent,
        exactLoad: resolved.exactLoad,
        roundedLoad: resolved.roundedLoad,
        phaseLabel: `Double ${c} of ${clusters} (${reps} reps)`,
        cumulativeRepsAfterStep: cumReps,
        restAfterType: isLast ? 'none' : 'intra',
        restAfterSec: isLast ? 0 : restSec,
      });
    }

    return {
      protocolId: 'double_cluster',
      protocolName,
      modeLabel: `Double Cluster (${clusters} × ${reps} @ ${config.rmReferenceLabel || '5-8RM'})`,
      executionPattern: 'repeated_doubles',
      targetPercent: config.targetPercent,
      steps,
      totalPrescribedReps: cumReps,
      intraRestSec: restSec,
      interClusterRestSec: 0,
      interBlockRestSec: 0,
      isTimeWindowMode: false,
    };
  }

  // 6. POLIQUIN, CARL MILLER VOLUME, AND CARL MILLER INTENSITY (individual reps inside multi-clusters)
  if (
    config.protocolId === 'poliquin' ||
    config.protocolId === 'carl_miller_volume' ||
    config.protocolId === 'carl_miller_intensity'
  ) {
    const clusters = Math.max(1, Math.min(10, config.clustersCount || 4));
    const repsPerCluster = Math.max(1, Math.min(10, config.repsPerCluster || 5));
    const intraRest = Math.max(5, config.intraRestSec || 15);
    const interClusterRest = Math.max(30, config.interClusterRestSec || 180);

    let stepNum = 0;
    for (let c = 1; c <= clusters; c++) {
      for (let r = 1; r <= repsPerCluster; r++) {
        stepNum += 1;
        cumReps += 1;
        const resolved = resolveStepLoad({
          config,
          referenceMax,
          stepPercent: config.targetPercent,
          increment: safeInc,
          stepOverridePercent: stepPercentOverrides?.[stepNum],
          stepOverrideLoad: stepLoadOverrides?.[stepNum],
        });
        const isLastInCluster = r === repsPerCluster;
        const isFinalCluster = c === clusters;
        steps.push({
          stepNumber: stepNum,
          clusterGroupIndex: c,
          repsInStep: 1,
          targetPercent: resolved.targetPercent,
          exactLoad: resolved.exactLoad,
          roundedLoad: resolved.roundedLoad,
          phaseLabel: `Cluster ${c} · Rep ${r}/${repsPerCluster}`,
          cumulativeRepsAfterStep: cumReps,
          restAfterType: isLastInCluster ? (isFinalCluster ? 'none' : 'inter_cluster') : 'intra',
          restAfterSec: isLastInCluster ? (isFinalCluster ? 0 : interClusterRest) : intraRest,
        });
      }
    }

    const shortTitle =
      config.protocolId === 'poliquin'
        ? 'Poliquin Cluster'
        : config.protocolId === 'carl_miller_volume'
        ? 'Carl Miller Volume'
        : 'Carl Miller Intensity';

    return {
      protocolId: config.protocolId,
      protocolName,
      modeLabel: `${shortTitle} (${clusters} × ${repsPerCluster} @ ${config.targetPercent}%)`,
      executionPattern: 'repeated_clusters',
      targetPercent: config.targetPercent,
      steps,
      totalPrescribedReps: cumReps,
      intraRestSec: intraRest,
      interClusterRestSec: interClusterRest,
      interBlockRestSec: 0,
      isTimeWindowMode: false,
    };
  }

  // 7. JOSH BRYANT POWERLIFTING CLUSTER SETS (Block A heavy top set + Block B CAT)
  if (config.protocolId === 'josh_bryant_powerlifting') {
    const sets = Math.max(1, Math.min(5, config.topSetSets || 1));
    const reps = Math.max(1, Math.min(8, config.topSetReps || 1));
    const pct = config.topSetPercent || config.targetPercent || 90;
    const interBlock = Math.max(60, config.interBlockRestSec || 210);
    const hasCat = config.includeCatBlock !== false;

    for (let s = 1; s <= sets; s++) {
      const resolved = resolveStepLoad({
        config,
        referenceMax,
        stepPercent: pct,
        increment: safeInc,
        stepOverridePercent: stepPercentOverrides?.[s],
        stepOverrideLoad: stepLoadOverrides?.[s],
      });
      cumReps += reps;
      const isFinalSet = s === sets;
      steps.push({
        stepNumber: s,
        clusterGroupIndex: s,
        repsInStep: reps,
        targetPercent: resolved.targetPercent,
        exactLoad: resolved.exactLoad,
        roundedLoad: resolved.roundedLoad,
        phaseLabel: `Block A · Heavy Top Set ${s}/${sets} (${reps} rep${reps > 1 ? 's' : ''})`,
        cumulativeRepsAfterStep: cumReps,
        restAfterType: isFinalSet ? (hasCat ? 'inter_block' : 'none') : 'inter_cluster',
        restAfterSec: isFinalSet
          ? hasCat
            ? interBlock
            : 0
          : config.interClusterRestSec || 180,
      });
    }

    return {
      protocolId: 'josh_bryant_powerlifting',
      protocolName,
      modeLabel: `Bryant Powerlifting (${sets}×${reps} @ ${pct}% + CAT)`,
      executionPattern: 'heavy_plus_cat',
      targetPercent: pct,
      steps,
      totalPrescribedReps: cumReps,
      intraRestSec: 0,
      interClusterRestSec: config.interClusterRestSec || 180,
      interBlockRestSec: hasCat ? interBlock : 0,
      isTimeWindowMode: false,
    };
  }

  // 8. GIANT CLUSTER (Time-capped density window with self-paced quality sets)
  if (config.protocolId === 'giant_cluster') {
    const windowMin = Math.max(5, config.timeWindowMin || 20);
    const targetMax = Math.max(1, config.targetSetsMax || 15);
    const targetMin = Math.max(1, Math.min(targetMax, config.targetSetsMin || 12));
    const repsPerSet = Math.max(1, config.repsPerSet || 3);

    for (let s = 1; s <= targetMax; s++) {
      const resolved = resolveStepLoad({
        config,
        referenceMax,
        stepPercent: config.targetPercent,
        increment: safeInc,
        stepOverridePercent: stepPercentOverrides?.[s],
        stepOverrideLoad: stepLoadOverrides?.[s],
      });
      cumReps += repsPerSet;
      steps.push({
        stepNumber: s,
        clusterGroupIndex: s,
        repsInStep: repsPerSet,
        targetPercent: resolved.targetPercent,
        exactLoad: resolved.exactLoad,
        roundedLoad: resolved.roundedLoad,
        phaseLabel: `Quality Set ${s} (${repsPerSet} reps · Self-Paced Rest)`,
        cumulativeRepsAfterStep: cumReps,
        restAfterType: 'none', // Giant Cluster explicitly lets user pace rest by readiness!
        restAfterSec: 0,
      });
    }

    return {
      protocolId: 'giant_cluster',
      protocolName,
      modeLabel: `Giant Cluster (${windowMin}m · ${targetMin}–${targetMax}×${repsPerSet} @ ${config.targetPercent}%)`,
      executionPattern: 'time_density_window',
      targetPercent: config.targetPercent,
      steps,
      totalPrescribedReps: targetMax * repsPerSet,
      intraRestSec: 0,
      interClusterRestSec: 0,
      interBlockRestSec: 0,
      isTimeWindowMode: true,
      timeWindowSec: windowMin * 60,
      targetSetsMin: targetMin,
      targetSetsMax: targetMax,
      isOpenEnded: true,
    };
  }

  // 9. HSCS & JSCS (Hypertrophy-specific / High-effort fixed duration or until technical failure)
  if (config.protocolId === 'hscs' || config.protocolId === 'jscs') {
    const isHscs = config.protocolId === 'hscs';
    const durationMin = Math.max(2, config.hypertrophyDurationMin || (isHscs ? 5 : 6));
    const restSec = Math.max(10, config.intraRestSec || (isHscs ? 15 : 20));
    const baseReps = Math.max(1, config.repsPerCluster || 5);
    const estClusters = Math.max(4, Math.min(20, Math.floor((durationMin * 60) / (restSec + 12))));

    for (let c = 1; c <= estClusters; c++) {
      const resolved = resolveStepLoad({
        config,
        referenceMax,
        stepPercent: config.targetPercent,
        increment: safeInc,
        stepOverridePercent: stepPercentOverrides?.[c],
        stepOverrideLoad: stepLoadOverrides?.[c],
      });
      cumReps += baseReps;
      steps.push({
        stepNumber: c,
        clusterGroupIndex: c,
        repsInStep: baseReps,
        targetPercent: resolved.targetPercent,
        exactLoad: resolved.exactLoad,
        roundedLoad: resolved.roundedLoad,
        phaseLabel: `${isHscs ? 'HSCS' : 'JSCS'} Bout #${c} (${config.rmReferenceLabel || (isHscs ? '10-15RM' : '15RM')})`,
        cumulativeRepsAfterStep: cumReps,
        restAfterType: 'intra',
        restAfterSec: restSec,
      });
    }

    return {
      protocolId: config.protocolId,
      protocolName,
      modeLabel: isHscs
        ? `HSCS (${durationMin}m · 5→4→3 reps · ${restSec}s rest)`
        : `JSCS (${config.rmReferenceLabel || '15RM'} · 5 reps · ${restSec}s → failure)`,
      executionPattern: 'fixed_duration_cluster',
      targetPercent: config.targetPercent,
      steps,
      totalPrescribedReps: cumReps,
      intraRestSec: restSec,
      interClusterRestSec: 0,
      interBlockRestSec: 0,
      isTimeWindowMode: true,
      timeWindowSec: durationMin * 60,
      isOpenEnded: true,
    };
  }

  // 10. GENERAL CLUSTER SETS (multi-set pattern like 3+3+3, 2+2+2, 2+2+2+2, 1+1+1+1+1, 3+2+2)
  const pattern = config.clusterPattern && config.clusterPattern.length > 0 ? config.clusterPattern : [3, 3, 3];
  const setsCount = Math.max(1, Math.min(8, config.clustersCount || 3));
  const intraRest = Math.max(5, config.intraRestSec || 15);
  const interSetRest = Math.max(30, config.interClusterRestSec || 210);
  let stepNum = 0;

  for (let c = 1; c <= setsCount; c++) {
    pattern.forEach((repsInStep, idx) => {
      const safeReps = Math.max(1, repsInStep);
      stepNum += 1;
      cumReps += safeReps;
      const resolved = resolveStepLoad({
        config,
        referenceMax,
        stepPercent: config.targetPercent,
        increment: safeInc,
        stepOverridePercent: stepPercentOverrides?.[stepNum],
        stepOverrideLoad: stepLoadOverrides?.[stepNum],
      });
      const isLastInSet = idx === pattern.length - 1;
      const isFinalSet = c === setsCount;

      steps.push({
        stepNumber: stepNum,
        clusterGroupIndex: c,
        repsInStep: safeReps,
        targetPercent: resolved.targetPercent,
        exactLoad: resolved.exactLoad,
        roundedLoad: resolved.roundedLoad,
        phaseLabel: `Working Set ${c} · Mini-Cluster ${idx + 1}/${pattern.length}`,
        cumulativeRepsAfterStep: cumReps,
        restAfterType: isLastInSet ? (isFinalSet ? 'none' : 'inter_cluster') : 'intra',
        restAfterSec: isLastInSet ? (isFinalSet ? 0 : interSetRest) : intraRest,
      });
    });
  }

  return {
    protocolId: config.protocolId,
    protocolName,
    modeLabel: `${protocolName} (${setsCount} × [${pattern.join('+')}])`,
    executionPattern,
    targetPercent: config.targetPercent,
    steps,
    totalPrescribedReps: cumReps,
    intraRestSec: intraRest,
    interClusterRestSec: interSetRest,
    interBlockRestSec: config.interBlockRestSec || 0,
    isTimeWindowMode: false,
  };
}

/**
 * Safety & Suitability Validator (Part 6).
 * Contextual & informative without arbitrarily blocking valid editable configs.
 * Only Eccentric Overload blocks auto-prescription when required hardware isn't confirmed.
 */
export function getProtocolSafetyWarnings(params: {
  config: ClusterProtocolConfig;
  exercise?: ExerciseDefinition;
  isPrimarySbd?: boolean;
}): ProtocolWarningItem[] {
  const { config, exercise, isPrimarySbd } = params;
  const warnings: ProtocolWarningItem[] = [];
  const totalReps =
    config.protocolId === 'mentzer_cluster'
      ? config.descendingPercents.length
      : config.protocolId === 'five_to_eight'
      ? (config.clustersCount || 4) * ((config.initialReps || 5) + (config.followupSingles || 3))
      : config.clustersCount * (config.repsPerCluster || config.clusterPattern.reduce((a, b) => a + b, 0));

  if (config.protocolId === 'poliquin') {
    warnings.push({
      severity: 'warn',
      title: 'High-Intensity Poliquin Cluster Warning',
      message: `${config.clustersCount} clusters × ${config.repsPerCluster} singles @ ${config.targetPercent}% 1RM creates heavy neural and connective-tissue fatigue. Terminate immediately if bar speed or brace integrity breaks down.`,
    });
  }

  if (config.protocolId === 'mentzer_cluster') {
    warnings.push({
      severity: 'danger',
      title: 'Advanced / Experimental Maximal-Loading Warning',
      message:
        'Mentzer Descending Clusters open near 100% 1RM with brief 15–30s drops. Never auto-recommended. Stop immediately on any missed attempt, pain, or technical breakdown.',
    });
  }

  if (config.protocolId === 'eccentric_overload') {
    const hardwareConfirmed =
      Boolean(config.eccentricEquipmentConfirmed) &&
      Boolean(config.eccentricRackConfirmed) &&
      Boolean(config.eccentricSpotterConfirmed);
    warnings.push({
      severity: hardwareConfirmed ? 'warn' : 'danger',
      title: 'Weight Releasers & Spotter Required (Equipment-Dependent)',
      message: hardwareConfirmed
        ? `Dual-load confirmed: ${config.eccentricConcentricPercent || 85}% concentric bar load + releasers reaching ${config.eccentricTotalPercent || 107.5}% total eccentric tension.`
        : 'Eccentric Overload cannot be auto-prescribed on a standard barbell alone. Confirm weight releasers, rack safety pins, and spotters before starting, or log manually.',
      blocksStandardPrescription: !hardwareConfirmed,
    });
  }

  if (
    (config.protocolId === 'hscs' || config.protocolId === 'jscs') &&
    (isPrimarySbd ||
      exercise?.id === 'squat' ||
      exercise?.id === 'bench-press' ||
      exercise?.id === 'deadlift')
  ) {
    warnings.push({
      severity: 'warn',
      title: 'High-Fatigue Hypertrophy Protocol on Primary SBD',
      message:
        'HSCS & JSCS use short 15–20s rest toward metabolic/technical failure. Routine failure-based execution on heavy Squat/Deadlift/Bench increases lower-back & CNS strain — consider using on secondary compounds or accessories.',
    });
  }

  if (config.protocolId === 'maximal_singles') {
    warnings.push({
      severity: 'info',
      title: 'Voluntary Quality Termination',
      message:
        'At 90% 1RM, stop the cluster voluntarily before hitting a missed grind whenever bar control or setup degrades.',
    });
  }

  if (config.protocolId === 'giant_cluster') {
    warnings.push({
      severity: 'info',
      title: 'Quality Density Standard',
      message:
        'Self-pace rest based on technical readiness. Do not rush reps or sacrifice depth/lockout just to beat the clock.',
    });
  }

  if (
    config.targetPercent >= 90 &&
    totalReps >= 18 &&
    config.protocolId !== 'poliquin' &&
    config.protocolId !== 'eccentric_overload'
  ) {
    warnings.push({
      severity: 'warn',
      title: 'High Near-Maximal Volume Caution',
      message: `${totalReps} total reps configured at ${config.targetPercent}% 1RM. Monitor RPE closely and terminate early if bar speed slows sharply.`,
    });
  }

  return warnings;
}

export function evaluateExerciseProtocolCompatibility(
  protocolId: ClusterProtocolId,
  exercise?: ExerciseDefinition
): {
  level: 'ideal' | 'compatible' | 'caution';
  reason: string;
} {
  const meta = getProtocolCatalogEntry(protocolId);
  if (!meta || !exercise) {
    return { level: 'compatible', reason: 'Manual configuration fully permitted.' };
  }

  const isPrimaryBarbell =
    exercise.id === 'squat' ||
    exercise.id === 'bench-press' ||
    exercise.id === 'deadlift' ||
    exercise.id === 'conventional-deadlift' ||
    exercise.id === 'front-squat' ||
    exercise.id === 'incline-barbell-bench';

  if (meta.suitability.requiresSpecialisedEquipment) {
    if (exercise.equipment === 'barbell' || exercise.equipment === 'smith') {
      return {
        level: 'caution',
        reason: 'Requires weight releasers, rack safety pins, and trained spotters.',
      };
    }
    return {
      level: 'caution',
      reason: 'Designed for barbell rack setups equipped with weight releasers.',
    };
  }

  if (isPrimaryBarbell && !meta.suitability.suitableForSbdPrimary) {
    return {
      level: 'caution',
      reason: 'Generally intended for secondary compounds or accessories rather than maximal primary barbell lifts.',
    };
  }

  if (exercise.movementClassification === 'isolation' && meta.category === 'strength') {
    if (protocolId === 'double_cluster' || protocolId === 'five_to_eight') {
      return {
        level: 'compatible',
        reason: 'Double Cluster / 5-to-8 works well on controlled machines/cables; warm up tendons carefully.',
      };
    }
    return {
      level: 'caution',
      reason: 'Heavy 85–100% 1RM cluster loading is best applied to major multi-joint compounds.',
    };
  }

  if (
    (exercise.movementClassification === 'isolation' || exercise.category !== 'legs') &&
    meta.suitability.suitableForHypertrophyAccessory
  ) {
    return {
      level: 'ideal',
      reason: 'High synergy with controlled hypertrophy & metabolic cluster accumulation.',
    };
  }

  return {
    level: 'ideal',
    reason: `Well-suited for ${exercise.name} within ${meta.objective.toLowerCase()}`,
  };
}

export interface ProtocolProgressionEvaluation {
  status: 'progress' | 'hold' | 'caution';
  headline: string;
  explanation: string;
  suggestedLoadDelta?: number;
}

/**
 * Distinct progression logic per methodology (Part 5 — never uses one identical algorithm).
 */
export function evaluateProtocolProgression(params: {
  protocolId: ClusterProtocolId;
  runs: Array<ProtocolRunRecord | SBDSessionBlockRecord>;
  unit: WeightUnit;
  increment: number;
}): ProtocolProgressionEvaluation {
  const { protocolId, runs, unit, increment } = params;
  const safeInc = increment > 0 ? increment : 2.5;

  if (runs.length === 0) {
    return {
      status: 'hold',
      headline: 'Baseline Exposure Pending',
      explanation: `Log your first ${getProtocolDisplayName(protocolId)} session to unlock methodology-specific progression analysis.`,
    };
  }

  const latest = runs[0];
  const isBlock = (r: any): r is SBDSessionBlockRecord => 'lift' in r;
  const completedReps = latest.completedRepsTotal;
  const prescribedReps = latest.prescribedRepsTotal;
  const missed = latest.missedRepsTotal;
  const rpe = isBlock(latest) ? latest.blockRpe : latest.rpe;
  const terminatedEarly = isBlock(latest)
    ? latest.terminatedEarly
    : latest.terminationCategory !== 'completed';

  // 1. Mentzer Descending Cluster -> NEVER auto-escalate
  if (protocolId === 'mentzer_cluster') {
    return {
      status: 'hold',
      headline: 'Experimental Protocol — Manual Progression Only',
      explanation:
        'Mentzer Descending Clusters open near 100% intensity. Do not auto-increase loads; prioritise full nervous-system recovery and reassess 1RM later in a fresh cycle.',
    };
  }

  // 2. Giant Cluster -> consistently reaching upper target set range cleanly
  if (protocolId === 'giant_cluster') {
    const setsDone = isBlock(latest)
      ? latest.densitySetsCompleted || latest.repRecords.filter((r) => r.status === 'completed').length
      : latest.clustersOrSetsCompleted;
    const upperTarget = isBlock(latest) ? latest.densityTargetMax || 15 : 15;
    const recentTwoMetUpper =
      runs.slice(0, 2).length >= 2 &&
      runs.slice(0, 2).every((r) => {
        const s = isBlock(r)
          ? r.densitySetsCompleted || r.repRecords.filter((x) => x.status === 'completed').length
          : r.clustersOrSetsCompleted;
        const cap = isBlock(r) ? r.densityTargetMax || 15 : 15;
        return s >= cap && r.missedRepsTotal === 0;
      });

    if (recentTwoMetUpper) {
      return {
        status: 'progress',
        headline: `Upper Target Range Reached Cleanly (+${safeInc} ${unit})`,
        explanation: `Two consecutive Giant Cluster windows hit ≥${upperTarget} clean sets with sound technique. Recommend a small +${safeInc} ${unit} load bump next exposure.`,
        suggestedLoadDelta: safeInc,
      };
    }

    return {
      status: setsDone >= upperTarget ? 'hold' : 'hold',
      headline: `Accumulate Within Target Range (${setsDone}/${upperTarget} sets)`,
      explanation: `Latest session completed ${setsDone} sets within the timed window. Consolidate consistency at the upper set range without rushing rest before adding weight.`,
    };
  }

  // 3. Double Cluster -> full prescribed doubles completion without missed reps
  if (protocolId === 'double_cluster') {
    const completeAll = completedReps >= prescribedReps && prescribedReps > 0 && missed === 0 && !terminatedEarly;
    if (!completeAll) {
      return {
        status: 'caution',
        headline: 'Hold Load — Incomplete Double Cluster',
        explanation: `Completed ${completedReps}/${prescribedReps} reps (${missed} missed). Double Cluster never auto-increases after an incomplete session.`,
      };
    }
    if (typeof rpe === 'number' && rpe >= 9.5) {
      return {
        status: 'hold',
        headline: 'Hold Load — High Exertion (RPE 9.5+)',
        explanation: 'All doubles completed, but near-maximal RPE suggests consolidating speed at the current 5–8RM load first.',
      };
    }
    return {
      status: 'progress',
      headline: `Prescribed Doubles Complete (+${safeInc} ${unit})`,
      explanation: `All ${prescribedReps} reps completed cleanly with sound performance. Ready for a +${safeInc} ${unit} working-load step.`,
      suggestedLoadDelta: safeInc,
    };
  }

  // 4. Maximal Singles -> trend across sessions, protect against single outlier count
  if (protocolId === 'maximal_singles') {
    const recentSingles = runs.slice(0, 3).map((r) => r.completedRepsTotal);
    const avgSingles =
      recentSingles.reduce((a, b) => a + b, 0) / Math.max(1, recentSingles.length);
    if (recentSingles.length === 1 && completedReps >= 12) {
      return {
        status: 'hold',
        headline: `Strong Single Exposure (${completedReps} singles) — Verify Trend`,
        explanation:
          'A single unusually high repetition count does not trigger an automatic weight jump. Repeat clean quality across 2+ exposures or assess 1RM formally.',
      };
    }
    if (runs.length >= 2 && avgSingles >= 8 && missed === 0 && (rpe ?? 8) <= 9) {
      return {
        status: 'progress',
        headline: `Sustained Quality Singles Trend (Avg ${avgSingles.toFixed(1)})`,
        explanation: `Across ${recentSingles.length} exposures, quality 90% singles averaged ${avgSingles.toFixed(1)} with zero misses. Safe to nudge load +${safeInc} ${unit}.`,
        suggestedLoadDelta: safeInc,
      };
    }
    return {
      status: 'hold',
      headline: `Latest: ${completedReps} Quality Singles`,
      explanation: 'Prioritise crisp bar speed and voluntary termination ahead of technical breakdown.',
    };
  }

  // 5. Eccentric Overload -> coordinated progression of bar & releaser load
  if (protocolId === 'eccentric_overload') {
    if (missed > 0 || terminatedEarly) {
      return {
        status: 'caution',
        headline: 'Hold Dual Loading — Consolidate Eccentric Control',
        explanation:
          'Do not advance releaser or bar weight until all prescribed singles complete cleanly with controlled descent and crisp concentric drive.',
      };
    }
    return {
      status: 'hold',
      headline: 'Coordinated Dual-Load Progression Ready',
      explanation: `All ${completedReps} eccentric singles completed. Consider progressing concentric bar load by +${safeInc} ${unit} or releasers modestly only if spotter/tempo stability remained high.`,
      suggestedLoadDelta: safeInc,
    };
  }

  // 6. HSCS & JSCS -> completed clusters + working weight performance
  if (protocolId === 'hscs' || protocolId === 'jscs') {
    const clustersDone = isBlock(latest)
      ? new Set(latest.repRecords.filter((r) => r.status === 'completed').map((r) => r.clusterGroupIndex)).size
      : latest.clustersOrSetsCompleted;
    const targetClusters = protocolId === 'hscs' ? 8 : 6;
    if (clustersDone >= targetClusters && missed === 0) {
      return {
        status: 'progress',
        headline: `Hypertrophy Density Threshold Met (+${safeInc} ${unit})`,
        explanation: `${clustersDone} clusters (${completedReps} total reps) sustained with short rest. Ready to bump ${protocolId.toUpperCase()} working load by +${safeInc} ${unit}.`,
        suggestedLoadDelta: safeInc,
      };
    }
    return {
      status: 'hold',
      headline: `Build Cluster Count (${clustersDone} clusters · ${completedReps} reps)`,
      explanation: 'Maintain working weight until you sustain more 5-rep bouts before stepping reps down or reaching technical failure.',
    };
  }

  // Default (Poliquin, Carl Miller, 5-to-8, Josh Bryant, General)
  const ratio = prescribedReps > 0 ? completedReps / prescribedReps : 1;
  if (ratio >= 1 && missed === 0 && !terminatedEarly && (rpe ?? 8.5) <= 9) {
    return {
      status: 'progress',
      headline: `Clean Completion (+${safeInc} ${unit} Ready)`,
      explanation: `${completedReps}/${prescribedReps} prescribed reps completed cleanly. Ready for next-exposure +${safeInc} ${unit} or scheduled wave progression.`,
      suggestedLoadDelta: safeInc,
    };
  }

  return {
    status: missed > 0 || terminatedEarly ? 'caution' : 'hold',
    headline:
      missed > 0 || terminatedEarly
        ? 'Consolidate Load After Early Stop / Miss'
        : 'Maintain Current Working Percentage',
    explanation: `Logged ${completedReps}/${prescribedReps} reps${missed > 0 ? ` (${missed} missed)` : ''}. Keep target load stable until full volume completes cleanly.`,
  };
}

export function getAllCatalogProtocols() {
  return CLUSTER_PROTOCOLS_CATALOG;
}

export function createConfigForProtocol(
  protocolId: ClusterProtocolId,
  override?: Partial<ClusterProtocolConfig>
): ClusterProtocolConfig {
  const base = createBaseConfig(protocolId);
  return {
    ...base,
    ...override,
    protocolId,
  };
}

export function isExtendedClusterProtocol(protocolId: ClusterProtocolId): boolean {
  return (
    protocolId !== 'hcs' &&
    protocolId !== 'strength_accumulation' &&
    protocolId !== 'cat_only' &&
    protocolId !== 'reload' &&
    protocolId !== 'custom'
  );
}

/**
 * Converts a WeekLiftPrescription into a ClusterProtocolConfig without losing
 * legacy HCS, Strength Accumulation, CAT Focus, or Week 4 Reload settings.
 */
export function weekPrescriptionToProtocolConfig(
  prescription: SBDWeekLiftPrescription
): ClusterProtocolConfig {
  if (prescription.activeProtocolConfig) {
    return {
      ...createBaseConfig(prescription.activeProtocolConfig.protocolId),
      ...prescription.activeProtocolConfig,
    };
  }
  if (isExtendedClusterProtocol(prescription.protocol)) {
    return createBaseConfig(prescription.protocol);
  }
  if (prescription.protocol === 'reload' || prescription.reload.enabled) {
    return createConfigForProtocol('reload', {
      targetPercent: prescription.reload.targetPercent,
      clustersCount: prescription.reload.sets,
      repsPerCluster: prescription.reload.repsPerSet,
      interClusterRestSec: prescription.reload.restSec,
    });
  }
  if (
    prescription.protocol === 'strength_accumulation' ||
    (prescription.strengthAccumulation.enabled && !prescription.hcs.enabled)
  ) {
    return createConfigForProtocol('strength_accumulation', {
      targetPercent: prescription.strengthAccumulation.targetPercent,
      clusterPattern: [...prescription.strengthAccumulation.clusterPattern],
      clustersCount: prescription.strengthAccumulation.clusterCount,
      intraRestSec: prescription.strengthAccumulation.intraRestSec,
      interClusterRestSec: prescription.strengthAccumulation.interClusterRestSec,
    });
  }
  if (prescription.protocol === 'cat_only' || (!prescription.hcs.enabled && prescription.cat.enabled)) {
    return createConfigForProtocol('cat_only', {
      targetPercent: prescription.cat.targetPercent,
      clustersCount: prescription.cat.sets,
      repsPerCluster: prescription.cat.repsPerSet,
      interClusterRestSec: prescription.cat.restSec,
    });
  }
  return createConfigForProtocol('hcs', {
    targetPercent: prescription.hcs.targetPercent,
    clusterPattern:
      prescription.hcs.mode === 'structured_cluster'
        ? [...prescription.hcs.clusterPattern]
        : [1],
    clustersCount:
      prescription.hcs.mode === 'structured_cluster'
        ? prescription.hcs.clusterCount
        : prescription.hcs.prescribedSingles,
    repsPerCluster: 1,
    intraRestSec: prescription.hcs.intraRestSec,
    interClusterRestSec: prescription.hcs.interClusterRestSec,
    interBlockRestSec: prescription.hcs.interBlockRestSec,
  });
}

/**
 * Unified plan resolver for any WeekLiftPrescription (supports both the 4 legacy
 * SBD wave protocols AND all 14+ extended cluster methodologies).
 */
export function buildExtendedPrescriptionPlan(params: {
  prescription: SBDWeekLiftPrescription;
  referenceMax: number;
  unit: WeightUnit;
  increment: number;
  stepPercentOverrides?: Record<number, number>;
  stepLoadOverrides?: Record<number, number>;
}): ProtocolExecutionPlan {
  const { prescription, referenceMax, unit, increment, stepPercentOverrides, stepLoadOverrides } = params;
  const activeCfg = prescription.activeProtocolConfig;

  if (activeCfg && isExtendedClusterProtocol(activeCfg.protocolId)) {
    return buildProtocolExecutionPlan({
      config: activeCfg,
      referenceMax,
      unit,
      increment,
      stepPercentOverrides,
      stepLoadOverrides,
    });
  }

  if (isExtendedClusterProtocol(prescription.protocol)) {
    return buildProtocolExecutionPlan({
      config: createBaseConfig(prescription.protocol),
      referenceMax,
      unit,
      increment,
      stepPercentOverrides,
      stepLoadOverrides,
    });
  }

  // Delegate legacy HCS / Strength Accumulation / CAT-only / Reload faithfully
  const legacy = buildClusterSteps(prescription);
  const steps: ProtocolPlanStep[] = legacy.steps.map((st) => {
    const resolved = resolveStepLoad({
      config: createConfigForProtocol(legacy.protocolUsed, { targetPercent: legacy.targetPercent }),
      referenceMax,
      stepPercent: legacy.targetPercent,
      increment,
      stepOverridePercent: stepPercentOverrides?.[st.stepNumber],
      stepOverrideLoad: stepLoadOverrides?.[st.stepNumber],
    });
    return {
      stepNumber: st.stepNumber,
      clusterGroupIndex: st.clusterGroupIndex,
      repsInStep: st.repsInStep,
      targetPercent: resolved.targetPercent,
      exactLoad: resolved.exactLoad,
      roundedLoad: resolved.roundedLoad,
      phaseLabel:
        legacy.protocolUsed === 'reload'
          ? `Reload Set ${st.stepNumber}`
          : legacy.protocolUsed === 'strength_accumulation'
          ? `Accumulation Cluster ${st.clusterGroupIndex}`
          : `Extended Single ${st.stepNumber}`,
      cumulativeRepsAfterStep: st.cumulativeRepsAfterStep,
      restAfterType: st.restAfterType,
      restAfterSec: st.restAfterSec,
    };
  });

  return {
    protocolId: legacy.protocolUsed,
    protocolName: getProtocolDisplayName(legacy.protocolUsed),
    modeLabel: legacy.modeLabel,
    executionPattern:
      legacy.protocolUsed === 'reload'
        ? 'straight_sets'
        : legacy.protocolUsed === 'strength_accumulation'
        ? 'repeated_clusters'
        : 'individual_singles',
    targetPercent: legacy.targetPercent,
    steps,
    totalPrescribedReps: legacy.totalPrescribedReps,
    intraRestSec: legacy.intraRestSec,
    interClusterRestSec: legacy.interClusterRestSec,
    interBlockRestSec: legacy.interBlockRestSec,
    isTimeWindowMode: false,
  };
}

