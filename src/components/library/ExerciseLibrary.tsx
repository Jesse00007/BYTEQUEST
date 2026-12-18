import React, { useState, useMemo } from 'react';
import { ArrowLeft, Search, X, Star, ChevronRight, SlidersHorizontal } from 'lucide-react';
import { useFitness } from '../../context/FitnessContext';
import { Exercise } from '../../types';
import { ExerciseDetailSheet } from './ExerciseDetailSheet';

const FAVORITES_STORAGE_KEY = 'praxis_favorite_exercises';

const loadFavorites = (): string[] => {
  try {
    const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(new Set(parsed.filter((item): item is string => typeof item === 'string')));
  } catch {
    return [];
  }
};

export const ExerciseLibrary: React.FC = () => {
  const { exercises, setActiveTab } = useFitness();
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedMuscle, setSelectedMuscle] = useState<string>('All');
  const [selectedEquipment, setSelectedEquipment] = useState<string>('All');
  const [showFavoritesOnly, setShowFavoritesOnly] = useState<boolean>(false);
  const [showEquipFilters, setShowEquipFilters] = useState<boolean>(false);
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => loadFavorites());
  const [inspectedExercise, setInspectedExercise] = useState<Exercise | null>(null);

  // Muscle filters aligned directly to canonical exercise categories
  const muscles = ['All', 'Legs', 'Chest', 'Back', 'Shoulders', 'Arms', 'Core'];

  // Equipment filters derived dynamically from dataset values
  const equipmentOptions = useMemo(() => {
    const set = new Set<string>();
    exercises.forEach((e) => {
      if (e.equipment) set.add(e.equipment.toLowerCase());
    });
    return ['All', ...Array.from(set).sort()];
  }, [exercises]);

  const toggleFavorite = (id: string) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(id)
        ? prev.filter((item) => item !== id)
        : Array.from(new Set([...prev, id]));
      try {
        localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota issues
      }
      return next;
    });
  };

  const formatEquipmentLabel = (eq?: string) => {
    if (!eq) return 'General';
    return eq.charAt(0).toUpperCase() + eq.slice(1).toLowerCase();
  };

  const filteredExercises = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return exercises
      .filter((ex) => {
        if (showFavoritesOnly && !favoriteIds.includes(ex.id)) return false;

        if (selectedMuscle !== 'All') {
          const exCategory = (ex.category || ex.muscle || '').toLowerCase();
          if (exCategory !== selectedMuscle.toLowerCase()) return false;
        }

        if (selectedEquipment !== 'All') {
          const exEquip = (ex.equipment || '').toLowerCase();
          if (exEquip !== selectedEquipment.toLowerCase()) return false;
        }

        if (q) {
          const haystack = [
            ex.name,
            ex.muscle,
            ex.equipment || '',
            ...(ex.primaryMuscles || []),
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }

        return true;
      })
      .sort((a, b) => {
        const aFav = favoriteIds.includes(a.id) ? 1 : 0;
        const bFav = favoriteIds.includes(b.id) ? 1 : 0;
        if (aFav !== bFav) return bFav - aFav;
        return (b.isCore30 ? 1 : 0) - (a.isCore30 ? 1 : 0);
      });
  }, [exercises, searchQuery, selectedMuscle, selectedEquipment, showFavoritesOnly, favoriteIds]);

  const hasActiveFilters =
    Boolean(searchQuery) ||
    selectedMuscle !== 'All' ||
    selectedEquipment !== 'All' ||
    showFavoritesOnly;

  const clearAllFilters = () => {
    setSearchQuery('');
    setSelectedMuscle('All');
    setSelectedEquipment('All');
    setShowFavoritesOnly(false);
  };

  return (
    <div className="flex flex-col min-h-screen px-4 pt-5 pb-32 max-w-xl mx-auto w-full">
      {/* Header */}
      <header className="flex items-center justify-between pb-3.5 border-b border-line mb-4 gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-surface border border-ctrl text-ink-2 hover:text-ink shadow-sm shrink-0"
            aria-label="Back to Home"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-2xl uppercase tracking-wider font-bold text-ink truncate">
              Exercise Library
            </h1>
            <span className="text-xs font-sans text-muted block truncate">
              Form instructions, cadence &amp; target muscles
            </span>
          </div>
        </div>

        <span className="text-xs font-mono text-gold-text px-2.5 py-1 rounded-full bg-gold/15 border border-gold/40 font-semibold shrink-0">
          {filteredExercises.length}
        </span>
      </header>

      {/* Search Bar */}
      <div className="relative mb-3">
        <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search exercises, muscles, or equipment..."
          aria-label="Search exercises"
          className="w-full min-h-[44px] pl-10 pr-10 py-2.5 rounded-xl bg-surface border border-ctrl text-sm text-ink placeholder-muted focus:outline-none focus:border-gold"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-muted hover:text-ink"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Muscle Filter Chips + Favorites Toggle */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 no-scrollbar">
        <button
          type="button"
          onClick={() => setShowFavoritesOnly((v) => !v)}
          className={`min-h-[38px] px-3 py-1.5 rounded-full text-xs font-mono whitespace-nowrap shrink-0 flex items-center gap-1.5 border transition-all ${
            showFavoritesOnly
              ? 'bg-gold text-gold-ink border-gold font-bold shadow-sm'
              : 'bg-surface text-ink-2 hover:text-ink border-line'
          }`}
        >
          <Star className={`w-3.5 h-3.5 ${showFavoritesOnly ? 'fill-current' : ''}`} />
          <span>Favourites ({favoriteIds.length})</span>
        </button>

        {muscles.map((muscle) => (
          <button
            key={muscle}
            type="button"
            onClick={() => setSelectedMuscle(muscle)}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-mono whitespace-nowrap shrink-0 transition-all ${
              selectedMuscle === muscle
                ? 'bg-cta text-cta-ink font-bold shadow-sm'
                : 'bg-surface text-ink-2 hover:text-ink border border-line'
            }`}
          >
            {muscle}
          </button>
        ))}

        <button
          type="button"
          onClick={() => setShowEquipFilters((v) => !v)}
          aria-expanded={showEquipFilters || selectedEquipment !== 'All'}
          className={`min-h-[38px] px-3 py-1.5 rounded-full text-xs font-mono whitespace-nowrap shrink-0 flex items-center gap-1.5 border transition-all ${
            showEquipFilters || selectedEquipment !== 'All'
              ? 'bg-linen text-ink border-gold font-bold'
              : 'bg-surface text-ink-2 hover:text-ink border-line'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>{selectedEquipment === 'All' ? 'Equipment' : formatEquipmentLabel(selectedEquipment)}</span>
        </button>
      </div>

      {/* Collapsible Equipment Filter Chips */}
      {(showEquipFilters || selectedEquipment !== 'All') && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-3 mb-2 no-scrollbar">
          {equipmentOptions.map((eq) => (
            <button
              key={eq}
              type="button"
              onClick={() => setSelectedEquipment(eq)}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-[11px] font-mono whitespace-nowrap shrink-0 border transition-all ${
                selectedEquipment === eq
                  ? 'bg-linen text-ink border-gold font-bold'
                  : 'bg-canvas text-muted hover:text-ink border-ctrl'
              }`}
            >
              {eq === 'All' ? 'All Equipment' : formatEquipmentLabel(eq)}
            </button>
          ))}
        </div>
      )}

      {/* Exercise Cards */}
      {filteredExercises.length === 0 ? (
        <div className="bg-surface border border-line rounded-3xl p-8 text-center space-y-3 my-4">
          <p className="text-sm font-sans text-ink-2">
            {showFavoritesOnly && favoriteIds.length === 0
              ? 'Your favourite exercises will appear here.'
              : 'No matching exercises found. Try another search or clear your filters.'}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-cta text-cta-ink text-xs font-mono font-bold uppercase"
            >
              Clear All Filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-4">
          {filteredExercises.map((ex) => {
            const isFav = favoriteIds.includes(ex.id);
            return (
              <div
                key={ex.id}
                onClick={() => setInspectedExercise(ex)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setInspectedExercise(ex);
                  }
                }}
                className={`p-4 rounded-2xl text-left flex flex-col justify-between transition-all duration-150 active:scale-[0.98] cursor-pointer group border ${
                  ex.isCore30
                    ? 'bg-surface border-gold/50 hover:border-gold shadow-sm'
                    : 'bg-surface border-line hover:border-gold shadow-sm'
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-gold-text font-semibold">
                      {ex.muscle}
                    </span>
                    <span className="text-[11px] font-mono text-muted">
                      · {formatEquipmentLabel(ex.equipment)}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavorite(ex.id);
                    }}
                    aria-label={isFav ? `Remove ${ex.name} from favourites` : `Add ${ex.name} to favourites`}
                    className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl transition-colors shrink-0 ${
                      isFav ? 'text-gold-text bg-gold/15' : 'text-muted hover:text-ink'
                    }`}
                  >
                    <Star className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                  </button>
                </div>

                <div>
                  <h3 className="font-display text-lg uppercase font-bold text-ink group-hover:text-gold-text transition-colors leading-snug mb-1">
                    {ex.name}
                  </h3>
                  <div className="flex items-center justify-between text-xs font-mono text-muted mt-2 pt-2 border-t border-line">
                    <span>
                      {ex.isCore30 ? 'Core 30 · ' : ''}
                      {ex.cadence}
                    </span>
                    <span className="inline-flex items-center gap-1 text-ink-2 group-hover:text-gold-text font-sans font-semibold text-xs">
                      Details <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Exercise Detail Sheet */}
      <ExerciseDetailSheet
        exercise={inspectedExercise}
        isFavorite={inspectedExercise ? favoriteIds.includes(inspectedExercise.id) : false}
        onToggleFavorite={inspectedExercise ? () => toggleFavorite(inspectedExercise.id) : undefined}
        onClose={() => setInspectedExercise(null)}
      />
    </div>
  );
};
