//! Long-range events run on the saved match clock, independently of short fronts.
//! Every six-event deck contains each event once. No rolls consume the AI's RNG.
use super::*;

const PERIOD: u32 = 180;
const WARNING: u32 = 90;
const ONSET: u32 = 130;
const RECOVERY: u32 = 160;
const COST: i32 = 8;

#[derive(Clone, Copy, PartialEq, Debug, Serialize)]
pub(super) enum Event {
    Drought,
    Flood,
    Ice,
    Forest,
    Meteorite,
    Depletion,
}
use Event::*;

#[derive(Clone, Copy, PartialEq, Serialize)]
enum Phase {
    Warning,
    Active,
    Recovery,
}

#[derive(Clone, Copy, Serialize)]
pub(super) struct Outlook {
    event: Event,
    remaining: u32,
    phase: Phase,
    // Public danger zones never depend on hidden camps or resources.
    // [center x, center y, horizontal radius, vertical radius]
    zone: Option<[f32; 4]>,
    cost: i32,
    prepared: u8,
}

impl Outlook {
    fn active(self) -> bool {
        self.phase == Phase::Active
    }
    fn ready(self, side: usize) -> bool {
        self.prepared & (1 << side) != 0
    }
    fn inside(self, p: Point) -> bool {
        self.zone.is_some_and(|[x, y, w, h]| {
            let dx = (p.0 - x).abs() / w;
            let dy = (p.1 - y).abs() / h;
            if self.event == Meteorite {
                dx * dx + dy * dy <= 1.
            } else {
                dx <= 1. && dy <= 1.
            }
        })
    }
    pub fn pace(event: Option<Self>, side: usize, p: Point) -> f32 {
        if let Some(e) = event
            && e.active()
            && matches!(e.event, Flood | Ice)
            && !e.ready(side)
            && e.inside(p)
        {
            0.65
        } else {
            1.
        }
    }
    pub fn exposure(event: Option<Self>, side: usize, r: Resource) -> (bool, u32) {
        match event
            .filter(|e| e.active() && !e.ready(side))
            .map(|e| e.event)
        {
            Some(Drought) if r == Resource::Food => (true, 0),
            Some(Depletion) if r.mineral() => (false, 6),
            _ => (false, 0),
        }
    }
    #[cfg(target_arch = "wasm32")]
    pub fn public(mut self) -> Self {
        self.prepared &= 1;
        self
    }
}

impl Game {
    pub(super) fn north_closed(&self) -> bool {
        self.frontier.is_some()
            && self.map.river.is_some()
            && self
                .outlook()
                .is_some_and(|e| e.active() && e.event == Flood)
    }
    pub(super) fn drought(&self) -> bool {
        self.outlook()
            .is_some_and(|e| e.active() && e.event == Drought)
    }
    pub(super) fn valid_outlook(&self) -> bool {
        self.prepared.is_none_or(|mask| {
            self.dynamic_weather
                && self.map_seed.is_some()
                && mask < (1u8 << self.nations.len())
                && (mask == 0 || self.time % PERIOD >= WARNING)
        })
    }
    // One simultaneous hit. Resolve via combat so casualties, lost construction,
    // passengers and fallen capitals follow the same rules as a siege.
    pub(super) fn meteorite_hits(&self, hits: &mut std::collections::BTreeMap<u32, i32>) {
        if self.time % PERIOD != ONSET {
            return;
        }
        let Some(e) = self.outlook().filter(|e| e.event == Meteorite) else {
            return;
        };
        self.destroy_zone(hits, |p| e.inside(p));
    }
    pub(super) fn destroy_zone(
        &self,
        hits: &mut std::collections::BTreeMap<u32, i32>,
        inside: impl Fn(Point) -> bool,
    ) {
        let mut destroy = |id, pos, hp| {
            if inside(pos) {
                hits.insert(id, hp);
            }
        };
        for b in &self.sites {
            destroy(b.id, b.pos, b.hp(self));
        }
        for u in &self.units {
            destroy(u.id, u.walk.pos, u.hp);
        }
        for w in &self.workers {
            destroy(w.id, w.walk.pos, w.hp);
        }
        for r in &self.rift.raiders {
            destroy(r.id, r.pos, r.hp);
        }
    }
    pub(super) fn outlook(&self) -> Option<Outlook> {
        self.outlook_for_snapshot(false)
    }

    pub(super) fn outlook_for_snapshot(&self, legacy_ice: bool) -> Option<Outlook> {
        let prepared = self.prepared?;
        let t = self.time % PERIOD;
        if t < WARNING {
            return None;
        }
        let (phase, end) = if t < ONSET {
            (Phase::Warning, ONSET)
        } else if t < RECOVERY {
            (Phase::Active, RECOVERY)
        } else {
            (Phase::Recovery, PERIOD)
        };
        let seed = self.map_seed.unwrap_or_default();
        let cycle = self.time / PERIOD;
        let mut deck = [Drought, Flood, Ice, Forest, Meteorite, Depletion];
        let mut roll = seed.wrapping_add((cycle / 6).wrapping_mul(0x9e3779b9));
        for i in (1..deck.len()).rev() {
            roll = roll.wrapping_mul(1664525).wrapping_add(1013904223);
            deck.swap(i, (roll >> 8) as usize % (i + 1));
        }
        let event = deck[cycle as usize % deck.len()];
        let [left, top, w, h] = self.map.bounds;
        let zone = match event {
            Flood if self.frontier.is_some() => {
                let north = self.map.river?.decks[0][1];
                Some([north.0, north.1 + 35., 260., 115.])
            }
            Flood => Some([left + w * 0.5, top + h * 0.5, w * 0.5, h * 0.18]),
            Ice => {
                // The final active tick must reach the eastern boundary before thaw.
                let progress = if legacy_ice {
                    (t.saturating_sub(ONSET) as f32 / (RECOVERY - ONSET) as f32).min(1.)
                } else if phase == Phase::Active {
                    let tick = (t - ONSET) * 10 + u32::from(self.phase);
                    tick as f32 / ((RECOVERY - ONSET) * 10 - 1) as f32
                } else if phase == Phase::Recovery {
                    1.
                } else {
                    0.
                };
                Some([
                    left + w * (0.12 + 0.76 * progress),
                    top + h * 0.5,
                    w * 0.12,
                    h * 0.5,
                ])
            }
            Meteorite => Some([
                left + w * (0.25 + (roll % 51) as f32 / 100.),
                top + h * (0.25 + ((roll >> 8) % 51) as f32 / 100.),
                180.,
                180.,
            ]),
            _ => None,
        };
        Some(Outlook {
            event,
            phase,
            remaining: end - t,
            zone,
            cost: COST,
            prepared,
        })
    }
    pub(super) fn prepare_event(&mut self, side: usize) -> bool {
        let Some(e) = self.outlook() else {
            return false;
        };
        if e.phase != Phase::Warning
            || self.result().is_some()
            || side >= self.nations.len()
            || e.ready(side)
        {
            return false;
        }
        let n = &mut self.nations[side];
        if n.keep <= 0 || n.balance(Resource::Timber) < COST {
            return false;
        }
        n.change(Resource::Timber, -COST);
        self.prepared = Some(e.prepared | (1 << side));
        true
    }
    // Reconsider current assignments throughout the warning window. Never
    // inspect another faction's orders or undiscovered deposits.
    fn benefits_from_preparation(&self, side: usize, e: Outlook) -> bool {
        match e.event {
            Forest | Meteorite => true,
            Drought | Depletion => self
                .workers
                .iter()
                .filter(|w| w.side == side)
                .any(|w| match w.job {
                    Job::Farm(_) => e.event == Drought,
                    Job::Gather(i) => {
                        let r = self.map.resource(i);
                        if e.event == Drought {
                            r == Resource::Food
                        } else {
                            r.mineral()
                        }
                    }
                    _ => false,
                }),
            Ice | Flood => {
                let exposed = |walk: &Walker| {
                    if walk.route.is_empty() {
                        return false;
                    }
                    if e.event == Ice {
                        return true;
                    }
                    // Test each segment against the flood rectangle on both
                    // map axes and the normal to the segment.
                    let Some([x, y, w, h]) = e.zone else {
                        return false;
                    };
                    let mut previous = walk.pos;
                    walk.route.iter().any(|&p| {
                        let Point(a, b) = previous;
                        let (dx, dy) = (p.0 - a, p.1 - b);
                        let crosses = a.min(p.0) <= x + w
                            && a.max(p.0) >= x - w
                            && b.min(p.1) <= y + h
                            && b.max(p.1) >= y - h
                            && ((x - a) * dy - (y - b) * dx).abs() <= w * dy.abs() + h * dx.abs();
                        previous = p;
                        crosses
                    })
                };
                self.workers
                    .iter()
                    .any(|w| w.side == side && !w.sheltered() && exposed(&w.walk))
                    || self
                        .units
                        .iter()
                        .any(|u| u.side == side && !vehicles::vehicle(u.kind) && exposed(&u.walk))
            }
        }
    }
    pub(super) fn advance_outlook(&mut self) {
        let t = self.time % PERIOD;
        if t == 0 {
            if self.prepared.is_some() {
                self.prepared = Some(0);
            }
            return;
        }
        let Some(e) = self.outlook() else { return };
        if e.phase == Phase::Warning && t.is_multiple_of(5) {
            for s in 1..self.nations.len() {
                if !e.ready(s)
                    && self.nations[s].balance(Resource::Timber) >= COST + 20
                    && self.benefits_from_preparation(s, e)
                {
                    self.prepare_event(s);
                }
            }
        }
        if t == ONSET && self.north_closed() {
            self.divert_north_approaches();
        }
        if t == ONSET && e.event == Meteorite {
            // Clear the entire zone before looking for alternate sources.
            let mut depleted = Vec::new();
            for (i, &pos) in self.map.deposits.iter().enumerate() {
                if e.inside(pos) {
                    self.stock[i] = 0;
                    depleted.push(i);
                }
            }
            for i in depleted {
                self.release_gatherers(i);
            }
            self.salvage.retain(|r| !e.inside(r.pos));
        }
        if t == ONSET && matches!(e.event, Forest | Meteorite) {
            for (s, n) in self.nations.iter_mut().enumerate() {
                if n.keep > 0 && e.ready(s) {
                    n.receive(
                        if e.event == Forest {
                            Resource::Timber
                        } else {
                            Resource::Ore
                        },
                        24,
                        self.time,
                    );
                }
            }
        }
        let refill = match (t, e.event) {
            (ONSET, Forest) => Resource::Timber,
            (RECOVERY, Drought) => Resource::Food,
            (RECOVERY, Depletion) => Resource::Ore,
            _ => return,
        };
        for (i, stock) in self.stock.iter_mut().enumerate() {
            let r = self.map.resource(i);
            if r != refill && !(e.event == Depletion && r.mineral()) {
                continue;
            }
            // Never respawn inside a foundation built on an exhausted deposit.
            if *stock == 0
                && self
                    .sites
                    .iter()
                    .any(|b| b.pos.distance(self.map.deposits[i]) <= 73.)
            {
                continue;
            }
            *stock = (*stock + r.capacity() / 4).min(r.capacity());
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn game(event: Event) -> Game {
        let mut g = Game::new(3);
        g.dynamic_weather = true;
        g.prepared = Some(0);
        for i in 0..6 {
            g.time = i * PERIOD + WARNING;
            if g.outlook().unwrap().event == event {
                return g;
            }
        }
        panic!("event missing from first deck")
    }

    #[test]
    fn forecast_saved_once_and_paid_by_each_faction() {
        let mut g = Game::frontier(2, 3, 1, Default::default());
        g.dynamic_weather = true;
        g.time = WARNING;
        assert!(g.outlook().is_none()); // Legacy fronts only.
        g.prepared = Some(0);
        g.time -= 1;
        assert!(!g.prepare_event(0));
        g.time += 1;
        g.nations[3].timber = 7;
        g.advance_outlook();
        assert_eq!(g.prepared, Some(6));
        assert_eq!(g.nations[1].timber, 102);
        assert!(!g.prepare_event(3));
        assert!(g.prepare_event(0));
        assert!(!g.prepare_event(0));
        assert_eq!(g.nations[0].timber, 102);
        let mut copy = Game::load_json(g.save_json().as_bytes()).unwrap();
        for _ in 0..900 {
            g.step_with(|_| {});
            copy.step_with(|_| {});
        }
        assert_eq!(g.save_json(), copy.save_json());
        assert_eq!(g.prepared, Some(0));
        assert!(g.outlook().is_none());
        g.prepared = Some(1);
        assert!(Game::load_json(g.save_json().as_bytes()).is_none());
        g.time += WARNING;
        g.prepared = Some(16);
        assert!(Game::load_json(g.save_json().as_bytes()).is_none());
    }

    #[test]
    fn flood_and_ice_affect_only_exposed_ground_routes() {
        for kind in [Flood, Ice] {
            let mut g = game(kind);
            assert!(g.prepare_event(1));
            let [x, y, ..] = g.outlook().unwrap().zone.unwrap();
            let p = Point(x, y);
            assert_eq!(Outlook::pace(g.outlook(), 0, p), 1.);
            g.time += ONSET - WARNING;
            assert!(!g.prepare_event(0));
            assert_eq!(Outlook::pace(g.outlook(), 0, p), 0.65);
            assert_eq!(Outlook::pace(g.outlook(), 1, p), 1.);
            g.time += 15;
            assert_eq!(
                Outlook::pace(g.outlook(), 0, p),
                if kind == Ice { 1. } else { 0.65 }
            );
            g.time += 15;
            assert_eq!(Outlook::pace(g.outlook(), 0, p), 1.);
        }
    }
    #[test]
    fn meteorite_hits_once_and_rewards_prepared_crews() {
        let mut g = game(Meteorite);
        let [x, y, ..] = g.outlook().unwrap().zone.unwrap();
        g.workers[0].walk.pos = Point(x, y);
        g.workers[0].hp = 2;
        let last = g.workers.last_mut().unwrap();
        last.walk.pos = Point(x, y);
        let victims = [last.id, g.workers[0].id];
        g.map.deposits[0] = Point(x, y);
        g.workers[1].job = Job::Gather(0);
        assert!(g.prepare_event(1));
        g.time += ONSET - WARNING;
        g.advance_outlook();
        g.battle();
        assert_eq!(g.stock[0], 0);
        assert!(g.workers.iter().all(|w| w.job != Job::Gather(0)));
        assert!(g.workers.iter().all(|w| !victims.contains(&w.id)));
        assert_eq!(g.nations[1].balance(Resource::Ore), 24);
        g.time += 1;
        g.advance_outlook();
        assert_eq!(g.nations[1].balance(Resource::Ore), 24);
    }
    #[test]
    fn depleted_woodland_returns_only_on_free_land() {
        let mut g = game(Forest);
        g.stock[2] = 0;
        g.stock[3] = 0;
        let id = g.id();
        g.sites
            .push(Site::foundation(0, 'h', id, g.map.deposits[3]));
        assert!(g.prepare_event(0));
        g.time += ONSET - WARNING;
        g.advance_outlook();
        assert_eq!(g.stock[2], 100);
        assert_eq!(g.stock[3], 0);
        assert_eq!(g.nations[0].timber, 126);
    }
    #[test]
    fn drought_and_depletion_change_pickups_then_restore_local_supplies() {
        for event in [Drought, Depletion] {
            for prepare in [false, true] {
                let mut g = game(event);
                if prepare {
                    assert!(g.prepare_event(0));
                }
                g.time += ONSET - WARNING;
                let j = if event == Drought { 0 } else { g.map.organic };
                let w = &mut g.workers[0];
                w.walk.pos = g.map.deposits[j];
                w.job = Job::Gather(j);
                w.progress = 9;
                g.stock[j] = 60;
                g.harvest();
                let load = g.workers[0].cargo.as_ref().unwrap().amount;
                assert_eq!(load, if event == Drought && !prepare { 8 } else { 16 });
                assert_eq!(
                    g.stock[j],
                    60 - load - if event == Depletion && !prepare { 6 } else { 0 }
                );
                g.time += RECOVERY - ONSET;
                g.advance_outlook();
                assert!(g.stock[j] > 60);
            }
        }
    }
    #[test]
    fn moving_ice_covers_both_edges_and_advances_each_tick() {
        let mut g = game(Ice);
        let [left, top, width, height] = g.map.bounds;
        let mut last = left;
        for tick in 0..300 {
            g.time = g.time / PERIOD * PERIOD + ONSET + tick / 10;
            g.phase = (tick % 10) as u8;
            let e = g.outlook().unwrap();
            let center = e.zone.unwrap()[0];
            assert!(center > last, "ice stopped on tick {tick}");
            last = center;
            if tick == 0 || tick == 299 {
                let x = if tick == 0 {
                    left + 1.
                } else {
                    left + width - 1.
                };
                assert!(e.inside(Point(x, top + height / 2.)));
            }
        }
        let copy = Game::load_json(g.save_json().as_bytes()).unwrap();
        assert_eq!(copy.outlook().unwrap().zone, g.outlook().unwrap().zone);
    }

    #[test]
    fn rivals_buy_mine_protection_only_when_mining() {
        let mut g = game(Depletion);
        g.advance_outlook();
        assert_eq!(g.prepared, Some(0));
        let w = g.workers.iter_mut().find(|w| w.side == 1).unwrap();
        w.job = Job::Gather(g.map.organic);
        g.time += 5;
        g.advance_outlook();
        assert_eq!(g.prepared, Some(2));
        assert_eq!(g.nations[1].timber, 102);
    }
    #[test]
    fn flood_preparations_account_for_crossings_not_idle_positions() {
        let mut g = game(Flood);
        g.advance_outlook();
        assert_eq!(g.prepared, Some(0));
        let w = g.workers.iter_mut().find(|w| w.side == 1).unwrap();
        w.walk.pos = Point(1100., 0.);
        w.walk.route.push_back(Point(1100., 640.));
        g.time += 5;
        g.advance_outlook();
        assert_eq!(g.prepared, Some(0));
        let w = g.workers.iter_mut().find(|w| w.side == 1).unwrap();
        w.walk.pos = Point(900., 0.);
        w.walk.route[0] = Point(900., 640.);
        g.time += 5;
        g.advance_outlook();
        assert_eq!(g.prepared, Some(2));
    }
    #[test]
    fn impact_destroys_land_air_sea_and_buildings_once() {
        let mut g = game(Meteorite);
        let [x, y, ..] = g.outlook().unwrap().zone.unwrap();
        for kind in ['ò', 'ô', 'n'] {
            let id = g.id();
            g.units.push(Squad {
                trained_age: Some(0),
                service: Default::default(),
                side: 0,
                lane: 0,
                id,
                kind,
                walk: Walker::new(Point(x, y)),
                max_hp: 10,
                hp: 10,
            });
        }
        let id = g.id();
        let outside = g.id();
        g.sites
            .push(Site::foundation(0, 'h', id, Point(x + 180., y)));
        g.sites
            .push(Site::foundation(0, 'h', outside, Point(x + 181., y)));
        g.time += ONSET - WARNING;
        g.advance_outlook();
        g.battle();
        assert!(g.units.is_empty());
        assert!(!g.sites.iter().any(|b| b.id == id));
        assert!(g.sites.iter().any(|b| b.id == outside));
        g.time += 1;
        g.sites.push(Site::foundation(0, 'h', id, Point(x, y)));
        g.battle();
        assert!(g.sites.iter().any(|b| b.id == id));
    }
}
