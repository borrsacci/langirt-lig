import { useEffect, useState } from 'react';
import { useStore } from '../lib/store';
import { Segmented } from '../ui/kit';
import { AchievementsScreen } from './Achievements';
import { RanksScreen } from './Ranks';
import { StatsScreen } from './Stats';

/** Sıralama, istatistik ve rekorlar tek sekmede */
export function LeagueScreen() {
  const [v, setV] = useState<'ranks' | 'stats' | 'records'>('ranks');
  const refresh = useStore((s) => s.refresh);
  // sekme açılınca güncel bakiyelerle yenile (canlı bağlantı kopmuş olabilir)
  useEffect(() => {
    refresh('leaderboard', 'me', 'bank');
  }, [refresh]);
  return (
    <div className="pt-2">
      <Segmented value={v} onChange={setV} items={[['ranks', 'Sıralama'], ['stats', 'İstatistik'], ['records', 'Rekorlar']]} />
      {v === 'ranks' ? <RanksScreen /> : v === 'stats' ? <StatsScreen /> : <AchievementsScreen />}
    </div>
  );
}
