//! An embarked unit has one owner: the transport manifest. Only disembarked
//! units participate in movement, vision and combat.
use super::*;
// A river berth can be as far as 144 from its own dock.
pub(super) fn reach(k: char) -> f32 {
    if vehicles::ship(k) { 175. } else { 110. }
}
pub(super) fn capacity(k: char) -> usize {
    match k {
        'ø' => 6,
        'ù' => 12,
        'ú' => 180,
        'û' => 100,
        _ => 0,
    }
}
pub(super) fn passenger(k: char) -> bool {
    matches!(k, 'ø' | 'ù')
}
fn mobile(k: char) -> bool {
    !vehicles::vehicle(k) && heroes::index(k).is_none()
}
#[derive(Default, Serialize, Deserialize)]
pub(super) struct Fleet(pub Vec<Hold>);
#[derive(Serialize, Deserialize)]
pub(super) struct Hold {
    pub id: u32,
    pub side: usize,
    pub soldiers: Vec<Squad>,
    pub civilians: Vec<Worker>,
    pub goods: Option<(Resource, u32)>,
}
impl Fleet {
    pub fn workers(&self) -> impl Iterator<Item = &Worker> {
        self.0.iter().flat_map(|h| &h.civilians)
    }
    pub fn troops(&self) -> impl Iterator<Item = &Squad> {
        self.0.iter().flat_map(|h| &h.soldiers)
    }
    pub fn people(&self, s: usize) -> usize {
        self.workers().filter(|w| w.side == s).count()
            + self
                .troops()
                .filter(|u| u.side == s)
                .map(|u| slots(u.kind))
                .sum::<usize>()
    }
    pub fn hold(&self, id: u32) -> Option<&Hold> {
        self.0.iter().find(|h| h.id == id)
    }
}
impl Game {
    pub(super) fn valid_freight(&self) -> bool {
        self.freight.0.iter().enumerate().all(|(i, h)| {
            let Some(u) = self.units.iter().find(|u| u.id == h.id && u.side == h.side) else {
                return false;
            };
            let k = u.kind;
            let total = h.soldiers.len() + h.civilians.len();
            !self.freight.0[..i].iter().any(|a| a.id == h.id)
                && if passenger(k) {
                    h.goods.is_none()
                        && (1..=capacity(k)).contains(&total)
                        && h.soldiers.iter().all(|v| {
                            v.side == u.side
                                && mobile(v.kind)
                                && v.walk.order == 0
                                && v.walk.route.is_empty()
                        })
                        && h.civilians
                            .iter()
                            .all(|w| w.side == u.side && w.idle() && w.walk.order == 0)
                } else {
                    total == 0
                        && h.goods.is_some_and(|(_, amount)| {
                            (1..=capacity(k)).contains(&(amount as usize))
                        })
                }
        })
    }
    pub(super) fn sink_transports(&mut self) {
        self.freight.0.retain(|h| {
            if self.units.iter().any(|u| u.id == h.id) {
                return true;
            }
            for _ in &h.civilians {
                self.nations[h.side].record.casualty(true, self.time);
            }
            for _ in &h.soldiers {
                self.nations[h.side].record.casualty(false, self.time);
            }
            false
        });
    }
    pub(super) fn can_board(&self, ship: &Squad, id: u32) -> bool {
        let nearby = |side, p: Point| {
            ship.side == side && ship.walk.pos.distance(p) <= reach(ship.kind) && p.bank().is_some()
        };
        self.workers
            .iter()
            .any(|w| w.id == id && w.idle() && nearby(w.side, w.walk.pos))
            || self.units.iter().any(|u| {
                u.id == id
                    && mobile(u.kind)
                    && nearby(u.side, u.walk.pos)
                    && self.drilling(id).is_none()
            })
    }
    pub fn transfer(&mut self, side: usize, id: u32, ids: &[u32], drop: Option<Point>) -> bool {
        let Some(u) = self
            .units
            .iter()
            .find(|u| u.id == id && u.side == side && capacity(u.kind) > 0)
        else {
            return false;
        };
        if self.result().is_some()
            || !u.walk.route.is_empty()
            || u.service.flight.as_ref().is_some_and(|f| f.returning)
        {
            return false;
        }
        let p = u.walk.pos;
        let k = u.kind;
        if let Some(q) = drop {
            let Some(i) = self.freight.0.iter().position(|h| h.id == id) else {
                return false;
            };
            if let Some((r, n)) = self.freight.0[i].goods {
                if !self.sites.iter().any(|b| {
                    b.side == side
                        && b.operating()
                        && "vl[]".contains(b.kind)
                        && b.pos.distance(p) <= reach(k)
                }) {
                    return false;
                }
                self.nations[side].receive(r, n, self.time);
                self.freight.0.remove(i);
            } else {
                let paths = self.paths(side);
                let legal =
                    |x: Point| p.distance(x) <= reach(k) && medicine::landing(&self.map, &paths, x);
                if !legal(q) {
                    return false;
                }
                let h = self.freight.0.remove(i);
                let mut places = (0..12)
                    .map(|j| {
                        let a = j as f32 * std::f32::consts::TAU / 12.;
                        Point(q.0 + a.cos() * 14., q.1 + a.sin() * 14.)
                    })
                    .filter(|&x| legal(x) && x.bank() == q.bank());
                for mut v in h.soldiers {
                    v.walk = Walker::new(places.next().unwrap_or(q));
                    self.units.push(v);
                }
                for mut w in h.civilians {
                    w.walk = Walker::new(places.next().unwrap_or(q));
                    self.workers.push(w);
                }
            }
        } else {
            let count = self
                .freight
                .hold(id)
                .map_or(0, |h| h.soldiers.len() + h.civilians.len());
            let mut h = Hold {
                id,
                side,
                soldiers: vec![],
                civilians: vec![],
                goods: None,
            };
            if passenger(k) {
                if ids.is_empty()
                    || count + ids.len() > capacity(k)
                    || ids
                        .iter()
                        .enumerate()
                        .any(|(i, &n)| ids[..i].contains(&n) || !self.can_board(u, n))
                {
                    return false;
                }
                for n in ids {
                    if let Some(i) = self.units.iter().position(|v| v.id == *n) {
                        let mut v = self.units.remove(i);
                        v.walk = Walker::new(v.walk.pos);
                        v.service.orders = Default::default();
                        h.soldiers.push(v);
                    } else {
                        let i = self.workers.iter().position(|w| w.id == *n).unwrap();
                        let mut w = self.workers.remove(i);
                        w.walk = Walker::new(w.walk.pos);
                        h.civilians.push(w);
                    }
                }
            } else {
                let &[node] = ids else { return false };
                let i = node as usize;
                if self.freight.hold(id).is_some()
                    || i >= self.stock.len()
                    || self.stock[i] == 0
                    || self.map.deposits[i].distance(p) > reach(k)
                    || !self.map.deposit_visible(i, self.nations[side].surveyed)
                {
                    return false;
                }
                let n = self.stock[i].min(capacity(k) as u32);
                self.stock[i] -= n;
                self.release_gatherers(i);
                h.goods = Some((self.map.resource(i), n));
            }
            if let Some(prev) = self.freight.0.iter_mut().find(|a| a.id == id) {
                prev.soldiers.extend(h.soldiers);
                prev.civilians.extend(h.civilians);
            } else {
                self.freight.0.push(h);
            }
        }
        self.update_profiles();
        true
    }
}
