import type { Situation } from './types';

export interface MotionPreset {
  label: string;
  topic: string;
  promptHint: string;
}

export const INDIANA_MOTION_PRESETS: MotionPreset[] = [
  {
    label: 'Modify Parenting Time',
    topic: 'Verified Motion to Modify Parenting Time',
    promptHint:
      'State the date of the current order, the material changes affecting the child, and the specific Indiana Parenting Time Guidelines schedule you are requesting.',
  },
  {
    label: 'Objection to Relocation',
    topic: 'Verified Objection to Notice of Intent to Relocate',
    promptHint:
      'Include the date notice was received under IC 31-17-2.2, distance of the proposed move, and impact on school stability and regular parenting time.',
  },
  {
    label: 'Rule to Show Cause',
    topic: 'Verified Petition for Rule to Show Cause',
    promptHint:
      'Cite the exact court order date, specific provisions willfully violated, dates of each missed exchange or violation, and requested make-up parenting time.',
  },
  {
    label: 'Modify Child Support',
    topic: 'Verified Petition to Modify Child Support',
    promptHint:
      'Detail the substantial and continuing change in financial circumstances or the 20% guideline deviation under IC 31-16-8-1.',
  },
];

export const RESEARCH_SUGGESTIONS: string[] = [
  'IC 31-17-2.2 relocation notice deadlines and burden of proof amendments',
  'IC 31-17-2-8 best interests of the child custody modification standard',
  'Indiana Parenting Time Guidelines right of first refusal enforcement',
  'IC 31-16-8-1 substantial change threshold for child support modification',
];

export const MEDIATION_STARTERS = [
  { label: 'A difficult text', prompt: 'Help me pause and decide whether to reply to this message: ' },
  {
    label: 'A change of plans',
    prompt: 'Help me find two options that protect our child’s routine. The scheduling issue is ',
  },
  { label: 'A shared expense', prompt: 'Help me raise this expense without blaming the other parent: ' },
];

export const SITUATIONS: {
  id: Situation;
  label: string;
  detail: string;
  caseName: string;
  starter: string;
}[] = [
  {
    id: 'divorced',
    label: 'Already divorced',
    detail: 'Something in the arrangement isn’t working.',
    caseName: 'Updated family plan',
    starter: 'We’re already divorced, and what isn’t working is ',
  },
  {
    id: 'divorcing',
    label: 'Need a divorce',
    detail: 'We have everything left to settle.',
    caseName: 'Divorce plan',
    starter: 'I need a divorce, and what worries me most is ',
  },
  {
    id: 'unmarried',
    label: 'Never married',
    detail: 'We share a child and need a plan.',
    caseName: 'Parenting plan',
    starter: 'We were never married but share a child. We need to work out ',
  },
  {
    id: 'conflict',
    label: 'Stuck in a conflict',
    detail: 'I want this fight settled.',
    caseName: 'Conflict resolution',
    starter: 'We keep fighting about ',
  },
];
