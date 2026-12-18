import React, { useState, useEffect } from 'react';
import {
  Users,
  Flame,
  MessageSquare,
  ThumbsUp,
  Plus,
  Send,
  X,
  Sparkles,
  Trophy,
  Dumbbell,
  Footprints,
  Calendar,
  ShieldCheck,
  LogIn,
  LogOut,
  ChevronRight,
  UserCheck,
} from 'lucide-react';
import {
  collection,
  query,
  orderBy,
  limit,
  onSnapshot,
  setDoc,
  doc,
  updateDoc,
  increment,
  getDoc,
  getDocs,
} from 'firebase/firestore';
import { db } from '../../firebase/config';
import { useAuth } from '../../context/AuthContext';
import { useFitness } from '../../context/FitnessContext';
import { CommunityPost, CommunityComment, TraineeProfile } from '../../types';
import { PraxisLogo } from '../common/PraxisLogo';
import { validateWholesomeContent } from '../../utils/contentModeration';
import { kgToDisplayWeight, displayWeightToKg } from '../../utils/units';
import { useBackHandler } from '../../utils/backNavigation';

export const CommunityView: React.FC = () => {
  const { user, traineeProfile, userPrivateAccount, signInWithGoogle, signOutUser } = useAuth();
  const { profile, setActiveTab } = useFitness();

  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [activeFilter, setActiveFilter] = useState<'all' | 'workout_log' | 'personal_record' | 'discussion' | 'recovery_walk'>('all');

  // New Post Modal State
  const [isNewPostOpen, setIsNewPostOpen] = useState(false);
  const [postTitle, setPostTitle] = useState('');
  const [postContent, setPostContent] = useState('');
  const [postType, setPostType] = useState<'workout_log' | 'personal_record' | 'discussion' | 'recovery_walk'>('workout_log');
  const [postExercise, setPostExercise] = useState('');
  const [postWeight, setPostWeight] = useState('');
  const [postReps, setPostReps] = useState('');
  const [submittingPost, setSubmittingPost] = useState(false);
  const [postModerationError, setPostModerationError] = useState<string | null>(null);

  // Active Comments Thread State
  const [activePostIdForComments, setActivePostIdForComments] = useState<string | null>(null);
  const [commentsMap, setCommentsMap] = useState<Record<string, CommunityComment[]>>({});
  const [commentTextMap, setCommentTextMap] = useState<Record<string, string>>({});
  const [submittingComment, setSubmittingComment] = useState(false);
  const [commentModerationError, setCommentModerationError] = useState<Record<string, string | null>>({});

  // Trainees Roster Modal
  const [isRosterOpen, setIsRosterOpen] = useState(false);
  const [rosterUsers, setRosterUsers] = useState<TraineeProfile[]>([]);
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [rosterError, setRosterError] = useState<string | null>(null);

  // User Reactions Map (local optimism)
  const [userReactions, setUserReactions] = useState<Record<string, boolean>>({});

  useBackHandler(isNewPostOpen, () => setIsNewPostOpen(false));
  useBackHandler(isRosterOpen, () => setIsRosterOpen(false));
  useBackHandler(Boolean(activePostIdForComments), () => setActivePostIdForComments(null));

  useEffect(() => {
    if (!isNewPostOpen && !isRosterOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsNewPostOpen(false);
        setIsRosterOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isNewPostOpen, isRosterOpen]);

  // 1. Listen for real-time community posts (requires signed-in user per firestore.rules)
  useEffect(() => {
    if (!user) {
      setPosts([]);
      setCommentsMap({});
      setUserReactions({});
      setLoadingPosts(false);
      return;
    }

    setLoadingPosts(true);
    const postsRef = collection(db, 'posts');
    const postsQuery = query(postsRef, orderBy('createdAt', 'desc'), limit(30));

    const unsubscribe = onSnapshot(
      postsQuery,
      (snapshot) => {
        if (!snapshot.empty) {
          const loadedPosts: CommunityPost[] = [];
          snapshot.forEach((docSnap) => {
            loadedPosts.push(docSnap.data() as CommunityPost);
          });
          setPosts(loadedPosts);
        } else {
          // Clean empty state - no mock/seed data
          setPosts([]);
        }
        setLoadingPosts(false);
      },
      (error) => {
        console.warn('Real-time posts listener status:', error.message);
        setPosts([]);
        setLoadingPosts(false);
      }
    );

    return () => unsubscribe();
  }, [user]);

  // 2. Fetch comments when expanding a post
  useEffect(() => {
    if (!user || !activePostIdForComments) return;

    const commentsRef = collection(db, 'posts', activePostIdForComments, 'comments');
    const commentsQuery = query(commentsRef, orderBy('createdAt', 'asc'), limit(50));

    const unsubscribe = onSnapshot(
      commentsQuery,
      (snapshot) => {
        const postComments: CommunityComment[] = [];
        snapshot.forEach((docSnap) => {
          postComments.push(docSnap.data() as CommunityComment);
        });
        setCommentsMap((prev) => ({
          ...prev,
          [activePostIdForComments]: postComments,
        }));
      },
      (error) => {
        console.warn('Comments listener notice:', error.message);
      }
    );

    return () => unsubscribe();
  }, [activePostIdForComments, user]);

  // Load Trainees Roster
  const handleOpenRoster = async () => {
    setIsRosterOpen(true);
    setLoadingRoster(true);
    setRosterError(null);
    try {
      const usersRef = collection(db, 'users');
      const usersSnap = await getDocs(query(usersRef, limit(20)));
      const loaded: TraineeProfile[] = [];
      usersSnap.forEach((d) => loaded.push(d.data() as TraineeProfile));
      setRosterUsers(loaded);
    } catch (err) {
      console.warn('Could not load full roster:', err);
      setRosterError('Unable to load community member directory right now.');
    } finally {
      setLoadingRoster(false);
    }
  };

  // Handle Post Creation
  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !postTitle.trim() || !postContent.trim()) return;

    setPostModerationError(null);
    const titleCheck = validateWholesomeContent(postTitle);
    if (!titleCheck.isWholesome) {
      setPostModerationError(titleCheck.reason || 'Please ensure the headline is respectful and wholesome.');
      return;
    }

    const contentCheck = validateWholesomeContent(postContent);
    if (!contentCheck.isWholesome) {
      setPostModerationError(contentCheck.reason || 'Please ensure your post notes adhere to wholesome collective guidelines.');
      return;
    }

    setSubmittingPost(true);
    const newPostId = `post_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const postDocRef = doc(db, 'posts', newPostId);

    const safeAuthorName = (user.displayName || user.email?.split('@')[0] || 'Trainee').slice(0, 80);
    const safeAuthorPhoto = user.photoURL && user.photoURL.length <= 1024 ? user.photoURL : '';

    const payload: CommunityPost = {
      id: newPostId,
      userId: user.uid,
      authorName: safeAuthorName,
      authorPhoto: safeAuthorPhoto,
      title: postTitle.trim().slice(0, 140),
      content: postContent.trim().slice(0, 1500),
      postType,
      fistBumpsCount: 0,
      commentsCount: 0,
      createdAt: new Date().toISOString(),
    };

    if (postExercise.trim()) payload.exerciseName = postExercise.trim().slice(0, 100);
    if (postWeight) {
      const enteredWeight = parseFloat(postWeight);
      if (Number.isFinite(enteredWeight) && enteredWeight > 0) {
        payload.weightKg = displayWeightToKg(enteredWeight, profile.unit);
      }
    }
    if (postReps) {
      const parsedReps = parseInt(postReps, 10);
      if (Number.isFinite(parsedReps) && parsedReps > 0) {
        payload.reps = parsedReps;
      }
    }

    try {
      await setDoc(postDocRef, payload);
      setPosts((prev) => (prev.some((p) => p.id === payload.id) ? prev : [payload, ...prev]));
      setIsNewPostOpen(false);
      setPostTitle('');
      setPostContent('');
      setPostExercise('');
      setPostWeight('');
      setPostReps('');
      setPostModerationError(null);
    } catch (err) {
      console.warn('Could not publish post:', err);
      setPostModerationError('Could not publish post right now. Please check your connection and try again.');
    } finally {
      setSubmittingPost(false);
    }
  };

  // Handle Fist-Bump / Respect Reaction
  const handleFistBump = async (postId: string) => {
    if (!user) {
      signInWithGoogle();
      return;
    }

    if (userReactions[postId]) return; // already reacted

    setUserReactions((prev) => ({ ...prev, [postId]: true }));

    // Optimistically update post list
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, fistBumpsCount: (p.fistBumpsCount || 0) + 1 } : p))
    );

    try {
      const postDocRef = doc(db, 'posts', postId);
      const reactionDocRef = doc(db, 'posts', postId, 'reactions', user.uid);

      const existingReaction = await getDoc(reactionDocRef);
      if (existingReaction.exists()) {
        // User already reacted in an earlier session; revert optimistic increment
        setPosts((prev) =>
          prev.map((p) =>
            p.id === postId ? { ...p, fistBumpsCount: Math.max(0, (p.fistBumpsCount || 1) - 1) } : p
          )
        );
        return;
      }

      await setDoc(reactionDocRef, {
        userId: user.uid,
        userName: (user.displayName || 'Trainee').slice(0, 80),
        reactionType: 'fist_bump',
        createdAt: new Date().toISOString(),
      });

      await updateDoc(postDocRef, {
        fistBumpsCount: increment(1),
      });
    } catch (err) {
      console.warn('Reaction write notice:', err);
      setUserReactions((prev) => ({ ...prev, [postId]: false }));
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId ? { ...p, fistBumpsCount: Math.max(0, (p.fistBumpsCount || 1) - 1) } : p
        )
      );
    }
  };

  // Handle Adding Comment
  const handleAddComment = async (postId: string) => {
    if (!user) {
      signInWithGoogle();
      return;
    }

    const draftText = commentTextMap[postId] || '';
    if (!draftText.trim()) return;

    setCommentModerationError((prev) => ({ ...prev, [postId]: null }));
    const commentCheck = validateWholesomeContent(draftText);
    if (!commentCheck.isWholesome) {
      setCommentModerationError((prev) => ({
        ...prev,
        [postId]: commentCheck.reason || 'Please keep replies wholesome and encouraging.',
      }));
      return;
    }

    setSubmittingComment(true);
    const commentId = `comment_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const commentDocRef = doc(db, 'posts', postId, 'comments', commentId);
    const postDocRef = doc(db, 'posts', postId);

    const safeAuthorPhoto = user.photoURL && user.photoURL.length <= 1024 ? user.photoURL : '';
    const commentPayload: CommunityComment = {
      id: commentId,
      postId,
      userId: user.uid,
      authorName: (user.displayName || user.email?.split('@')[0] || 'Trainee').slice(0, 80),
      authorPhoto: safeAuthorPhoto,
      content: draftText.trim().slice(0, 600),
      createdAt: new Date().toISOString(),
    };

    try {
      await setDoc(commentDocRef, commentPayload);
      await updateDoc(postDocRef, {
        commentsCount: increment(1),
      });

      setCommentsMap((prev) => {
        const existing = prev[postId] || [];
        return {
          ...prev,
          [postId]: existing.some((c) => c.id === commentPayload.id)
            ? existing
            : [...existing, commentPayload],
        };
      });

      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, commentsCount: (p.commentsCount || 0) + 1 } : p))
      );

      setCommentTextMap((prev) => ({ ...prev, [postId]: '' }));
      setCommentModerationError((prev) => ({ ...prev, [postId]: null }));
    } catch (err) {
      console.warn('Could not post reply:', err);
      setCommentModerationError((prev) => ({
        ...prev,
        [postId]: 'Could not submit reply right now. Please try again.',
      }));
    } finally {
      setSubmittingComment(false);
    }
  };

  const filteredPosts = posts.filter((p) => {
    if (activeFilter === 'all') return true;
    return p.postType === activeFilter;
  });

  return (
    <div className="flex flex-col min-h-screen px-4 pt-5 pb-36 max-w-2xl mx-auto w-full">
      {/* 1. Top Header: Brand & Trainee Auth State */}
      <div className="flex items-center justify-between pb-4 border-b border-line mb-5">
        <div className="flex items-center gap-2.5">
          <PraxisLogo size="sm" variant="full" />
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-gold/15 border border-gold/40 text-gold-text font-bold uppercase tracking-wider">
            COMMUNITY
          </span>
        </div>

        {/* User Account Button */}
        {user ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleOpenRoster}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-surface border border-ctrl text-ink-2 hover:text-gold-text hover:border-gold shadow-sm active:scale-95 transition-all text-xs flex items-center gap-1.5"
              title="Member Directory"
            >
              <Users className="w-4 h-4" />
              <span className="hidden sm:inline font-mono text-xs">Members</span>
            </button>
            <div className="flex items-center gap-2 pl-2 border-l border-ctrl">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Trainee'}
                  className="w-7 h-7 rounded-full border border-gold object-cover"
                />
              ) : (
                <div className="w-7 h-7 rounded-full bg-gold/20 text-gold-text border border-gold/50 flex items-center justify-center font-bold text-xs">
                  {(user.displayName || user.email || 'T')[0].toUpperCase()}
                </div>
              )}
              <button
                onClick={signOutUser}
                className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-linen transition-colors"
                title="Sign Out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={signInWithGoogle}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-cta hover:bg-cta-hover text-cta-ink font-mono text-xs font-bold uppercase tracking-wider shadow-sm active:scale-95 transition-all"
          >
            <LogIn className="w-3.5 h-3.5 text-cta-accent" />
            <span>Sign In with Gmail</span>
          </button>
        )}
      </div>

      {/* 2. Personalized Trainee Banner (If Signed In) */}
      {user ? (
        <div className="p-4 rounded-3xl bg-surface border border-line shadow-sm mb-5">
          <h2 className="font-display text-xl font-bold uppercase tracking-tight text-ink">
            {user.displayName || 'PRAXIS Member'}
          </h2>
          {userPrivateAccount?.welcomeMessage && (
            <p className="text-xs text-ink-2 font-sans leading-relaxed pt-1">
              {userPrivateAccount.welcomeMessage}
            </p>
          )}
        </div>
      ) : (
        /* Sign-In Invitation Banner */
        <div className="p-5 rounded-3xl bg-surface border border-line shadow-sm mb-6 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-gold/15 border border-gold/40 flex items-center justify-center text-gold-text mx-auto">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-display text-lg uppercase font-bold text-ink">
              Sign In to Join Community
            </h3>
            <p className="text-xs text-ink-2 max-w-md mx-auto mt-1 leading-relaxed">
              Sign in with your Google account to share workouts, personal records, and encouragement with other lifters.
            </p>
          </div>
          <button
            onClick={signInWithGoogle}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-cta hover:bg-cta-hover text-cta-ink font-bold font-mono text-xs uppercase tracking-wider shadow-md active:scale-95 transition-all"
          >
            <LogIn className="w-4 h-4 text-cta-accent" />
            <span>Sign In with Google Account</span>
          </button>
        </div>
      )}

      {/* 3. Action Bar: Create Post & Category Filters */}
      <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1 p-1 bg-surface border border-ctrl rounded-xl overflow-x-auto no-scrollbar shadow-sm">
          {[
            { id: 'all', label: 'All' },
            { id: 'personal_record', label: 'PRs' },
            { id: 'workout_log', label: 'Workouts' },
            { id: 'discussion', label: 'Discussion' },
            { id: 'recovery_walk', label: 'Walks' },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setActiveFilter(f.id as any)}
              className={`px-3 py-1.5 text-xs font-mono font-medium rounded-lg whitespace-nowrap transition-all ${
                activeFilter === f.id
                  ? 'bg-cta text-cta-ink font-bold shadow-sm'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Share Workout / Post Button */}
        <button
          onClick={() => {
            if (!user) {
              signInWithGoogle();
            } else {
              setIsNewPostOpen(true);
            }
          }}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gold hover:bg-gold-hover text-gold-ink text-xs font-mono font-bold uppercase tracking-wider shadow-sm active:scale-95 transition-all ml-auto"
        >
          <Plus className="w-4 h-4" />
          <span>New Post</span>
        </button>
      </div>

      {/* 4. Posts Feed List */}
      <div className="space-y-4">
        {loadingPosts ? (
          <div className="p-8 text-center text-muted font-mono text-xs">
            Loading community posts...
          </div>
        ) : filteredPosts.length === 0 ? (
          <div className="p-8 text-center rounded-3xl bg-surface border border-line text-ink-2 space-y-4 my-2 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-gold/15 border border-gold/40 flex items-center justify-center text-gold-text mx-auto">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold uppercase text-ink">
                No Posts Yet
              </h3>
              <p className="text-xs text-muted font-sans max-w-sm mx-auto mt-1 leading-relaxed">
                Share a workout, personal record, or walk to start the conversation.
              </p>
            </div>
            <button
              onClick={() => {
                if (!user) {
                  signInWithGoogle();
                } else {
                  setIsNewPostOpen(true);
                }
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-cta hover:bg-cta-hover text-cta-ink font-bold font-mono text-xs uppercase tracking-wider shadow-sm active:scale-95 transition-all"
            >
              <Plus className="w-4 h-4 text-cta-accent" />
              <span>Create First Post</span>
            </button>
          </div>
        ) : (
          filteredPosts.map((post) => {
            const isCommentsOpen = activePostIdForComments === post.id;
            const comments = commentsMap[post.id] || [];
            const hasReacted = Boolean(userReactions[post.id]);

            return (
              <article
                key={post.id}
                className="bg-surface border border-line hover:border-gold/60 rounded-3xl p-5 shadow-sm transition-all space-y-3.5"
              >
                {/* Author Info & Post Category */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    {post.authorPhoto ? (
                      <img
                        src={post.authorPhoto}
                        alt={post.authorName}
                        className="w-8 h-8 rounded-full border border-ctrl object-cover"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-linen border border-ctrl flex items-center justify-center text-ink font-bold text-xs">
                        {post.authorName[0]?.toUpperCase() || 'T'}
                      </div>
                    )}
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-display font-bold text-sm uppercase text-ink">
                          {post.authorName}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-muted">
                        {new Date(post.createdAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    </div>
                  </div>

                  {/* Category Indicator */}
                  <span
                    className={`text-[9.5px] font-mono uppercase px-2.5 py-1 rounded-full font-bold tracking-wider ${
                      post.postType === 'personal_record'
                        ? 'bg-gold/15 text-gold-text border border-gold/40'
                        : post.postType === 'workout_log'
                        ? 'bg-danger-soft text-danger border border-danger-border'
                        : post.postType === 'recovery_walk'
                        ? 'bg-info-soft text-info border border-info-border'
                        : 'bg-linen text-ink-2 border border-ctrl'
                    }`}
                  >
                    {post.postType === 'personal_record'
                      ? 'Personal Record'
                      : post.postType === 'workout_log'
                      ? 'Workout'
                      : post.postType === 'recovery_walk'
                      ? 'Walk'
                      : 'Discussion'}
                  </span>
                </div>

                {/* Headline & Body */}
                <div>
                  <h4 className="font-display text-lg font-bold uppercase text-ink tracking-tight mb-1">
                    {post.title}
                  </h4>
                  <p className="text-xs text-ink-2 font-sans leading-relaxed whitespace-pre-line">
                    {post.content}
                  </p>
                </div>

                {/* Movement Stats Strip (if applicable) */}
                {post.exerciseName && (
                  <div className="flex items-center gap-2 p-2.5 rounded-xl bg-canvas border border-line text-xs font-mono">
                    <Dumbbell className="w-4 h-4 text-gold-text shrink-0" />
                    <span className="font-semibold text-ink">{post.exerciseName}</span>
                    {post.weightKg && (
                      <span className="text-gold-text ml-auto font-bold">
                        {kgToDisplayWeight(post.weightKg, profile.unit)}{' '}
                        {profile.unit} {post.reps ? `× ${post.reps} reps` : ''}
                      </span>
                    )}
                  </div>
                )}

                {/* Interactions Row: Fist-Bump & Comments Trigger */}
                <div className="flex items-center justify-between pt-2 border-t border-line text-xs font-mono">
                  <button
                    onClick={() => handleFistBump(post.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border transition-all active:scale-95 ${
                      hasReacted
                        ? 'bg-gold/20 text-gold-deep border-gold'
                        : 'bg-canvas text-ink-2 border-ctrl hover:border-gold hover:text-gold-text'
                    }`}
                  >
                    <ThumbsUp className={`w-3.5 h-3.5 ${hasReacted ? 'text-gold-text' : ''}`} />
                    <span>Respect ({post.fistBumpsCount || 0})</span>
                  </button>

                  <button
                    onClick={() =>
                      setActivePostIdForComments((current) =>
                        current === post.id ? null : post.id
                      )
                    }
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-canvas text-ink-2 border border-ctrl hover:border-gold hover:text-ink transition-all"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Replies ({post.commentsCount || 0})</span>
                  </button>
                </div>

                {/* 5. Expanded Comments Thread */}
                {isCommentsOpen && (
                  <div className="pt-3 border-t border-line space-y-3 animate-in fade-in duration-150">
                    <div className="space-y-2">
                      {comments.length === 0 ? (
                        <p className="text-[11px] text-muted font-mono italic">
                          No replies yet. Share encouragement or technique feedback below.
                        </p>
                      ) : (
                        comments.map((c) => (
                          <div
                            key={c.id}
                            className="p-3 rounded-2xl bg-canvas border border-line text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between text-[11px] font-mono">
                              <span className="font-bold text-gold-text">{c.authorName}</span>
                              <span className="text-muted">
                                {new Date(c.createdAt).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                            <p className="text-ink-2 font-sans">{c.content}</p>
                          </div>
                        ))
                      )}
                    </div>

                    {/* Moderation Alert for Comments */}
                    {commentModerationError[post.id] && (
                      <div className="p-2.5 rounded-xl bg-danger-soft border border-danger-border text-danger text-[11px] font-mono leading-normal">
                        {commentModerationError[post.id]}
                      </div>
                    )}

                    {/* Add Comment Input */}
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        maxLength={600}
                        value={commentTextMap[post.id] || ''}
                        onChange={(e) =>
                          setCommentTextMap((prev) => ({ ...prev, [post.id]: e.target.value }))
                        }
                        placeholder={user ? "Write encouragement or analysis..." : "Sign in to reply..."}
                        disabled={!user || submittingComment}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            handleAddComment(post.id);
                          }
                        }}
                        className="flex-1 px-3.5 py-2 rounded-xl bg-canvas border border-ctrl text-xs text-ink placeholder-faint focus:outline-none focus:border-gold"
                      />
                      <button
                        onClick={() => handleAddComment(post.id)}
                        disabled={!user || !(commentTextMap[post.id] || '').trim() || submittingComment}
                        className="p-2 rounded-xl bg-cta hover:bg-cta-hover disabled:opacity-40 text-cta-accent transition-all"
                        aria-label="Send reply"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>

      {/* MODAL: Post to Arena */}
      {isNewPostOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim backdrop-blur-md animate-in fade-in"
          onClick={() => setIsNewPostOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-surface border border-line rounded-3xl p-6 shadow-2xl relative text-ink space-y-4 max-h-[90vh] overflow-y-auto no-scrollbar"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <h3 className="font-display text-xl font-bold uppercase tracking-wider text-ink">
                New Post
              </h3>
              <button
                type="button"
                aria-label="Close new post modal"
                onClick={() => setIsNewPostOpen(false)}
                className="p-1.5 rounded-lg text-muted hover:text-ink"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePost} className="space-y-4">
              {/* Category Picker */}
              <div>
                <label className="text-[11px] font-mono uppercase text-muted block mb-1.5">
                  Post Category
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'workout_log', label: 'Workout Log' },
                    { id: 'personal_record', label: 'Personal Record (PR)' },
                    { id: 'discussion', label: 'Discussion' },
                    { id: 'recovery_walk', label: 'Walk' },
                  ].map((cat) => (
                    <button
                      type="button"
                      key={cat.id}
                      onClick={() => setPostType(cat.id as any)}
                      className={`p-2.5 rounded-xl border text-xs font-mono text-left transition-all ${
                        postType === cat.id
                          ? 'bg-gold/20 text-gold-deep border-gold font-bold'
                          : 'bg-canvas text-ink-2 border-ctrl'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Title */}
              <div>
                <label className="text-[11px] font-mono uppercase text-muted block mb-1">
                  Headline
                </label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={postTitle}
                  onChange={(e) => setPostTitle(e.target.value)}
                  placeholder={`e.g. Incline Bench Press: 95${profile.unit} × 8 reps`}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-canvas border border-ctrl text-xs text-ink placeholder-faint focus:outline-none focus:border-gold"
                />
              </div>

              {/* Optional Movement Stats */}
              {(postType === 'workout_log' || postType === 'personal_record') && (
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-1">
                    <label className="text-[10px] font-mono uppercase text-muted block mb-1">
                      Exercise
                    </label>
                    <input
                      type="text"
                      value={postExercise}
                      onChange={(e) => setPostExercise(e.target.value)}
                      placeholder="Barbell Squat"
                      className="w-full px-3 py-2 rounded-xl bg-canvas border border-ctrl text-xs text-ink placeholder-faint"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-mono uppercase text-muted block mb-1">
                      Weight ({profile.unit})
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={postWeight}
                      onChange={(e) => setPostWeight(e.target.value)}
                      placeholder={profile.unit === 'lbs' ? '225' : '100'}
                      className="w-full px-3 py-2 rounded-xl bg-canvas border border-ctrl text-xs text-ink placeholder-faint"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-mono uppercase text-muted block mb-1">
                      Reps
                    </label>
                    <input
                      type="number"
                      value={postReps}
                      onChange={(e) => setPostReps(e.target.value)}
                      placeholder="7"
                      className="w-full px-3 py-2 rounded-xl bg-canvas border border-ctrl text-xs text-ink placeholder-faint"
                    />
                  </div>
                </div>
              )}

              {/* Content */}
              <div>
                <label className="text-[11px] font-mono uppercase text-muted block mb-1">
                  Notes
                </label>
                <textarea
                  required
                  rows={4}
                  maxLength={1500}
                  value={postContent}
                  onChange={(e) => setPostContent(e.target.value)}
                  placeholder="Share how the session went, sets/reps, or a question for the group..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-canvas border border-ctrl text-xs text-ink placeholder-faint focus:outline-none focus:border-gold resize-none"
                />
              </div>

              {/* Wholesome Moderation Error Alert */}
              {postModerationError && (
                <div className="p-3 rounded-2xl bg-danger-soft border border-danger-border text-danger text-xs font-mono leading-normal">
                  {postModerationError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsNewPostOpen(false)}
                  className="px-4 py-2 rounded-xl bg-linen text-ink-2 text-xs font-mono"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingPost}
                  className="px-5 py-2 rounded-xl bg-cta hover:bg-cta-hover text-cta-ink font-bold font-mono text-xs uppercase tracking-wider"
                >
                  {submittingPost ? 'Publishing...' : 'Publish Post'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Trainee Directory / Roster */}
      {isRosterOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim backdrop-blur-md animate-in fade-in"
          onClick={() => setIsRosterOpen(false)}
        >
          <div
            className="w-full max-w-md bg-surface border border-line rounded-3xl p-6 shadow-2xl relative text-ink space-y-4 max-h-[85vh] overflow-y-auto no-scrollbar"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-gold-text" />
                <h3 className="font-display text-xl font-bold uppercase tracking-wider text-ink">
                  Trainee Roster
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close trainee roster"
                onClick={() => setIsRosterOpen(false)}
                className="p-1.5 rounded-lg text-muted hover:text-ink"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-muted font-sans">
              Signed-in PRAXIS community members.
            </p>

            <div className="space-y-2.5">
              {loadingRoster ? (
                <div className="py-6 text-center text-xs font-mono text-muted">
                  Retrieving trainee profiles...
                </div>
              ) : rosterError ? (
                <div className="py-6 text-center text-xs font-mono text-danger">
                  {rosterError}
                </div>
              ) : rosterUsers.length === 0 ? (
                <div className="py-6 text-center text-xs font-mono text-muted">
                  You are the pioneering trainee on this database instance!
                </div>
              ) : (
                rosterUsers.map((u) => (
                  <div
                    key={u.userId}
                    className="p-3 rounded-2xl bg-canvas border border-line flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      {u.photoURL ? (
                        <img
                          src={u.photoURL}
                          alt={u.displayName}
                          className="w-9 h-9 rounded-full object-cover border border-ctrl"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-linen border border-ctrl flex items-center justify-center text-gold-text font-bold text-sm">
                          {u.displayName[0]?.toUpperCase() || 'T'}
                        </div>
                      )}
                      <div>
                        <strong className="text-xs text-ink font-display uppercase tracking-wide block">
                          {u.displayName}
                        </strong>
                        <span className="text-[10px] font-mono text-muted block">
                          {u.primarySplit || 'Mentzer Ideal Routine'}
                        </span>
                      </div>
                    </div>

                    <div className="text-right font-mono">
                      <span className="text-[9px] uppercase text-muted block">Workouts</span>
                      <strong className="text-xs text-gold-text">{u.totalWorkouts || 0}</strong>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
