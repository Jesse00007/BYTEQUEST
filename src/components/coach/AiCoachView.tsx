import React, { useState, useRef, useEffect } from 'react';
import { Send, Sparkles, Loader2, ArrowLeft, ChevronDown } from 'lucide-react';
import { useFitness } from '../../context/FitnessContext';

export const AiCoachView: React.FC = () => {
  const { messages, sendMessage, isAnalyzingCoach, coachInsights, setActiveTab } = useFitness();
  const [inputText, setInputText] = useState('');
  const [showPrompts, setShowPrompts] = useState(() => messages.length <= 1);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isAnalyzingCoach]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isAnalyzingCoach) return;
    const text = inputText;
    setInputText('');
    setShowPrompts(false);
    await sendMessage(text);
  };

  const handleTapInsight = async (prompt: string) => {
    if (isAnalyzingCoach) return;
    setShowPrompts(false);
    await sendMessage(prompt);
  };

  return (
    <div className="flex flex-col min-h-screen px-4 pt-4 pb-32 max-w-xl mx-auto w-full">
      {/* Header */}
      <header className="flex items-center justify-between pb-3.5 border-b border-line mb-3 gap-2">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-surface border border-ctrl text-ink-2 hover:text-ink shadow-sm shrink-0"
            aria-label="Back to Home"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="w-9 h-9 rounded-xl bg-gold/15 border border-gold/40 text-gold-text flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h1 className="font-display text-2xl uppercase tracking-wider font-bold text-ink">
              AI Coach
            </h1>
            <span className="text-xs font-sans text-muted block">
              Grounded in your logged sessions &amp; recovery schedule
            </span>
          </div>
        </div>
      </header>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto space-y-3.5 pr-1 no-scrollbar my-2">
        {messages.map((msg) => {
          const isUser = msg.sender === 'user';
          const isUnavailable =
            !isUser && msg.text.startsWith('AI Coach is temporarily unavailable');
          return (
            <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
              <span className="text-[10px] font-mono text-muted mb-1 px-1">
                {isUser ? 'You' : 'AI Coach'}
              </span>
              <div
                className={`max-w-[88%] p-4 rounded-2xl text-xs sm:text-sm leading-relaxed font-sans ${
                  isUser
                    ? 'bg-cta text-cta-ink font-medium rounded-tr-none shadow-sm'
                    : isUnavailable
                    ? 'bg-danger-soft text-danger border border-danger-border rounded-tl-none whitespace-pre-line shadow-sm'
                    : 'bg-surface text-ink border border-line rounded-tl-none whitespace-pre-line shadow-sm'
                }`}
              >
                {msg.text}
              </div>
            </div>
          );
        })}

        {isAnalyzingCoach && (
          <div className="flex items-center gap-2 p-3.5 rounded-2xl bg-surface border border-line text-gold-text text-xs font-mono max-w-[85%] animate-pulse">
            <Loader2 className="w-4 h-4 animate-spin text-gold" />
            <span>Reviewing your training context...</span>
          </div>
        )}
        <div ref={chatBottomRef} />
      </div>

      {/* Collapsible Quick Prompts + Composer */}
      <div className="pt-2 space-y-2.5">
        <div>
          <button
            type="button"
            onClick={() => setShowPrompts((v) => !v)}
            className="text-[11px] font-mono uppercase tracking-wider text-muted hover:text-ink inline-flex items-center gap-1 px-0.5"
          >
            <span>Suggested questions</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${showPrompts ? 'rotate-180' : ''}`}
            />
          </button>

          {showPrompts && (
            <div className="flex items-stretch gap-2 overflow-x-auto pb-1 pt-1.5 no-scrollbar">
              {coachInsights.map((insight) => (
                <button
                  key={insight.id}
                  type="button"
                  onClick={() => handleTapInsight(insight.prompt)}
                  disabled={isAnalyzingCoach}
                  className="p-3 rounded-2xl bg-surface border border-line hover:border-gold active:scale-[0.98] transition-all text-left flex flex-col justify-between shrink-0 w-56 group shadow-sm disabled:opacity-40"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-linen text-gold-text font-bold border border-ctrl">
                      {insight.badge}
                    </span>
                    <span className="text-[11px] font-mono text-muted group-hover:text-gold-text transition-colors">
                      Ask →
                    </span>
                  </div>
                  <h4 className="font-display text-sm uppercase font-bold text-ink group-hover:text-gold-text transition-colors line-clamp-1">
                    {insight.title}
                  </h4>
                </button>
              ))}
            </div>
          )}
        </div>

        <form onSubmit={handleSend} className="relative flex items-center">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Ask about progression, form, cadence, or recovery..."
            disabled={isAnalyzingCoach}
            className="w-full min-h-[48px] bg-surface border border-ctrl rounded-2xl pl-4 pr-14 py-3 text-sm text-ink placeholder:text-muted focus:outline-none focus:border-gold transition-all font-sans shadow-sm"
          />
          <button
            type="submit"
            disabled={!inputText.trim() || isAnalyzingCoach}
            className="absolute right-2 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-cta text-cta-accent font-bold disabled:opacity-30 disabled:pointer-events-none hover:bg-cta-hover active:scale-95 transition-all shadow-sm"
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
