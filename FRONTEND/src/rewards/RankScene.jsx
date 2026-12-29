import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useId, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ACCOUNT_KEY } from '@/account/savedAccount';
import { pageOf } from '@/app/useShownLocation';
import heroImage from '@/assets/hero.webp';
import { db, readSaved, writeSaved } from '@/lib/db';
import { focusHeading } from '@/ui/focusHeading';
import { buzz } from '@/ui/haptics';
import Jeep from '@/ui/Jeep';
import { rankFor } from './ranks';

/** Pages with a form that must not be covered. The scene waits for the next page. */
const WAIT_ON = ['report', 'admin', 'login', 'signup'];
/** Lets a page change finish first, so that closing the scene returns the focus to the new page. Also how often it tries. */
const OPEN_AFTER_MS = 600;
/** Keys that move around, are held for another key, or belong to the browser or the device. */
const OTHER_KEYS = /^(Tab|Shift|Control|Alt|AltGraph|Meta|CapsLock|F\d+|Audio.*|Media.*|Unidentified)$/;

const celebratedKey = (userId) => `celebrated:${userId}`;

/** The saved account, not useRewards: this cannot be taken back, so the server must have counted the points. */
const readLevel = () =>
  db.transaction('r', db.saved, async () => {
    const account = await readSaved(ACCOUNT_KEY);
    if (!account) return null;
    const { user, level, today } = account;
    // An account saved before the update may be old. Its level is no place to start from.
    return { userId: user.id, level, canStart: Boolean(today), celebrated: await readSaved(celebratedKey(user.id)) };
  });

const isHigherRank = (level, celebrated) => celebrated !== undefined && rankFor(level).level > rankFor(celebrated).level;

/** Marks a new rank as celebrated. False when another tab was first, so the scene opens in only one. */
const claim = (userId, level) =>
  db.transaction('rw', db.saved, async () => {
    if (!isHigherRank(level, await readSaved(celebratedKey(userId)))) return false;
    await writeSaved(celebratedKey(userId), level);
    return true;
  });

/** The full-screen scene for a new rank. Layout mounts it on every page while a student is signed in. */
export default function RankScene() {
  const saved = useLiveQuery(readLevel);
  return saved ? <Scene key={saved.userId} {...saved} /> : null;
}

/** celebrated: the highest level this phone has celebrated for the student, or undefined the first time. */
function Scene({ userId, level, canStart, celebrated }) {
  const titleId = useId();
  const dialog = useRef(null);
  const wasShown = useRef(false);
  const [shownLevel, setShownLevel] = useState(level);
  const [wasOpened, setWasOpened] = useState(false);
  const mayOpen = !WAIT_ON.includes(pageOf(useLocation()));
  const isOpen = wasOpened && mayOpen;
  const isNewRank = isHigherRank(level, celebrated);
  const isQuietLevel = celebrated === undefined ? canStart : !isNewRank && level > celebrated;

  useEffect(() => {
    if (isQuietLevel) writeSaved(celebratedKey(userId), level);
  }, [isQuietLevel, userId, level]);

  useEffect(() => {
    if (!isNewRank || !mayOpen) return undefined;
    const timer = setInterval(async () => {
      // Not where nobody sees it, and not over a question that is still open.
      if (document.visibilityState !== 'visible' || document.querySelector('dialog[open]')) return;
      if (!(await claim(userId, level))) return;
      setShownLevel(level);
      setWasOpened(true);
    }, OPEN_AFTER_MS);
    return () => clearInterval(timer);
  }, [isNewRank, mayOpen, userId, level]);

  useEffect(() => {
    if (isOpen) {
      if (dialog.current.open) return;
      wasShown.current = true;
      dialog.current.showModal();
      buzz('rank');
      return;
    }
    dialog.current.close();
    // The browser returns the focus to where it was. After Back, that is gone with the old page.
    const focused = document.activeElement;
    if (wasShown.current && (focused === document.body || dialog.current.contains(focused))) focusHeading();
    wasShown.current = false;
  }, [isOpen]);

  // On the window and before anything else, so that a tour tip behind the scene does not close with it.
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey || OTHER_KEYS.test(event.key)) return;
      event.preventDefault(); // Enter would otherwise also press what gets the focus back
      event.stopPropagation();
      if (!event.repeat) setWasOpened(false); // A key held since before the scene is not an answer to it
    };
    window.addEventListener('keydown', onKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', onKeyDown, { capture: true });
  }, [isOpen]);

  const close = () => setWasOpened(false);

  return (
    <dialog ref={dialog} aria-labelledby={titleId} onClick={close} onClose={close} className="orbit-rank">
      <div aria-hidden="true" className="orbit-rank-scene">
        <img src={heroImage} alt="" width="1600" height="800" className="orbit-rank-photo" />
        <div className="orbit-rank-shade" />
        <div className="orbit-rank-ground" />
        <div className="orbit-rank-jeep"><Jeep className="w-full" /></div>
      </div>
      <div className="orbit-rank-text">
        <h2 id={titleId}>
          <span className="block text-lg font-semibold">Your new rank{' '}</span>
          <span className="orbit-rank-name">{rankFor(shownLevel).name}</span>
        </h2>
        <p className="[text-wrap:balance]">You reached level {shownLevel}. Salamat for looking out for everyone.</p>
        <button type="button" className="orbit-btn w-full max-w-xs bg-white text-maroon">Continue</button>
      </div>
    </dialog>
  );
}
