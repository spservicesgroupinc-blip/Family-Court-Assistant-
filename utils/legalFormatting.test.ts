import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildIndianaCaption,
  getProfileCompleteness,
  countWords,
  filterCaseFiles,
  parseLegalMarkdown,
  parseInlineBold,
  validateMotionDraftInput,
} from './legalFormatting';
import { UserProfile } from '../types';

test('buildIndianaCaption orders Petitioner and Respondent based on role', () => {
  const petitionerProfile: UserProfile = {
    fullName: 'Sarah Miller',
    opponentName: 'David Miller',
    causeNumber: '49D01-2501-DC-004182',
    children: 'A.M. (2018), L.M. (2020)',
    county: 'Marion',
    role: 'Petitioner',
  };

  const caption = buildIndianaCaption(petitionerProfile);
  assert.equal(caption.countyLine, 'COUNTY OF MARION');
  assert.equal(caption.courtLine, 'IN THE MARION CIRCUIT / SUPERIOR COURT');
  assert.equal(caption.petitionerLine, 'Sarah Miller, Petitioner,');
  assert.equal(caption.respondentLine, 'David Miller, Respondent.');
  assert.equal(caption.causeNumberLine, 'CAUSE NO. 49D01-2501-DC-004182');
  assert.equal(caption.childrenLine, 'Minor Child(ren): A.M. (2018), L.M. (2020)');

  const respondentCaption = buildIndianaCaption({
    ...petitionerProfile,
    role: 'Respondent',
  });
  assert.equal(respondentCaption.petitionerLine, 'David Miller, Petitioner,');
  assert.equal(respondentCaption.respondentLine, 'Sarah Miller, Respondent.');
});

test('getProfileCompleteness detects missing fields accurately', () => {
  const partial = getProfileCompleteness({
    fullName: 'Sarah Miller',
    opponentName: '',
    causeNumber: '49D01-2501-DC-004182',
    children: '',
    county: '',
    role: 'Petitioner',
  });

  assert.equal(partial.filledCount, 2);
  assert.equal(partial.percentage, 50);
  assert.equal(partial.isComplete, false);
  assert.deepEqual(partial.missingFields, ['Opposing Party', 'County']);
});

test('filterCaseFiles filters by query and normalized category', () => {
  const files = [
    { id: 'a', name: 'A', content: '', type: 'Research' as const, dateAdded: 1 },
    { id: 'b', name: 'B', content: 'thanksgiving', type: 'Text File' as const, dateAdded: 2 },
  ];
  const allResearch = filterCaseFiles(files, '', 'Research');
  assert.equal(allResearch.length, 1);
  assert.equal(allResearch[0].id, 'a');

  const queryMatch = filterCaseFiles(files, 'thanksgiving', 'All');
  assert.equal(queryMatch.length, 1);
  assert.equal(queryMatch[0].id, 'b');

  const noMatch = filterCaseFiles(files, 'nonexistent-statute', 'All');
  assert.equal(noMatch.length, 0);
});

test('parseLegalMarkdown parses headings, lists, and paragraphs safely', () => {
  const blocks = parseLegalMarkdown(`# AI Research Agent Report

## Issue
Whether relocation requires **30 days** written notice under IC 31-17-2.2.

- Factor one
- Factor two`);

  assert.equal(blocks.length, 4);
  assert.deepEqual(blocks[0], { type: 'h1', text: 'AI Research Agent Report' });
  assert.deepEqual(blocks[1], { type: 'h2', text: 'Issue' });
  assert.equal(blocks[2].type, 'p');
  assert.deepEqual(blocks[3], { type: 'ul', items: ['Factor one', 'Factor two'] });

  const boldSegments = parseInlineBold('Notice is **30 days** prior.');
  assert.deepEqual(boldSegments, [
    { text: 'Notice is ', bold: false },
    { text: '30 days', bold: true },
    { text: ' prior.', bold: false },
  ]);
});

test('validateMotionDraftInput rejects empty or overly brief drafts', () => {
  const invalid = validateMotionDraftInput('', 'short');
  assert.equal(invalid.isValid, false);
  assert.ok(invalid.topicError);
  assert.ok(invalid.instructionsError);

  const valid = validateMotionDraftInput(
    'Verified Motion to Modify Parenting Time',
    'Respondent has relocated 40 miles away without filing notice under IC 31-17-2.2.'
  );
  assert.equal(valid.isValid, true);
  assert.equal(valid.topicError, null);
  assert.equal(valid.instructionsError, null);
});

test('countWords returns accurate word counts', () => {
  assert.equal(countWords(''), 0);
  assert.equal(countWords('   '), 0);
  assert.equal(countWords('State of Indiana\nCounty of Marion'), 6);
});
