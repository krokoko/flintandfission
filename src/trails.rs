//! A Pathfinder maps short-lived supply routes from a House annex.
use super::*;
const CAMP: i32 = 20;
const SURVEY: u32 = 50;
const LIFE: u32 = 450;
const RADIUS: f32 = 190.;
#[derive(Default, Debug, Serialize, Deserialize)]
pub(super) struct Trail {
    pub camp: Option<u32>,
    survey: u32,
    life: u32,
}
impl Game {
    fn pathfinder(&self, side: usize) -> Option<&Worker> {
        self.workers
            .iter()
            .find(|w| w.side == side && matches!(w.job, Job::Pathfinder(_)))
    }
    pub(super) fn valid_trail(&self, side: usize) -> bool {
        let t = &self.nations[side].academy.trail;
        let mut workers = self
            .workers
            .iter()
            .filter(|w| w.side == side && matches!(w.job, Job::Pathfinder(_)));
        let busy = workers.next().is_some();
        workers.next().is_none()
            && t.survey < SURVEY
            && t.life <= LIFE
            && (t.life == 0 || (!busy && t.survey == 0))
            && match t.camp {
                Some(id) => self
                    .sites
                    .iter()
                    .any(|b| b.id == id && b.side == side && b.kind == 'h' && b.ready()),
                None => !busy && t.life == 0 && t.survey == 0,
            }
    }
    pub(super) fn trail_order(&mut self, side: usize, key: char, preferred: u32) -> bool {
        let n = &self.nations[side];
        let t = &n.academy.trail;
        match key {
            'c' if t.camp.is_none() && n.balance(Resource::Timber) >= CAMP => {
                let Some(site) = self.venue(side, 'h', preferred) else {
                    return false;
                };
                let id = site.id;
                self.nations[side].academy.trail.camp = Some(id);
                self.nations[side].change(Resource::Timber, -CAMP);
            }
            'p' if t.life == 0 && self.pathfinder(side).is_none() => {
                let Some(site) = self
                    .sites
                    .iter()
                    .find(|b| Some(b.id) == t.camp && b.operating())
                else {
                    return false;
                };
                if !self.dispatch(side, site.pos, Job::Pathfinder(site.id)) {
                    return false;
                }
                self.update_profiles();
            }
            _ => return false,
        }
        true
    }
    pub(super) fn advance_trails(&mut self) {
        for side in 0..self.nations.len() {
            let t = &mut self.nations[side].academy.trail;
            t.life = t.life.saturating_sub(1);
            let Some(id) = t.camp else { continue };
            let Some(w) = self
                .workers
                .iter_mut()
                .find(|w| w.job == Job::Pathfinder(id))
            else {
                continue;
            };
            if w.cargo.is_none()
                && w.walk.route.is_empty()
                && self
                    .sites
                    .iter()
                    .any(|b| b.id == id && b.operating() && w.walk.pos.distance(b.pos) < 45.)
            {
                t.survey += 1;
                if t.survey == SURVEY {
                    t.life = LIFE;
                    t.survey = 0;
                    w.stop_job();
                    self.nations[side].academy.surveyed()
                }
            }
        }
    }
    pub(super) fn walk_workers(&mut self) {
        let front = self.forecast(0);
        let event = self.outlook();
        for w in &mut self.workers {
            let t = &self.nations[w.side].academy.trail;
            let bonus = w.cargo.is_some()
                && t.life > 0
                && self.sites.iter().any(|b| {
                    Some(b.id) == t.camp && b.operating() && w.walk.pos.distance(b.pos) <= RADIUS
                });
            let pace = self.nations[w.side]
                .civic
                .pace(self.time, self.phase, w.cargo.is_some())
                * weather::Front::movement(front, w.walk.pos)
                * outlook::Outlook::pace(event, w.side, w.walk.pos);
            self.crossings
                .travel(&mut w.walk, pace * if bonus { 5. } else { 4. });
        }
    }
    #[cfg(target_arch = "wasm32")]
    pub(super) fn trail_view(&self, preferred: u32) -> serde_json::Value {
        let t = &self.nations[0].academy.trail;
        serde_json::json!({
            "house":self.venue(0,'h',preferred).map(|b|b.id),"cost":CAMP,
            "radius":RADIUS,"survey":SURVEY,"life":LIFE,
            "worker":self.pathfinder(0).map(|w|w.id),
            "ready":self.sites.iter().any(|b|Some(b.id)==t.camp&&b.operating()&&self.candidate(0,b.pos).is_some())
        })
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn pathfinder_route_expires_and_only_speeds_loaded_workers() {
        let mut g = Game::new(41);
        g.set_truce(0, 1, true);
        assert!(!g.study(0, 'p', 0));
        assert!(g.site_command("build h 390 330"));
        for _ in 0..10 {
            g.tick()
        }
        assert!(g.study(0, 'c', 0));
        assert!(g.study(0, 'p', 0));
        assert!(!g.study(0, 'p', 0));
        for _ in 0..80 {
            g.step();
            if g.nations[0].academy.trail.life > 0 {
                break;
            }
        }
        let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
        assert_eq!(g.nations[0].academy.trail.life, LIFE);
        assert!(g.pathfinder(0).is_none());
        for w in &mut g.workers[..2] {
            w.walk = Walker::new(Point(355., 280.));
            w.walk.route.push_back(Point(430., 280.))
        }
        g.workers[0].cargo = Some(Cargo {
            empire_yield: false,
            amount: 8,
            resource: Resource::Food,
            depot: 0,
            after: None,
            demonstration: false,
        });
        g.walk_workers();
        assert_eq!(g.workers[0].walk.pos, Point(360., 280.));
        assert_eq!(g.workers[1].walk.pos, Point(359., 280.));
        for _ in 0..LIFE {
            g.advance_trails()
        }
        g.walk_workers();
        assert_eq!(g.workers[0].walk.pos, Point(364., 280.));
        assert!(g.study(0, 'p', 0));
        g.sites.retain(|b| b.kind != 'h');
        g.sites_removed();
        assert!(g.pathfinder(0).is_none());
        assert!(g.nations[0].academy.trail.camp.is_none());
    }
}
