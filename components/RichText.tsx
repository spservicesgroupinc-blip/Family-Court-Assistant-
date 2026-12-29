import React from 'react';
import { parseInlineBold } from '../utils/legalFormatting';

/** AI replies keep their line breaks; stray bold markers render as bold. */
export default function RichText({ text }: { text: string }) {
  return (
    <>
      {parseInlineBold(text).map((part, i) =>
        part.bold ? (
          <strong key={i} className="font-semibold">
            {part.text}
          </strong>
        ) : (
          <React.Fragment key={i}>{part.text}</React.Fragment>
        ),
      )}
    </>
  );
}
