//! One founding choice per nation. Existing saves begin without a tradition.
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

impl Game {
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
        capacity
            .saturating_add_signed(change)
            .min(load_limit(resource))
    }
}

impl Squad {
    pub(super) fn home_armor(&self, g: &Game) -> i32 {
        i32::from(
            g.nations[self.side].heritage == Some(Militia)
                && epochs::fighter(self.kind)
                && !vehicles::vehicle(self.kind)
                && self.walk.pos.distance(g.map.camps[self.side]) <= 180.,
        )
    }
}

#[cfg(test)]
mod tests {
    use super::*;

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
        u.kind = 'ô';
        assert_eq!(u.home_armor(&g), 0);
    }
}
