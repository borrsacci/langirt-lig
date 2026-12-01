import { Building2, ChevronDown, Crown, Handshake } from 'lucide-react';
import { useState } from 'react';
import {
  LEVEL_NAMES, MAX_PROPERTIES, MAX_SPONSORS, SPONSOR_DRAW, SPONSOR_PRICE, SPONSOR_WIN, rent, sellValue, upgradeCost,
} from '../../supabase/functions/_shared/estate.ts';
import { rpc } from '../lib/api';
import { coin } from '../lib/format';
import { thump } from '../lib/native';
import { useStore } from '../lib/store';
import type { Property } from '../lib/types';
import { Button, Card, Coin, Empty, Section, Sheet, cn, confirm, toast } from '../ui/kit';

const mult = (m: number) => (m === 1 ? '' : ` (kira çarpanı ×${String(m).replace('.', ',')})`);

export function EstateScreen() {
  const me = useStore((s) => s.me)!;
  const props = useStore((s) => s.properties);
  const owners = useStore((s) => s.owners);
  const sponsors = useStore((s) => s.sponsorships);
  const profiles = useStore((s) => s.profiles);
  const players = useStore((s) => s.players).filter((p) => p.active);
  const rentMult = useStore((s) => s.rentMult);
  const refresh = useStore((s) => s.refresh);
  const [sel, setSel] = useState<Property | null>(null);
  const [rules, setRules] = useState(false);

  const ownerOf = (id: string) => owners.find((o) => o.property_id === id);
  const nameOf = (uid: string) => profiles.find((p) => p.id === uid)?.display_name ?? '?';
  const groupComplete = (grp: string, uid: string) => {
    const g = props.filter((p) => p.grp === grp);
    return g.length > 0 && g.every((p) => ownerOf(p.id)?.user_id === uid);
  };
  const rentOf = (p: Property) => {
    const o = ownerOf(p.id);
    return rent(p.base_rent, o?.level ?? 0, o ? groupComplete(p.grp, o.user_id) : false, rentMult);
  };
  const mine = owners.filter((o) => o.user_id === me.id);
  const mySponsors = sponsors.filter((s) => s.user_id === me.id);
  const income = mine.reduce((t, o) => t + rentOf(props.find((p) => p.id === o.property_id)!), 0);

  const after = async (msg: string) => {
    thump();
    toast(msg);
    await refresh('estate', 'me', 'bank');
  };

  if (!props.length) return <Empty title="Emlak yükleniyor" />;

  const groups = [...new Set(props.map((p) => p.grp))];

  return (
    <div className="space-y-6 pt-4">
      <Card className="space-y-3">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-sm text-dim">Maç başı kira gelirin</div>
            <Coin value={coin(Math.round(income * 100) / 100)} className="font-display text-3xl text-brass" />
          </div>
          <div className="text-right text-sm text-chrome num">
            <div>{mine.length}/{MAX_PROPERTIES} mülk</div>
            <div>{mySponsors.length}/{MAX_SPONSORS} sponsorluk</div>
          </div>
        </div>
        <p className="text-sm text-dim">
          Admin bir maçı onayladığında her mülk sahibine kirası ödenir; maçta oynamış olman gerekmez{mult(rentMult)}.
        </p>
        <button onClick={() => setRules(!rules)} className="flex items-center gap-1 text-sm font-semibold text-chrome">
          Kurallar <ChevronDown size={16} className={cn('transition-transform', rules && 'rotate-180')} />
        </button>
        {rules && (
          <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-chrome">
            <li>Her mülkün tek sahibi olur. Kişi başı en fazla {MAX_PROPERTIES} mülk.</li>
            <li>Bir renk grubunun tamamı sendeyse o gruptaki kiraların ×1,5.</li>
            <li>Mülkünü geliştir: çay ocağı → langırt masası → turnuva salonu. Kira ×1,6 / ×2,3 / ×3,2 olur.</li>
            <li>Bankaya satarsan harcadığın toplamın %70'i geri gelir.</li>
            <li>
              Oyuncu sponsorluğu {coin(SPONSOR_PRICE)} coin: oyuncun kazanırsa {SPONSOR_WIN}, berabere kalırsa {SPONSOR_DRAW} coin.
              Kişi başı en fazla {MAX_SPONSORS}.
            </li>
          </ul>
        )}
      </Card>

      {groups.map((g) => {
        const list = props.filter((p) => p.grp === g);
        return (
          <Section key={g} title={list[0].grp_name}>
            <div className="space-y-1.5">
              {list.map((p) => {
                const o = ownerOf(p.id);
                const isMine = o?.user_id === me.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => setSel(p)}
                    className={cn('flex w-full items-stretch overflow-hidden rounded-xl bg-felt text-left active:bg-felt-2', isMine && 'ring-1 ring-brass/50')}
                  >
                    <span className="w-2 shrink-0" style={{ background: p.color }} />
                    <span className="flex min-w-0 flex-1 items-center gap-3 px-3.5 py-3">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{p.name}</span>
                        <span className="block truncate text-xs text-dim">
                          {o ? (isMine ? 'Senin' : nameOf(o.user_id)) + (o.level ? ` · ${LEVEL_NAMES[o.level]}` : '') : 'Satılık'}
                        </span>
                      </span>
                      <span className="text-right num">
                        <span className="block text-sm font-semibold text-brass">+{coin(rentOf(p))}/maç</span>
                        <span className="block text-xs text-dim">{o ? '' : `${coin(p.price)} coin`}</span>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </Section>
        );
      })}

      <Section title="Oyuncu sponsorluğu">
        <p className="px-1 text-sm text-dim">
          Bir oyuncuya sponsor ol, o oyuncu her kazandığında {SPONSOR_WIN}, berabere kaldığında {SPONSOR_DRAW} coin kazan.
        </p>
        <div className="space-y-1.5">
          {players.map((pl) => {
            const s = sponsors.find((x) => x.player_id === pl.id);
            const isMine = s?.user_id === me.id;
            return (
              <div key={pl.id} className={cn('flex items-center gap-3 rounded-xl bg-felt px-4 py-3', isMine && 'ring-1 ring-brass/50')}>
                <Handshake size={18} className={s ? 'text-brass' : 'text-dim'} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{pl.name}</div>
                  <div className="truncate text-xs text-dim">{s ? `Sponsor: ${isMine ? 'sen' : nameOf(s.user_id)}` : 'Sponsoru yok'}</div>
                </div>
                {!s && (
                  <Button
                    size="sm"
                    variant="brass"
                    disabled={me.balance < SPONSOR_PRICE || mySponsors.length >= MAX_SPONSORS}
                    onClick={async () => {
                      if (!(await confirm(`${pl.name} oyuncusuna sponsor ol?`, `${coin(SPONSOR_PRICE)} coin. Her galibiyetinde ${SPONSOR_WIN}, beraberliğinde ${SPONSOR_DRAW} coin kazanırsın.`, 'Sponsor ol'))) return;
                      await rpc('buy_sponsorship', { p_player: pl.id });
                      await after(`${pl.name} oyuncusunun sponsoru oldun`);
                    }}
                  >
                    {coin(SPONSOR_PRICE)}
                  </Button>
                )}
                {isMine && (
                  <Button
                    size="sm"
                    onClick={async () => {
                      if (!(await confirm('Sponsorluk bırakılsın mı?', `${coin(Math.round(s!.price * 0.7 * 100) / 100)} coin geri alırsın.`, 'Bırak', true))) return;
                      await rpc('sell_sponsorship', { p_player: pl.id });
                      await after('Sponsorluk bırakıldı');
                    }}
                  >
                    Bırak
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      </Section>

      <PropertySheet
        p={sel}
        onClose={() => setSel(null)}
        rentNow={sel ? rentOf(sel) : 0}
        groupComplete={sel ? groupComplete(sel.grp, me.id) : false}
        onDone={after}
      />
    </div>
  );
}

function PropertySheet({
  p, onClose, rentNow, groupComplete, onDone,
}: { p: Property | null; onClose: () => void; rentNow: number; groupComplete: boolean; onDone: (m: string) => Promise<void> }) {
  const me = useStore((s) => s.me)!;
  const owners = useStore((s) => s.owners);
  const props = useStore((s) => s.properties);
  const profiles = useStore((s) => s.profiles);
  const rentMult = useStore((s) => s.rentMult);
  if (!p) return <Sheet open={false} onClose={onClose}>{null}</Sheet>;
  const o = owners.find((x) => x.property_id === p.id);
  const isMine = o?.user_id === me.id;
  const myCount = owners.filter((x) => x.user_id === me.id).length;
  const level = o?.level ?? 0;
  const nextCost = isMine ? upgradeCost(p.price, level) : null;
  const group = props.filter((x) => x.grp === p.grp);
  const ownerName = o ? profiles.find((x) => x.id === o.user_id)?.display_name : null;

  return (
    <Sheet open={!!p} onClose={onClose} title={p.name}>
      <div className="space-y-5">
        <div className="flex items-center gap-2 text-sm text-chrome">
          <span className="inline-block size-3 rounded-full" style={{ background: p.color }} />
          {p.grp_name} grubu · {group.map((x) => x.name).join(', ')}
        </div>
        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="rounded-2xl bg-pitch py-3">
            <div className="font-display text-2xl font-bold text-brass num">+{coin(rentNow)}</div>
            <div className="text-xs text-dim">şu an maç başı kira</div>
          </div>
          <div className="rounded-2xl bg-pitch py-3">
            <div className="font-display text-2xl font-bold num">{coin(p.price)}</div>
            <div className="text-xs text-dim">fiyat</div>
          </div>
        </div>
        <div className="rounded-2xl bg-pitch px-4 py-2">
          {LEVEL_NAMES.map((n, i) => (
            <div key={n} className={cn('flex justify-between py-1.5 text-sm', i === level && o ? 'font-semibold text-chalk' : 'text-chrome')}>
              <span className="flex items-center gap-1.5">{i === level && o && <Crown size={14} className="text-brass" />}{i === 0 ? 'Geliştirmesiz' : n}</span>
              <span className="num">
                +{coin(rent(p.base_rent, i, false, rentMult))} / grup tamamsa +{coin(rent(p.base_rent, i, true, rentMult))}
              </span>
            </div>
          ))}
        </div>

        {!o && (
          <>
            {myCount >= MAX_PROPERTIES && <p className="text-sm text-loss">En fazla {MAX_PROPERTIES} mülkün olabilir. Önce birini sat.</p>}
            {me.balance < p.price && <p className="text-sm text-loss">Bakiyen yetmiyor ({coin(me.balance)} coin).</p>}
            <Button
              variant="brass"
              size="lg"
              className="w-full"
              disabled={myCount >= MAX_PROPERTIES || me.balance < p.price}
              onClick={async () => {
                if (!(await confirm(`${p.name} satın alınsın mı?`, `${coin(p.price)} coin ödersin. Onaylanan her maçta kira alırsın.`, 'Satın al'))) return;
                await rpc('buy_property', { p_property: p.id });
                await onDone(`${p.name} artık senin`);
                onClose();
              }}
            >
              <Building2 size={18} /> {coin(p.price)} coin'e satın al
            </Button>
          </>
        )}

        {o && !isMine && <p className="text-center text-sm text-chrome">Sahibi: {ownerName}</p>}

        {isMine && (
          <div className="space-y-2">
            {groupComplete && <p className="text-sm text-win">Grubun tamamı sende: kiralar ×1,5.</p>}
            {nextCost !== null && (
              <Button
                variant="brass"
                className="w-full"
                disabled={me.balance < nextCost}
                onClick={async () => {
                  if (!(await confirm(`${LEVEL_NAMES[level + 1]} kurulsun mu?`, `${coin(nextCost)} coin. Kira ${coin(rent(p.base_rent, level, groupComplete, rentMult))} → ${coin(rent(p.base_rent, level + 1, groupComplete, rentMult))} olur.`, 'Geliştir'))) return;
                  await rpc('upgrade_property', { p_property: p.id });
                  await onDone(`${p.name}: ${LEVEL_NAMES[level + 1]} kuruldu`);
                }}
              >
                {LEVEL_NAMES[level + 1]} kur · {coin(nextCost)}
              </Button>
            )}
            <Button
              variant="danger"
              className="w-full"
              onClick={async () => {
                if (!(await confirm(`${p.name} bankaya satılsın mı?`, `${coin(sellValue(o!.invested))} coin geri alırsın (harcadığın ${coin(o!.invested)} coinin %70'i).`, 'Sat', true))) return;
                await rpc('sell_property', { p_property: p.id });
                await onDone(`${p.name} satıldı`);
                onClose();
              }}
            >
              Bankaya sat · {coin(sellValue(o!.invested))}
            </Button>
          </div>
        )}
      </div>
    </Sheet>
  );
}
