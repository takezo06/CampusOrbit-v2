import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useId, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ACCOUNT_KEY } from '@/account/savedAccount';
import { pageOf } from '@/app/useShownLocation';
import heroImage from '@/assets/hero.webp';
import { db, readSaved, writeSaved } from '@/lib/db';
import { buzz } from '@/ui/haptics';
import Jeep from '@/ui/Jeep';
import { rankFor } from './ranks';

/** Pages with a form that must not be covered. The scene waits for the next page. */
const WAIT_ON = ['report', 'admin', 'login', 'signup'];
/** Lets a page change finish first, so that closing the scene returns the focus to the new page. */
const OPEN_AFTER_MS = 600;
/** Keys that move around or are held for another key. Escape closes a dialog by itself. */
const OTHER_KEYS = ['Tab', 'Shift', 'Control', 'Alt', 'Meta', 'Escape'];

const celebratedKey = (userId) => `celebrated:${userId}`;

/** The saved account, not useRewards: this cannot be taken back, so the server must have counted the points. */
const readLevel = () =>
  db.transaction('r', db.saved, async () => {
    const account = await readSaved(ACCOUNT_KEY);
    return account && { userId: account.user.id, level: account.level, celebrated: await readSaved(celebratedKey(account.user.id)) };
  });

/** The full-screen scene for a new rank. Layout mounts it on every page while a student is signed in. */
export default function RankScene() {
  const saved = useLiveQuery(readLevel);
  return saved ? <Scene key={saved.userId} {...saved} /> : null;
}

/** celebrated: the highest level this phone has celebrated for the student, or undefined the first time. */
function Scene({ userId, level, celebrated }) {
  const titleId = useId();
  const dialog = useRef(null);
  const [shownLevel, setShownLevel] = useState(level);
  const [wasOpened, setWasOpened] = useState(false);
  const mayOpen = !WAIT_ON.includes(pageOf(useLocation()));
  const isOpen = wasOpened && mayOpen;
  const isNewRank = celebrated !== undefined && rankFor(level).level > rankFor(celebrated).level;
  const isQuietLevel = !isNewRank && !(celebrated >= level);

  useEffect(() => {
    if (isQuietLevel) writeSaved(celebratedKey(userId), level);
  }, [isQuietLevel, userId, level]);

  useEffect(() => {
    if (!isNewRank || !mayOpen) return undefined;
    const timer = setTimeout(() => {
      setShownLevel(level);
      setWasOpened(true);
      writeSaved(celebratedKey(userId), level);
    }, OPEN_AFTER_MS);
    return () => clearTimeout(timer);
  }, [isNewRank, mayOpen, userId, level]);

  useEffect(() => {
    if (isOpen && !dialog.current.open) {
      dialog.current.showModal();
      buzz('rank');
    }
    if (!isOpen) dialog.current.close();
  }, [isOpen]);

  const close = () => setWasOpened(false);

  function onKeyDown(event) {
    if (OTHER_KEYS.includes(event.key)) return;
    event.preventDefault(); // Enter would otherwise also press what gets the focus back
    close();
  }

  return (
    <dialog ref={dialog} aria-labelledby={titleId} onClick={close} onKeyDown={onKeyDown} onClose={close} className="orbit-rank">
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
