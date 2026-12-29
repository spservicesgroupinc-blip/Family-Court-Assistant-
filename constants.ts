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

export const MEDIATION_STARTERS: { label: string; prompt: string }[] = [
  {
    label: 'Draft a BIFF schedule message',
    prompt:
      'Help me write a brief, neutral BIFF message to confirm our upcoming holiday exchange times without escalating tension.',
  },
  {
    label: 'Propose make-up parenting time',
    prompt:
      'Two scheduled weekend exchanges were missed last month. Help me draft a fair, child-focused make-up parenting time proposal.',
  },
  {
    label: 'Structure a summer calendar',
    prompt:
      'Walk me through dividing extended summer parenting time under the Indiana Parenting Time Guidelines before the April 1 notice deadline.',
  },
];