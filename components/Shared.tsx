import React, { useState, useEffect, useRef } from 'react';
import { Safety } from './FamilyStart';
import type { Room, ViewMode } from '../types';
import { openRouterService } from '../services/openRouterService';
import { useRequest, failure } from './AIControls';

type Go = (view: ViewMode) => void;
type Data = Record<string, unknown>;
type Call = (action: string, data?: Data) => Promise<any>;
let session = '',
  account = '';
async function api(action: string, data: Data = {}) {
  const response = await fetch('/api/resolution', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Session': session },
    body: JSON.stringify({ ...data, action }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result)
    throw new Error(result?.error || 'Shared conversations are unavailable right now. Try again shortly.');
  return result;
}

/** One account works for the landing page and shared conversations. */
export async function authenticate(action: 'register' | 'login', name: string, password: string) {
  const result = await api(action, { name, password });
  session = result.session;
  account = result.name;
}

export function Composer({
  room,
  act,
  go,
  initial = '',
  onChange,
}: {
  initial?: string;
  onChange?: (s: string) => void;
  room?: Room;
  act?: Call;
  go: Go;
}) {
  const [draft, setText] = useState(initial);
  const setDraft = (value: string) => {
    setText(value);
    onChange?.(value);
  };
  const [preview, setPreview] = useState('');
  const [suggestion, setSuggestion] = useState('');
  const [notice, setNotice] = useState('');
  const request = useRequest();
  const other = room?.owner === account ? room.guest : room?.owner;
  async function tone() {
    setNotice('');
    setSuggestion('');
    try {
      const r = await openRouterService.tone(draft, request.start());
      setSuggestion(r.text);
    } catch (e) {
      setNotice(failure(e));
    } finally {
      request.finish();
    }
  }
  return (
    <section className="panel">
      <h2>{room ? 'Write a message' : 'Prepare a calm reply'}</h2>
      <p>
        What does your child need? Stick to one request and a time that works. A tone check sends only your
        draft to OpenRouter and its providers.
      </p>
      <textarea
        aria-label="Private draft"
        placeholder="Write your own draft…"
        disabled={!!request.progress}
        rows={4}
        value={draft}
        maxLength={room ? 3000 : undefined}
        onChange={(e) => {
          setDraft(e.target.value);
          setPreview('');
          setSuggestion('');
          setNotice('');
        }}
      />
      <div className="actions">
        <button disabled={!draft.trim() || !!request.progress} onClick={() => setPreview(draft.trim())}>
          {room ? 'Preview message' : 'Review reply'}
        </button>
        <button disabled={!draft.trim() || !!request.progress} onClick={tone}>
          Check tone privately
        </button>
      </div>
      {request.controls}
      {suggestion && (
        <div className="preview">
          <strong>Private AI suggestion</strong>
          <p>{suggestion}</p>
          <button
            disabled={suggestion.length > 3000}
            onClick={() => {
              setDraft(suggestion);
              setPreview('');
              setSuggestion('');
            }}
          >
            Use and edit
          </button>{' '}
          <button onClick={() => setSuggestion('')}>Discard</button>
        </div>
      )}
      {preview && (
        <div className="preview">
          <strong>{room ? 'Only this text goes to @' + other : 'Private reply · nothing sent'}</strong>
          <p>{preview}</p>
          {room ? (
            <button
              onClick={async () => {
                if (await act!('message', { text: preview })) {
                  setDraft('');
                  setSuggestion('');
                  setPreview('');
                }
              }}
            >
              Send to @{other}
            </button>
          ) : (
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(preview);
                  setNotice('Copied. Share only if safe and permitted.');
                } catch {
                  setNotice('Select the text to copy it.');
                }
              }}
            >
              Copy reply
            </button>
          )}
        </div>
      )}
      {notice && <p role="status">{notice}</p>}
      {!room && <Safety go={go} />}
    </section>
  );
}

function Issue({ room: r, act, go }: { room: Room; act: Call; go: Go }) {
  const [term, setTerm] = useState('');
  const [proposal, setProposal] = useState('');
  const [preview, setPreview] = useState<{ action: string; text: string; revision: number } | null>(null);
  const [waiting, setWaiting] = useState(false);
  const other = r.owner === account ? r.guest : r.owner;
  const mine = r.consents.includes(account);
  function review(action: string, text: string) {
    setPreview({ action, text: text.trim(), revision: r.revision });
  }
  return (
    <>
      <div className="panel">
        <h2>{r.title}</h2>
        <p>
          With @{other} · {r.state}
        </p>
        {r.state === 'pending' && <button onClick={() => act('revoke')}>Revoke invitation</button>}
        {r.state === 'active' && <button onClick={() => act('close')}>Stop contact on this issue</button>}
        {r.state === 'closed' && (
          <p>No new messages or AI comparisons. Previously shared records remain visible.</p>
        )}
        {r.messages.map((m, i) => (
          <div className="preview" key={i}>
            <strong>@{m.by}</strong> · {new Date(m.at).toLocaleString()}
            <p>{m.text}</p>
          </div>
        ))}
      </div>
      {r.agreements.map((a) => (
        <div className="panel" key={a.version}>
          <h2>Both approved · version {a.version}</h2>
          <p>{a.text}</p>
          <small>
            {new Date(a.at).toLocaleString()} · Personal record only. Existing court orders still apply.
          </small>
        </div>
      ))}
      {r.state === 'active' && (
        <>
          <Composer room={r} act={act} go={go} />
          <section className="panel">
            <h2>Compare options with AI</h2>
            <p>
              Both parents must opt in for this issue. Only terms released below go to OpenRouter Free Auto
              and its providers. Messages and private drafts stay out. Either parent can withdraw. This
              stops new comparisons and clears terms and suggestions here. It cannot recall what someone
              saw.
            </p>
            <p>{r.consents.length} of 2 opted in</p>
            <button onClick={() => act(mine ? 'withdraw' : 'consent')}>
              {mine ? 'Withdraw AI consent' : 'Opt in for this issue'}
            </button>
            {r.consents.length === 2 && (
              <>
                {r.terms.map((t) => (
                  <div key={t.by} className="preview">
                    <strong>@{t.by}</strong>
                    <p>{t.text}</p>
                  </div>
                ))}
                <textarea
                  aria-label="Terms for comparison"
                  placeholder="What would work for your child?"
                  maxLength={3000}
                  value={term}
                  onChange={(e) => {
                    setTerm(e.target.value);
                    setPreview(null);
                  }}
                />
                <div className="actions">
                  <button disabled={!term.trim()} onClick={() => review('terms', term)}>
                    Preview terms
                  </button>
                  <button
                    disabled={waiting || r.terms.length !== 2}
                    onClick={async () => {
                      setWaiting(true);
                      try {
                        await act('suggest');
                      } finally {
                        setWaiting(false);
                      }
                    }}
                  >
                    {waiting ? 'Comparing…' : 'Compare both options'}
                  </button>
                </div>
                {r.suggestion && (
                  <div className="preview">
                    <strong>AI suggestion · open for discussion</strong>
                    <p>{r.suggestion}</p>
                    <button
                      onClick={() => {
                        setProposal(r.suggestion);
                        setPreview(null);
                      }}
                    >
                      Edit as proposal
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
          <section className="panel">
            <h2>Make a proposal</h2>
            <p>
              Only the exact version you both approve becomes a shared record. Changes start a new version
              with no approvals. This does not change a court order.
            </p>
            {r.draft && r.approvals.length < 2 && (
              <div className="preview">
                <strong>
                  Version {r.version} · {r.approvals.length} of 2 approved
                </strong>
                <p>{r.draft}</p>
                <div className="actions">
                  <button
                    disabled={r.approvals.includes(account)}
                    onClick={() => act('approve', { version: r.version })}
                  >
                    {r.approvals.includes(account) ? 'You approved' : 'Approve version ' + r.version}
                  </button>
                  <button
                    onClick={() => {
                      setProposal(r.draft);
                      setPreview(null);
                    }}
                  >
                    Suggest a change
                  </button>
                </div>
              </div>
            )}
            <textarea
              aria-label="New proposal"
              placeholder="Who will do what, and when?"
              value={proposal}
              maxLength={3000}
              onChange={(e) => {
                setProposal(e.target.value);
                setPreview(null);
              }}
            />
            <button
              disabled={!proposal.trim() || proposal.length > 3000}
              onClick={() => review('propose', proposal)}
            >
              Preview proposal
            </button>
          </section>
          {preview && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Review before sharing"
              className="fixed inset-0 z-50 bg-black/50 grid place-items-center p-5"
            >
              <div className="panel max-w-lg max-h-[80vh] overflow-auto">
                <h2>
                  Share with @{other}
                  {preview.action === 'terms' ? ' and joint AI' : ''}
                </h2>
                <p>{preview.text}</p>
                {preview.revision !== r.revision && <p>Conversation updated. Review again.</p>}
                <div className="actions">
                  <button onClick={() => setPreview(null)}>Back to editing</button>
                  <button
                    disabled={preview.revision !== r.revision}
                    onClick={async () => {
                      if (await act(preview.action, { text: preview.text })) {
                        if (preview.action === 'terms') setTerm('');
                        else setProposal('');
                        setPreview(null);
                      }
                    }}
                  >
                    Confirm and share
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </>
  );
}

export default function Shared({ go }: { go: Go }) {
  const [user, setUser] = useState(account);
  const [safe, setSafe] = useState<boolean | null>(null);
  const [error, setError] = useState('');
  const [rooms, setRooms] = useState<Room[]>([]);
  const [id, select] = useState('');
  const [invite, setInvite] = useState('');
  const [inspect, setInspect] = useState<{ owner: string; title: string; code: string } | null>(null);
  const [target, setTarget] = useState('');
  const [title, setTitle] = useState('');
  const [register, setRegister] = useState(false);
  const sequence = useRef(0);
  const busy = useRef(false);
  const current = rooms.find((r) => r.id === id);
  async function refresh() {
    const n = ++sequence.current;
    try {
      const data = await api('list');
      if (n === sequence.current) setRooms(data.rooms);
    } catch (e) {
      if (n === sequence.current) {
        setError(failure(e));
        setRooms([]);
        if (failure(e) === 'Sign in again.') setUser('');
      }
    }
  }
  useEffect(() => {
    if (!user || !safe) return;
    refresh();
    const timer = setInterval(refresh, 5000);
    return () => {
      clearInterval(timer);
      sequence.current++;
    };
  }, [user, safe]);
  const act: Call = async (action, data = {}) => {
    if (busy.current && !['withdraw', 'close', 'logout'].includes(action)) return;
    busy.current = true;
    setError('');
    try {
      const result = await api(action, { id, revision: current?.revision, ...data });
      if (result.session) {
        session = result.session;
        account = result.name;
        setUser(account);
      } else if (action === 'logout') {
        session = account = '';
        setUser('');
        setRooms([]);
        setInvite('');
        setInspect(null);
        select('');
        setSafe(null);
      } else if (action === 'invite') {
        setInvite(result.code);
        select(result.room.id);
        setTarget('');
        setTitle('');
      } else if (action === 'inspect') setInspect({ ...result, code: data.code });
      else if (action === 'accept' || action === 'decline') setInspect(null);
      if (action !== 'logout') await refresh();
      return result;
    } catch (e) {
      setError(failure(e));
      if (user) await refresh();
    } finally {
      busy.current = false;
    }
  };
  return (
    <div className="h-full overflow-auto">
      <div className="family mx-auto max-w-3xl px-5 py-7 pb-28">
        <h1 className="font-serif text-3xl text-legal-900 font-semibold mb-4">Work together</h1>
        {error && (
          <p className="sticky top-0 bg-red-50 text-red-900 p-3 z-[55]" role="alert">
            {error}
          </p>
        )}
        {safe === null && (
          <div className="panel">
            <h2>Is contact safe and permitted?</h2>
            <p>
              Consider your safety, your children and any court restrictions. Your answer stays on this
              screen. No invitation or notification goes out.
            </p>
            <div className="actions">
              <button onClick={() => setSafe(false)}>No or unsure</button>
              <button onClick={() => setSafe(true)}>Yes, continue</button>
            </div>
          </div>
        )}
        {safe === false && (
          <section className="panel">
            <h2>Stay private</h2>
            <p>
              No contact will be made here. Use a device only you can access. If you are in immediate danger
              in the US, call 911.
            </p>
            <button onClick={() => go('assistant')}>Private coaching</button>{' '}
            <a href="https://www.in.gov/courts/selfservice/protection-orders" className="underline">
              Get help from an advocate
            </a>
          </section>
        )}
        {safe && !user && (
          <form
            className="panel"
            onSubmit={(e) => {
              e.preventDefault();
              act(register ? 'register' : 'login', Object.fromEntries(new FormData(e.currentTarget)));
            }}
          >
            <h2>{register ? 'Create your own account' : 'Sign in to shared conversations'}</h2>
            <p>
              Use separate browser profiles or devices. Private case files and coaching are stored in this
              browser outside of shared accounts. Shared messages and proposals are stored on the app’s server. No email or
              password recovery.
            </p>
            <label>
              Username
              <input name="name" required autoComplete="username" minLength={3} maxLength={32} />
            </label>
            <label>
              Password · at least 12 characters
              <input
                name="password"
                type="password"
                required
                minLength={12}
                maxLength={128}
                autoComplete={register ? 'new-password' : 'current-password'}
              />
            </label>
            <div className="actions">
              <button>{register ? 'Create account' : 'Sign in'}</button>
              <button
                type="button"
                onClick={() => {
                  setRegister(!register);
                  setError('');
                }}
              >
                {register ? 'Use existing account' : 'Register'}
              </button>
            </div>
          </form>
        )}
        {safe && user && (
          <>
            <div className="actions mb-4">
              <strong>@{user}</strong>
              <button onClick={() => act('logout')}>Sign out</button>
              <button onClick={() => refresh()}>Refresh</button>
              {id && (
                <button
                  onClick={() => {
                    select('');
                    setInvite('');
                  }}
                >
                  All issues
                </button>
              )}
            </div>
            {!id && (
              <>
                {rooms.map((r) => (
                  <button className="block mb-2 w-full text-left" key={r.id} onClick={() => select(r.id)}>
                    {r.title} · @{r.guest === user ? r.owner : r.guest} · {r.state}
                  </button>
                ))}
                <form
                  className="panel"
                  onSubmit={(e) => {
                    e.preventDefault();
                    act('inspect', Object.fromEntries(new FormData(e.currentTarget)));
                  }}
                >
                  <h2>Review an invitation</h2>
                  <input
                    aria-label="Invitation code"
                    name="code"
                    required
                    placeholder="Paste your single-use code"
                    onChange={() => setInspect(null)}
                  />
                  <button>Review invitation</button>
                  {inspect && (
                    <div className="preview">
                      <p>
                        @{inspect.owner} invites you to discuss “{inspect.title}”. Accepting opens direct
                        messages only.
                      </p>
                      <div className="actions">
                        <button type="button" onClick={() => act('decline', { code: inspect.code })}>
                          Decline
                        </button>
                        <button
                          type="button"
                          onClick={() => act('accept', { code: inspect.code, safe: true })}
                        >
                          Accept conversation
                        </button>
                      </div>
                    </div>
                  )}
                </form>
                <form
                  className="panel"
                  onSubmit={(e) => {
                    e.preventDefault();
                    act('invite', { guest: target, title, safe: true });
                  }}
                >
                  <h2>Invite a parent</h2>
                  <p>
                    Confirm their username separately. You control how to share the code. The issue title
                    will be visible to them. Leave out names and sensitive details.
                  </p>
                  <label>
                    Other parent’s username
                    <input required value={target} onChange={(e) => setTarget(e.target.value)} />
                  </label>
                  <label>
                    Issue title
                    <input
                      required
                      maxLength={100}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                    />
                  </label>
                  <button>Create code for @{target.trim() || 'recipient'}</button>
                </form>
              </>
            )}
            {invite && current?.state === 'pending' && (
              <div className="panel">
                <strong>Code for @{current.guest} · expires in 24 hours</strong>
                <p>Copy before leaving. No message sent.</p>
                <code className="break-all">{invite}</code>
              </div>
            )}
            {current && (
              <div key={current.id}>
                <Issue room={current} act={act} go={go} />
              </div>
            )}
            {id && !current && <p>Invitation or issue unavailable.</p>}
          </>
        )}
        <Safety go={go} />
      </div>
    </div>
  );
}
