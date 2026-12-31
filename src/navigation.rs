//! Shortest paths around rectangular footprints on a single bank.
//! Bridge waypoints are owned by field.rs and never replaced by a land shortcut.
use crate::field::{KEEPS, Point, Walker};
use std::collections::VecDeque;

#[derive(Clone, Copy)]
pub(crate) struct Block(Point, f32, f32);

impl Block {
    pub(crate) fn sea(left: f32, right: f32, top: f32, bottom: f32) -> Self {
        Self(
            Point((left + right) / 2., (top + bottom) / 2.),
            (right - left) / 2.,
            (bottom - top) / 2.,
        )
    }
    pub(crate) fn overlaps_site(self, p: Point) -> bool {
        Self(self.0, self.1 + 34., self.2 + 21.).contains(p)
    }
    pub(crate) fn lake(p: Point) -> Self {
        Self(p, 104., 76.)
    }
    pub(crate) fn grove(p: Point) -> Self {
        Self(p, 46., 45.)
    }
    pub(crate) fn farm(p: Point) -> Self {
        Self(p, 34., 21.)
    }
    pub(crate) fn contains(self, p: Point) -> bool {
        let Self(Point(x, y), w, h) = self;
        (p.0 - x).abs() < w && (p.1 - y).abs() < h
    }
    fn corners(self) -> [Point; 4] {
        let Self(Point(x, y), w, h) = self;
        [
            Point(x - w, y - h),
            Point(x + w, y - h),
            Point(x - w, y + h),
            Point(x + w, y + h),
        ]
    }
    // Clip the open segment against each axis. Travel along an edge is legal.
    pub(crate) fn cuts(self, a: Point, b: Point) -> bool {
        let Self(Point(x, y), w, h) = self;
        let (mut low, mut high) = (0f32, 1f32);
        for (start, end, center, r) in [(a.0, b.0, x, w), (a.1, b.1, y, h)] {
            if start == end {
                if (start - center).abs() >= r {
                    return false;
                }
                continue;
            }
            let l = (center - r - start) / (end - start);
            let t = (center + r - start) / (end - start);
            low = low.max(l.min(t));
            high = high.min(l.max(t));
        }
        low + 0.00001 < high
    }
}

#[derive(Clone)]
pub(crate) struct Paths {
    pub blocks: Vec<Block>,
    pub span: Option<usize>,
    pub north_closed: bool,
}
impl std::ops::Deref for Paths {
    type Target = [Block];
    fn deref(&self) -> &Self::Target {
        &self.blocks
    }
}
pub(crate) fn blocks(map: &crate::map::Battlefield, plots: &[Point]) -> Paths {
    let mut blocks = Vec::new();
    if let Some(r) = map.river {
        // Practice uses the same river geometry with just one settlement.
        blocks.extend(map.camps.iter().map(|&p| Block(p, 74., 40.)));
        for (bank, offset) in r.banks.into_iter().zip([-28., 28.]) {
            blocks.push(Block(Point(bank + offset, r.center().1), 28., 72.));
        }
    }
    blocks.extend(plots.iter().map(|&p| Block::farm(p)));
    blocks.extend_from_slice(&map.sea);
    blocks.extend(map.mountains.iter().copied().map(Block::lake));
    blocks.extend(map.lakes.iter().copied().map(Block::lake));
    blocks.extend(map.groves.iter().copied().map(Block::grove));
    blocks.extend(map.regions.iter().filter_map(|r| r.cliff()));
    Paths {
        blocks,
        span: None,
        north_closed: false,
    }
}

fn detour(from: Point, to: Point, blocks: &[Block]) -> Option<Vec<Point>> {
    // A keep can be a spawn point or a siege target.
    let solid: Vec<_> = blocks
        .iter()
        .copied()
        .filter(|b| !(b.contains(from) || (KEEPS.contains(&to) && b.0 == to)))
        .collect();
    if solid.iter().any(|b| b.contains(to)) {
        return None;
    }
    let clear = |a, b| !solid.iter().any(|obstacle| obstacle.cuts(a, b));
    if clear(from, to) {
        return Some(vec![to]);
    }
    let mut nodes = vec![from, to];
    nodes.extend(
        solid
            .iter()
            .flat_map(|b| b.corners())
            .filter(|&p| p.bank() == from.bank() && !solid.iter().any(|b| b.contains(p))),
    );
    let mut cost = vec![f32::INFINITY; nodes.len()];
    // A straight-line lower bound keeps searches on large maps near the route.
    let estimate: Vec<_> = nodes.iter().map(|p| p.distance(to)).collect();
    let mut prev = vec![0; nodes.len()];
    let mut done = vec![false; nodes.len()];
    cost[0] = 0.;
    loop {
        let i = (0..nodes.len())
            .filter(|&i| !done[i] && cost[i].is_finite())
            .min_by(|&a, &b| (cost[a] + estimate[a]).total_cmp(&(cost[b] + estimate[b])))?;
        if i == 1 {
            break;
        }
        done[i] = true;
        for j in 1..nodes.len() {
            let d = cost[i] + nodes[i].distance(nodes[j]);
            if !done[j] && d < cost[j] && clear(nodes[i], nodes[j]) {
                cost[j] = d;
                prev[j] = i
            }
        }
    }
    let mut route = vec![];
    let mut i = 1;
    while i != 0 {
        route.push(nodes[i]);
        i = prev[i]
    }
    route.reverse();
    Some(route)
}

impl Walker {
    pub(crate) fn plan(
        &mut self,
        target: Point,
        preferred: Option<usize>,
        blocks: &Paths,
    ) -> Option<usize> {
        // A column committed to the deck can finish. New approaches,
        // including commanders with a preferred lane, must use an open ford.
        let preferred = preferred.filter(|&l| l != 0 || !blocks.north_closed);
        if preferred.is_some() || !self.pos.land() || self.pos.bank() == target.bank() {
            return self.plan_via(target, preferred, blocks);
        }
        let start = self.pos.bank()? * 2;
        let cost = |lane| {
            let deck = crate::field::bridge(lane);
            self.pos.distance(deck[start]) + deck[2 - start].distance(target)
        };
        let first = usize::from(cost(1) < cost(0));
        let mut lanes = [Some(first), Some(1 - first), blocks.span];
        if let Some(span) = blocks.span {
            let total = |lane| {
                cost(lane)
                    + crate::field::bridge(lane)[0].distance(crate::field::bridge(lane)[1]) * 2.
            };
            if total(span) < total(first) {
                lanes.rotate_right(1);
            } else if total(span) < total(1 - first) {
                lanes.swap(1, 2);
            }
        }
        lanes
            .into_iter()
            .flatten()
            .filter(|&lane| lane != 0 || !blocks.north_closed)
            .find_map(|lane| self.plan_via(target, Some(lane), blocks))
    }

    fn plan_via(
        &mut self,
        target: Point,
        preferred: Option<usize>,
        blocks: &Paths,
    ) -> Option<usize> {
        let mut trial = Walker::new(self.pos);
        let lane = trial.direct(target, preferred);
        let mut route = VecDeque::new();
        let mut from = self.pos;
        for end in trial.route {
            if from.bank().is_some() && from.bank() == end.bank() {
                route.extend(detour(from, end, blocks)?)
            } else {
                route.push_back(end)
            }
            from = end;
        }
        self.route = route;
        Some(lane % 2)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn route_avoids_farm_and_preserves_previous_target_on_failure() {
        let obstacles = blocks(
            &crate::map::Battlefield::generate(None),
            &[Point(400., 330.)],
        );
        let mut w = Walker::new(Point(320., 330.));
        assert!(w.plan(Point(480., 330.), None, &obstacles).is_some());
        let path = w.route.clone();
        assert!(path.len() > 1);
        assert!(w.plan(Point(400., 330.), None, &obstacles).is_none());
        assert_eq!(path, w.route);
        while !w.route.is_empty() {
            w.advance(3.);
            assert!(!obstacles[4].contains(w.pos))
        }
    }

    #[test]
    fn crowded_orders_try_open_crossings_without_overriding_a_named_lane() {
        use crate::field::bridge;
        for side in [0, 2] {
            let mut w = Walker::new(Point(if side == 0 { 440. } else { 1000. }, bridge(0)[0].1));
            let target = Point(1440. - w.pos.0, w.pos.1);
            let blocked = blocks(&crate::map::Battlefield::generate(None), &[bridge(0)[side]]);
            assert_eq!(w.plan(target, Some(0), &blocked), None);
            assert_eq!(w.plan(target, None, &blocked), Some(1));
            let saved = w.route.clone();
            let mut both = blocks(
                &crate::map::Battlefield::generate(None),
                &[bridge(0)[side], bridge(1)[side]],
            );
            assert_eq!(w.plan(target, None, &both), None);
            assert_eq!(w.route, saved);
            both.span = Some(2);
            assert_eq!(w.plan(target, None, &both), Some(0));
            assert!(w.route.contains(&bridge(2)[1]));
        }
    }
}
