//! A shared temporary deck. Close admissions before dismantling under traffic.
use super::*;
const KIT: i32 = 15;
const TIMBER: i32 = 10;
const BUILD: u32 = 100;
const LIFE: u32 = 900;

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
pub(super) struct Project {
    side: usize,
    lane: usize,
    bank: usize,
    work: u32,
    life: u32,
}
impl Project {
    fn end(self) -> Point {
        bridge(self.lane)[2 * self.bank]
    }
    fn refund(self) -> i32 {
        TIMBER * self.work as i32 / BUILD as i32
    }
}
impl Game {
    pub(super) fn open_span(&self) -> Option<usize> {
        self.pontoon.filter(|p| p.life > 0).map(|p| p.lane)
    }
    fn builders_for(&self, side: usize, preferred: u32) -> Vec<u32> {
        let mut available: Vec<_> = self
            .workers
            .iter()
            .filter(|w| {
                w.side == side
                    && w.engineer
                    && w.walk.pos.land()
                    && w.cargo.is_none()
                    && (w.idle() || matches!(w.job, Job::Gather(_) | Job::Farm(_)))
            })
            .collect();
        available.sort_by_key(|w| (w.id != preferred, !w.kit, !w.idle(), w.id));
        available.into_iter().map(|w| w.id).collect()
    }
    fn assembling(&self) -> bool {
        self.workers.iter().any(|w| w.job == Job::Bridge)
    }
    pub(super) fn deploy(&mut self, side: usize, key: char, preferred: u32) -> bool {
        if self.size != 0 || !self.nations[side].research.adopted(Finding::Spans) {
            return false;
        }
        if key == 'y' {
            let Some(p) = self.pontoon.filter(|p| p.side == side && p.work > 0) else {
                return false;
            };
            self.nations[side].change(Resource::Timber, p.refund());
            self.pontoon = None;
            for w in &mut self.workers {
                if w.job == Job::Bridge {
                    w.stop_job()
                }
            }
            self.update_profiles();
            return true;
        }
        let lane = if key == 'n' { 2 } else { 3 };
        if self.assembling()
            || self
                .pontoon
                .is_some_and(|p| p.side != side || p.work == 0 || p.lane != lane)
        {
            return false;
        }
        let paths = self.paths(side);
        for id in self.builders_for(side, preferred) {
            let w = self.workers.iter_mut().find(|w| w.id == id).unwrap();
            let p = self.pontoon.unwrap_or(Project {
                side,
                lane,
                bank: w.walk.pos.bank().unwrap(),
                work: BUILD,
                life: 0,
            });
            let price =
                if w.kit { 0 } else { KIT } + if self.pontoon.is_none() { TIMBER } else { 0 };
            if self.nations[side].balance(Resource::Timber) < price
                || w.walk.plan(p.end(), None, &paths).is_none()
            {
                continue;
            }
            self.nations[side].change(Resource::Timber, -price);
            w.kit = true;
            w.switch_job(Job::Bridge);
            w.progress = 0;
            w.walk.order = self.orders.issue();
            self.pontoon = Some(p);
            self.update_profiles();
            return true;
        }
        false
    }
    pub(super) fn advance_pontoon(&mut self) {
        let Some(mut p) = self.pontoon else { return };
        if p.work > 0 {
            if let Some(w) = self.workers.iter_mut().find(|w| {
                w.job == Job::Bridge && w.walk.route.is_empty() && w.walk.pos.distance(p.end()) < 1.
            }) {
                p.work -= 1;
                if p.work == 0 {
                    p.life = LIFE;
                    w.stop_job()
                }
                self.pontoon = Some(p);
            }
            return;
        }
        if p.life > 0 {
            p.life -= 1;
            self.pontoon = Some(p);
            if p.life > 0 {
                return;
            }
            self.reroute();
        }
        let mut busy = false;
        for walk in self.workers.iter_mut().map(|w| &mut w.walk).chain(
            self.units
                .iter_mut()
                .filter(|u| !vehicles::vehicle(u.kind))
                .map(|u| &mut u.walk),
        ) {
            if walk.pos.deck() == Some(p.lane) {
                busy = true;
                if walk.route.is_empty() {
                    walk.route.push_back(
                        bridge(p.lane)[usize::from(walk.pos.0 > bridge(p.lane)[1].0) * 2],
                    )
                }
            }
        }
        if !busy {
            self.pontoon = None
        }
    }
    pub(super) fn valid_pontoon(&self) -> bool {
        let mut crew = self.workers.iter().filter(|w| w.job == Job::Bridge);
        let builder = crew.next();
        if crew.next().is_some()
            || self.workers.iter().chain(self.freight.workers()).any(|w| {
                w.kit
                    && (!w.engineer
                        || self.size != 0
                        || !self
                            .nations
                            .get(w.side)
                            .is_some_and(|n| n.research.adopted(Finding::Spans)))
            })
        {
            return false;
        }
        if let Some(p) = self.pontoon {
            if self.size != 0
                || !matches!(p.lane, 2 | 3)
                || p.bank > 1
                || p.work > BUILD
                || p.life > LIFE
                || (p.work > 0 && p.life > 0)
                || !self
                    .nations
                    .get(p.side)
                    .is_some_and(|n| n.research.adopted(Finding::Spans))
            {
                return false;
            }
            if let Some(w) = builder
                && (w.side != p.side
                    || !w.kit
                    || p.work == 0
                    || w.cargo.is_some()
                    || w.walk.route.back().unwrap_or(&w.walk.pos).distance(p.end()) > 1.)
            {
                return false;
            }
        } else if builder.is_some() {
            return false;
        }
        self.workers
            .iter()
            .map(|w| &w.walk)
            .chain(
                self.units
                    .iter()
                    .filter(|u| !vehicles::vehicle(u.kind))
                    .map(|u| &u.walk),
            )
            .all(|w| {
                let aboard = w.pos.deck();
                std::iter::once(&w.pos).chain(&w.route).all(|q| {
                    q.deck().is_none_or(|l| {
                        l < 2
                            || self.pontoon.is_some_and(|p| {
                                p.lane == l && p.work == 0 && (p.life > 0 || aboard == Some(l))
                            })
                    })
                })
            })
    }
    pub(super) fn computer_pontoon(&mut self, side: usize) {
        if self.size != 0
            || !self.nations[side].research.adopted(Finding::Spans)
            || self.assembling()
        {
            return;
        }
        if let Some(p) = self.pontoon {
            if p.side == side && p.work > 0 {
                self.deploy(side, if p.lane == 2 { 'n' } else { 'd' }, 0);
            }
        } else if self.nations[side].balance(Resource::Timber) >= 35
            && self
                .units
                .iter()
                .any(|u| u.side == side && matches!(u.kind, 'n' | 'r' | 'S' | 'R'))
        {
            self.deploy(
                side,
                if self.crossings.0[0] >= self.crossings.0[1] {
                    'n'
                } else {
                    'd'
                },
                0,
            );
        }
    }
    pub fn bridge_status(&self) -> String {
        let Some(p) = self.pontoon else {
            return format!(
                "Spans + Engineer · study n/d (north/south) · {KIT} timber kit + {TIMBER} timber deck · study y to cancel"
            );
        };
        let name = if p.lane == 2 { "North" } else { "South" };
        format!(
            "{name} pontoon · side {} · build {:.1}s · open {:.1}s",
            p.side,
            p.work as f32 / 10.,
            p.life as f32 / 10.
        )
    }
    #[cfg(target_arch = "wasm32")]
    pub(super) fn pontoon_view(&self) -> serde_json::Value {
        let crew = self.builders_for(0, 0);
        serde_json::json!({
            "project":self.pontoon,"assembling":self.assembling(),"crew":crew,
            "kits":self.workers.iter().filter(|w|w.side==0&&w.kit).map(|w|w.id).collect::<Vec<_>>(),
            "kit":KIT,"timber":TIMBER,"build":BUILD,"life":LIFE,"refund":self.pontoon.map(Project::refund)
        })
    }
}

#[cfg(test)]
#[path = "pontoon_tests.rs"]
mod tests;
