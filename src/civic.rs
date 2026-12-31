//! Civic choices belong to the nation. Activation timing uses simulation seconds and tenths.
use super::*;
#[cfg(target_arch = "wasm32")]
use serde_json::{Value, json};

const FEUDAL: usize = 5;
const STEAM: usize = 8;

#[derive(Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Debug)]
pub(super) enum Hall {
    Quay,
    Relay,
    Works,
    Watch,
}
use Hall::*;

#[derive(Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Debug)]
enum Reform {
    Shifts,
    Dispatch,
    Salvage,
}
use Reform::*;
const REFORMS: [Reform; 3] = [Shifts, Dispatch, Salvage];

impl Hall {
    fn name(self) -> &'static str {
        match self {
            Quay => "Harbor guild",
            Relay => "Relay house",
            Works => "Masons’ yard",
            Watch => "Beacon tower",
        }
    }
    #[cfg(target_arch = "wasm32")]
    fn effect(self) -> &'static str {
        match self {
            Quay => "Fast freight · Loaded workers move 60% faster",
            Relay => "Fresh mounts · All workers move 30% faster",
            Works => "Raise the frame · Double new construction speed with a crew",
            Watch => "Sound the alarm · +2 armor for non-vehicle fighters within 180 of home",
        }
    }
}
impl Reform {
    fn name(self) -> &'static str {
        match self {
            Shifts => "Night shifts",
            Dispatch => "Telegraph",
            Salvage => "Reclaimed timber",
        }
    }
}

#[derive(Debug, Default, Serialize, Deserialize, PartialEq, Eq)]
pub(super) struct Civic {
    pub charter_at: Option<u32>,
    hall: Option<(u32, Hall)>,
    reform: Option<(u32, Reform)>,
    last: Option<u32>,
    // Older saves started the timer on the whole-second boundary.
    #[serde(default)]
    last_phase: u8,
    pub(super) uses: u32,
}
impl Civic {
    pub fn empty(&self) -> bool {
        self == &Self::default()
    }
    pub fn hall(&self) -> Option<Hall> {
        self.hall.map(|(_, h)| h)
    }
    fn terms(reform: Option<Reform>) -> (i32, u32, u32) {
        match reform {
            None => (12, 25, 90),
            Some(Shifts) => (12, 45, 90),
            Some(Dispatch) => (12, 25, 55),
            Some(Salvage) => (0, 25, 90),
        }
    }
    fn next_terms(&self) -> (i32, u32, u32) {
        Self::terms(self.reform.map(|(_, r)| r))
    }
    // A reform cannot extend, shorten or reset a previously paid order.
    fn clocks(&self, now: u32, phase: u8) -> (u32, u32) {
        let Some(last) = self.last else { return (0, 0) };
        let (_, duration, cycle) =
            Self::terms(self.reform.filter(|(at, _)| *at <= last).map(|(_, r)| r));
        // Round remaining time up for display. A cycle ends only at the
        // same tenth of a second that it began.
        let elapsed = now
            .saturating_sub(last)
            .saturating_sub(u32::from(phase < self.last_phase));
        (
            duration.saturating_sub(elapsed),
            cycle.saturating_sub(elapsed),
        )
    }
    fn valid_uses(&self, now: u32, phase: u8) -> bool {
        let Some(last) = self.last else {
            return self.uses == 0 && self.last_phase == 0;
        };
        let Some((start, _)) = self.hall else {
            return false;
        };
        if self.last_phase >= 10 || (last, self.last_phase) > (now, phase) || last < start {
            return false;
        }
        // Count the earliest possible starts on each side of a reform.
        // A pre-reform use still consumes its entire original interval.
        let base = Self::terms(None).2;
        let max_uses = if let Some((at, reform)) = self.reform.filter(|(at, _)| *at <= last) {
            let prior = at.saturating_sub(start).div_ceil(base);
            let next = at.max(start + prior * base);
            prior
                + if next <= last {
                    1 + (last - next) / Self::terms(Some(reform)).2
                } else {
                    0
                }
        } else {
            1 + (last - start) / base
        };
        (1..=max_uses).contains(&self.uses)
    }
    pub fn active(&self, now: u32, phase: u8) -> Option<Hall> {
        self.hall().filter(|_| self.clocks(now, phase).0 > 0)
    }
    pub fn pace(&self, now: u32, phase: u8, loaded: bool) -> f32 {
        match self.active(now, phase) {
            Some(Quay) if loaded => 1.6,
            Some(Relay) => 1.3,
            _ => 1.,
        }
    }
}

impl Nation {
    fn milestone(&self) -> Option<usize> {
        if self.keep <= 0 || self.charter.is_none() {
            return None;
        }
        if self.age >= FEUDAL && self.civic.hall.is_none() {
            Some(FEUDAL)
        } else if self.age >= STEAM && self.civic.reform.is_none() {
            Some(STEAM)
        } else {
            None
        }
    }
    pub(super) fn history(&self) -> Vec<(Option<u32>, &'static str)> {
        let mut events = Vec::new();
        if let Some(i) = self.heritage_index() {
            events.push((Some(0), heritage::CHOICES[i].0));
        }
        if let Some(c) = self.charter {
            events.push((self.civic.charter_at, c.name()));
        }
        if let Some((t, h)) = self.civic.hall {
            events.push((Some(t), h.name()));
        }
        if let Some((t, r)) = self.civic.reform {
            events.push((Some(t), r.name()));
        }
        events
    }
}

impl Game {
    fn halls(&self) -> [Hall; 3] {
        let transport = if self.map.river.is_some() || !self.map.sea.is_empty() {
            Quay
        } else {
            Relay
        };
        [transport, Works, Watch]
    }

    // The caller names the milestone so replaying a click cannot buy the next one.
    pub fn choose_civic(&mut self, side: usize, age: usize, index: usize) -> bool {
        if self.result().is_some()
            || self.nations.get(side).and_then(Nation::milestone) != Some(age)
        {
            return false;
        }
        if age == FEUDAL {
            let Some(&h) = self.halls().get(index) else {
                return false;
            };
            self.nations[side].civic.hall = Some((self.time, h));
        } else {
            let Some(&r) = REFORMS.get(index) else {
                return false;
            };
            let c = &mut self.nations[side].civic;
            if c.last == Some(self.time) {
                return false;
            }
            c.reform = Some((self.time, r));
        }
        true
    }
    pub fn activate_civic(&mut self, side: usize) -> bool {
        if self.result().is_some() {
            return false;
        }
        let Some(n) = self.nations.get_mut(side) else {
            return false;
        };
        let (cost, _, _) = n.civic.next_terms();
        if n.keep <= 0
            || n.civic.hall.is_none()
            || n.civic.clocks(self.time, self.phase).1 != 0
            || n.balance(Resource::Timber) < cost
        {
            return false;
        }
        n.change(Resource::Timber, -cost);
        n.civic.last = Some(self.time);
        n.civic.last_phase = self.phase;
        n.civic.uses += 1;
        true
    }
    pub(super) fn civic_orders(&mut self, side: usize, doctrine: strategy::Doctrine, danger: bool) {
        use strategy::Doctrine::*;
        if let Some(age) = self.nations[side].milestone() {
            let pick = match (age, doctrine) {
                (FEUDAL, Warden) => 2,
                (FEUDAL, Scholar) => 1,
                (FEUDAL, _) => 0,
                (_, Pioneer) => 2,
                (_, Vanguard) => 1,
                _ => 0,
            };
            self.choose_civic(side, age, pick);
        }
        let n = &self.nations[side];
        let Some(hall) = n.civic.hall() else { return };
        let cost = n.civic.next_terms().0;
        if n.civic.clocks(self.time, self.phase).1 > 0 || (cost > 0 && n.timber < cost + 30) {
            return;
        }
        let useful = match hall {
            Watch => {
                danger
                    && self
                        .units
                        .iter()
                        .any(|u| u.side == side && u.guards_home(self))
            }
            Works => self
                .sites
                .iter()
                .any(|s| s.side == side && !s.ready() && s.work_crew(self).0 > 0),
            Quay | Relay => self
                .workers
                .iter()
                .any(|w| w.side == side && w.cargo.is_some()),
        };
        if useful {
            self.activate_civic(side);
        }
    }

    pub(super) fn valid_civics(&self) -> bool {
        self.nations.iter().all(|n| {
            let c = &n.civic;
            // Orders precede combat on the whole-second boundary. A nation
            // may act on its last tick, even if the match continues without it.
            let (end, phase) = n.record.fall.map_or((self.time, self.phase), |t| (t, 0));
            // Late starts omit earlier epoch entries. Enforce every known
            // transition, without inventing dates for imported charters.
            let reached = |age: usize, at: u32| {
                n.age >= age
                    && at <= end
                    && n.record
                        .epochs
                        .iter()
                        .all(|&(time, epoch)| epoch > age || time <= at)
            };
            c.charter_at
                .is_none_or(|at| n.charter.is_some() && reached(heritage::IRON_AGE, at))
                && c.hall.is_none_or(|(at, h)| {
                    n.charter.is_some()
                        && reached(FEUDAL, at)
                        && at >= c.charter_at.unwrap_or(0)
                        && self.halls().contains(&h)
                })
                && c.reform.is_none_or(|(at, _)| {
                    reached(STEAM, at) && c.hall.is_some_and(|(t, _)| t <= at)
                })
                && c.valid_uses(end, phase)
        })
    }

    #[cfg(target_arch = "wasm32")]
    pub(super) fn civic_view(&self) -> Value {
        let n = &self.nations[0];
        let c = &n.civic;
        let stage = n.milestone();
        let choices = match stage {
            Some(FEUDAL) => {
                json!(
                    self.halls()
                        .map(|h| (h.name(), h.effect(), Civic::terms(None), h))
                )
            }
            Some(STEAM) => json!(REFORMS.map(|r| (r.name(), "", Civic::terms(Some(r))))),
            _ => Value::Null,
        };
        json!({"stage":stage,"choices":choices,"history":n.history(),"uses":c.uses,
            "geography":if self.map.river.is_some(){"River"}else if self.map.sea.is_empty(){"Inland"}else{"Coast"},
            "transport":self.halls()[0].name(),
            "terms":c.next_terms(),"clock":c.clocks(self.time, self.phase),"effect":c.hall().map(Hall::effect),
            "wait":c.last==Some(self.time),"affordable":n.balance(Resource::Timber)>=c.next_terms().0})
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn opening(age: usize) -> Game {
        let mut g = Game::new(42);
        assert!(g.opening_epoch(age));
        assert!(g.found_civilizations(2));
        assert!(g.choose_charter(0));
        g
    }

    #[test]
    fn every_activation_phase_grants_250_steps_and_waits_900() {
        for start in 0..10 {
            let mut g = opening(FEUDAL);
            assert!(g.choose_civic(0, FEUDAL, 0));
            g.phase = start;
            assert!(g.activate_civic(0));
            for elapsed in 0..900 {
                let c = &g.nations[0].civic;
                assert_eq!(c.active(g.time, g.phase).is_some(), elapsed < 250);
                assert!(c.clocks(g.time, g.phase).1 > 0);
                g.step_with(|_| {});
            }
            assert!(g.activate_civic(0));
        }
    }

    #[test]
    fn older_landmark_saves_default_to_whole_seconds() {
        let mut g = opening(FEUDAL);
        assert!(g.choose_civic(0, FEUDAL, 2));
        assert!(g.activate_civic(0));
        let mut save = serde_json::to_value(&g).unwrap();
        let civic = save["nations"][0]["civic"].as_object_mut().unwrap();
        civic.remove("last_phase");
        let old = Game::load_json(save.to_string().as_bytes()).unwrap();
        assert_eq!(old.nations[0].civic.clocks(0, 0), (25, 90));
        save["nations"][0]["civic"]["last_phase"] = serde_json::json!(1);
        assert!(Game::load_json(save.to_string().as_bytes()).is_none());
    }

    #[test]
    fn late_activation_gets_the_full_cooldown_even_after_reload() {
        let mut g = opening(STEAM);
        assert!(g.choose_civic(0, FEUDAL, 0));
        assert!(g.choose_civic(0, STEAM, 1));
        g.phase = 9;
        assert!(g.activate_civic(0));
        let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
        g.time = 55;
        g.phase = 8;
        assert!(!g.activate_civic(0));
        g.phase = 9;
        assert!(g.activate_civic(0));
    }

    #[test]
    fn reject_activation_counts_that_predate_telegraph() {
        let mut g = opening(STEAM);
        assert!(g.choose_civic(0, FEUDAL, 2));
        g.time = 55;
        assert!(g.choose_civic(0, STEAM, 1));
        assert!(g.activate_civic(0));
        g.nations[0].civic.uses = 2;
        assert!(Game::load_json(g.save_json().as_bytes()).is_none());
    }

    #[test]
    fn reject_history_after_fall_but_allow_orders_in_the_last_battle() {
        let mut g = opening(STEAM);
        g.time = 10;
        assert!(g.choose_civic(0, FEUDAL, 1));
        assert!(g.activate_civic(0));
        g.nations[0].record.fall = Some(10);
        g.time = 12;
        assert!(g.valid_civics());
        g.nations[0].civic.last_phase = 1;
        assert!(!g.valid_civics());
        g.nations[0].civic.last_phase = 0;
        g.nations[0].civic.reform = Some((11, Dispatch));
        assert!(!g.valid_civics());
        g.nations[0].civic.reform = None;
        g.nations[0].civic.last = None;
        g.nations[0].civic.uses = 0;
        g.nations[0].record.fall = Some(9);
        assert!(!g.valid_civics());
    }

    #[test]
    fn reject_decisions_before_the_corresponding_epoch() {
        let mut g = opening(STEAM);
        g.time = 80;
        assert!(g.choose_civic(0, FEUDAL, 1));
        assert!(g.choose_civic(0, STEAM, 0));
        g.nations[0].record.epochs.push((50, FEUDAL));
        assert!(Game::load_json(g.save_json().as_bytes()).is_some());
        g.nations[0].civic.hall = Some((49, Works));
        assert!(Game::load_json(g.save_json().as_bytes()).is_none());
    }

    #[test]
    fn choices_are_ordered_and_reach_the_end_report() {
        let mut g = opening(3);
        assert!(!g.choose_civic(0, FEUDAL, 0));
        assert!(!g.activate_civic(0));
        g.nations[0].age = FEUDAL;
        assert!(!g.choose_civic(0, FEUDAL, 3));
        assert!(!g.choose_civic(8, FEUDAL, 0));
        g.time = 4;
        assert!(g.choose_civic(0, FEUDAL, 2));
        assert!(!g.choose_civic(0, STEAM, 0));
        g.nations[0].age = STEAM;
        assert!(!g.choose_civic(0, FEUDAL, 0));
        assert!(!g.choose_civic(0, STEAM, 3));
        g.time = 12;
        assert!(g.choose_civic(0, STEAM, 1));
        assert!(!g.choose_civic(0, STEAM, 2));
        assert!(g.surrender());
        assert!(!g.activate_civic(0));
        let history = &g.report().unwrap()["sides"][0]["history"];
        assert_eq!(
            *history,
            serde_json::json!([
                [0, "Town Militia"],
                [0, "Granaries"],
                [4, "Beacon tower"],
                [12, "Telegraph"]
            ])
        );
    }

    #[test]
    fn transport_follows_land_and_loaded_workers() {
        for (size, ocean, expected) in [(0, 0, Quay), (1, 0, Relay), (1, 1, Quay)] {
            let mut g = Game::frontier(
                42,
                1,
                size,
                map::Terrain {
                    ocean,
                    ..Default::default()
                },
            );
            assert!(g.opening_epoch(FEUDAL));
            assert!(!g.choose_civic(0, FEUDAL, 0));
            assert!(g.found_civilizations(1));
            assert!(g.choose_charter(1));
            assert!(g.choose_civic(0, FEUDAL, 0));
            assert!(g.activate_civic(0));
            assert_eq!(g.nations[0].civic.active(0, 0), Some(expected));
            let c = &g.nations[0].civic;
            assert_eq!(
                c.pace(24, 0, true),
                if expected == Quay { 1.6 } else { 1.3 }
            );
            assert_eq!(
                c.pace(24, 0, false),
                if expected == Quay { 1. } else { 1.3 }
            );
            assert_eq!(c.pace(25, 0, true), 1.);
            assert!(Game::load_json(g.save_json().as_bytes()).is_some());
            g.nations[0].civic.hall = Some((0, if expected == Quay { Relay } else { Quay }));
            assert!(Game::load_json(g.save_json().as_bytes()).is_none());
        }
    }

    #[test]
    fn activation_is_paid_once_and_survives_reload() {
        for (i, cost, duration, cycle) in [(0, 12, 45, 90), (1, 12, 25, 55), (2, 0, 25, 90)] {
            let mut g = opening(STEAM);
            assert!(g.choose_civic(0, FEUDAL, 1));
            assert!(g.choose_civic(0, STEAM, i));
            g.nations[0].timber = 0;
            if cost > 0 {
                assert!(!g.activate_civic(0));
            }
            g.nations[0].timber = cost;
            assert!(g.activate_civic(0));
            assert_eq!(g.nations[0].timber, 0);
            let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
            assert_eq!(g.nations[0].civic.clocks(0, 0), (duration, cycle));
            assert_eq!(g.nations[0].civic.active(duration, 0), None);
            g.nations[0].timber = 12;
            g.time = cycle - 1;
            assert!(!g.activate_civic(0));
            assert_eq!(g.nations[0].timber, 12);
            g.time = cycle;
            assert!(g.activate_civic(0));
            assert_eq!(g.nations[0].civic.uses, 2);
            g.nations[0].civic.last = Some(cycle + 1);
            assert!(Game::load_json(g.save_json().as_bytes()).is_none());
        }
    }

    #[test]
    fn later_reform_does_not_reset_the_current_cycle() {
        let mut g = opening(STEAM);
        assert!(g.choose_civic(0, FEUDAL, 1));
        assert!(g.activate_civic(0));
        assert!(!g.choose_civic(0, STEAM, 1));
        g.tick();
        assert!(g.choose_civic(0, STEAM, 1));
        assert_eq!(g.nations[0].civic.clocks(1, 0), (24, 89));
        g.time = 90;
        assert!(g.activate_civic(0));
        assert_eq!(g.nations[0].civic.clocks(90, 0), (25, 55));
    }

    #[test]
    fn masons_must_have_a_crew_and_expire() {
        let mut g = opening(FEUDAL);
        assert!(g.choose_civic(0, FEUDAL, 1));
        assert!(g.activate_civic(0));
        assert!(g.start(0, 'h', &[1], Point(390., 330.)));
        let id = g.sites.last().unwrap().id;
        g.workers[0].stop_job();
        g.construct();
        assert_eq!(g.sites.last().unwrap().work, 0);
        g.workers[0].walk = Walker::new(Point(430., 330.));
        g.workers[0].job = Job::Build(id);
        g.construct();
        assert_eq!(g.sites.last().unwrap().work, 2);
        g.time = 25;
        g.construct();
        assert_eq!(g.sites.last().unwrap().work, 3);
    }
}
