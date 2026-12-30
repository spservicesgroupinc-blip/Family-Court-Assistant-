import React from 'react';

/** Also quoted by the AI in services/openRouterService.ts. Change both together. */
const SERVICES = [
  {
    name: 'Talk it through with the AI',
    price: 'Free',
    detail: 'It asks the questions, helps you write calmer messages and works through one decision at a time.',
  },
  {
    name: 'Divorce documents',
    price: '$895 to $1,600',
    detail:
      'What you two agree on about the kids, the money and the home, written up for the court. The price goes up when things are more complex.',
  },
  {
    name: 'After-divorce documents',
    price: '$250 to $1,598',
    detail: 'Put a new schedule, support change or other update in writing when life changes.',
  },
];

/** What we offer and what it costs. Takes its colors from the page around it. */
export default function Pricing() {
  return (
    <>
      <h2 className="font-serif">What we do and what it costs.</h2>
      <dl className="price-list">
        {SERVICES.map(({ name, price, detail }) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd className="price">{price}</dd>
            <dd className="price-detail">{detail}</dd>
          </div>
        ))}
      </dl>
      <p className="price-note">
        Document packages are coming soon. Court filing fees are extra. We’re not a law firm, and a judge has to
        approve your agreement.
      </p>
    </>
  );
}
