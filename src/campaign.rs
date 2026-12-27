//! Battlefield decisions use personal sightings and the commander's own casualty record.
use super::*;

pub(super) const HOME: f32 = 420.;
const LOSS_WINDOW: u32 = 14;
const REGROUP: u32 = 12;

pub(super) fn mobile_raider(kind: char) -> bool {
    kind == 'L'
        || epochs::troop(kind)
            .is_some_and(|t| matches!(t.form, "horse" | "horsebow" | "horsegun" | "car"))
}

#[derive(Clone, Copy, Serialize, Deserialize)]
pub(super) struct Losses {
    last: u32,
    setback: Option<u32>,
}

impl Losses {
    pub(super) fn valid(self, time: u32, troops: u32) -> bool {
        troops > 0
            && self.last <= time
            && self.setback.is_none_or(|at| troops >= 2 && at <= self.last)
    }
}
impl aftermath::Record {
    pub(super) fn note_field_loss(&mut self, now: u32) {
        if let Some(losses) = self.field_losses.as_mut() {
            // New casualties during a regroup never reset its clock.
            if now.saturating_sub(losses.last) <= LOSS_WINDOW
                && losses
                    .setback
                    .is_none_or(|at| now.saturating_sub(at) > REGROUP)
            {
                losses.setback = Some(now);
            }
            losses.last = now;
        } else {
            self.field_losses = Some(Losses {
                last: now,
                setback: None,
            });
        }
    }
}
impl Game {
    /// Prefer a surviving outpost over repeatedly spawning citizens into a siege.
    pub(super) fn relief_center(
        &self,
        side: usize,
        sight: Option<&scouting::Sight>,
    ) -> Option<u32> {
        self.sites
            .iter()
            .filter(|b| b.side == side && b.kind == 'v' && b.operating() && b.queue.is_empty())
            .min_by_key(|b| {
                let near = |owner, p: Point, r: f32| {
                    hostile(&self.truces, side, owner)
                        && b.pos.distance(p) <= r.max(240.)
                        && sight.is_none_or(|v| v.sees(p))
                };
                let attackers = self
                    .units
                    .iter()
                    .filter(|u| {
                        epochs::fighter(u.kind) && near(u.side, u.walk.pos, combat::reach(u.kind))
                    })
                    .count();
                let batteries = self
                    .sites
                    .iter()
                    .filter(|t| t.range() > 0. && near(t.side, t.pos, t.range()))
                    .count();
                attackers + 3 * batteries
            })
            .map(|b| b.id)
    }

    pub(super) fn recent_setback(&self, side: usize) -> bool {
        self.nations[side]
            .record
            .field_losses
            .and_then(|l| l.setback)
            .is_some_and(|time| self.time.saturating_sub(time) <= 90)
    }

    pub(super) fn regrouping(&self, side: usize) -> bool {
        self.nations[side]
            .record
            .field_losses
            .and_then(|l| l.setback)
            .is_some_and(|t| self.time.saturating_sub(t) <= REGROUP)
    }

    pub(super) fn withdraw_exposed(&mut self, side: usize, sight: Option<&scouting::Sight>) {
        let home = self.map.camps[side];
        let regroup = self.regrouping(side);
        let mut paths = None;
        for i in 0..self.units.len() {
            let u = &self.units[i];
            let p = u.walk.pos;
            if u.side != side
                || !epochs::fighter(u.kind)
                || vehicles::vehicle(u.kind)
                || u.service.orders.mode.is_some()
                || p.distance(home) <= HOME
                || (u.hp * 2 > u.max_hp && (!regroup || !mobile_raider(u.kind)))
                || self.drilling(u.id).is_some()
            {
                continue;
            }
            let mut friends = 0;
            let mut foes = 0;
            let mut countered = false;
            for other in &self.units {
                if !epochs::fighter(other.kind) || p.distance(other.walk.pos) > 210. {
                    continue;
                }
                if other.side == side
                    && !other.service.orders.withdrawing()
                    && self.drilling(other.id).is_none()
                {
                    friends += 1;
                } else if hostile(&self.truces, side, other.side)
                    && sight.is_none_or(|v| v.sees(other.walk.pos))
                {
                    foes += 1;
                    countered |= !other.service.orders.withdrawing()
                        && combat::matchup_bonus(other.kind, u.kind) > 0;
                }
            }
            // Only an isolated raider breaks contact at full health. Keep
            // the main line together while the rest of the wave regroups.
            if u.hp * 2 > u.max_hp
                && (friends != 1
                    || foes < 3
                    || !self.sites.iter().any(|b| {
                        scouting::economic_site(b.kind)
                            && hostile(&self.truces, side, b.side)
                            && b.pos.distance(p) <= 210.
                            && sight.is_none_or(|v| v.sees(b.pos))
                    }))
            {
                continue;
            }
            if !regroup && (foes < friends || (foes == friends && !countered)) {
                continue;
            }
            let paths = paths.get_or_insert_with(|| self.paths(side));
            let u = &mut self.units[i];
            for (dx, dy) in [(100., 0.), (-100., 0.), (0., 100.), (0., -100.)] {
                let dest = Point(home.0 + dx, home.1 + dy);
                if self.map.land(dest)
                    && let Some(lane) = u.walk.plan(dest, None, paths)
                {
                    u.service.orders = tactics::Orders {
                        mode: Some('r'),
                        ..Default::default()
                    };
                    u.walk.order = self.orders.issue();
                    u.lane = lane;
                    break;
                }
            }
        }
    }

    /// Spend at most one recruitment turn on a counter. Keep existing queues intact.
    pub(super) fn counter_recruit(
        &mut self,
        side: usize,
        sight: Option<&scouting::Sight>,
        defending: bool,
    ) -> bool {
        let mut threats = Vec::new();
        let mut riders = 0;
        let mut ranged = 0;
        let mut infantry = 0;
        let mut engines = 0;
        for u in &self.units {
            if !hostile(&self.truces, side, u.side)
                || sight.is_some_and(|v| !v.sees(u.walk.pos))
                || !epochs::fighter(u.kind)
                || vehicles::vehicle(u.kind)
                || (defending && u.walk.pos.distance(self.map.camps[side]) > HOME)
            {
                continue;
            }
            threats.push(u.kind);
            if epochs::siege(u.kind) {
                engines += 1;
            } else if u.kind == 'L'
                || epochs::troop(u.kind)
                    .is_some_and(|t| matches!(t.form, "horse" | "horsebow" | "horsegun"))
            {
                riders += 1;
            } else if combat::reach(u.kind) >= 100. {
                ranged += 1;
            } else {
                infantry += 1;
            }
        }
        let age = self.nations[side].age;
        let expedition = !defending
            && self.size >= 2
            && self
                .raid_target(side)
                .is_some_and(|p| self.long_campaign(side, p));
        let fortified = !defending && (expedition || self.fortified_objective(side));
        // A cheap ram cannot outrange a Lance. With a screen already in the
        // field, save timber for one gun instead of buying another replacement.
        if fortified
            && self.rules.empire
            && age == 13
            && self.time >= 1800
            && self.nations[side].food >= 1000
            && self.nations[side].ledger.income(self.time)[1] > 0
            && self
                .units
                .iter()
                .filter(|u| u.side == side && epochs::fighter(u.kind) && !vehicles::vehicle(u.kind))
                .take(4)
                .count()
                == 4
            && !self.units.iter().any(|u| u.side == side && u.kind == 'Õ')
            && !self
                .sites
                .iter()
                .any(|b| b.side == side && b.queue.iter().any(|j| j.kind == 'Õ'))
            && let Some(id) = self.sources(side, 'Õ')
        {
            return self.nations[side].timber < cost('Õ', 0).1 || self.act(side, 'Õ', id);
        }
        let needs_engine = fortified
            && !self
                .units
                .iter()
                .any(|u| u.side == side && epochs::siege(u.kind))
            && !self
                .sites
                .iter()
                .any(|b| b.side == side && b.queue.iter().any(|j| epochs::siege(j.kind)));
        if needs_engine {
            for k in epochs::WORKS
                .iter()
                .take(age.saturating_sub(2))
                .rev()
                .flat_map(|h| h.recruits.chars())
                .filter(|&k| epochs::siege(k))
                .chain(['R'])
            {
                if let Some(id) = self.sources(side, k)
                    && self.act(side, k, id)
                {
                    return true;
                }
            }
            return false;
        }
        // Count equivalent counters together, including those already on order.
        // Prefer the most common exposed target, then the newest available hall.
        if !fortified && !threats.is_empty() {
            let mut choices = Vec::new();
            for k in epochs::WORKS
                .iter()
                .take(age.saturating_sub(2))
                .rev()
                .flat_map(|h| h.recruits.chars())
            {
                let mut targets = threats.iter().filter(|&&t| combat::matchup_bonus(k, t) > 0);
                let Some(&target) = targets.next() else {
                    continue;
                };
                let demand = 1 + targets.count();
                let counters = |kind| combat::matchup_bonus(kind, target) > 0;
                if self
                    .units
                    .iter()
                    .filter(|u| u.side == side && counters(u.kind))
                    .count()
                    >= demand.min(3)
                    || self
                        .sites
                        .iter()
                        .any(|b| b.side == side && b.queue.iter().any(|j| counters(j.kind)))
                {
                    if demand == threats.len() {
                        return false;
                    }
                    continue;
                }
                if let Some(id) = self.sources(side, k) {
                    choices.push((demand, k, id));
                }
            }
            choices.sort_by_key(|x| std::cmp::Reverse(x.0));
            for (_, k, id) in choices {
                if self.act(side, k, id) {
                    return true;
                }
            }
        }
        let queued = |k: char| {
            self.sites
                .iter()
                .any(|b| b.side == side && b.queue.iter().any(|j| j.kind == k))
        };
        let (kind, limit) = if fortified
            && (age < 7 || expedition)
            && !queued('S')
            && self
                .units
                .iter()
                .filter(|u| u.side == side && u.kind == 'S')
                .count()
                < self
                    .units
                    .iter()
                    .filter(|u| {
                        u.side == side && epochs::siege(u.kind) && !vehicles::vehicle(u.kind)
                    })
                    .count()
                    .clamp(1, 3)
        {
            ('S', 3)
        } else if age >= 7 {
            return false;
        } else if engines > 0 || ranged > infantry.max(riders) {
            ('L', (engines + ranged).min(3))
        } else if riders > 0 && riders >= infantry {
            (
                if age >= 3 && self.sources(side, 'À').is_some() {
                    'À'
                } else {
                    'S'
                },
                riders.min(3),
            )
        } else if infantry >= 2 {
            ('B', infantry.min(3))
        } else {
            return false;
        };
        if self
            .units
            .iter()
            .filter(|u| u.side == side && u.kind == kind)
            .count()
            >= limit
            || queued(kind)
        {
            return false;
        }
        self.sources(side, kind)
            .is_some_and(|id| self.act(side, kind, id))
    }
}
