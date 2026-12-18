import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  ArrowLeft,
  Camera,
  Upload,
  Sparkles,
  Calendar,
  Scale,
  Trash2,
  RefreshCw,
  Plus,
  X,
  Split,
  ChevronRight,
  Info,
  Maximize2,
  Dumbbell,
  CheckCircle2,
  Flame,
  ShieldCheck,
  Filter,
} from 'lucide-react';
import { useFitness } from '../../context/FitnessContext';
import { PhysiquePhoto } from '../../types';
import { compressImageToDataUrl } from '../../utils/imageCompressor';
import { kgToDisplayWeight, displayWeightToKg } from '../../utils/units';
import { postAuthenticatedAi } from '../../utils/aiAuthFetch';
import { getLocalDateKey } from '../../utils/dateUtils';
import { useBackHandler } from '../../utils/backNavigation';

export type PoseCategory =
  | 'front-relaxed'
  | 'front-double-biceps'
  | 'side-relaxed'
  | 'back-relaxed'
  | 'back-double-biceps';

const POSE_OPTIONS: { id: PoseCategory; label: string; description: string }[] = [
  { id: 'front-relaxed', label: 'Front Relaxed', description: 'Shoulder width, lat flare, waistline, clavicular chest' },
  { id: 'front-double-biceps', label: 'Front Double Biceps', description: 'Biceps peak, forearm vascularity, serratus cuts, quad sweep' },
  { id: 'side-relaxed', label: 'Side Relaxed', description: 'Pectoral thickness, deltoid depth, arm width, hamstring tie-in' },
  { id: 'back-relaxed', label: 'Back Relaxed', description: 'Latissimus dorsi taper, rhomboids, upper traps, rear deltoid capping' },
  { id: 'back-double-biceps', label: 'Back Double Biceps', description: 'Upper back striations, lower back Christmas tree, biceps thickness' },
];

export const PhotoVault: React.FC = () => {
  const { photos, addPhoto, updatePhoto, deletePhoto, profile, latestBodyweightKg, setActiveTab } = useFitness();

  const [viewMode, setViewMode] = useState<'gallery' | 'compare'>('gallery');
  const [selectedPoseFilter, setSelectedPoseFilter] = useState<string>('all');
  const [activePhoto, setActivePhoto] = useState<PhysiquePhoto | null>(null);

  const defaultDisplayWeight =
    latestBodyweightKg !== null ? String(kgToDisplayWeight(latestBodyweightKg, profile.unit)) : '';

  // Upload/Capture Drawer state
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [uploadPose, setUploadPose] = useState<PoseCategory>('front-relaxed');
  const [uploadDate, setUploadDate] = useState<string>(() => getLocalDateKey());
  const [uploadWeight, setUploadWeight] = useState<string>(defaultDisplayWeight);
  const [uploadNotes, setUploadNotes] = useState<string>('');
  const [uploadDataUrl, setUploadDataUrl] = useState<string | null>(null);
  const [autoAnalyze, setAutoAnalyze] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Comparison State
  const [compareBeforeId, setCompareBeforeId] = useState<string | null>(null);
  const [compareAfterId, setCompareAfterId] = useState<string | null>(null);
  const [isComparingAi, setIsComparingAi] = useState<boolean>(false);
  const [comparisonAiResult, setComparisonAiResult] = useState<any | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [comparisonError, setComparisonError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  useBackHandler(Boolean(activePhoto), () => {
    setActivePhoto(null);
    setAnalysisError(null);
  });
  useBackHandler(isUploadOpen, () => setIsUploadOpen(false));

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (isUploadOpen) {
        setIsUploadOpen(false);
      } else if (activePhoto) {
        setActivePhoto(null);
        setAnalysisError(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isUploadOpen, activePhoto]);

  // Handle image selection & compression
  const handleFileProcess = async (file: File) => {
    try {
      const compressed = await compressImageToDataUrl(file, 900, 0.82);
      setUploadDataUrl(compressed);
    } catch (err) {
      console.error('Error compressing image:', err);
    }
  };

  // Trigger Gemini AI analysis with explicit HTTP status handling
  const requestAiPhysiqueAnalysis = async (
    imageDataUrl: string,
    pose: string,
    weight?: number,
    comparisonImageUrl?: string,
    comparisonDate?: string,
    currentDate?: string,
    comparisonBodyweight?: number
  ): Promise<{ ok: boolean; analysis: any | null; error?: string }> => {
    try {
      const result = await postAuthenticatedAi<{ analysis?: any }>(
        '/api/ai/analyze-progress-photo',
        {
          imageDataUrl,
          comparisonImageDataUrl: comparisonImageUrl,
          comparisonDate,
          comparisonBodyweight,
          currentDate,
          targetGoalDescription: 'Lean athletic muscular density and Heavy Duty progressive overload',
          pose,
          bodyweight: weight,
          unit: profile.unit,
        }
      );
      if (!result.ok || !result.data?.analysis) {
        return {
          ok: false,
          analysis: null,
          error:
            result.error ||
            'AI photo analysis is temporarily unavailable. Your photo is safely stored and can be analyzed later.',
        };
      }
      return { ok: true, analysis: result.data.analysis };
    } catch {
      return {
        ok: false,
        analysis: null,
        error:
          'AI photo analysis is temporarily unavailable. Please try again when connected.',
      };
    }
  };

  // Submit new photo (canonical kg stored in photo.bodyweight)
  const handleSaveNewPhoto = async () => {
    if (!uploadDataUrl) return;
    setIsSubmitting(true);
    setAnalysisError(null);

    const parsedEntered = parseFloat(uploadWeight);
    const displayWeight = Number.isFinite(parsedEntered) && parsedEntered > 0 ? parsedEntered : undefined;
    const canonicalKg =
      displayWeight !== undefined ? displayWeightToKg(displayWeight, profile.unit) : undefined;
    const photoId = `photo-${Date.now()}`;
    const poseMeta = POSE_OPTIONS.find((p) => p.id === uploadPose);

    let analysis: any = undefined;
    let errorMsg: string | null = null;
    if (autoAnalyze) {
      const result = await requestAiPhysiqueAnalysis(
        uploadDataUrl,
        poseMeta?.label || uploadPose,
        displayWeight,
        undefined,
        undefined,
        uploadDate
      );
      if (result.ok && result.analysis) {
        analysis = result.analysis;
      } else {
        errorMsg = result.error || 'AI photo analysis is temporarily unavailable.';
      }
    }

    const newPhoto: PhysiquePhoto = {
      id: photoId,
      date: uploadDate,
      imageUrl: uploadDataUrl,
      pose: uploadPose,
      poseName: poseMeta?.label || uploadPose,
      notes: uploadNotes.trim() || undefined,
      bodyweight: canonicalKg,
      aiAnalysis: analysis,
    };

    addPhoto(newPhoto);
    setIsSubmitting(false);
    setIsUploadOpen(false);
    setUploadDataUrl(null);
    setUploadDate(getLocalDateKey());
    setUploadNotes('');
    setAnalysisError(errorMsg);
    setActivePhoto(newPhoto);
  };

  // Re-analyze photo
  const handleReanalyze = async (photo: PhysiquePhoto) => {
    if (!photo.imageUrl) return;
    setIsSubmitting(true);
    setAnalysisError(null);
    const displayWeight = photo.bodyweight
      ? kgToDisplayWeight(photo.bodyweight, profile.unit)
      : undefined;
    const result = await requestAiPhysiqueAnalysis(
      photo.imageUrl,
      photo.poseName || photo.pose || 'front-relaxed',
      displayWeight,
      undefined,
      undefined,
      photo.date
    );
    if (result.ok && result.analysis) {
      const updated = { ...photo, aiAnalysis: result.analysis };
      updatePhoto(updated);
      setActivePhoto(updated);
    } else {
      setAnalysisError(
        result.error || 'AI photo analysis is temporarily unavailable. Please try again.'
      );
    }
    setIsSubmitting(false);
  };

  // Filtered photos
  const filteredPhotos = useMemo(() => {
    if (selectedPoseFilter === 'all') return photos;
    return photos.filter((p) => {
      const poseKey = (p.pose || p.poseName || '').toLowerCase().replace(/\s+/g, '-');
      return poseKey.includes(selectedPoseFilter);
    });
  }, [photos, selectedPoseFilter]);

  // Comparison Photo Selection
  const beforePhoto = useMemo(() => photos.find((p) => p.id === compareBeforeId), [photos, compareBeforeId]);
  const afterPhoto = useMemo(() => photos.find((p) => p.id === compareAfterId), [photos, compareAfterId]);

  // Trigger Side-by-Side Comparison Analysis
  const handleRunComparison = async () => {
    if (!beforePhoto?.imageUrl || !afterPhoto?.imageUrl) return;
    setIsComparingAi(true);
    setComparisonError(null);
    setComparisonAiResult(null);
    const beforeDisplayWeight = beforePhoto.bodyweight
      ? kgToDisplayWeight(beforePhoto.bodyweight, profile.unit)
      : undefined;
    const afterDisplayWeight = afterPhoto.bodyweight
      ? kgToDisplayWeight(afterPhoto.bodyweight, profile.unit)
      : undefined;
    const result = await requestAiPhysiqueAnalysis(
      afterPhoto.imageUrl,
      afterPhoto.poseName || afterPhoto.pose || 'Physique Pose',
      afterDisplayWeight,
      beforePhoto.imageUrl,
      beforePhoto.date,
      afterPhoto.date,
      beforeDisplayWeight
    );
    if (result.ok && result.analysis) {
      setComparisonAiResult(result.analysis);
    } else {
      setComparisonError(
        result.error || 'AI comparison is temporarily unavailable. You can still inspect both photos visually above.'
      );
    }
    setIsComparingAi(false);
  };

  return (
    <div className="flex flex-col min-h-screen px-4 pt-5 pb-32 max-w-xl mx-auto w-full">
      {/* Hidden file & camera inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFileProcess(file);
          e.target.value = '';
        }}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFileProcess(file);
          e.target.value = '';
        }}
      />

      {/* Top Header */}
      <header className="flex items-center justify-between pb-3.5 border-b border-ctrl mb-4 gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-surface border border-line text-ink-2 hover:text-ink shadow-sm shrink-0"
            aria-label="Back to Home"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-2xl uppercase tracking-wider font-bold text-ink flex items-center gap-2 truncate">
              Photo Vault
            </h1>
            <span className="text-xs font-sans text-muted block truncate">
              Progress photos &amp; side-by-side comparison
            </span>
          </div>
        </div>

        {/* New Photo Action Button */}
        <button
          type="button"
          onClick={() => {
            setUploadDataUrl(null);
            setUploadDate(getLocalDateKey());
            setUploadWeight(defaultDisplayWeight);
            setIsUploadOpen(true);
          }}
          className="min-h-[44px] px-3.5 rounded-xl bg-cta hover:bg-cta-hover text-cta-ink font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-sm active:scale-95 transition-all shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[3] text-cta-accent" />
          <span>Add Photo</span>
        </button>
      </header>

      {/* View Switcher: Gallery vs Compare */}
      <div className="flex items-center justify-between p-1 bg-linen rounded-2xl border border-ctrl mb-4">
        <button
          onClick={() => setViewMode('gallery')}
          className={`flex-1 py-2 px-3 rounded-xl text-xs font-mono font-semibold transition-all flex items-center justify-center gap-2 ${
            viewMode === 'gallery'
              ? 'bg-surface text-ink border border-gold/50 shadow-sm'
              : 'text-muted hover:text-ink'
          }`}
        >
          <Camera className="w-4 h-4 text-gold-text" />
          All Photos ({photos.length})
        </button>
        <button
          onClick={() => setViewMode('compare')}
          className={`flex-1 py-2 px-3 rounded-xl text-xs font-mono font-semibold transition-all flex items-center justify-center gap-2 ${
            viewMode === 'compare'
              ? 'bg-surface text-ink border border-gold/50 shadow-sm'
              : 'text-muted hover:text-ink'
          }`}
        >
          <Split className="w-4 h-4 text-gold-text" />
          Compare
        </button>
      </div>

      {/* GALLERY VIEW */}
      {viewMode === 'gallery' && (
        <div className="space-y-4">
          {/* Pose Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            <button
              onClick={() => setSelectedPoseFilter('all')}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-mono whitespace-nowrap border transition-all ${
                selectedPoseFilter === 'all'
                  ? 'bg-cta text-cta-ink border-cta font-bold'
                  : 'bg-surface text-ink-2 border-line hover:border-gold'
              }`}
            >
              All Poses
            </button>
            {POSE_OPTIONS.map((pose) => (
              <button
                key={pose.id}
                onClick={() => setSelectedPoseFilter(pose.id)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-mono whitespace-nowrap border transition-all ${
                  selectedPoseFilter === pose.id
                    ? 'bg-cta text-cta-ink border-cta font-bold'
                    : 'bg-surface text-ink-2 border-line hover:border-gold'
                }`}
              >
                {pose.label}
              </button>
            ))}
          </div>

          {/* Empty State */}
          {filteredPhotos.length === 0 && (
            <div className="p-8 rounded-3xl bg-surface border border-line text-center space-y-4 my-6 shadow-sm">
              <div className="w-16 h-16 rounded-2xl bg-canvas border border-ctrl flex items-center justify-center mx-auto text-gold-text">
                <Camera className="w-8 h-8" />
              </div>
              <div>
                <h3 className="font-display text-xl uppercase font-bold text-ink">
                  {photos.length === 0 ? 'No Physique Photographs Yet' : 'No Photographs for this Pose'}
                </h3>
                <p className="text-xs text-ink-2 max-w-sm mx-auto mt-1 leading-relaxed">
                  Upload or take progress photos across standard poses to track visual changes over time.
                </p>
              </div>
              <button
                onClick={() => {
                  setUploadDataUrl(null);
                  setUploadDate(getLocalDateKey());
                  setUploadWeight(defaultDisplayWeight);
                  setIsUploadOpen(true);
                }}
                className="px-5 py-3 rounded-2xl bg-cta hover:bg-cta-hover text-cta-ink font-bold text-xs uppercase tracking-wider inline-flex items-center gap-2 shadow-sm active:scale-95 transition-all"
              >
                <Plus className="w-4 h-4 stroke-[3] text-cta-accent" />
                Capture First Photograph
              </button>
            </div>
          )}

          {/* Photo Grid */}
          {filteredPhotos.length > 0 && (
            <div className="grid grid-cols-2 gap-3">
              {filteredPhotos.map((photo) => {
                const analysis = photo.aiAnalysis;
                return (
                  <div
                    key={photo.id}
                    onClick={() => setActivePhoto(photo)}
                    className="group relative rounded-2xl bg-surface border border-line hover:border-gold overflow-hidden cursor-pointer transition-all active:scale-[0.98] flex flex-col shadow-sm"
                  >
                    {/* Thumbnail Image */}
                    <div className="aspect-[3/4] bg-linen relative overflow-hidden flex items-center justify-center">
                      {photo.imageUrl ? (
                        <img
                          src={photo.imageUrl}
                          alt={photo.poseName || 'Physique photograph'}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="flex flex-col items-center justify-center text-muted gap-1">
                          <Camera className="w-8 h-8" />
                          <span className="text-[10px] font-mono">Sample Pose</span>
                        </div>
                      )}

                      {/* Top Badge (date over photo) */}
                      <div className="absolute top-2 left-2 right-2 flex items-center justify-between pointer-events-none">
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-black/75 backdrop-blur-sm text-white border border-white/15 font-medium">
                          {photo.date}
                        </span>
                      </div>

                      {/* Bottom Pose Label (over photo) */}
                      <div className="absolute bottom-2 left-2 right-2 pointer-events-none">
                        <div className="px-2.5 py-1 rounded-xl bg-black/75 backdrop-blur-md border border-white/15">
                          <p className="text-[11px] font-display uppercase tracking-wider text-gold font-bold truncate">
                            {photo.poseName || photo.pose}
                          </p>
                          {photo.bodyweight && (
                            <p className="text-[9px] font-mono text-white/85">
                              {kgToDisplayWeight(photo.bodyweight, profile.unit)} {profile.unit}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Bottom AI Highlights Strip */}
                    {analysis?.hypertrophyHighlights?.[0] && (
                      <div className="p-2 border-t border-line bg-canvas text-[10px] text-ink-2 font-mono truncate">
                        {analysis.hypertrophyHighlights[0]}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SIDE-BY-SIDE COMPARE VIEW */}
      {viewMode === 'compare' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-surface border border-line shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono uppercase tracking-wider text-gold-text font-semibold flex items-center gap-1.5">
                <Split className="w-4 h-4" />
                Select Two Photographs to Compare
              </span>
            </div>

            {/* Photo Selection Selectors */}
            <div className="grid grid-cols-2 gap-3 min-w-0">
              {/* Before Selector */}
              <div className="space-y-1.5 min-w-0">
                <label className="text-[10px] font-mono text-muted uppercase tracking-wider block truncate">
                  Baseline (Before)
                </label>
                <select
                  value={compareBeforeId || ''}
                  onChange={(e) => {
                    setCompareBeforeId(e.target.value || null);
                    setComparisonAiResult(null);
                  }}
                  className="w-full min-w-0 truncate bg-canvas border border-ctrl rounded-xl px-2.5 py-2 text-xs font-mono text-ink focus:border-gold focus:outline-none"
                >
                  <option value="">Select photo...</option>
                  {photos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.date} • {p.poseName || p.pose}{' '}
                      {p.bodyweight ? `(${kgToDisplayWeight(p.bodyweight, profile.unit)}${profile.unit})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* After Selector */}
              <div className="space-y-1.5 min-w-0">
                <label className="text-[10px] font-mono text-muted uppercase tracking-wider block truncate">
                  Progress (After)
                </label>
                <select
                  value={compareAfterId || ''}
                  onChange={(e) => {
                    setCompareAfterId(e.target.value || null);
                    setComparisonAiResult(null);
                  }}
                  className="w-full min-w-0 truncate bg-canvas border border-ctrl rounded-xl px-2.5 py-2 text-xs font-mono text-ink focus:border-gold focus:outline-none"
                >
                  <option value="">Select photo...</option>
                  {photos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.date} • {p.poseName || p.pose}{' '}
                      {p.bodyweight ? `(${kgToDisplayWeight(p.bodyweight, profile.unit)}${profile.unit})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Side-by-Side Images */}
            {beforePhoto && afterPhoto ? (
              <div className="space-y-4 pt-2">
                <div className="grid grid-cols-2 gap-3">
                  {/* Before Box */}
                  <div className="space-y-1">
                    <div className="aspect-[3/4] bg-linen rounded-2xl overflow-hidden border border-ctrl relative">
                      <img
                        src={beforePhoto.imageUrl}
                        alt="Before progress"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/80 text-[10px] font-mono text-white">
                        {beforePhoto.date}
                      </div>
                    </div>
                    <div className="text-center font-mono text-[11px] text-muted">
                      {beforePhoto.poseName || beforePhoto.pose} •{' '}
                      {beforePhoto.bodyweight ? kgToDisplayWeight(beforePhoto.bodyweight, profile.unit) : '—'} {profile.unit}
                    </div>
                  </div>

                  {/* After Box */}
                  <div className="space-y-1">
                    <div className="aspect-[3/4] bg-linen rounded-2xl overflow-hidden border-2 border-gold relative shadow-sm">
                      <img
                        src={afterPhoto.imageUrl}
                        alt="After progress"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-gold text-[10px] font-mono text-gold-ink font-bold">
                        {afterPhoto.date}
                      </div>
                    </div>
                    <div className="text-center font-mono text-[11px] text-gold-text font-semibold">
                      {afterPhoto.poseName || afterPhoto.pose} •{' '}
                      {afterPhoto.bodyweight ? kgToDisplayWeight(afterPhoto.bodyweight, profile.unit) : '—'} {profile.unit}
                    </div>
                  </div>
                </div>

                {/* Metric Delta Badge */}
                {beforePhoto.bodyweight && afterPhoto.bodyweight && (() => {
                  const beforeDisp = kgToDisplayWeight(beforePhoto.bodyweight, profile.unit);
                  const afterDisp = kgToDisplayWeight(afterPhoto.bodyweight, profile.unit);
                  const diff = Math.round((afterDisp - beforeDisp) * 10) / 10;
                  return (
                    <div className="p-3 rounded-xl bg-canvas border border-ctrl flex items-center justify-between text-xs font-mono">
                      <span className="text-ink-2">Bodyweight Transformation:</span>
                      <span className={`font-bold ${diff >= 0 ? 'text-gold-text' : 'text-info'}`}>
                        {beforeDisp} {profile.unit} → {afterDisp} {profile.unit} ({diff >= 0 ? '+' : ''}
                        {diff.toFixed(1)} {profile.unit})
                      </span>
                    </div>
                  );
                })()}

                {/* Compare AI Trigger Button */}
                <button
                  onClick={handleRunComparison}
                  disabled={isComparingAi}
                  className="w-full py-3.5 px-4 rounded-2xl bg-cta hover:bg-cta-hover disabled:opacity-50 text-cta-ink font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm active:scale-95 transition-all"
                >
                  {isComparingAi ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin text-cta-accent" />
                      Comparing Photos...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 text-cta-accent" />
                      Compare With AI
                    </>
                  )}
                </button>
              </div>
            ) : (
              <p className="text-xs text-muted font-mono text-center py-4">
                Select two photos above to compare poses side by side.
              </p>
            )}
          </div>

          {comparisonError && (
            <div className="p-4 rounded-2xl bg-danger-soft border border-danger-border text-xs font-mono text-danger flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="font-bold">AI Comparison Unavailable</p>
                <p className="text-ink-2">{comparisonError}</p>
              </div>
              <button
                type="button"
                onClick={handleRunComparison}
                disabled={isComparingAi}
                className="px-3 py-1.5 rounded-xl bg-surface border border-ctrl text-ink font-semibold shrink-0 hover:border-gold"
              >
                Retry
              </button>
            </div>
          )}

          {/* Comparative AI Output */}
          {comparisonAiResult && (
            <div className="p-5 rounded-3xl bg-surface border border-gold/60 shadow-sm space-y-4 animate-in fade-in">
              <div className="flex items-center justify-between pb-3 border-b border-line">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-gold/15 border border-gold/40 text-gold-text">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg uppercase font-bold text-ink">
                      Visual Comparison Notes
                    </h3>
                    <p className="text-[10px] font-mono text-muted">
                      Visual observations across selected photos
                    </p>
                  </div>
                </div>
              </div>

              {/* Progression Delta */}
              {comparisonAiResult.progressionDelta && (
                <div className="p-3.5 rounded-2xl bg-canvas border border-ctrl">
                  <h4 className="text-[10px] font-mono uppercase tracking-wider text-gold-text font-semibold mb-1">
                    Apparent Muscular Changes Across Photographs
                  </h4>
                  <p className="text-xs text-ink leading-relaxed">
                    {comparisonAiResult.progressionDelta}
                  </p>
                </div>
              )}

              {/* Visible Definition & Symmetry */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {comparisonAiResult.visibleDefinitionChanges && (
                  <div className="p-3 rounded-xl bg-canvas border border-ctrl">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-ok font-semibold block mb-1">
                      Definition & Striations
                    </span>
                    <p className="text-xs text-ink leading-relaxed">
                      {comparisonAiResult.visibleDefinitionChanges}
                    </p>
                  </div>
                )}
                {comparisonAiResult.symmetryObservations && (
                  <div className="p-3 rounded-xl bg-canvas border border-ctrl">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-info font-semibold block mb-1">
                      Bilateral Symmetry
                    </span>
                    <p className="text-xs text-ink leading-relaxed">
                      {comparisonAiResult.symmetryObservations}
                    </p>
                  </div>
                )}
              </div>

              {/* Hypertrophy Highlights */}
              {comparisonAiResult.hypertrophyHighlights?.length > 0 && (
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-ink-2 font-semibold block mb-2">
                    Areas Noted
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {comparisonAiResult.hypertrophyHighlights.map((hl: string, i: number) => (
                      <span
                        key={i}
                        className="px-2.5 py-1 rounded-xl bg-gold/15 border border-gold/40 text-gold-text text-xs font-mono font-semibold"
                      >
                        ✓ {hl}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Suggested Focus Areas */}
              {comparisonAiResult.actionableDirectives?.training?.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-canvas border border-ctrl">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-gold-text font-semibold block mb-1.5">
                    Suggested Training Focus
                  </span>
                  <ul className="space-y-1">
                    {comparisonAiResult.actionableDirectives.training.map((rec: string, i: number) => (
                      <li key={i} className="text-xs text-ink flex items-start gap-2">
                        <span className="text-gold-text font-bold mt-0.5">•</span>
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Pose & Lighting Consistency */}
              {comparisonAiResult.poseAndLightingNotes && (
                <div className="p-3 rounded-xl bg-canvas border border-ctrl">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-muted font-semibold block mb-1">
                    Pose &amp; Lighting Consistency
                  </span>
                  <p className="text-xs text-ink-2 leading-relaxed">
                    {comparisonAiResult.poseAndLightingNotes}
                  </p>
                </div>
              )}

              {/* Training Note */}
              {(comparisonAiResult.trainingNote || comparisonAiResult.mentzerDirective) && (
                <div className="p-3.5 rounded-2xl bg-gold/15 border border-gold/40 text-xs text-ink space-y-1">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-gold-text font-semibold block">
                    Heavy Duty Note
                  </span>
                  <p className="italic">
                    "{comparisonAiResult.trainingNote || comparisonAiResult.mentzerDirective}"
                  </p>
                </div>
              )}

              <div className="text-[10px] font-mono text-muted flex items-start gap-1.5 pt-1">
                <Info className="w-3.5 h-3.5 text-gold-text shrink-0 mt-0.5" />
                <span>
                  {comparisonAiResult.uncertaintyDisclaimer ||
                    'Visual comparisons depend on lighting, hydration, pump, and camera angle; they are qualitative observations, not body-composition measurements.'}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* DETAIL MODAL / DRAWER FOR SELECTED PHOTO */}
      {activePhoto && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-scrim backdrop-blur-md flex flex-col justify-end transition-opacity duration-200 animate-in fade-in"
          onClick={() => setActivePhoto(null)}
        >
          <div
            className="w-full max-w-xl mx-auto bg-canvas border-t border-line rounded-t-3xl p-5 shadow-2xl overflow-y-auto max-h-[92vh] no-scrollbar animate-in slide-in-from-bottom duration-250 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Grab Handle */}
            <div className="w-12 h-1 bg-ctrl rounded-full mx-auto" />

            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <div>
                <h3 className="font-display text-xl uppercase font-bold text-ink">
                  {activePhoto.poseName || activePhoto.pose}
                </h3>
                <p className="text-xs text-muted font-mono">
                  {activePhoto.date}{' '}
                  {activePhoto.bodyweight
                    ? `• ${kgToDisplayWeight(activePhoto.bodyweight, profile.unit)} ${profile.unit}`
                    : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    deletePhoto(activePhoto.id);
                    setActivePhoto(null);
                  }}
                  className="p-2 rounded-xl text-danger hover:bg-danger-soft active:scale-95 transition-all"
                  title="Delete Photograph"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
                <button
                  onClick={() => setActivePhoto(null)}
                  className="p-2 rounded-xl text-ink-2 hover:text-ink bg-surface border border-ctrl active:scale-95 transition-all"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Large Image Preview */}
            <div className="aspect-[3/4] max-h-[380px] w-full bg-[#14100E] rounded-2xl overflow-hidden border border-ctrl flex items-center justify-center relative">
              {activePhoto.imageUrl ? (
                <img
                  src={activePhoto.imageUrl}
                  alt={activePhoto.poseName || 'Progress photo'}
                  className="w-full h-full object-contain"
                />
              ) : (
                <Camera className="w-12 h-12 text-muted" />
              )}
            </div>

            {/* Personal Observations / Notes */}
            {activePhoto.notes && (
              <div className="p-3.5 rounded-2xl bg-surface border border-line">
                <span className="text-[10px] font-mono uppercase tracking-wider text-muted font-semibold block mb-1">
                  Personal Observations
                </span>
                <p className="text-xs text-ink leading-relaxed font-mono">{activePhoto.notes}</p>
              </div>
            )}

            {analysisError && (
              <div className="p-3.5 rounded-2xl bg-danger-soft border border-danger-border text-xs font-mono text-danger space-y-2">
                <p className="font-bold">AI Analysis Unavailable</p>
                <p className="text-ink-2">{analysisError}</p>
              </div>
            )}

            {/* AI Analysis Section */}
            {activePhoto.aiAnalysis ? (
              <div className="p-4 rounded-2xl bg-surface border border-gold/50 shadow-sm space-y-3.5">
                <div className="flex items-center justify-between pb-2 border-b border-line">
                  <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-gold-text uppercase tracking-wider">
                    <Sparkles className="w-4 h-4 text-gold" />
                    AI Visual Observations
                  </div>
                </div>

                {/* Overall condition */}
                {activePhoto.aiAnalysis.currentConditionAssessment && (
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-wider text-muted font-semibold block mb-1">
                      Visible Muscle Development
                    </span>
                    <p className="text-xs text-ink leading-relaxed">
                      {activePhoto.aiAnalysis.currentConditionAssessment}
                    </p>
                  </div>
                )}

                {activePhoto.aiAnalysis.symmetryObservations && (
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-wider text-muted font-semibold block mb-1">
                      Visible Symmetry
                    </span>
                    <p className="text-xs text-ink-2 leading-relaxed">
                      {activePhoto.aiAnalysis.symmetryObservations}
                    </p>
                  </div>
                )}

                {activePhoto.aiAnalysis.poseAndLightingNotes && (
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-wider text-muted font-semibold block mb-1">
                      Pose &amp; Lighting Consistency
                    </span>
                    <p className="text-xs text-ink-2 leading-relaxed">
                      {activePhoto.aiAnalysis.poseAndLightingNotes}
                    </p>
                  </div>
                )}

                {/* Qualitative observation disclaimer */}
                <div className="text-[10px] font-mono text-muted flex items-start gap-1.5">
                  <Info className="w-3.5 h-3.5 text-gold-text shrink-0 mt-0.5" />
                  <span>
                    {activePhoto.aiAnalysis.uncertaintyDisclaimer ||
                      'Visual notes are qualitative observations based solely on this photo; lighting, pump, and camera angle affect appearance.'}
                  </span>
                </div>

                {/* Highlights */}
                {activePhoto.aiAnalysis.hypertrophyHighlights?.length > 0 && (
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-wider text-ok block mb-1.5 font-semibold">
                      Visible Highlights
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {activePhoto.aiAnalysis.hypertrophyHighlights.map((hl: string, i: number) => (
                        <span
                          key={i}
                          className="px-2.5 py-1 rounded-xl bg-ok-soft border border-ok-border text-ok text-xs font-mono font-medium"
                        >
                          ✓ {hl}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Focus Areas */}
                {activePhoto.aiAnalysis.priorityLaggingAreas?.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-gold-text block font-semibold">
                      Areas Worth Tracking
                    </span>
                    {activePhoto.aiAnalysis.priorityLaggingAreas.map((area: any, i: number) => (
                      <div key={i} className="p-2.5 rounded-xl bg-canvas border border-ctrl text-xs space-y-1">
                        <div className="font-semibold text-ink">{area.muscleGroup}</div>
                        <p className="text-ink-2 text-[11px]">{area.observation}</p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Training Note */}
                {(activePhoto.aiAnalysis.trainingNote || activePhoto.aiAnalysis.mentzerDirective) && (
                  <div className="p-3.5 rounded-2xl bg-gold/15 border border-gold/40 text-xs text-ink space-y-1">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-gold-text font-semibold block">
                      Heavy Duty Note
                    </span>
                    <p className="italic">
                      "{activePhoto.aiAnalysis.trainingNote || activePhoto.aiAnalysis.mentzerDirective}"
                    </p>
                  </div>
                )}

                <button
                  onClick={() => handleReanalyze(activePhoto)}
                  disabled={isSubmitting}
                  className="w-full py-2.5 rounded-xl bg-canvas hover:bg-linen border border-ctrl text-xs font-mono font-semibold text-ink flex items-center justify-center gap-1.5 active:scale-95 transition-all"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-gold-text ${isSubmitting ? 'animate-spin' : ''}`} />
                  Re-Analyze Photo
                </button>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-surface border border-line text-center space-y-3 shadow-sm">
                <p className="text-xs text-ink-2 font-mono">
                  {analysisError
                    ? 'AI visual analysis did not complete. Retry when connected.'
                    : 'No AI visual analysis saved for this photo yet.'}
                </p>
                <button
                  onClick={() => handleReanalyze(activePhoto)}
                  disabled={isSubmitting}
                  className="px-4 py-2.5 rounded-xl bg-cta hover:bg-cta-hover text-cta-ink font-bold text-xs uppercase tracking-wider inline-flex items-center gap-1.5 shadow-sm active:scale-95 transition-all"
                >
                  <RefreshCw className={`w-4 h-4 text-cta-accent ${isSubmitting ? 'animate-spin' : ''}`} />
                  {isSubmitting ? 'Analyzing...' : analysisError ? 'Retry Analysis' : 'Analyze Photo'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* UPLOAD / CAMERA CAPTURE BOTTOM SHEET MODAL */}
      {isUploadOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-scrim backdrop-blur-md flex flex-col justify-end transition-opacity duration-200 animate-in fade-in"
          onClick={() => setIsUploadOpen(false)}
        >
          <div
            className="w-full max-w-xl mx-auto bg-canvas border-t border-line rounded-t-3xl p-5 shadow-2xl overflow-y-auto max-h-[92vh] no-scrollbar animate-in slide-in-from-bottom duration-250 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Grab Handle */}
            <div className="w-12 h-1 bg-ctrl rounded-full mx-auto" />

            <div className="flex items-center justify-between pb-3 border-b border-line">
              <div>
                <h3 className="font-display text-xl uppercase font-bold text-ink">
                  Add Progress Photo
                </h3>
                <p className="text-xs text-muted font-mono">
                  Take a new photo or choose one from your device
                </p>
              </div>
              <button
                onClick={() => setIsUploadOpen(false)}
                className="p-2 rounded-xl text-ink-2 hover:text-ink bg-surface border border-ctrl active:scale-95 transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Photo Selection Buttons (Camera & Upload) */}
            {!uploadDataUrl ? (
              <div className="grid grid-cols-2 gap-3 py-4">
                <button
                  onClick={() => cameraInputRef.current?.click()}
                  className="p-6 rounded-2xl bg-surface border border-line hover:border-gold shadow-sm flex flex-col items-center justify-center gap-3 text-center active:scale-95 transition-all group"
                >
                  <div className="p-3 rounded-full bg-gold/15 border border-gold/40 text-gold-text group-hover:scale-110 transition-transform">
                    <Camera className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="font-display text-base uppercase font-bold text-ink block">
                      Camera
                    </span>
                    <span className="text-[10px] font-mono text-muted">
                      Snap live on device
                    </span>
                  </div>
                </button>

                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="p-6 rounded-2xl bg-surface border border-line hover:border-info shadow-sm flex flex-col items-center justify-center gap-3 text-center active:scale-95 transition-all group"
                >
                  <div className="p-3 rounded-full bg-info-soft border border-info-border text-info group-hover:scale-110 transition-transform">
                    <Upload className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="font-display text-base uppercase font-bold text-ink block">
                      Upload
                    </span>
                    <span className="text-[10px] font-mono text-muted">
                      From photo gallery
                    </span>
                  </div>
                </button>
              </div>
            ) : (
              <div className="relative aspect-[3/4] max-h-[300px] w-full bg-[#14100E] rounded-2xl overflow-hidden border border-gold">
                <img
                  src={uploadDataUrl}
                  alt="Upload preview"
                  className="w-full h-full object-contain"
                />
                <button
                  onClick={() => setUploadDataUrl(null)}
                  className="absolute top-2 right-2 p-2 rounded-xl bg-black/75 text-white hover:bg-black border border-white/20 active:scale-95"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Pose Category Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-mono uppercase tracking-wider text-ink font-semibold block">
                Select Pose Category
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {POSE_OPTIONS.map((pose) => (
                  <button
                    key={pose.id}
                    onClick={() => setUploadPose(pose.id)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      uploadPose === pose.id
                        ? 'bg-gold/15 border-gold text-ink'
                        : 'bg-surface border-line text-ink-2 hover:border-gold/60'
                    }`}
                  >
                    <div className="font-display uppercase font-bold text-xs text-ink">
                      {pose.label}
                    </div>
                    <div className="text-[10px] font-mono text-muted line-clamp-1 mt-0.5">
                      {pose.description}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Date and Bodyweight Inputs */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-mono text-ink-2 font-semibold flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-gold-text" />
                  Date
                </label>
                <input
                  type="date"
                  value={uploadDate}
                  onChange={(e) => setUploadDate(e.target.value)}
                  className="w-full bg-surface border border-ctrl rounded-xl px-3 py-2 text-xs font-mono text-ink focus:border-gold focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-mono text-ink-2 font-semibold flex items-center gap-1">
                  <Scale className="w-3.5 h-3.5 text-gold-text" />
                  Bodyweight ({profile.unit})
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={uploadWeight}
                  onChange={(e) => setUploadWeight(e.target.value)}
                  placeholder={defaultDisplayWeight || 'Optional'}
                  className="w-full bg-surface border border-ctrl rounded-xl px-3 py-2 text-xs font-mono text-ink placeholder:text-faint focus:border-gold focus:outline-none"
                />
              </div>
            </div>

            {/* Personal Observations */}
            <div className="space-y-1">
              <label className="text-[11px] font-mono text-ink-2 font-semibold">
                Notes (Optional)
              </label>
              <textarea
                value={uploadNotes}
                onChange={(e) => setUploadNotes(e.target.value)}
                placeholder="e.g. Post-chest failure set, natural morning lighting, rested state..."
                rows={2}
                className="w-full bg-surface border border-ctrl rounded-xl px-3 py-2 text-xs font-mono text-ink placeholder:text-faint focus:border-gold focus:outline-none"
              />
            </div>

            {/* Auto AI Analysis Toggle (opt-in) */}
            <label className="flex items-center gap-2.5 p-3 rounded-xl bg-surface border border-line cursor-pointer">
              <input
                type="checkbox"
                checked={autoAnalyze}
                onChange={(e) => setAutoAnalyze(e.target.checked)}
                className="w-4 h-4 rounded accent-gold border-ctrl"
              />
              <span className="text-xs font-mono text-ink">
                Analyze photo with AI after saving
              </span>
            </label>

            {/* Save Button */}
            <button
              onClick={handleSaveNewPhoto}
              disabled={!uploadDataUrl || isSubmitting}
              className="w-full py-3.5 px-4 rounded-2xl bg-cta hover:bg-cta-hover disabled:opacity-40 text-cta-ink font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm active:scale-95 transition-all"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-cta-accent" />
                  Analyzing & Saving...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4 text-cta-accent" />
                  Save Photograph to Vault
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
