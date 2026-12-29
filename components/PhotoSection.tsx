import React, { useEffect, useRef, useState } from 'react';

type Props = {
  id?: string;
  photo: string;
  /** Which side of the picture is open space for the words. */
  words: 'left' | 'right';
  className?: string;
  /** The first picture on the page loads right away. */
  first?: boolean;
  children: React.ReactNode;
};

/** A picture that fills the screen and fades in, with the words following it. */
export default function PhotoSection({ id, photo, words, className = '', first = false, children }: Props) {
  const section = useRef<HTMLElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    if (!('IntersectionObserver' in window)) {
      setSeen(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setSeen(true);
        observer.disconnect();
      },
      { threshold: 0.01 },
    );
    observer.observe(section.current!);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      id={id}
      ref={section}
      data-shown={seen || undefined}
      style={{ '--backdrop': `url("${photo}")` } as React.CSSProperties}
      data-loaded={loaded || undefined}
      className={`photo-section words-${words} ${className}`}
    >
      <img
        src={photo}
        alt=""
        loading={first ? 'eager' : 'lazy'}
        fetchPriority={first ? 'high' : 'auto'}
        ref={(img: HTMLImageElement | null) => {
          if (img?.complete) setLoaded(true);
        }}
        onLoad={() => setLoaded(true)}
        onError={event => { event.currentTarget.hidden = true; }}
      />
      <div className="photo-words">{children}</div>
    </section>
  );
}
