//! Twin Fords has two shared timber crossings. Wear slows traffic without trapping it.
use super::*;

#[derive(Default, Serialize, Deserialize)]
pub(super) struct Crossings(pub [u8; 2]);

impl Crossings {
    pub fn travel(&mut self, walker: &mut Walker, speed: f32) {
        let before = walker.pos.deck();
        let slow = before.is_some_and(|lane| lane < 2 && self.0[lane] >= 10);
        walker.advance(if slow { speed * 0.5 } else { speed });
        if before.is_none()
            && let Some(lane) = walker.pos.deck().filter(|&lane| lane < 2)
        {
            self.0[lane] = (self.0[lane] + 1).min(20);
        }
    }
}
impl Worker {
    fn can_maintain(&self, lane: usize) -> bool {
        let deck = bridge(lane);
        self.engineer
            && self.idle()
            && [deck[0], deck[2]]
                .iter()
                .any(|p| p.distance(self.walk.pos) <= 65.)
    }
}
impl Game {
    #[cfg(any(test, target_arch = "wasm32"))]
    pub(super) fn maintenance_target(&self, w: &Worker) -> Option<Point> {
        if self.size != 0 {
            return None;
        }
        self.crossings
            .0
            .iter()
            .enumerate()
            .find(|&(lane, &wear)| wear > 0 && w.can_maintain(lane))
            .map(|(lane, _)| bridge(lane)[1])
    }
    pub fn bridge_wear(&self) -> [u8; 2] {
        self.crossings.0
    }
    pub(super) fn maintain_bridges(&mut self) {
        if self.size != 0 {
            return;
        }
        for (lane, wear) in self.crossings.0.iter_mut().enumerate() {
            for w in &self.workers {
                if *wear == 0 {
                    break;
                }
                if w.can_maintain(lane) {
                    *wear = wear.saturating_sub(2);
                }
            }
        }
    }
}

// Reserve a short headway per friendly column. Opposing traffic never holds
// the other direction's reservation. An older soldier wins a tie at the ramp.
#[derive(Default)]
pub(super) struct Traffic(Vec<(usize, Point, Point)>);
impl Traffic {
    pub fn admit(&mut self, u: &mut Squad, paths: &navigation::Paths) -> bool {
        let Some(&dest) = u.walk.route.iter().find(|&&p| p != u.walk.pos) else {
            return true;
        };
        let p = u.walk.pos;
        let waiting = self.0.iter().any(|&(s, q, r)| {
            s == u.side
                && p.distance(q) < 15.
                && (dest.0 - p.0) * (r.0 - q.0) + (dest.1 - p.1) * (r.1 - q.1) > 0.
                && (q.0 - p.0) * (dest.0 - p.0) + (q.1 - p.1) * (dest.1 - p.1) >= 0.
        });
        let waits = &mut u.service.orders.waits;
        if waiting && *waits < 12 {
            *waits += 1;
            return false;
        }
        if *waits >= 12
            && let Some(&goal) = u.walk.route.back()
        {
            u.walk.plan(goal, None, paths);
        }
        *waits = 0;
        self.0.push((u.side, p, dest));
        true
    }
}
