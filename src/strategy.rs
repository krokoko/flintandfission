//! Rival planning uses private sightings and ordinary paid orders.
use super::*;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
pub(super) enum Doctrine {
    Vanguard,
    Warden,
    Scholar,
    Pioneer,
}

impl Doctrine {
    pub(super) fn expansion_due(self, time: u32) -> bool {
        let (first, interval) = if self == Self::Pioneer {
            (90, 15)
        } else {
            (120, 30)
        };
        time >= first && time.is_multiple_of(interval)
    }
}

impl Game {
    /// Stable across saves and independent of combat RNG and hidden rival state.
    pub(super) fn doctrine(&self, side: usize) -> Doctrine {
        use Doctrine::*;
        match self.rival(side).pace {
            rules::Pace::Measured => Warden,
            rules::Pace::Relentless => Vanguard,
            rules::Pace::Standard => {
                // Each block of twelve seeds covers every ordered duel once.
                let seed = self.map_seed.unwrap_or_default() as usize;
                let offsets = [[0, 1, 2, 3], [0, 2, 3, 1], [0, 3, 1, 2]];
                let offset = offsets[(seed / 4) % 3][side];
                [Vanguard, Warden, Scholar, Pioneer][(seed % 4 + offset) % 4]
            }
        }
    }

    /// Preserve an escort before switching to ranged reinforcements.
    pub(super) fn ranged_support(&self, side: usize, threat: Point) -> bool {
        let mut screen = 0;
        let mut support = 0;
        for unit in &self.units {
            if unit.side != side
                || unit.walk.pos.distance(threat) > 300.
                || unit.service.orders.withdrawing()
                || self.drilling(unit.id).is_some()
            {
                continue;
            }
            match unit.kind {
                'n' | 's' | 'S' => screen += 1,
                'r' | 'B' => support += 1,
                _ => {}
            }
        }
        screen > support
    }
}

pub(super) fn preferred_finding(side: usize, offers: [Finding; 2]) -> char {
    let preference = match side {
        2 => Finding::Irrigation,
        3 => Finding::Spans,
        _ => Finding::Hydraulics,
    };
    if offers[1] == preference { '2' } else { '1' }
}

impl Game {
    pub(super) fn fortified_objective(&self, side: usize) -> bool {
        self.raid_target(side)
            .and_then(|p| self.battery_near(side, p))
            .is_some()
    }

    pub(super) fn choose_finding(&self, side: usize, offers: [Finding; 2]) -> char {
        let n = &self.nations[side];
        let priority = if n.food < 80 && (self.has(side, 'f') || n.record.credits[0] >= 480) {
            Finding::Irrigation
        } else if self.recent_setback(side) && self.fortified_objective(side) {
            Finding::Spans
        } else {
            return preferred_finding(side, offers);
        };
        if offers.contains(&priority) {
            if offers[0] == priority { '1' } else { '2' }
        } else {
            preferred_finding(side, offers)
        }
    }

    pub(super) fn danger(&self, side: usize, sight: Option<&scouting::Sight>) -> Option<Point> {
        let camp = self.map.camps[side];
        self.units
            .iter()
            .filter(|u| {
                hostile(&self.truces, side, u.side)
                    && epochs::fighter(u.kind)
                    && u.walk.pos.distance(camp) < campaign::HOME
                    && sight.is_none_or(|v| v.sees(u.walk.pos))
            })
            .min_by_key(|u| {
                (
                    (u.walk.pos.distance(camp) as i32
                        - combat::attack(u.kind) * 5
                        - if epochs::siege(u.kind) { 150 } else { 0 }),
                    u.id,
                )
            })
            .map(|u| u.walk.pos)
            .or_else(|| self.raid_warning(side, sight, camp))
    }

    // A siege engine or a group from one army warrants an early interception.
    // Do not inspect enemy destinations, or combine separate hostile teams.
    fn raid_warning(
        &self,
        side: usize,
        sight: Option<&scouting::Sight>,
        base: Point,
    ) -> Option<Point> {
        if self.size < 2 {
            return None;
        }
        let visible: Vec<_> = self
            .units
            .iter()
            .filter(|u| {
                hostile(&self.truces, side, u.side)
                    && epochs::fighter(u.kind)
                    && sight.is_none_or(|s| s.sees(u.walk.pos))
                    && self.warning_range(side, u, base)
            })
            .collect();
        visible
            .iter()
            .filter(|u| {
                epochs::siege(u.kind)
                    || u.walk.pos.distance(base) < 160.
                    || visible
                        .iter()
                        .filter(|v| v.side == u.side && v.walk.pos.distance(u.walk.pos) < 160.)
                        .take(3)
                        .count()
                        == 3
            })
            .min_by_key(|u| {
                (
                    !epochs::siege(u.kind),
                    u.walk.pos.distance(base) as u32,
                    u.id,
                )
            })
            .map(|u| u.walk.pos)
    }
    pub(super) fn protect_outposts(&mut self, side: usize, sight: Option<&scouting::Sight>) {
        if self.size < 2 {
            return;
        }
        let alerts: Vec<_> = self
            .sites
            .iter()
            .filter(|b| {
                b.side == side && b.kind == 'v' && b.operating() && b.pos != self.map.camps[side]
            })
            .filter_map(|b| self.raid_warning(side, sight, b.pos).map(|p| (b.pos, p)))
            .collect();
        for (base, threat) in alerts {
            self.intercept_at(side, base, threat);
        }
    }
    pub(super) fn defend(&mut self, side: usize, threat: Point) {
        self.intercept_at(side, self.map.camps[side], threat);
    }
    // Overlapping outposts must not overwrite one another's orders.
    fn local_guard(&self, side: usize, home: Point, pos: Point) -> bool {
        pos.distance(home) <= 600.
            && self
                .sites
                .iter()
                .filter(|b| b.side == side && b.kind == 'v' && b.operating())
                .min_by(|a, b| pos.distance(a.pos).total_cmp(&pos.distance(b.pos)))
                .is_some_and(|b| b.pos == home)
    }
    fn intercept_at(&mut self, side: usize, home: Point, threat: Point) {
        let paths = self.paths(side);
        let distance = threat.distance(home).max(1.);
        let intercept = |r: f32| {
            Point(
                home.0 + (threat.0 - home.0) * r / distance,
                home.1 + (threat.1 - home.1) * r / distance,
            )
        };
        // Only known threats influence the choice of responders. A local
        // specialist can displace a nearer generalist, never a distant one.
        let sight = self.recon.get(side).map(|_| self.sight(side));
        let mut seen = std::collections::BTreeSet::new();
        for u in &self.units {
            if hostile(&self.truces, side, u.side)
                && threat.distance(u.walk.pos) <= combat::ALERT_RADIUS
                && sight.as_ref().is_none_or(|s| s.sees(u.walk.pos))
            {
                seen.insert(u.kind);
            }
        }
        let mut defenders: Vec<_> = self
            .units
            .iter()
            .enumerate()
            .filter(|(_, u)| {
                u.side == side
                    && epochs::fighter(u.kind)
                    && !vehicles::vehicle(u.kind)
                    && !epochs::siege(u.kind)
                    && (home == self.map.camps[side] || self.local_guard(side, home, u.walk.pos))
                    && u.service.orders.mode.is_none()
                    && self.drilling(u.id).is_none()
            })
            .map(|(i, u)| {
                let counter = seen
                    .iter()
                    .any(|&kind| combat::matchup_bonus(u.kind, kind) > 0);
                (
                    u.walk.pos.distance(threat) as i32 - if counter { 120 } else { 0 },
                    i,
                )
            })
            .collect();
        defenders.sort_unstable();
        for (_, index) in defenders.into_iter().take(4) {
            let u = &mut self.units[index];
            if u.walk.pos.distance(threat) <= combat::reach(u.kind)
                || u.walk.route.back() == Some(&threat)
            {
                continue;
            }
            for target in [threat, intercept(105.), intercept(150.)] {
                if self.map.land(target)
                    && let Some(lane) = u.walk.plan(target, None, &paths)
                {
                    u.lane = lane;
                    u.walk.order = self.orders.issue();
                    break;
                }
            }
        }
    }
    // A remembered deposit has no live stock count under fog.
    pub(super) fn local_shortage(
        &self,
        side: usize,
        resource: Resource,
        sight: Option<&scouting::Sight>,
        threshold: u32,
    ) -> bool {
        let start = 4 * side + if resource == Resource::Timber { 2 } else { 0 };
        (start..start + 2)
            .map(|i| {
                if sight.is_none_or(|v| v.sees(self.map.deposits[i])) {
                    self.stock[i]
                } else if self.known_deposit(side, i) {
                    threshold
                } else {
                    0
                }
            })
            .fold(0, u32::saturating_add)
            < threshold
    }

    pub(super) fn expand(
        &mut self,
        side: usize,
        builders: &[u32],
        sight: Option<&scouting::Sight>,
    ) -> bool {
        if builders.is_empty()
            || self.nations[side].timber < 95
            || self.nations[side].food < 50
            || self
                .sites
                .iter()
                .filter(|b| b.side == side && b.kind == 'v')
                .count()
                >= 3
        {
            return false;
        }
        let home = self.map.camps[side];
        let mut options: Vec<_> = self
            .map
            .deposits
            .iter()
            .enumerate()
            .filter(|&(i, &p)| {
                matches!(self.map.resource(i), Resource::Food | Resource::Timber)
                    && self.known_deposit(side, i)
                    && sight.is_none_or(|v| v.sees(p))
                    && !self.sites.iter().any(|b| {
                        b.side == side && "vl".contains(b.kind) && p.distance(b.pos) < 400.
                    })
                    && !self.units.iter().any(|u| {
                        hostile(&self.truces, side, u.side)
                            && epochs::fighter(u.kind)
                            && u.walk.pos.distance(p) < 300.
                            && sight.is_none_or(|v| v.sees(u.walk.pos))
                    })
                    && !self.sites.iter().any(|b| {
                        hostile(&self.truces, side, b.side)
                            && b.pos.distance(p) < 330.
                            && sight.is_none_or(|s| s.sees(b.pos))
                    })
            })
            .map(|(_, &p)| p)
            .collect();
        options.sort_by_key(|p| p.distance(home) as u32);
        for p in options.into_iter().take(4) {
            for (dx, dy) in [(100., 0.), (-100., 0.), (0., 100.), (0., -100.)] {
                let plot = Point(p.0 + dx, p.1 + dy);
                if sight.is_none_or(|v| v.sees(plot)) && self.start(side, 'v', builders, plot) {
                    return true;
                }
            }
        }
        false
    }
}

/// Recompute the plan from saved milestones, without a second simulation clock.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(super) enum Priority {
    Recover,
    Defend,
    Consolidate,
    Develop,
    Mobilize,
    Advance,
}

impl Game {
    pub(super) fn epoch_elapsed(&self, side: usize) -> u32 {
        self.nations[side]
            .record
            .epochs
            .last()
            .map_or(self.time, |(t, _)| self.time.saturating_sub(*t))
    }

    pub(super) fn priority(&self, side: usize, doctrine: Doctrine, threatened: bool) -> Priority {
        use Priority::*;
        let n = &self.nations[side];
        if self.emergency(side) || self.needs_recovery(side) {
            return Recover;
        }
        if threatened {
            return Defend;
        }
        if n.advancement > 0 {
            return Consolidate;
        }
        if n.age >= self.rules.ceiling() {
            return Mobilize;
        }
        let elapsed = self.epoch_elapsed(side);
        let strength = self
            .units
            .iter()
            .filter(|u| u.side == side && epochs::fighter(u.kind))
            .take(6)
            .count();
        let race = matches!(self.rules.objective, rules::Objective::Race(_));
        if !race && n.age > 0 && elapsed < 45 {
            return Consolidate;
        }
        if strength < 3 || self.recent_setback(side) && !race && strength < 5 {
            return Mobilize;
        }
        let ready = self
            .sites
            .iter()
            .filter(|b| b.side == side && b.kind == 'v' && b.operating())
            .any(|b| {
                self.prerequisites(b, 'e')
                    .is_ok_and(|needs| needs.items.iter().all(|(_, met)| *met))
            });
        if !ready {
            return Develop;
        }
        // Once funded, spend the reserve before reopening recruitment.
        let (food, timber) = payments::epoch_price(n.age);
        if n.age >= 2 && n.food >= food && n.timber >= timber {
            return Advance;
        }
        // Motor through Information: let an established army cover the
        // first four minutes of each six-minute budget cycle. The normal
        // doctrine windows still apply after that.
        if n.age >= 10 && elapsed % 360 < 240 {
            return Advance;
        }
        // A field army can cover a longer saving period as epoch prices rise.
        // Keep a reinforcement window if the economy stalls.
        if n.age >= 4
            && (doctrine == Doctrine::Scholar || doctrine == Doctrine::Pioneer && strength >= 4)
            && elapsed % 360 < 300
        {
            return Advance;
        }
        // Budget in cycles so that a stalled economy still fields reinforcements.
        let window = match doctrine {
            Doctrine::Scholar => 90,
            Doctrine::Pioneer => 70,
            Doctrine::Warden => 55,
            Doctrine::Vanguard => 40,
        };
        if race
            || (n.age >= 4 && strength >= 5 && elapsed % 120 < 60)
            || (elapsed % 120 < window
                && (strength >= 5 || doctrine == Doctrine::Scholar || n.age >= 1))
        {
            Advance
        } else {
            Mobilize
        }
    }

    pub(super) fn milestone_building(&self, side: usize) -> Option<char> {
        let n = &self.nations[side];
        let required = match n.age {
            0 => 'b',
            1 if self.level(side) < 2 => 'm',
            1 => 't',
            age => epochs::requirement(age)?,
        };
        [required, 'Z'].into_iter().find(|&k| {
            !self.has(side, k)
                && (k != 'Z' || !n.program.ready(n.age))
                && self.check(side, k, 0).is_ok()
        })
    }
}

#[test]
fn vanguard_funds_a_workforce_after_the_opening_rush() {
    for (age, workers, empire, expected) in [
        (3, 5, false, false),
        (4, 5, false, true),
        (7, 7, false, true),
        (7, 8, false, false),
        (8, 9, false, true),
        (8, 10, false, false),
        (13, 7, false, false),
        (13, 7, true, true),
    ] {
        let mut g = Game::new(3);
        assert!(g.opening_epoch(age));
        g.rules.empire = empire;
        for _ in 5..workers {
            g.citizen(0, g.map.camps[0]);
        }
        let mut house = Site::foundation(0, 'h', g.id(), Point(390., 330.));
        house.work = 100;
        g.sites.push(house);
        assert!(g.population(0).1 > workers);
        g.time = 46;
        g.nations[0].food = 400;
        g.command_campaign(0, Doctrine::Vanguard, None);
        let town = g
            .sites
            .iter()
            .find(|b| b.side == 0 && b.kind == 'v')
            .unwrap();
        assert_eq!(
            town.queue.iter().any(|job| job.kind == 'c'),
            expected,
            "age {age}, {workers} workers, empire {empire}"
        );
    }
}
