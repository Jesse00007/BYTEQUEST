/**
 * Content Moderation Engine for PRAXIS FITNESS Trainee Collective
 * Ensures all posts, titles, and comments adhere to wholesome, respectful,
 * and encouraging athletic sportsmanship standards.
 */

// Banned patterns for profanity, toxicity, insults, and non-wholesome language
const PROFANITY_PATTERNS = [
  /\b(fuck|shit|bitch|asshole|bastard|cunt|dick|pussy|cock|slut|whore)\b/i,
  /\b(nigger|nigga|faggot|retard|idiot|stupid|moron|dumbass|loser|trash)\b/i,
  /\b(kill\s*yourself|kys|die|hate\s*you|scam|crypto|telegram|whatsapp\s*\+)\b/i,
  /\b(porn|nsfw|sex|nude|onlyfans|viagra|cialis)\b/i,
];

// Inappropriate or aggressive slang
const TOXIC_PATTERNS = [
  /\b(suck\s*my|go\s*to\s*hell|eat\s*shit|get\s*cancer)\b/i,
  /\b(worthless|pathetic|hopeless|garbage)\b/i,
];

export interface ModerationResult {
  isWholesome: boolean;
  reason?: string;
  flaggedPhrase?: string;
}

/**
 * Validates whether user-generated text is wholesome, respectful, and safe for the community
 */
export function validateWholesomeContent(text: string): ModerationResult {
  if (!text || typeof text !== 'string') {
    return { isWholesome: false, reason: 'Content cannot be empty.' };
  }

  const trimmed = text.trim();
  if (trimmed.length < 2) {
    return { isWholesome: false, reason: 'Content is too short.' };
  }

  // Check against profanity patterns
  for (const pattern of PROFANITY_PATTERNS) {
    const match = trimmed.match(pattern);
    if (match) {
      return {
        isWholesome: false,
        reason:
          'Please keep all Trainee Collective discussions wholesome, respectful, and free of profanity.',
        flaggedPhrase: match[0],
      };
    }
  }

  // Check against toxic expressions
  for (const pattern of TOXIC_PATTERNS) {
    const match = trimmed.match(pattern);
    if (match) {
      return {
        isWholesome: false,
        reason:
          'The Collective values encouraging, constructive feedback. Please rephrase in the spirit of Iron Brotherhood.',
        flaggedPhrase: match[0],
      };
    }
  }

  // Check for repetitive character spam (e.g., "aaaaaaaaaaaaaaa" or "!!!!!!!!!!!!!!!")
  if (/(.)\1{12,}/.test(trimmed)) {
    return {
      isWholesome: false,
      reason: 'Please avoid repetitive text spam.',
    };
  }

  return { isWholesome: true };
}
