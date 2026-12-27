//! Worker commands, evacuation and resuming interrupted work.
use super::*;

impl Worker {
    pub fn sheltered(&self) -> bool {
        matches!(self.job, Job::Shelter(_)) && self.walk.route.is_empty()
    }
    pub fn idle(&self) -> bool {
        self.job == Job::Idle && self.walk.route.is_empty() && self.cargo.is_none()
    }
    pub(super) fn switch_job(&mut self, next: Job) {
        if self.job != next && matches!(self.job, Job::Gather(_) | Job::Farm(_) | Job::Build(_)) {
            self.previous = Some(self.job)
        }
        self.job = next;
    }
}
impl Game {
    pub fn idle_citizens(&self, side: usize) -> impl Iterator<Item = u32> + '_ {
        self.workers
            .iter()
            .filter(move |w| w.side == side && w.idle())
            .map(|w| w.id)
    }
    // One request assigns a bounded crew. No standing policy can reclaim a
    // worker after a move order, evacuation or a manual change of job.
    #[cfg(any(test, target_arch = "wasm32"))]
    pub(super) fn dispatch_idle(&mut self, side: usize, resource: Resource, limit: usize) -> usize {
        self.dispatch_near(side, resource, limit, 0, 0)
    }

    #[cfg(any(test, target_arch = "wasm32"))]
    pub(super) fn dispatch_near(
        &mut self,
        side: usize,
        resource: Resource,
        limit: usize,
        store: u32,
        reserve: i32,
    ) -> usize {
        if self.result().is_some()
            || !(1..=5).contains(&limit)
            || !(0..=1000).contains(&reserve)
            || (resource != Resource::Food && self.nations[side].food < reserve)
        {
            return 0;
        }
        let center = if store == 0 {
            None
        } else {
            let Some(b) = self.sites.iter().find(|b| {
                b.id == store && b.side == side && matches!(b.kind, 'v' | 'l') && b.operating()
            }) else {
                return 0;
            };
            Some(b.pos)
        };
        let paths = self.paths(side);
        let sight = self.recon.get(side).map(|_| self.sight(side));
        let mut sources: Vec<_> = self
            .map
            .deposits
            .iter()
            .copied()
            .enumerate()
            .filter(|&(i, p)| {
                self.stock[i] > 0
                    && center.is_none_or(|c| c.distance(p) <= 340.)
                    && self.map.resource(i) == resource
                    && self.map.deposit_visible(i, self.nations[side].surveyed)
                    && sight.as_ref().is_none_or(|s| s.sees(p))
            })
            .collect();
        let mut sent = 0;
        for w in self
            .workers
            .iter_mut()
            .filter(|w| w.side == side && w.idle() && !w.engineer)
        {
            let origin = w.walk.pos;
            sources
                .sort_by_key(|&(i, p)| ((center.unwrap_or(origin).distance(p) * 100.) as u32, i));
            if sources.iter().any(|&(i, p)| {
                origin.distance(p) <= 340. && w.assign(p, Job::Gather(i), &paths, &self.map)
            }) {
                w.walk.order = self.orders.issue();
                sent += 1;
                if sent == limit {
                    break;
                }
            }
        }
        self.update_profiles();
        sent
    }

    #[cfg(any(test, target_arch = "wasm32"))]
    pub(super) fn recall_crew(&mut self, orders: &[(u32, u64)]) -> usize {
        if self.result().is_some() || orders.len() > 5 {
            return 0;
        }
        let mut count = 0;
        for w in &mut self.workers {
            if w.side == 0
                && w.walk.order != 0
                && matches!(w.job, Job::Gather(_))
                && orders.contains(&(w.id, w.walk.order))
            {
                w.stop_job();
                w.walk.order = self.orders.issue();
                count += 1;
            }
        }
        count
    }

    pub(super) fn emergency(&self, side: usize) -> bool {
        !self
            .workers
            .iter()
            .chain(self.freight.workers())
            .any(|w| w.side == side)
            && !self
                .sites
                .iter()
                .any(|b| b.side == side && b.queue.iter().any(|t| t.kind == 'c'))
    }
    fn workplace(&self, side: usize, job: Job) -> Option<Point> {
        match job {
            Job::Gather(i) if self.stock.get(i).is_some_and(|n| *n > 0) => {
                Some(self.map.deposits[i])
            }
            Job::Build(id) | Job::Farm(id) => self
                .sites
                .iter()
                .find(|b| {
                    b.side == side
                        && b.id == id
                        && if matches!(job, Job::Build(_)) {
                            b.needs_work(self)
                        } else {
                            b.field() && b.ready()
                        }
                })
                .map(|b| b.pos),
            _ => None,
        }
    }
    pub fn staff(&mut self, side: usize, ids: &[u32], shelter: bool) -> usize {
        if self.result().is_some() {
            return 0;
        }
        let obstacles = self.paths(side);
        let mut count = 0;
        for i in 0..self.workers.len() {
            let w = &self.workers[i];
            if w.side != side || !ids.contains(&w.id) {
                continue;
            }
            if shelter {
                if matches!(w.job, Job::Shelter(_)) {
                    continue;
                }
                let Some((id, trip)) =
                    nearest_center(w, &self.sites, &obstacles, &self.map, Destination::Shelter)
                else {
                    continue;
                };
                let w = &mut self.workers[i];
                w.switch_job(Job::Shelter(id));
                w.walk.route = trip.route;
                w.progress = 0;
                if let Some(load) = &mut w.cargo {
                    load.depot = id;
                    load.after = None
                }
            } else if let Some((job, pos)) = w
                .previous
                .filter(|&job| job != w.job)
                .and_then(|j| self.workplace(side, j).map(|p| (j, p)))
            {
                if !self.workers[i].assign(pos, job, &obstacles, &self.map) {
                    continue;
                }
            } else if matches!(w.job, Job::Shelter(_)) {
                self.workers[i].stop_job();
            } else {
                continue;
            }
            self.workers[i].walk.order = self.orders.issue();
            count += 1;
        }
        self.update_profiles();
        count
    }
    pub(super) fn retask(&mut self, job: Job, origin: Point, resource: Resource) {
        let nearby = |p: Point| p.bank() == origin.bank() && origin.distance(p) <= 340.;
        let mut choices: Vec<_> = self
            .map
            .deposits
            .iter()
            .enumerate()
            .filter(|&(i, p)| self.stock[i] > 0 && self.map.resource(i) == resource && nearby(*p))
            .map(|(i, &p)| (Job::Gather(i), p, None))
            .collect();
        if resource == Resource::Food {
            choices.extend(
                self.sites
                    .iter()
                    .filter(|b| b.field() && b.ready() && b.yield_left > 0 && nearby(b.pos))
                    .map(|b| (Job::Farm(b.id), b.pos, Some(b.side))),
            );
        }
        choices.sort_by(|a, b| origin.distance(a.1).total_cmp(&origin.distance(b.1)));
        let paths: Vec<_> = (0..self.nations.len()).map(|s| self.paths(s)).collect();
        let views: Vec<_> = (0..self.recon.len()).map(|s| self.sight(s)).collect();
        for w in self.workers.iter_mut().filter(|w| w.job == job) {
            w.stop_job();
            if !choices.iter().any(|&(job, p, owner)| {
                (!matches!(job,Job::Gather(i) if !self.map.deposit_visible(i,self.nations[w.side].surveyed))) && owner.is_none_or(|s| s == w.side)
                    && views.get(w.side).is_none_or(|v| v.sees(p))
                    && w.assign(p, job, &paths[w.side], &self.map)
            }) {
                continue;
            }
            w.walk.order = self.orders.issue();
        }
    }
}
