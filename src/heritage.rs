//! Founding traditions and optional Iron Age charters share worker load limits.
use super::*;

#[derive(Clone, Copy, PartialEq, Eq, Debug, Serialize, Deserialize)]
pub(crate) enum Heritage {
    Woodland,
    Builders,
    Militia,
}

use Heritage::*;

const OPTIONS: [Heritage; 3] = [Woodland, Builders, Militia];

pub(crate) const CHOICES: [(&str, &str); 3] = [
    (
        "Woodland Clans",
        "Carry 4 more food or timber from natural deposits, up to 40 per trip. Carry 4 less food from farms and fisheries.",
    ),
    (
        "Builders’ Guilds",
        "Two or more builders construct buildings about 25% faster. A lone builder works about 20% slower. Repairs and upgrades stay unchanged.",
    ),
    (
        "Town Militia",
        "Land fighters gain 1 armor within 180 of the founding settlement. Citizens carry 2 less timber per trip.",
    ),
];

/// Permanent Iron Age specialization layered on the founding tradition.
#[derive(Clone, Copy, PartialEq, Eq, Debug, Serialize, Deserialize)]
pub(super) enum Charter {
    Granaries,
    TimberYards,
    Mines,
}

use Charter::*;

const CHARTERS: [Charter; 3] = [Granaries, TimberYards, Mines];
pub(super) const IRON_AGE: usize = 3;

#[cfg(target_arch = "wasm32")]
pub(super) fn charter_catalog() -> serde_json::Value {
    serde_json::json!(CHARTERS.map(|c| {
        serde_json::json!({
            "name": c.name(),
            "loads": economy::GOODS.map(|r| c.adjustment(r)),
            "ore": c.ore_required(),
        })
    }))
}

impl Charter {
    pub(super) fn name(self) -> &'static str {
        match self {
            Granaries => "Granaries",
            TimberYards => "Timber yards",
            Mines => "Mines",
        }
    }
    fn ore_required(self) -> u64 {
        if self == Mines { 16 } else { 0 }
    }

    fn adjustment(self, resource: Resource) -> i32 {
        use Resource::*;
        match (self, resource) {
            (Granaries, Food) | (TimberYards, Timber) | (Mines, Ore | Stone) => 4,
            (Granaries, Timber) | (TimberYards, Stone) | (Mines, Food) => -2,
            _ => 0,
        }
    }
}

impl Game {
    pub fn choose_charter(&mut self, index: usize) -> bool {
        self.adopt_charter(0, index)
    }
    pub(super) fn adopt_charter(&mut self, side: usize, index: usize) -> bool {
        let Some(&choice) = CHARTERS.get(index) else {
            return false;
        };
        let Some(home) = self.nations.get(side) else {
            return false;
        };
        if self.result().is_some() || !home.charter_available() || !home.qualifies(choice) {
            return false;
        }
        self.nations[side].charter = Some(choice);
        self.nations[side].civic.charter_at = Some(self.time);
        true
    }

    pub(crate) fn adopt_heritage(&mut self, side: usize, index: usize) -> bool {
        let Some(&choice) = OPTIONS.get(index) else {
            return false;
        };
        if self.result().is_some() {
            return false;
        }
        let Some(n) = self.nations.get_mut(side) else {
            return false;
        };
        if n.heritage.is_some() {
            return false;
        }
        n.heritage = Some(choice);
        true
    }
}

impl Nation {
    pub(super) fn choose_computer_charter(&mut self, time: u32) {
        if self.charter_available() {
            self.civic.charter_at = Some(time);
            self.charter = Some(match self.heritage {
                Some(Builders) if self.qualifies(Mines) => Mines,
                Some(Woodland) => TimberYards,
                _ => Granaries,
            });
        }
    }

    fn qualifies(&self, choice: Charter) -> bool {
        self.record.credits[Resource::Ore as usize] >= choice.ore_required()
    }

    fn charter_available(&self) -> bool {
        self.age >= IRON_AGE && self.keep > 0 && self.heritage.is_some() && self.charter.is_none()
    }

    pub(super) fn valid_charter(&self) -> bool {
        self.charter
            .is_none_or(|c| self.age >= IRON_AGE && self.heritage.is_some() && self.qualifies(c))
    }

    #[cfg(target_arch = "wasm32")]
    pub(super) fn charter_report(&self) -> serde_json::Value {
        serde_json::json!({
            "chosen": CHARTERS.iter().position(|&c| Some(c) == self.charter),
            "available": self.charter_available(),
            "ore": self.record.credits[Resource::Ore as usize],
        })
    }

    pub(crate) fn heritage_index(&self) -> Option<usize> {
        OPTIONS
            .iter()
            .position(|&choice| self.heritage == Some(choice))
    }

    pub(super) fn crew_speed(&self, crew: usize, base: u32) -> u32 {
        match (self.heritage, crew) {
            (Some(Builders), 1) => base * 4 / 5,
            (Some(Builders), 2..) => (base * 5 + 2) / 4,
            _ => base,
        }
    }

    pub(super) fn trip_load(&self, job: Job, resource: Resource, capacity: u32) -> u32 {
        let change = match (self.heritage, job, resource) {
            (Some(Woodland), Job::Gather(_), Resource::Food | Resource::Timber) => 4,
            (Some(Woodland), Job::Farm(_), Resource::Food) => -4,
            (Some(Militia), _, Resource::Timber) => -2,
            _ => 0,
        };
        let extra = self.charter.map_or(0, |c| c.adjustment(resource));
        capacity
            .saturating_add_signed(change + extra)
            .min(load_limit(resource))
    }
}

impl Squad {
    pub(super) fn guards_home(&self, g: &Game) -> bool {
        epochs::fighter(self.kind)
            && !vehicles::vehicle(self.kind)
            && self.walk.pos.distance(g.map.camps[self.side]) <= 180.
    }
    pub(super) fn home_armor(&self, g: &Game) -> i32 {
        if !self.guards_home(g) {
            return 0;
        }
        let n = &g.nations[self.side];
        i32::from(n.heritage == Some(Militia))
            + 2 * i32::from(n.civic.active(g.time, g.phase) == Some(civic::Hall::Watch))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn charter_selection_follows_the_commander_even_in_seat_zero() {
        let mut g = Game::new(42);
        assert!(g.opening_epoch(3));
        assert!(g.found_civilizations(1));
        g.nations[0].receive(Resource::Ore, 16, 0);
        g.tick();
        assert_eq!(g.nations[0].charter, None);
        assert!(g.nations[1].charter.is_some());
        g.computer(0);
        assert_eq!(g.nations[0].charter, Some(Mines));
    }

    #[test]
    fn charters_require_live_play_and_valid_saved_history() {
        let mut g = Game::new(42);
        assert!(g.opening_epoch(3));
        assert!(g.found_civilizations(1));
        assert!(g.surrender());
        assert!(!g.choose_charter(1));

        let mut shared = Game::new(42);
        assert!(shared.opening_epoch(3));
        shared.tick();
        assert!(shared.nations.iter().all(|n| n.charter.is_none()));
        shared.nations[0].charter = Some(Granaries);
        assert!(Game::load_json(shared.save_json().as_bytes()).is_none());

        let mut early = Game::new(42);
        assert!(early.found_civilizations(1));
        early.nations[0].charter = Some(TimberYards);
        assert!(Game::load_json(early.save_json().as_bytes()).is_none());
    }

    #[test]
    fn iron_charters_require_a_tradition_and_recorded_ore() {
        let mut g = Game::new(42);
        assert!(g.opening_epoch(3));
        assert!(!g.choose_charter(0));
        assert!(g.found_civilizations(0));
        assert!(!g.choose_charter(3));
        g.nations[0].receive(Resource::Ore, 15, 0);
        assert!(!g.choose_charter(2));
        g.nations[0].receive(Resource::Ore, 1, 0);
        assert!(g.choose_charter(2));
        let mut saved = Game::load_json(g.save_json().as_bytes()).unwrap();
        assert!(!saved.choose_charter(0));
        let n = &saved.nations[0];
        for (r, expected) in economy::GOODS.into_iter().zip([18, 20, 20, 20, 16]) {
            assert_eq!(n.trip_load(Job::Gather(0), r, 16), expected);
        }
        saved.nations[0].record.credits[Resource::Ore as usize] = 0;
        assert!(Game::load_json(saved.save_json().as_bytes()).is_none());
    }

    #[test]
    fn charters_stack_with_traditions_and_respect_load_limits() {
        for (choice, loads) in [(0, [20, 14, 16]), (1, [16, 20, 14])] {
            let mut g = Game::new(42);
            assert!(g.found_civilizations(1));
            assert!(!g.choose_charter(choice));
            assert!(g.opening_epoch(5));
            g.tick();
            assert!(g.nations[1].charter.is_some());
            assert!(g.choose_charter(choice));
            let n = &g.nations[0];
            for (r, expected) in economy::GOODS.into_iter().zip(loads) {
                assert_eq!(n.trip_load(Job::Gather(0), r, 16), expected);
            }
            assert_eq!(n.trip_load(Job::Gather(0), Resource::Food, 40), 40);
        }
    }

    #[test]
    fn tradition_is_per_nation_and_survives_reload() {
        let mut g = Game::new(1);
        assert!(!g.adopt_heritage(0, CHOICES.len()));
        assert!(!g.adopt_heritage(2, 0));
        assert!(g.adopt_heritage(0, 0));
        assert!(g.adopt_heritage(1, 1));
        let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
        assert!(!g.adopt_heritage(0, 2));
        assert_eq!(g.nations[0].heritage_index(), Some(0));
        assert_eq!(g.nations[1].heritage_index(), Some(1));
    }

    #[test]
    fn woodland_and_militia_change_the_physical_load_before_delivery() {
        for (choice, expected) in [(0, 20), (1, 16), (2, 14)] {
            let mut g = Game::new(1);
            assert!(g.adopt_heritage(0, choice));
            let wood = g.map.deposits[3];
            let before = (g.stock[3], g.nations[0].timber);
            g.workers[0].walk.pos = wood;
            assert_eq!(g.workers_to(0, &[1], wood), 1);
            for _ in 0..20 {
                g.workers[0].walk.advance(4.);
                g.harvest();
            }
            let g = Game::load_json(g.save_json().as_bytes()).unwrap();
            assert_eq!(g.pending(0)[1], expected);
            assert_eq!(before, (g.stock[3] + expected, g.nations[0].timber));
            let n = &g.nations[0];
            assert_eq!(
                n.trip_load(Job::Gather(0), Resource::Food, 16),
                if choice == 0 { 20 } else { 16 }
            );
            assert_eq!(
                n.trip_load(Job::Farm(42), Resource::Food, 16),
                if choice == 0 { 12 } else { 16 }
            );
            assert_eq!(n.trip_load(Job::Gather(8), Resource::Ore, 48), 48);
            assert_eq!(n.trip_load(Job::Gather(3), Resource::Timber, 48), 40);
        }
    }

    #[test]
    fn guild_construction_rewards_crews_but_costs_solo_builders_time() {
        for (crew, progress) in [(0, 0), (1, 8), (2, 23), (3, 30)] {
            let mut g = Game::new(1);
            assert!(g.adopt_heritage(0, 1));
            let p = Point(390., 330.);
            assert!(g.start(0, 'h', &[1], p));
            let id = g.sites.last().unwrap().id;
            for w in g.workers.iter_mut().take(crew) {
                w.walk = Walker::new(Point(430., 330.));
                w.job = Job::Build(id);
            }
            for _ in 0..10 {
                g.construct();
            }
            assert_eq!(g.sites.last().unwrap().work, progress);
        }
    }

    #[test]
    fn militia_armor_follows_the_founding_camp_boundary() {
        let mut g = Game::new(1);
        let camp = g.map.camps[0];
        let mut u = Squad {
            trained_age: Some(0),
            service: Default::default(),
            side: 0,
            lane: 0,
            id: g.id(),
            kind: 'n',
            walk: Walker::new(camp),
            max_hp: 10,
            hp: 10,
        };
        let base = u.effective_armor(&g);
        assert!(g.adopt_heritage(0, 2));
        for (x, extra) in [(180., 1), (181., 0)] {
            u.walk.pos = Point(camp.0 + x, camp.1);
            assert_eq!(u.effective_armor(&g), base + extra);
        }
        u.walk.pos = camp;
        g.nations[0].age = 5;
        assert!(g.choose_charter(0));
        assert!(g.choose_civic(0, 5, 2));
        assert!(g.activate_civic(0));
        assert_eq!(u.home_armor(&g), 3);
        u.walk.pos = Point(camp.0 + 181., camp.1);
        assert_eq!(u.home_armor(&g), 0);
        u.walk.pos = camp;
        u.kind = 'ô';
        assert_eq!(u.home_armor(&g), 0);
    }
}
