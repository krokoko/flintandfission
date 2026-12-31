//! The first investigation is the spring flood. The commitment outlives its desk.
use super::*;

pub(super) const COST: (i32, i32) = (30, 25);
pub(super) const STEPS: u32 = 200;
const RULES: u8 = 1;
pub(super) const SPAN_RADIUS: f32 = 185.;

#[derive(Debug, Copy, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub(super) enum Finding {
    Irrigation,
    Spans,
    Hydraulics,
}

#[derive(Debug, Default, Copy, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub(super) struct Evidence {
    food: u32,
    timber: u32,
    ore: u32,
}
impl Evidence {
    fn draw(self, seed: u32, side: usize) -> [Finding; 2] {
        // Domain-separated counter. No draws from terrain or opponent RNGs.
        let x = u64::from(seed)
            ^ 0x464c_4f4f_4400_0001
            ^ ((side as u64) << 56)
            ^ (u64::from(self.food) << 32)
            ^ (u64::from(self.timber) << 16)
            ^ u64::from(self.ore);
        let x = (x ^ (x >> 30)).wrapping_mul(0xbf58_476d_1ce4_e5b9);
        let x = (x ^ (x >> 27)).wrapping_mul(0x94d0_49bb_1331_11eb);
        let roll = (x ^ (x >> 31)) % 100;
        let threshold = 50 + (self.food as i32 - self.timber as i32) / 8;
        let mut pair = [Finding::Irrigation, Finding::Spans];
        if roll >= threshold as u64 {
            pair.swap(0, 1);
        }
        if self.ore >= 16 {
            pair[1] = Finding::Hydraulics;
        }
        pair
    }
}

#[derive(Debug, Copy, Clone, Serialize, Deserialize, PartialEq, Eq, Default)]
pub(super) enum Stage {
    #[default]
    Open,
    Cancelled,
    Working,
    Ready,
    Banked,
    Adopted(Finding),
}

#[derive(Default, Serialize, Deserialize)]
pub(super) struct Research {
    stage: Stage,
    evidence: Evidence,
    offers: Option<[Finding; 2]>,
    rules: u8,
    remaining: u32,
    desk: Option<u32>,
}
impl Research {
    pub fn delivered(&mut self, r: Resource, amount: u32) {
        if self.stage != Stage::Open {
            return;
        }
        let counter = match r {
            Resource::Food => &mut self.evidence.food,
            Resource::Timber => &mut self.evidence.timber,
            Resource::Ore => &mut self.evidence.ore,
            _ => return,
        };
        *counter = (*counter + amount).min(240);
    }
    pub fn adopted(&self, f: Finding) -> bool {
        self.stage == Stage::Adopted(f)
    }
    pub fn span_speed(&self, sites: &[Site], side: usize, pos: Point) -> f32 {
        if self.adopted(Finding::Spans)
            && sites.iter().any(|b| {
                b.side == side
                    && b.kind == '3'
                    && b.operating()
                    && b.pos.distance(pos) <= SPAN_RADIUS
            })
        {
            1.5
        } else {
            1.
        }
    }
    pub fn occupies(&self, id: u32) -> bool {
        self.desk == Some(id)
    }
    pub fn refund(&self) -> (i32, i32) {
        (
            COST.0 * self.remaining as i32 / STEPS as i32,
            COST.1 * self.remaining as i32 / STEPS as i32,
        )
    }
    pub(super) fn reveal(&self) -> Option<[Finding; 2]> {
        if matches!(self.stage, Stage::Ready | Stage::Banked | Stage::Adopted(_)) {
            self.offers
        } else {
            None
        }
    }
    fn valid(&self, seed: u32, side: usize) -> bool {
        let e = self.evidence;
        if e.food > 240 || e.timber > 240 || e.ore > 240 {
            return false;
        }
        if self.stage == Stage::Open {
            return self.rules == 0
                && self.offers.is_none()
                && self.remaining == 0
                && self.desk.is_none();
        }
        if self.rules != RULES || self.offers != Some(e.draw(seed, side)) {
            return false;
        }
        if self.stage == Stage::Working {
            return (1..=STEPS).contains(&self.remaining);
        }
        self.remaining == 0
            && self.desk.is_none()
            && match self.stage {
                Stage::Adopted(f) => self.offers.is_some_and(|pair| pair.contains(&f)),
                _ => true,
            }
    }
}
impl Worker {
    fn available_for_study(&self, side: usize) -> bool {
        self.side == side && (self.idle() || matches!(self.job, Job::Gather(_) | Job::Farm(_)))
    }
}
impl Game {
    pub(super) fn valid_research(&self) -> bool {
        self.nations.iter().enumerate().all(|(side, n)| {
            let r = &n.research;
            r.valid(self.map_seed.unwrap_or_default(), side)
                && r.desk.is_none_or(|id| {
                    self.sites
                        .iter()
                        .any(|b| b.side == side && b.id == id && b.kind == 'w' && b.ready())
                })
                && self
                    .workers
                    .iter()
                    .filter(|w| w.side == side && matches!(w.job, Job::Study(_)))
                    .count()
                    <= 1
        })
    }
    fn researcher(&self, side: usize) -> Option<&Worker> {
        self.workers
            .iter()
            .find(|w| w.side == side && matches!(w.job, Job::Study(_)))
    }
    fn desk(&self, side: usize, preferred: u32) -> Option<&Site> {
        self.sites
            .iter()
            .filter(|b| b.side == side && b.kind == 'w' && b.operating())
            .min_by_key(|b| b.id != preferred)
    }
    #[cfg(target_arch = "wasm32")]
    pub(super) fn candidate(&self, side: usize, pos: Point) -> Option<&Worker> {
        self.workers
            .iter()
            .filter(|w| w.available_for_study(side))
            .min_by_key(|w| (!w.idle(), w.walk.pos.distance(pos) as u32, w.id))
    }
    // A near worker may be stranded behind walls. Failed route plans leave orders intact.
    pub(super) fn dispatch(&mut self, side: usize, p: Point, job: Job) -> bool {
        let paths = self.paths(side);
        let mut crew: Vec<_> = self
            .workers
            .iter_mut()
            .filter(|w| w.available_for_study(side))
            .collect();
        crew.sort_by_key(|w| (!w.idle(), w.walk.pos.distance(p) as u32, w.id));
        for w in crew {
            if w.assign(p, job, &paths, &self.map) {
                w.walk.order = self.orders.issue();
                return true;
            }
        }
        false
    }
    fn working(&self, side: usize) -> bool {
        let Some(worker) = self.researcher(side) else {
            return false;
        };
        worker.cargo.is_none()
            && worker.walk.route.is_empty()
            && self.sites.iter().any(|b| {
                worker.job == Job::Study(b.id)
                    && b.operating()
                    && worker.walk.pos.distance(b.pos) < 45.
            })
    }
    fn release_desk(&mut self, side: usize) {
        let r = &mut self.nations[side].research;
        r.desk = None;
        r.remaining = 0;
        for w in &mut self.workers {
            if w.side == side && matches!(w.job, Job::Study(_)) {
                w.stop_job();
            }
        }
    }
    pub(super) fn lose_desks(&mut self) {
        for n in &mut self.nations {
            if n.research
                .desk
                .is_some_and(|id| !self.sites.iter().any(|b| b.id == id))
            {
                n.research.desk = None;
            }
        }
    }
    pub(super) fn study(&mut self, side: usize, key: char, preferred: u32) -> bool {
        if self.result().is_some() || self.nations[side].keep <= 0 {
            return false;
        }
        if "ndy".contains(key) {
            return self.deploy(side, key, preferred);
        }
        if "cp".contains(key) {
            return self.trail_order(side, key, preferred);
        }
        if "hjqmtuav".contains(key) {
            return self.academy_order(side, key, preferred);
        }
        let n = &self.nations[side];
        let r = &n.research;
        match (key, r.stage) {
            ('f', Stage::Open | Stage::Cancelled) | ('s', Stage::Working) => {
                let fund = key == 'f';
                if self.researcher(side).is_some()
                    || fund
                        && (n.balance(Resource::Food) < COST.0
                            || n.balance(Resource::Timber) < COST.1)
                {
                    return false;
                }
                let Some(b) = self
                    .desk(side, r.desk.unwrap_or(preferred))
                    .filter(|b| r.desk.is_none_or(|id| b.id == id))
                else {
                    return false;
                };
                let (id, p) = (b.id, b.pos);
                if !self.dispatch(side, p, Job::Study(id)) {
                    return false;
                }
                let n = &mut self.nations[side];
                if fund {
                    n.change(Resource::Food, -COST.0);
                    n.change(Resource::Timber, -COST.1);
                    let r = &mut n.research;
                    r.rules = RULES;
                    r.offers.get_or_insert_with(|| {
                        r.evidence.draw(self.map_seed.unwrap_or_default(), side)
                    });
                    r.remaining = STEPS;
                    r.stage = Stage::Working;
                }
                n.research.desk = Some(id);
            }
            ('x', Stage::Working) => {
                let (food, timber) = r.refund();
                self.release_desk(side);
                let n = &mut self.nations[side];
                n.change(Resource::Food, food);
                n.change(Resource::Timber, timber);
                n.research.stage = Stage::Cancelled;
            }
            ('b', Stage::Ready) => self.nations[side].research.stage = Stage::Banked,
            ('1' | '2', Stage::Ready | Stage::Banked) => {
                let pair = r.offers.unwrap();
                let finding = pair[usize::from(key == '2')];
                self.nations[side].research.stage = Stage::Adopted(finding);
                self.nations[side].record.discovery = Some((self.time, finding));
            }
            _ => return false,
        }
        self.update_profiles();
        true
    }
    pub(super) fn can_accelerate(&self, side: usize) -> bool {
        let r = &self.nations[side].research;
        r.stage == Stage::Working && r.remaining > 1 && self.working(side)
    }
    pub(super) fn accelerate_study(&mut self, side: usize, steps: u32) -> bool {
        if !self.can_accelerate(side) {
            return false;
        }
        let r = &mut self.nations[side].research;
        r.remaining = r.remaining.saturating_sub(steps).max(1);
        true
    }
    pub(super) fn advance_research(&mut self) {
        for side in 0..self.nations.len() {
            if self.nations[side].research.stage != Stage::Working || !self.working(side) {
                continue;
            }
            let progress = self.study_progress(side);
            let r = &mut self.nations[side].research;
            r.remaining = r.remaining.saturating_sub(progress);
            if r.remaining == 0 {
                r.stage = Stage::Ready;
                self.release_desk(side);
            }
        }
    }
    pub(super) fn computer_study(&mut self, side: usize) {
        let n = &self.nations[side];
        let workers = self.workers.iter().filter(|w| w.side == side).count();
        let key = match n.research.stage {
            Stage::Open | Stage::Cancelled
                if workers >= 4
                    && n.balance(Resource::Food) >= COST.0 + 20
                    && n.balance(Resource::Timber) >= COST.1 + 15 =>
            {
                'f'
            }
            Stage::Working if workers < 2 => 'x',
            Stage::Working if self.researcher(side).is_none() => 's',
            Stage::Ready => self.choose_finding(side, n.research.offers.unwrap()),
            _ => return,
        };
        self.study(side, key, 0);
    }
    pub fn study_status(&self) -> String {
        let r = &self.nations[0].research;
        format!(
            "Spring flood · {:?} · {:.1}s · {:?} · refund {:?} · {:?} · Hall {:?}",
            r.stage,
            self.study_ticks(0, r.remaining) as f32 / 10.,
            r.evidence,
            r.refund(),
            r.reveal(),
            self.nations[0].academy
        )
    }
    #[cfg(target_arch = "wasm32")]
    pub(super) fn study_view(&self, preferred: u32) -> serde_json::Value {
        let n = &self.nations[0];
        let r = &n.research;
        let bound = r.desk.and_then(|id| self.sites.iter().find(|b| b.id == id));
        let desk = bound.or_else(|| self.desk(0, preferred));
        let worker = self.researcher(0);
        let candidate = desk
            .filter(|b| b.operating())
            .and_then(|b| self.candidate(0, b.pos));
        serde_json::json!({
            "academy":self.academy_view(preferred),"stage":r.stage,"evidence":r.evidence,"offers":r.reveal(),"cost":COST,"refund":r.refund(),
            "total":STEPS,"remaining":r.remaining,"desk":desk.map(|b|b.id),"worker":worker.map(|w|w.id),
            "offline":desk.is_some_and(|b|!b.operating()),"spanRadius":SPAN_RADIUS,"oreRadius":engineering::EXTRACTOR_RADIUS,
            "candidate":candidate.map(|w|w.id),"working":self.working(0)
        })
    }
}

#[cfg(test)]
#[path = "research_tests.rs"]
mod tests;
