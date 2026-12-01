import { useState } from 'react';
import { Segmented } from '../ui/kit';
import { RanksScreen } from './Ranks';
import { StatsScreen } from './Stats';

/** Sıralama ve istatistik tek sekmede */
export function LeagueScreen() {
  const [v, setV] = useState<'ranks' | 'stats'>('ranks');
  return (
    <div className="pt-2">
      <Segmented value={v} onChange={setV} items={[['ranks', 'Sıralama'], ['stats', 'İstatistik']]} />
      {v === 'ranks' ? <RanksScreen /> : <StatsScreen />}
    </div>
  );
}
