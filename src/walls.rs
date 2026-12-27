//! Straight runs reserve all footprints before the first builder sets out.
use super::*;

#[derive(Serialize)]
pub(super) struct WallPlan {
    pub points: Vec<Point>,
    pub timber: i32,
    pub valid: bool,
    pub blocked: Vec<Point>,
    pub reason: Option<&'static str>,
}

impl Game {
    pub(super) fn wall_plan(&self, side: usize, from: Point, to: Point) -> WallPlan {
        let mut plan = WallPlan {
            points: vec![],
            timber: 0,
            valid: false,
            blocked: vec![],
            reason: None,
        };
        if !self.map.contains(from) || !self.map.contains(to) {
            return plan;
        }
        let x = (to.0 - from.0) / 60.;
        let y = (to.1 - from.1) / 36.;
        let anchor = |p: Point| {
            self.sites
                .iter()
                .any(|b| b.side == side && "23t".contains(b.kind) && b.pos.pixel() == p.pixel())
        };
        let joined = anchor(from) && anchor(to);
        // Snap to the nearest of eight directions in wall-grid coordinates.
        // Corner neighbours overlap by 8 × 6, sealing a diagonal against movement.
        let diagonal =
            x.abs().min(y.abs()) > (std::f32::consts::SQRT_2 - 1.) * x.abs().max(y.abs());
        let (dx, dy, len) = if diagonal {
            (60. * x.signum(), 36. * y.signum(), (x.abs() + y.abs()) / 2.)
        } else if x.abs() >= y.abs() {
            (60. * x.signum(), 0., x.abs())
        } else {
            (0., 36. * y.signum(), y.abs())
        };
        // Two fixed ends define their own bearing. Round only after interpolation
        // so dragging in reverse reserves the same footprints and gate centers.
        let steps = if joined {
            x.abs().max(y.abs()).ceil()
        } else {
            len.round()
        } as usize;
        for i in 0..=steps {
            let p = if joined && steps > 0 {
                let between = |a: f32, b: f32| {
                    ((a * (steps - i) as f32 + b * i as f32) / steps as f32).round()
                };
                Point(between(from.0, to.0), between(from.1, to.1))
            } else {
                Point(from.0 + dx * i as f32, from.1 + dy * i as f32)
            };
            if !anchor(p) {
                plan.points.push(p);
            }
        }
        let ends = joined.then_some([from.pixel(), to.pixel()]);
        plan.timber = self.price(side, '2', 0).1 * plan.points.len() as i32;
        if self.nations[side].balance(Resource::Timber) < plan.timber {
            plan.reason = Some("Need more timber");
        } else {
            plan.blocked = plan
                .points
                .iter()
                .copied()
                .filter(|&p| !self.placeable_run(side, '2', p, ends))
                .collect();
        }
        if let Some(river) = self.map.river
            && plan.blocked.iter().any(|&p| !river.buildable(p))
        {
            plan.reason = Some("Leave room for the river crossing");
        }
        plan.valid = !plan.points.is_empty() && plan.reason.is_none() && plan.blocked.is_empty();
        plan
    }

    pub(super) fn build_wall(&mut self, side: usize, ids: &[u32], from: Point, to: Point) -> bool {
        self.build_run(side, ids, '2', self.wall_plan(side, from, to))
    }
    pub(super) fn line_plan(&self, side: usize, from: Point, to: Point) -> WallPlan {
        let mut plan = WallPlan {
            points: Vec::new(),
            timber: 0,
            valid: false,
            blocked: vec![],
            reason: None,
        };
        if !self.map.contains(from) || !self.map.contains(to) {
            return plan;
        }
        let length = from.distance(to);
        // Use the requested bearing. Every pole must cover the next even before refits.
        let segments = (length / 140.).ceil() as usize;
        let anchor = |p: Point| {
            self.sites.iter().any(|b| {
                b.side == side
                    && (b.kind == 'v'
                        || power::NETWORK.contains(b.kind)
                        || power::SOURCES.contains(b.kind))
                    && b.pos.pixel() == p.pixel()
            })
        };
        for i in 0..=segments {
            let ratio = i as f32 / segments.max(1) as f32;
            let p = Point(
                from.0 + (to.0 - from.0) * ratio,
                from.1 + (to.1 - from.1) * ratio,
            );
            if !anchor(p) {
                plan.points.push(p);
            }
        }
        plan.timber = self.price(side, power::LINE, 0).1 * plan.points.len() as i32;
        plan.valid = !plan.points.is_empty()
            && self.nations[side].balance(Resource::Timber) >= plan.timber
            && plan.points.windows(2).all(|p| p[0].distance(p[1]) > 83.)
            && plan
                .points
                .iter()
                .all(|&p| self.placeable(side, power::LINE, p));
        plan
    }
    pub(super) fn build_run(
        &mut self,
        side: usize,
        ids: &[u32],
        kind: char,
        plan: WallPlan,
    ) -> bool {
        if !plan.valid {
            return false;
        }
        let run = self.next_id;
        if !self.send_builders(side, ids, run, plan.points[0], kind, &plan.points) {
            return false;
        }
        self.nations[side].change(Resource::Timber, -plan.timber);
        for p in plan.points {
            self.salvage.retain(|r| r.pos.distance(p) > 32.);
            let mut b = Site::foundation(side, kind, self.id(), p);
            b.works.wall_run = Some(run);
            self.sites.push(b);
        }
        self.reroute();
        self.update_profiles();
        true
    }

    pub(super) fn continue_wall(&mut self, side: usize, run: u32, crew: &[u32]) {
        if let Some(b) = self
            .sites
            .iter()
            .find(|b| b.side == side && b.works.wall_run == Some(run) && !b.ready())
        {
            self.send_builders(side, crew, b.id, b.pos, b.kind, &[]);
        }
    }

    pub(super) fn gate_target(&self, side: usize, p: Point) -> Option<usize> {
        self.sites
            .iter()
            .position(|b| b.side == side && b.kind == '2' && b.operating() && b.pos == p)
    }
    pub(super) fn carve_gate(&mut self, side: usize, ids: &[u32], p: Point) -> bool {
        let Some(i) = self.gate_target(side, p) else {
            return false;
        };
        if self.check(side, '3', 0).is_err()
            || !self.send_builders(side, ids, self.sites[i].id, p, '3', &[])
        {
            return false;
        }
        self.pay(side, '3', 0);
        let b = &mut self.sites[i];
        b.works.stone = b.works.upgraded;
        b.works.upgraded = false;
        b.works.wall_run = None;
        b.works.fraction = 0;
        b.kind = '3';
        b.work = 0;
        self.update_profiles();
        true
    }
}

// The original stone retrofit is tier zero. A gate inherits its wall's core.
pub(super) const TIERS: [(&str, &str); 14] = [
    ("Stone wall", "Double durability"),
    ("Rammed-earth curtain", "Compacted earth backing"),
    ("Bronze-bound wall", "Clamped masonry"),
    ("Iron palisade", "Iron crest and braces"),
    ("Ashlar curtain", "Interlocking dressed stone"),
    ("Machicolated curtain", "Overhanging parapet"),
    ("Bastion wall", "Angled buttresses"),
    ("Casemate wall", "Protected observation ports"),
    ("Riveted bulwark", "Riveted iron cladding"),
    ("Concrete redoubt", "Reinforced concrete"),
    (
        "Searchlight perimeter",
        "Searchlights · Enemy alerts within 220",
    ),
    ("Radar perimeter", "Radar · Enemy alerts within 260"),
    (
        "Camera perimeter",
        "Thermal cameras · Enemy alerts within 300",
    ),
    (
        "Orbital sentry wall",
        "Satellite uplink · Enemy alerts within 340",
    ),
];
pub(super) fn sensor(level: usize) -> f32 {
    if (10..TIERS.len()).contains(&level) {
        220. + 40. * (level - 10) as f32
    } else {
        0.
    }
}
impl Site {
    pub(super) fn perimeter(&self) -> f32 {
        if matches!(self.kind, '2' | '3') && self.operating() {
            sensor(self.level)
        } else {
            0.
        }
    }
    pub(super) fn wall_design(&self) -> Option<engineering::Design> {
        let tier = self.level.checked_add(1)?;
        let &(name, benefit) = TIERS.get(tier)?;
        Some(engineering::Design {
            name,
            benefit,
            timber: 20 + 5 * tier as i32,
        })
    }
}
