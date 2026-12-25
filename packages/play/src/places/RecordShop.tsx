import { useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { carrying, sticksOf } from '../career';
import { usePlay } from '../play-world';
import { tipsOf } from '../purse';
import { RECORDS, songsOf, tunedTo } from '../radio/stations';
import { audio, play } from '../sound';
import { useGame } from '../store';
import { RecordRoom } from './RecordRoom';
import { buyRecord, planRecords } from './records';
import { RoomStage, type Remark } from './RoomStage';
import { buying, Shop } from './ShopFrame';
import type { RoomProps } from './Visit';

const yourStation = () => {
  const { station, purse } = useGame.getState();
  return tunedTo(station, purse.records)?.id ?? null;
};

/** Records to hear for free and buy with tips. Each one puts its station on your radio for good. */
export function RecordShop({ place, onPurse, onLeave, onReady }: RoomProps) {
  const { player } = usePlay();
  const { gear, purse, tips, on } = useGame(useShallow((s) => ({ gear: s.gear, purse: s.purse, tips: tipsOf(s), on: tunedTo(s.station, s.purse.records)?.id })));
  const [picked, setPicked] = useState<number | null>(null);
  const [remark, setRemark] = useState<Remark | null>({ gesture: 'wave', mood: 'happy' });
  const you = useMemo(() => carrying(player, sticksOf(gear, purse)), [player, gear, purse]);
  // Whatever was playing here stays here.
  useEffect(() => () => audio.setStation(songsOf(yourStation())), []);

  const record = picked === null ? null : RECORDS[picked]!;
  const mine = !!record && purse.records.includes(record.id);
  const tune = () => useGame.getState().setStation(record!.id);
  const pay = () => {
    let sold = false;
    onPurse((p) => {
      const after = buyRecord(p, record!.id, tipsOf({ ...useGame.getState(), purse: p }));
      sold = after !== p;
      return after;
    });
    if (!sold) return;
    tune();
    play('prize');
    setRemark({ gesture: 'nod', mood: 'thrilled' });
  };

  return (
    <Shop
      label={place.label}
      wares={RECORDS.map((s) => ({ id: s.id, name: s.name, price: s.record.price, yours: purse.records.includes(s.id) }))}
      picked={picked}
      onPick={(i) => {
        setPicked(i);
        audio.static();
        audio.setStation(songsOf(RECORDS[i]!.id));
        setRemark({ mood: 'happy' });
      }}
      room={(refs) => (
        <RoomStage {...refs} keeper={place.keeper} you={you} picked={picked} remark={remark} planFor={planRecords} onReady={onReady}>
          {(plan) => <RecordRoom plan={plan} picked={picked} />}
        </RoomStage>
      )}
      title={record ? record.name : place.label}
      line={record ? record.record.line : 'Tap a record to hear it. Buy it, and your radio plays it anywhere.'}
      action={!record ? undefined : !mine ? buying(record.record.price, tips, pay) : on === record.id ? { label: 'On your radio' } : { label: 'Play on my radio', onClick: tune }}
      onLeave={onLeave}
    >
      {record && (
        <p className="shop-note">
          {record.style} · {record.frequency.toFixed(1)} FM
        </p>
      )}
    </Shop>
  );
}
