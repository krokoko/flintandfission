//! Physical resources and the national ledger. Purchases never inflate income.
use super::*;
use std::collections::VecDeque;

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Resource {
    #[default]
    Food,
    Timber,
    Stone,
    Ore,
    Gold,
}
pub const GOODS: [Resource; 5] = [
    Resource::Food,
    Resource::Timber,
    Resource::Stone,
    Resource::Ore,
    Resource::Gold,
];
impl Resource {
    pub fn capacity(self) -> u32 {
        match self {
            Self::Food => 300,
            Self::Timber => 400,
            Self::Stone => 360,
            Self::Ore => 280,
            Self::Gold => 200,
        }
    }
    pub fn label(self) -> &'static str {
        match self {
            Self::Food => "Berries",
            Self::Timber => "Timber",
            Self::Stone => "Stone quarry",
            Self::Ore => "Iron mine",
            Self::Gold => "Gold mine",
        }
    }
    pub fn mineral(self) -> bool {
        matches!(self, Self::Stone | Self::Ore | Self::Gold)
    }
}
impl map::Battlefield {
    // Each mirrored group has berries, a herd and two timber stands.
    pub fn herd(&self, i: usize) -> bool {
        i < self.organic && i % 4 == 1
    }
    pub fn resource(&self, i: usize) -> Resource {
        if i < self.organic {
            if wood(i) {
                Resource::Timber
            } else {
                Resource::Food
            }
        } else {
            GOODS[2 + (i - self.organic) % 3]
        }
    }
    pub fn survey(&mut self) {
        self.organic = self.deposits.len();
        for r in &self.regions {
            if matches!(r.kind, regions::Biome::Volcano | regions::Biome::Cave) {
                for dx in [-60., 0., 60.] {
                    self.deposits.push(Point(r.pos.0 + dx, r.pos.1 + 47.));
                }
            }
        }
        // One of each seam in every starting district, away from building plots.
        for side in 0..self.camps.len() {
            for point in [Point(24., 234.), Point(23., 422.), Point(213., 590.)] {
                self.deposits.push(self.local(side, point));
            }
        }
    }
}

#[derive(Default, Serialize, Deserialize)]
pub struct Ledger {
    // Generated power is stored directly, never carried or mined.
    #[serde(default)]
    pub energy: u64,
    #[serde(default)]
    pub meter: power::Meter,
    pub stone: i32,
    pub ore: i32,
    pub coin: i32,
    #[serde(default)]
    pub flint: bool,
    pub equipment: bool,
    pub specialists: bool,
    pub carts: bool,
    receipts: VecDeque<(u32, [u32; 5])>,
}
pub(super) const FLINT_COST: i32 = 16;
impl Ledger {
    pub fn valid(&self, time: u32) -> bool {
        self.energy <= u64::MAX / 200
            && self.meter.fraction < 100
            && self.meter.used <= self.meter.demand
            && [self.stone, self.ore, self.coin]
                .iter()
                .all(|n| (0..i32::MAX / 2).contains(n))
            && self.receipts.len() <= 60
            && self
                .receipts
                .iter()
                .all(|(t, row)| *t <= time && row.iter().all(|&n| n < 1_000_000))
    }
    pub fn income(&self, time: u32) -> [u32; 5] {
        let mut result = [0; 5];
        for (t, row) in &self.receipts {
            if time.saturating_sub(*t) < 60 {
                for (n, x) in result.iter_mut().zip(row) {
                    *n += x
                }
            }
        }
        result
    }
    pub fn capacity(&self, r: Resource) -> u32 {
        let bonus = if r.mineral() {
            self.specialists
        } else {
            self.carts
        };
        LOAD + if bonus { 8 } else { 0 }
    }
}
impl Nation {
    pub fn balance(&self, r: Resource) -> i32 {
        if self.godmode {
            return i32::MAX;
        }
        match r {
            Resource::Food => self.food,
            Resource::Timber => self.timber,
            Resource::Stone => self.ledger.stone,
            Resource::Ore => self.ledger.ore,
            Resource::Gold => self.ledger.coin,
        }
    }
    pub(super) fn change(&mut self, r: Resource, amount: i32) {
        if self.godmode {
            return;
        }
        let balance = match r {
            Resource::Food => &mut self.food,
            Resource::Timber => &mut self.timber,
            Resource::Stone => &mut self.ledger.stone,
            Resource::Ore => &mut self.ledger.ore,
            Resource::Gold => &mut self.ledger.coin,
        };
        *balance += amount;
        self.record.transfer(r, amount);
    }
    pub(super) fn receive(&mut self, r: Resource, amount: u32, time: u32) {
        self.change(r, amount as i32);
        self.research.delivered(r, amount);
        let rows = &mut self.ledger.receipts;
        if rows.back().is_none_or(|(t, _)| *t != time) {
            if rows.len() == 60 {
                rows.pop_front();
            }
            rows.push_back((time, [0; 5]));
        }
        rows.back_mut().unwrap().1[r as usize] += amount;
    }
}

impl Game {
    pub fn pending(&self, side: usize) -> [u32; 5] {
        let mut totals = [0; 5];
        for c in self
            .workers
            .iter()
            .filter(|w| w.side == side)
            .filter_map(|w| w.cargo.as_ref())
        {
            totals[c.resource as usize] += c.amount;
        }
        for h in &self.freight.0 {
            if h.side == side
                && let Some((r, n)) = h.goods
            {
                totals[r as usize] += n;
            }
        }
        totals
    }
    pub fn trade(&mut self, side: usize, market: u32, goods: Resource, buy: bool) -> bool {
        if self.result().is_some()
            || goods == Resource::Gold
            || !self
                .sites
                .iter()
                .any(|b| b.id == market && b.side == side && b.kind == 'y' && b.operating())
        {
            return false;
        }
        let enhanced = self
            .sites
            .iter()
            .any(|b| b.id == market && b.works.upgraded);
        let nation = &mut self.nations[side];
        let (pay, cost, receive, quantity) = if buy {
            (Resource::Gold, 10, goods, 16)
        } else {
            (goods, 16, Resource::Gold, if enhanced { 8 } else { 6 })
        };
        if nation.balance(pay) < cost {
            return false;
        }
        nation.change(pay, -cost);
        nation.change(receive, quantity);
        #[cfg(any(test, feature = "balance"))]
        if receive == Resource::Timber {
            nation.record.timber_bought += quantity as u64;
        }
        true
    }
    pub(super) fn upgrade_cost(&self, s: usize, key: char, b: &Site) -> Option<(Resource, i32)> {
        if !b.operating() {
            return None;
        }
        let ledger = &self.nations[s].ledger;
        match (b.kind, key) {
            ('w', '5') if !ledger.flint => Some((Resource::Stone, FLINT_COST)),
            ('t', 'q') if !b.fortified => Some((Resource::Stone, 24)),
            ('b', 'o') if self.nations[s].age >= 1 && !ledger.equipment => {
                Some((Resource::Ore, 24))
            }
            ('y', 'g') if !ledger.specialists => Some((Resource::Gold, 20)),
            ('y', 'u') if !ledger.carts => Some((Resource::Gold, 30)),
            _ => None,
        }
    }
    pub(super) fn improve(&mut self, s: usize, key: char, id: u32) -> bool {
        if self.result().is_some() {
            return false;
        }
        let Some(index) = self
            .sites
            .iter()
            .position(|b| b.id == id && b.side == s && b.ready())
        else {
            return false;
        };
        let Some((resource, cost)) = self.upgrade_cost(s, key, &self.sites[index]) else {
            return false;
        };
        let n = &mut self.nations[s];
        if n.balance(resource) < cost {
            return false;
        }
        n.change(resource, -cost);
        match key {
            '5' => n.ledger.flint = true,
            'q' => self.sites[index].fortified = true,
            'o' => n.ledger.equipment = true,
            'g' => n.ledger.specialists = true,
            'u' => n.ledger.carts = true,
            _ => unreachable!(),
        }
        true
    }
}
