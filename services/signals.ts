import type { Situation } from '../types';

const SITUATIONS: Situation[] = ['divorced', 'divorcing', 'unmarried', 'conflict'];

// The welcome AI may end a reply with [[situation:…]] or [[safety]]. Neither is ever shown to the user.
export function readSignals(raw: string) {
  const found = raw.match(/\[\[\s*situation\s*:\s*([a-z]+)\s*\]\]/i)?.[1].toLowerCase();
  return {
    text: raw
      .replace(/\[\[[^\]]*(\]\]?|$)/g, '')
      .replace(/\[$/, '')
      .trim(),
    situation: SITUATIONS.find((s) => s === found),
    safety: /\[\[\s*safety\s*\]\]/i.test(raw),
  };
}

// Deliberately broad: a false alarm only shows the help panel. This works even when the AI does not reply.
const DANGER =
  /\b(hits?|hitting|hurts?|chok(?:es?|ed|ing)|beats?|slap(?:s|ped)?|punch(?:es|ed)?|kicked|shoved|grabbed) (?:me|us|the kids?|my (?:kids?|son|daughter|child(?:ren)?))\b|\b(threaten(?:s|ed|ing)?|stalk(?:s|ed|ing)?|abus(?:e|es|ed|ive|ing)|violen(?:t|ce)|weapon|gun|kill(?:s|ed)?|suicid(?:e|al)|kidnap\w*)\b|\b(?:protective|protection|restraining|no[- ]contact) order|\b(?:afraid|scared|terrified) (?:of|for)\b|\btook my (?:phone|keys)\b|\bif i leave\b|(?:won['’]?t|doesn['’]?t|not) let me (?:leave|go)\b|\bnever see (?:the|my) (?:kids?|children|son|daughter)\b/i;
export const mentionsDanger = (text: string) => DANGER.test(text);
