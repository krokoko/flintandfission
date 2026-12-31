//! Temple annex. Independent of the Workshop queue and the flood draw.
use super::*;
use proposal::Proposal;
const HALL: i32 = 25;
const PRICE: (i32, i32) = (20, 15);
const STEPS: u32 = 150;
const INSTALL: i32 = 20;
#[derive(Debug, Serialize, Deserialize, PartialEq, Copy, Clone)]
pub(super) enum School {
    Stoneworking,
    Trailcraft,
    Mixed,
}
#[derive(Default, Debug, Serialize, Deserialize)]
pub(super) struct Academy {
    pub trail: trails::Trail,
    hall: Option<u32>,
    remaining: u32,
    trained: bool,
    surveyed: bool,
    raided: bool,
    proposal: Option<Proposal>,
    school: Option<School>,
    demonstrated: bool,
    blueprint: bool,
    installation: Option<u32>,
}
impl Academy {
    pub fn occupies(&self, id: u32) -> bool {
        self.remaining > 0 && self.hall == Some(id)
    }
    pub fn installed(&self, id: u32) -> bool {
        self.installation == Some(id)
    }
    fn host(&self, p: Proposal) -> Option<u32> {
        if p.host == 'm' {
            self.hall
        } else {
            self.trail.camp
        }
    }
    fn supported(&self, sites: &[Site]) -> bool {
        self.proposal.is_some_and(|p| {
            sites
                .iter()
                .any(|b| Some(b.id) == self.host(p) && b.operating())
        })
    }
    fn active_mix(&self, sites: &[Site]) -> Option<Proposal> {
        self.proposal
            .filter(|_| self.school == Some(School::Mixed) && self.supported(sites))
    }
    pub fn scout_speed(&self, sites: &[Site]) -> f32 {
        let percent = if self.school == Some(School::Trailcraft) {
            20
        } else {
            self.active_mix(sites).map_or(0, |p| p.speed)
        };
        8.5 * (1. + f32::from(percent) / 100.)
    }
    pub fn stone_bonus(&self, sites: &[Site]) -> u32 {
        if self.school == Some(School::Stoneworking) {
            8
        } else {
            self.active_mix(sites).map_or(0, |p| u32::from(p.stone))
        }
    }
    pub fn surveyed(&mut self) {
        if self.proposal.is_none() {
            self.surveyed = true
        }
    }
    pub fn raided(&mut self) {
        if self.proposal.is_none() {
            self.raided = true
        }
    }
    fn fallback(&self, seed: u32, side: usize) -> Proposal {
        let mut p = Proposal::seeded(seed, side);
        if self.surveyed {
            p.host = 'h'
        }
        if self.raided {
            p.stone = 6;
            p.speed = 5
        }
        p
    }
    pub fn demonstrate(&mut self) {
        self.demonstrated = true
    }
    pub fn title(&self, b: &Site) -> Option<&'static str> {
        if self.trail.camp == Some(b.id) {
            return Some("Trail Camp");
        }
        if self.hall == Some(b.id) {
            return Some("Study Hall");
        }
        if !self.installed(b.id) {
            return None;
        }
        match b.kind {
            'f' => Some("Seed garden"),
            '3' => Some("Relay gate"),
            'w' => Some("Precision works"),
            _ => None,
        }
    }
    fn eligible(&self) -> bool {
        !self.trained || (self.school.is_some() && self.demonstrated && !self.blueprint)
    }
    fn refund(&self) -> (i32, i32) {
        (
            PRICE.0 * self.remaining as i32 / STEPS as i32,
            PRICE.1 * self.remaining as i32 / STEPS as i32,
        )
    }
}
impl Nation {
    fn application(&self) -> Option<char> {
        if self.research.adopted(Finding::Spans) {
            Some('3')
        } else if self.research.adopted(Finding::Hydraulics) {
            Some('w')
        } else if self.research.adopted(Finding::Irrigation) {
            Some('f')
        } else {
            None
        }
    }
}
impl Game {
    pub(super) fn valid_academies(&self) -> bool {
        self.nations.iter().enumerate().all(|(side, n)| {
            let a = &n.academy;
            let owns = |id, kind| {
                self.sites
                    .iter()
                    .any(|b| b.side == side && b.ready() && b.id == id && Some(b.kind) == kind)
            };
            self.valid_trail(side)
                && a.remaining <= STEPS
                && (!(a.trained || a.remaining > 0) || a.proposal.is_some())
                && a.proposal.is_none_or(|p| {
                    p.valid()
                        && (p.local || p == a.fallback(self.map_seed.unwrap_or_default(), side))
                })
                && (a.remaining == 0 || a.eligible())
                && (!a.demonstrated || n.application().is_some())
                && (a.school.is_none() || a.trained)
                && (!a.blueprint || (a.demonstrated && a.school.is_some()))
                && a.hall.is_none_or(|id| owns(id, Some('m')))
                && a.installation
                    .is_none_or(|id| a.blueprint && owns(id, n.application()))
                && self
                    .workers
                    .iter()
                    .filter(|w| w.side == side && matches!(w.job, Job::Scholar(_)))
                    .count()
                    <= 1
        })
    }
    pub(super) fn lose_halls(&mut self) {
        for n in &mut self.nations {
            if n.academy
                .trail
                .camp
                .is_some_and(|id| !self.sites.iter().any(|b| b.id == id))
            {
                n.academy.trail = Default::default()
            }
            for slot in [&mut n.academy.hall, &mut n.academy.installation] {
                if slot.is_some_and(|id| !self.sites.iter().any(|b| b.id == id)) {
                    *slot = None
                }
            }
        }
    }
    fn scholar(&self, side: usize) -> Option<&Worker> {
        self.workers
            .iter()
            .find(|w| w.side == side && matches!(w.job, Job::Scholar(_)))
    }
    fn attending(&self, side: usize) -> bool {
        self.scholar(side).is_some_and(|w| {
            w.cargo.is_none()
                && w.walk.route.is_empty()
                && self.sites.iter().any(|b| {
                    w.job == Job::Scholar(b.id) && b.operating() && b.pos.distance(w.walk.pos) < 45.
                })
        })
    }
    pub(super) fn venue(&self, side: usize, kind: char, preferred: u32) -> Option<&Site> {
        self.sites
            .iter()
            .filter(|b| b.side == side && b.kind == kind && b.operating())
            .min_by_key(|b| b.id != preferred)
    }
    fn dismiss(&mut self, side: usize) {
        for w in &mut self.workers {
            if w.side == side && matches!(w.job, Job::Scholar(_)) {
                w.stop_job()
            }
        }
    }
    pub(super) fn academy_order(&mut self, side: usize, key: char, preferred: u32) -> bool {
        let n = &self.nations[side];
        let a = &n.academy;
        match key {
            'h' if a.hall.is_none() && n.balance(Resource::Timber) >= HALL => {
                let Some(b) = self.venue(side, 'm', preferred) else {
                    return false;
                };
                let id = b.id;
                self.nations[side].academy.hall = Some(id);
                self.nations[side].change(Resource::Timber, -HALL);
            }
            'j' | 'a' if a.eligible() && self.scholar(side).is_none() => {
                let fund = a.remaining == 0;
                if fund
                    && (n.balance(Resource::Food) < PRICE.0
                        || n.balance(Resource::Timber) < PRICE.1)
                {
                    return false;
                }
                let Some(b) = self
                    .sites
                    .iter()
                    .find(|b| Some(b.id) == a.hall && b.operating())
                else {
                    return false;
                };
                if !self.dispatch(side, b.pos, Job::Scholar(b.id)) {
                    return false;
                }
                if fund {
                    let n = &mut self.nations[side];
                    n.change(Resource::Food, -PRICE.0);
                    n.change(Resource::Timber, -PRICE.1);
                    n.academy.remaining = STEPS;
                    let fallback = n.academy.fallback(self.map_seed.unwrap_or_default(), side);
                    n.academy.proposal.get_or_insert_with(|| {
                        if key == 'a'
                            && let Some(p) = Proposal::decode(preferred)
                        {
                            return p;
                        }
                        fallback
                    });
                }
            }
            'q' if a.remaining > 0 => {
                let (f, t) = a.refund();
                let n = &mut self.nations[side];
                n.change(Resource::Food, f);
                n.change(Resource::Timber, t);
                n.academy.remaining = 0;
                self.dismiss(side);
            }
            'v' if a.trained && a.school.is_none() && a.supported(&self.sites) => {
                self.nations[side].academy.school = Some(School::Mixed);
                self.nations[side].record.school = Some((self.time, School::Mixed));
            }
            'm' | 't' if a.trained && a.school.is_none() => {
                let school = if key == 'm' {
                    School::Stoneworking
                } else {
                    School::Trailcraft
                };
                self.nations[side].academy.school = Some(school);
                self.nations[side].record.school = Some((self.time, school));
            }
            'u' if a.blueprint
                && a.installation.is_none()
                && n.balance(Resource::Timber) >= INSTALL =>
            {
                let Some(b) = n.application().and_then(|k| self.venue(side, k, preferred)) else {
                    return false;
                };
                let id = b.id;
                self.nations[side].academy.installation = Some(id);
                self.nations[side].change(Resource::Timber, -INSTALL);
            }
            _ => return false,
        }
        self.update_profiles();
        true
    }
    pub(super) fn advance_academies(&mut self) {
        for side in 0..self.nations.len() {
            if self.nations[side].academy.remaining == 0 || !self.attending(side) {
                continue;
            }
            let progress = self.study_progress(side);
            let a = &mut self.nations[side].academy;
            a.remaining = a.remaining.saturating_sub(progress);
            if a.remaining == 0 {
                if a.trained {
                    a.blueprint = true
                } else {
                    a.trained = true
                }
                self.dismiss(side);
            }
        }
    }
    pub(super) fn computer_academy(&mut self, side: usize) {
        let n = &self.nations[side];
        let a = &n.academy;
        let key = if a.trained && a.school.is_none() {
            if a.supported(&self.sites) && !a.raided && side != 2 {
                'v'
            } else if a.raided || side == 3 || self.has(side, '4') {
                'm'
            } else {
                't'
            }
        } else if a.remaining > 0 && self.workers.iter().filter(|w| w.side == side).count() < 3 {
            'q'
        } else if a.blueprint
            && a.installation.is_none()
            && n.balance(Resource::Timber) >= INSTALL + 30
        {
            'u'
        } else if a.hall.is_none()
            && n.balance(Resource::Timber) >= HALL + 40
            && self.has(side, 'w')
        {
            'h'
        } else if a.trail.camp.is_none() && n.balance(Resource::Timber) >= 90 && a.trained {
            'c'
        } else if a.trail.camp.is_some()
            && self
                .workers
                .iter()
                .filter(|w| w.side == side && w.idle())
                .count()
                > 1
            && !a.eligible()
        {
            'p'
        } else if a.remaining > 0
            || (n.balance(Resource::Food) >= PRICE.0 + 40
                && n.balance(Resource::Timber) >= PRICE.1 + 40
                && self.workers.iter().filter(|w| w.side == side).count() >= 5)
        {
            'j'
        } else {
            return;
        };
        self.study(side, key, 0);
    }
    #[cfg(target_arch = "wasm32")]
    pub(super) fn academy_view(&self, preferred: u32) -> serde_json::Value {
        let n = &self.nations[0];
        let a = &n.academy;
        let b = self
            .sites
            .iter()
            .find(|b| Some(b.id) == a.hall && b.operating());
        serde_json::json!({
            "supported":a.supported(&self.sites),
            "trail":self.trail_view(preferred), "state":a, "total":STEPS,
            "price":PRICE,"build":HALL,"install":INSTALL,"refund":a.refund(),
            "attending":self.attending(0),"worker":self.scholar(0).map(|w|w.id),
            "candidate":b.and_then(|b|self.candidate(0,b.pos)).map(|w|w.id),
            "temple":self.venue(0,'m',preferred).map(|b|b.id),
            "target":n.application().and_then(|k|self.venue(0,k,preferred)).map(|b|b.id)
        })
    }
}

#[cfg(test)]
#[path = "academy_tests.rs"]
mod tests;

#[cfg(any(test, feature = "balance"))]
impl Academy {
    pub(super) fn field_test(&self) -> bool {
        self.demonstrated
    }
}
