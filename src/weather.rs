//! Weather is a function of the immutable map seed and saved simulation clock.
//! Sampling a forecast consumes no game RNG. Loading mid-front and retrying
//! therefore restore exactly the same leading edge, including partial seconds.
use super::*;

const PERIOD: u64 = 1080; // tenths of a second
const WARNING: u64 = 240;
const SWEEP: u64 = 520;
const DURATION: u64 = 260;

#[derive(Clone, Copy, Serialize, PartialEq, Debug)]
pub(super) struct Front {
    pub kind: &'static str,
    pub edge: f32,
    pub velocity: f32,
    pub duration: u32,
    pub sight: u8,
    pub speed: u8,
    pub wind: i32,
}
impl Front {
    fn new(seed: u32, cycle: u64, tick: u64, bounds: [f32; 4]) -> Self {
        // Rotate a seeded four-front sequence. The separate mix varies the
        // wind on every pass without starving a map of any weather type.
        let mut hash = seed.wrapping_add((cycle as u32).wrapping_mul(0x9e37_79b9));
        hash = (hash ^ (hash >> 16)).wrapping_mul(0x7feb_352d);
        hash = (hash ^ (hash >> 15)).wrapping_mul(0x846c_a68b);
        hash ^= hash >> 16;
        let (kind, sight, speed) = match (cycle + u64::from(seed)) % 4 {
            0 => ("Rain", 85, 90),
            1 => ("Fog", 60, 100),
            2 => ("Wind", 95, 95),
            _ => ("Snow", 75, 80),
        };
        let [left, _, width, _] = bounds;
        let direction = if hash & 1 == 0 { 1 } else { -1 };
        let origin = if direction == 1 { left } else { left + width };
        let velocity = direction as f32 * width / (SWEEP as f32 / 10.);
        let start = cycle * PERIOD + WARNING;
        let edge = origin + velocity * ((tick as i64 - start as i64) as f32 / 10.);
        Self {
            kind,
            edge,
            velocity,
            duration: (DURATION / 10) as u32,
            sight,
            speed,
            wind: direction * (if kind == "Wind" { 42 } else { 10 } + ((hash >> 8) % 16) as i32),
        }
    }
    fn covers(self, x: f32) -> bool {
        let age = (self.edge - x.round()) / self.velocity;
        (0. ..self.duration as f32).contains(&age)
    }
    pub fn movement(front: Option<Self>, p: Point) -> f32 {
        front
            .filter(|f| f.covers(p.0))
            .map_or(1., |f| f.speed as f32 / 100.)
    }
    pub fn visibility(front: Option<Self>, p: Point) -> f32 {
        front
            .filter(|f| f.covers(p.0))
            .map_or(1., |f| f.sight as f32 / 100.)
    }
}
impl Game {
    pub(super) fn local_weather(&self, p: Point, seconds: u32) -> Option<Front> {
        if !self.dynamic_weather {
            return None;
        }
        let tick = (u64::from(self.time) + u64::from(seconds)) * 10;
        let front = Front::new(
            self.map_seed.unwrap_or_default(),
            tick / PERIOD,
            tick,
            self.map.bounds,
        );
        front.covers(p.0).then_some(front)
    }
    pub(super) fn forecast(&self, ahead: u32) -> Option<Front> {
        if !self.dynamic_weather {
            return None;
        }
        let tick = u64::from(self.time) * 10 + u64::from(self.phase);
        Some(Front::new(
            self.map_seed.unwrap_or_default(),
            tick / PERIOD + u64::from(ahead),
            tick,
            self.map.bounds,
        ))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn forecasts_track_both_directions_and_clear_intervals() {
        let bounds = [-720., 0., 1440., 960.];
        let center = Point(0., 480.);
        let mut directions = [false; 2];
        for (cycle, (kind, sight, speed)) in [
            ("Rain", 85, 90),
            ("Fog", 60, 100),
            ("Wind", 95, 95),
            ("Snow", 75, 80),
        ]
        .into_iter()
        .enumerate()
        {
            let at = |t| Front::new(0, cycle as u64, cycle as u64 * PERIOD + t, bounds);
            let f = at(610);
            assert_eq!((f.kind, f.sight, f.speed), (kind, sight, speed));
            directions[usize::from(f.velocity > 0.)] = true;
            assert_eq!(f.wind.signum() as f32, f.velocity.signum());
            assert!(!at(499).covers(0.));
            assert!(at(500).covers(0.));
            assert!(at(759).covers(0.));
            assert!(!at(761).covers(0.));
            assert_eq!(Front::movement(Some(f), center), speed as f32 / 100.);
            assert_eq!(Front::visibility(Some(f), center), sight as f32 / 100.);
            assert_eq!(Front::movement(Some(f), Point(700., 0.)), 1.);
        }
        assert_eq!(directions, [true, true]);
    }
    #[test]
    fn snow_slows_workers_and_shortens_sight_for_all_four_sides() {
        let mut g = Game::frontier(3, 3, 1, Default::default());
        let [left, top, width, height] = g.map.bounds;
        let p = Point(left + width / 2., top + height / 2.);
        g.time = 61;
        g.dynamic_weather = true;
        for w in &mut g.workers {
            w.walk.pos = p;
            w.walk.route.push_back(Point(p.0 + 50., p.1));
        }
        for side in 0..4 {
            assert!(g.sight(side).sees(Point(p.0 + 100., p.1)));
            assert!(!g.sight(side).sees(Point(p.0 + 166., p.1)));
        }
        g.walk_workers();
        for w in &g.workers {
            assert!((w.walk.pos.distance(p) - 3.2).abs() < 0.001);
        }
        g.dynamic_weather = false;
        for side in 0..4 {
            assert!(g.sight(side).sees(Point(p.0 + 166., p.1)));
        }
    }
    #[test]
    fn weather_replays_across_save_and_cycle_boundary() {
        let mut g = Game::new(7);
        let mut old: serde_json::Value = serde_json::from_str(&g.save_json()).unwrap();
        old.as_object_mut().unwrap().remove("dynamic_weather");
        assert!(
            Game::load_json(old.to_string().as_bytes())
                .unwrap()
                .forecast(0)
                .is_none()
        );
        g.dynamic_weather = true;
        for _ in 0..613 {
            g.step_with(|_| {});
        }
        let next = g.forecast(1).unwrap();
        let mut restored = Game::load_json(g.save_json().as_bytes()).unwrap();
        for _ in 0..510 {
            assert_eq!(g.forecast(0), restored.forecast(0));
            g.step_with(|_| {});
            restored.step_with(|_| {});
        }
        let f = restored.forecast(0).unwrap();
        assert_eq!(f.kind, next.kind);
        assert!((f.edge - next.edge - next.velocity * 51.).abs() < 0.001);
        assert_eq!(g.save_json(), restored.save_json());
    }
}
