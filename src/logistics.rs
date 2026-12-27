//! Rival supply decisions use explored deposits and ordinary construction and market orders.
use super::*;
use strategy::Doctrine;

impl Game {
    pub(super) fn local_supply(&self, side: usize, pos: Point, goods: Resource) -> Option<usize> {
        let depot = self
            .sites
            .iter()
            .filter(|b| b.side == side && "vl".contains(b.kind) && b.operating())
            .min_by_key(|b| b.pos.distance(pos) as u32)?;
        if depot.pos == self.map.camps[side] || depot.pos.distance(pos) > 300. {
            return None;
        }
        self.map
            .deposits
            .iter()
            .enumerate()
            .filter(|&(i, p)| {
                self.map.resource(i) == goods
                    && self.known_deposit(side, i)
                    && depot.pos.distance(*p) < 300.
            })
            .min_by_key(|(_, p)| (p.distance(pos) + p.distance(depot.pos)) as u32)
            .map(|(i, _)| i)
    }

    pub(super) fn reinforcement_base(&self, side: usize, threat: Option<Point>) -> Option<u32> {
        let first = self.sources(side, 'n')?;
        if self.size < 2 {
            return Some(first);
        }
        let target = threat
            .or_else(|| self.raid_target(side))
            .unwrap_or(self.map.camps[side]);
        self.sites
            .iter()
            .filter(|b| b.side == side && b.kind == 'b' && b.operating())
            .min_by_key(|b| (b.queue.len(), b.pos.distance(target) as u32))
            .map(|b| b.id)
    }

    pub(super) fn forward_post(&mut self, side: usize, sight: Option<&scouting::Sight>) -> bool {
        let home = self.map.camps[side];
        if self.size < 2
            || self.nations[side].timber < 110
            || self.nations[side].food < 60
            || self
                .sites
                .iter()
                .any(|b| b.side == side && b.kind == 'b' && b.pos.distance(home) > 400.)
        {
            return false;
        }
        let Some(target) = self.raid_target(side) else {
            return false;
        };
        let Some(base) = self
            .sites
            .iter()
            .filter(|b| {
                b.side == side
                    && b.kind == 'v'
                    && b.operating()
                    && b.pos.distance(home) > 550.
                    && b.pos.distance(target) + 400. < home.distance(target)
            })
            .min_by_key(|b| b.pos.distance(target) as u32)
            .map(|b| b.pos)
        else {
            return false;
        };
        let Some(worker) = self
            .workers
            .iter()
            .filter(|w| {
                w.side == side
                    && w.cargo.is_none()
                    && (w.idle() || matches!(w.job, Job::Gather(_)))
                    && w.walk.pos.distance(base) < 300.
            })
            .min_by_key(|w| w.walk.pos.distance(base) as u32)
            .map(|w| w.id)
        else {
            return false;
        };
        for (dx, dy) in [(110., 0.), (-110., 0.), (0., 110.), (0., -110.)] {
            let p = Point(base.0 + dx, base.1 + dy);
            if sight.is_none_or(|v| v.sees(p)) && self.start(side, 'b', &[worker], p) {
                return true;
            }
        }
        false
    }

    pub(super) fn craft_flint(&mut self, side: usize, sight: Option<&scouting::Sight>) {
        let Some(id) = self
            .sites
            .iter()
            .find(|b| b.side == side && self.upgrade_cost(side, '5', b).is_some())
            .map(|b| b.id)
        else {
            return;
        };
        if self.improve(side, '5', id) {
            // Release the early stone worker for food or timber. Loaded
            // workers still finish delivery before taking another job.
            if self.nations[side].age < 2 {
                for w in self.workers.iter_mut().filter(|w| {
                    w.side == side
                        && matches!(w.job, Job::Gather(j) if self.map.resource(j)==Resource::Stone)
                }) {
                    w.stop_job();
                }
            }
            return;
        }
        let n = &self.nations[side];
        if n.food < 50
            || n.timber < 35
            || self.workers.iter().any(|w| {
                w.side == side && matches!(w.job,Job::Gather(j) if self.map.resource(j).mineral())
            })
        {
            return;
        }
        let worker = self.idle_citizens(side).next().or_else(|| {
            let mut lumber = self.workers.iter().filter(|w| {
                w.side == side
                    && matches!(w.job,Job::Gather(j) if self.map.resource(j)==Resource::Timber)
            });
            lumber.next()?;
            lumber.find(|w| w.cargo.is_none()).map(|w| w.id)
        });
        let Some(id) = worker else { return };
        let home = self.map.camps[side];
        if let Some(p) = self
            .map
            .deposits
            .iter()
            .enumerate()
            .filter(|&(i, p)| {
                self.map.resource(i) == Resource::Stone
                    && self.known_deposit(side, i)
                    && p.distance(home) < 400.
                    && sight.is_none_or(|s| s.sees(*p))
            })
            .map(|(_, p)| *p)
            .min_by_key(|p| p.distance(home) as u32)
        {
            self.worker_order(side, &[id], p, true);
        }
    }

    pub(super) fn invest_surplus(
        &mut self,
        side: usize,
        doctrine: Doctrine,
        count: usize,
        sight: Option<&scouting::Sight>,
    ) {
        use Resource::*;
        for key in ['o', 'q', 'u', 'g'] {
            if let Some(id) = self
                .sites
                .iter()
                .find(|b| b.side == side && self.upgrade_cost(side, key, b).is_some())
                .map(|b| b.id)
            {
                self.improve(side, key, id);
            }
        }
        let n = &self.nations[side];
        let surplus = count >= 6 && n.food >= 65 && n.timber >= 75;
        let order = match doctrine {
            Doctrine::Warden => [Stone, Ore, Gold],
            Doctrine::Pioneer | Doctrine::Scholar => [Gold, Ore, Stone],
            Doctrine::Vanguard => [Ore, Stone, Gold],
        };
        let flint = !n.ledger.flint && self.has(side, 'w');
        let wants = |r| match r {
            Ore => n.age >= 1 && !n.ledger.equipment && n.ledger.ore < 24,
            Stone => {
                (flint && n.ledger.stone < economy::FLINT_COST)
                    || n.ledger.stone < 24
                        && self
                            .sites
                            .iter()
                            .any(|b| b.side == side && b.kind == 't' && !b.fortified)
            }
            Gold => n.ledger.coin < 50,
            _ => false,
        };
        let miner = self.workers.iter().position(|w| {
            w.side == side && matches!(w.job,Job::Gather(i) if self.map.resource(i).mineral())
        });
        if let Some(index) = miner {
            let w = &mut self.workers[index];
            // Keep the current delivery, but cancel the return trip.
            if matches!(w.job,Job::Gather(i) if !surplus || !wants(self.map.resource(i))) {
                w.stop_job();
            }
        }
        if let Some(id) = self
            .sites
            .iter()
            .find(|b| b.side == side && b.kind == 'y' && b.operating())
            .map(|b| b.id)
            && let Some((have, want)) = if n.food < 40 && n.timber > 150 {
                Some((Timber, Food))
            } else if n.timber < 35 && n.food > 170 {
                Some((Food, Timber))
            } else {
                None
            }
        {
            if n.ledger.coin >= 10 {
                self.trade(side, id, want, true);
            } else {
                self.trade(side, id, have, false);
            }
            return;
        }
        if !surplus || miner.is_some() {
            return;
        }
        let workers = self.workers.iter().filter(|w| w.side == side);
        let Some(id) = workers
            .rev()
            .find(|w| {
                w.cargo.is_none()
                    && (w.idle() || matches!(w.job,Job::Gather(i) if self.map.resource(i)==Timber))
            })
            .map(|w| w.id)
        else {
            return;
        };
        let home = self.map.camps[side];
        for r in order.into_iter().filter(|&r| wants(r)) {
            if let Some(p) = self
                .map
                .deposits
                .iter()
                .enumerate()
                .filter(|&(i, p)| {
                    self.map.resource(i) == r
                        && self.known_deposit(side, i)
                        && p.distance(home) < 450.
                        && sight.is_none_or(|s| s.sees(*p))
                })
                .map(|(_, p)| *p)
                .min_by_key(|p| p.distance(home) as u32)
            {
                self.worker_order(side, &[id], p, true);
                break;
            }
        }
    }
}
