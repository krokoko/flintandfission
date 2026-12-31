//! Local skirmish simulation. All orders are validated here for both sides.
use serde::{Deserialize, Serialize};
mod aftermath;
mod aviation;
#[cfg(any(test, feature = "balance"))]
pub mod balance;
mod bronze;
mod campaign;
mod cancellation;
mod citizens;
mod civic;
mod combat;
mod commands;
mod crossings;
mod discoveries;
mod economy;
mod education;
mod engineering;
mod epochs;
#[cfg(any(test, feature = "balance"))]
pub mod manual;
mod medicine;
mod orbit;
mod payments;
mod power;
mod siege;
#[cfg(any(test, feature = "balance"))]
pub mod trials;
mod unit_research;
mod vehicles;
use epochs::AGES;
mod logistics;
mod pontoon;
mod strategy;
mod tactics;
use engineering::Works;
mod academy;
mod facilities;
mod field;
mod frontier;
mod proposal;
mod relations;
mod research;
pub mod rules;
mod transport;
use research::Finding;
mod outlook;
mod trails;
mod water;
mod weather;
mod workforce;
use economy::Ledger;
pub use economy::Resource;
use relations::hostile;
mod harvest;
mod heritage;
mod heroes;
use harvest::*;
mod map;
mod navigation;
mod opponent;
mod ordnance;
mod persistence;
mod regions;
mod rift;
mod scouting;
mod settlement;
#[cfg(target_arch = "wasm32")]
mod view;
mod walls;
use field::*;
use settlement::*;
pub const OPENING: &str = "Flint & Fission | Prehistoric Age | 1 Settlement | 5 Citizens | No army";

#[derive(Serialize, Deserialize)]
struct Squad {
    #[serde(default)]
    trained_age: Option<usize>,
    #[serde(default)]
    service: bronze::Service,
    side: usize,
    lane: usize,
    id: u32,
    kind: char,
    walk: Walker,
    max_hp: i32,
    hp: i32,
}
#[derive(Serialize, Deserialize)]
pub struct Nation {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub(crate) heritage: Option<heritage::Heritage>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    charter: Option<heritage::Charter>,
    #[serde(default, skip_serializing_if = "civic::Civic::empty")]
    civic: civic::Civic,
    #[serde(default)]
    surveyed: u8,
    #[serde(default)]
    program: unit_research::Program,
    #[serde(default)]
    record: aftermath::Record,
    #[serde(default)]
    pub godmode: bool,
    #[serde(default)]
    research: research::Research,
    #[serde(default)]
    academy: academy::Academy,
    #[serde(default)]
    orbit: orbit::Orbit,
    #[serde(default)]
    pub ledger: Ledger,
    pub keep: i32,
    pub food: i32,
    pub timber: i32,
    pub age: usize,
    #[serde(default)]
    pub advancement: u32,
}
/// Zero denotes a unit that has never received an order.
#[derive(Default, Serialize, Deserialize)]
#[serde(transparent)]
struct OrderSequence(u64);

impl OrderSequence {
    fn issue(&mut self) -> u64 {
        self.0 += 1;
        self.0
    }
}

#[derive(Serialize, Deserialize)]
pub struct Game {
    #[serde(default)]
    epoch_health: bool,
    #[cfg(any(test, feature = "balance"))]
    #[serde(skip)]
    observation: trials::Observation,
    #[cfg(any(test, feature = "balance"))]
    #[serde(skip)]
    siege_losses: Vec<u32>,
    #[cfg(any(test, feature = "balance"))]
    #[serde(skip)]
    siege_cover: [[u32; 3]; 4],
    #[cfg(any(test, feature = "balance"))]
    #[serde(skip)]
    raid_orders: [u32; 4],
    #[serde(default)]
    record_since: Option<u32>,
    #[serde(default)]
    salvage: Vec<aftermath::Salvage>,
    #[serde(default)]
    surrendered: bool,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    recon: Vec<scouting::Recon>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    contacts: Vec<scouting::Contacts>,
    #[serde(default = "stocks")]
    stock: Vec<u32>,
    #[serde(default)]
    herd_steps: Vec<i8>,
    #[serde(default)]
    map_seed: Option<u32>,
    #[serde(default)]
    distributed_starts: bool,
    #[serde(default)]
    balanced_starts: bool,
    #[serde(default)]
    dynamic_weather: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    prepared: Option<u8>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    frontier: Option<frontier::Frontier>,
    #[serde(skip)]
    map: map::Battlefield,
    difficulty: u8,
    #[serde(default)]
    rules: rules::Rules,
    pub nations: Vec<Nation>,
    #[serde(default)]
    size: u8,
    #[serde(default)]
    terrain: map::Terrain,
    pub time: u32,
    #[serde(default)]
    rift: rift::Network,
    #[serde(default)]
    arsenal: facilities::Arsenal,
    #[serde(default)]
    freight: transport::Fleet,
    units: Vec<Squad>,
    workers: Vec<Worker>,
    sites: Vec<Site>,
    next_id: u32,
    #[serde(default)]
    orders: OrderSequence,
    #[serde(default)]
    truces: [u8; 4],
    #[serde(default, skip_serializing_if = "Option::is_none")]
    passage: Option<relations::Passage>,
    #[serde(default)]
    strikes: Vec<ordnance::Strike>,
    // Treatment counts from the last combat tick, retained like visible strikes.
    #[serde(default, skip_serializing_if = "std::collections::BTreeMap::is_empty")]
    ward_visits: std::collections::BTreeMap<u32, u32>,
    #[serde(default)]
    crossings: crossings::Crossings,
    #[serde(default)]
    pontoon: Option<pontoon::Project>,
    #[serde(default)]
    water: water::Water,
    phase: u8,
    seed: u64,
}
const OPENING_CREW: [(f32, f32); 5] = [
    (303., 285.),
    (315., 331.),
    (302., 383.),
    (234., 414.),
    (161., 389.),
];

impl Game {
    pub fn new(seed: u64) -> Self {
        Self::skirmish(seed, 1, 0)
    }
    pub fn skirmish(seed: u64, rivals: usize, size: u8) -> Self {
        Self::frontier(seed, rivals, size, Default::default())
    }
    fn frontier(seed: u64, rivals: usize, size: u8, terrain: map::Terrain) -> Self {
        Self::opening_map(seed, rivals, size, terrain, true)
    }
    fn opening_map(
        seed: u64,
        rivals: usize,
        size: u8,
        terrain: map::Terrain,
        balance: bool,
    ) -> Self {
        let terrain = if size == 0 {
            Default::default()
        } else {
            terrain
        };
        let size = size.min(3);
        let sides = 1 + rivals.min(if size == 0 { 1 } else { 3 });
        let balanced_starts = balance && size >= 2 && sides >= 3;
        let mut map =
            map::Battlefield::create(Some(seed as u32), size, sides, terrain, balanced_starts);
        if size != 0 {
            map.distribute_starts(seed as u32);
        }
        map.survey();
        let mut g = Self {
            epoch_health: true,
            #[cfg(any(test, feature = "balance"))]
            observation: Default::default(),
            #[cfg(any(test, feature = "balance"))]
            siege_losses: Vec::new(),
            #[cfg(any(test, feature = "balance"))]
            siege_cover: Default::default(),
            #[cfg(any(test, feature = "balance"))]
            raid_orders: Default::default(),
            recon: vec![],
            contacts: vec![],
            record_since: Some(0),
            salvage: vec![],
            surrendered: false,
            size,
            terrain,
            map_seed: Some(seed as u32),
            distributed_starts: size != 0,
            balanced_starts,
            dynamic_weather: false,
            frontier: Some(frontier::Frontier::new(&map, seed as u32)),
            prepared: None,
            herd_steps: vec![0; (map.organic + 2) / 4],
            stock: (0..map.deposits.len())
                .map(|i| map.resource(i).capacity())
                .collect(),
            orders: OrderSequence::default(),
            truces: [0; 4],
            passage: None,
            map,
            difficulty: 1,
            rules: Default::default(),
            nations: (0..sides)
                .map(|_| Nation {
                    heritage: None,
                    charter: None,
                    civic: Default::default(),
                    surveyed: 0,
                    godmode: false,
                    program: Default::default(),
                    record: Default::default(),
                    research: Default::default(),
                    academy: Default::default(),
                    orbit: Default::default(),
                    ledger: Ledger::default(),
                    keep: 100,
                    food: 75,
                    timber: 110,
                    age: 0,
                    advancement: 0,
                })
                .collect(),
            time: 0,
            units: vec![],
            workers: vec![],
            sites: vec![],
            next_id: 1,
            rift: Default::default(),
            arsenal: Default::default(),
            freight: Default::default(),
            strikes: vec![],
            ward_visits: Default::default(),
            crossings: Default::default(),
            pontoon: None,
            water: Default::default(),
            phase: 0,
            seed,
        };
        for side in 0..sides {
            for (x, y) in OPENING_CREW {
                g.citizen(side, g.map.local(side, Point(x, y)));
            }
        }
        for (side, pos) in g.map.camps.clone().into_iter().enumerate() {
            let id = g.id();
            g.sites.push(Site {
                works: Works::default(),
                side,
                pos,
                id,
                fortified: false,
                yield_left: farm_stock(),
                kind: 'v',
                work: 100,
                damage: 0,
                queue: Default::default(),
                level: 0,
            });
        }
        g.update_profiles();
        g
    }
    fn id(&mut self) -> u32 {
        let id = self.next_id;
        self.next_id += 1;
        id
    }
    fn citizen(&mut self, side: usize, pos: Point) {
        let id = self.id();
        self.workers.push(Worker {
            engineer: false,
            kit: false,
            side,
            id,
            walk: Walker::new(pos),
            cargo: None,
            progress: 0,
            previous: None,
            profile: Default::default(),
            job: Job::Idle,
            hp: field::citizen_hp(),
        });
    }
    pub fn result(&self) -> Option<&'static str> {
        if self.surrendered {
            return Some("Surrendered");
        }
        if self.nations.len() == 1 {
            return (self.nations[0].keep <= 0).then_some("Defeat");
        }
        #[cfg(any(test, feature = "balance"))]
        if self.observation != trials::Observation::Player
            && self.nations.iter().filter(|n| n.keep > 0).nth(1).is_some()
        {
            return None;
        }
        match (
            self.nations[0].keep <= 0,
            self.nations
                .iter()
                .enumerate()
                .all(|(side, n)| n.keep <= 0 || self.rules.team(side) == 0),
        ) {
            (true, true) if self.nations.iter().any(|n| n.keep > 0) => Some("Victory"),
            (true, true) => Some("Draw"),
            (true, false) => Some("Defeat"),
            (false, true) => Some("Victory"),
            _ => self.objective_result(),
        }
    }
    pub fn set_difficulty(&mut self, level: u8) {
        self.difficulty = level.min(2)
    }
    pub fn tick(&mut self) {
        for _ in 0..10 {
            self.step()
        }
    }
    pub fn step(&mut self) {
        self.step_with(|g| {
            for side in 1..g.nations.len() {
                if g.nations[side].keep > 0 {
                    g.computer(side);
                }
            }
        })
    }
    fn step_with(&mut self, orders: impl FnOnce(&mut Self)) {
        if self.result().is_some() {
            return;
        }
        self.advance_pontoon();
        self.walk_workers();
        self.advance_trails();
        self.harvest();
        self.fish();
        self.march();
        self.move_wardens();
        self.visit_ruin();
        self.pursue_raiders();
        let start_phase = self.phase;
        self.phase = (self.phase + 1) % 10;
        // Count elapsed time before production can trigger a fresh warning.
        self.water.advance_warning();
        for nation in &mut self.nations {
            if nation.keep > 0 && nation.advancement > 0 {
                nation.advancement -= 1;
                if nation.advancement == 0 {
                    nation.age += 1;
                    nation.keep += 5;
                    nation.record.epochs.push((self.time, nation.age));
                }
            }
        }
        self.produce();
        self.advance_research();
        self.advance_programs();
        self.advance_academies();
        self.construct_at(start_phase);
        if self.phase == 0 {
            self.time += 1;
            self.expire_passage();
            self.advance_outlook();
            self.food_year();
            self.seasons();
            self.maintain_bridges();
            self.coppice();
            self.filter_water();
            // Resolve simultaneous combat, but accept no fresh spending at the cutoff.
            if self.objective_result().is_none() {
                orders(self);
            }
            self.gates();
            self.machine_cycle();
            self.battle();
            self.generate_energy();
        }
        self.sink_transports();
        self.update_profiles();
    }
    pub fn lane(&self, lane: usize) -> String {
        let mut cells = ['·'; 21];
        for u in self.units.iter().filter(|u| u.lane == lane) {
            cells[((u.walk.pos.0 - 220.) / 50.).round().clamp(0., 20.) as usize] =
                if u.side == 0 { '▶' } else { '◀' }
        }
        cells.iter().collect()
    }
}
#[cfg(test)]
mod properties;
#[cfg(test)]
mod tests;

#[cfg(test)]
mod skirmish_tests;

#[cfg(test)]
mod economy_tests;

#[cfg(test)]
mod engineering_tests;

#[cfg(test)]
mod logistics_tests;
