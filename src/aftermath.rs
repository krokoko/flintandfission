//! Match totals are independent of the rolling income window and scouting snapshots.
use super::*;
use serde_json::{Value, json};

#[derive(Default, Serialize, Deserialize)]
pub(super) struct Record {
    #[cfg(any(test, feature = "balance"))]
    #[serde(skip)]
    pub recruitment: [u64; 2],
    #[cfg(any(test, feature = "balance"))]
    #[serde(skip)]
    pub timber_bought: u64,
    #[cfg(any(test, feature = "balance"))]
    #[serde(skip)]
    pub first_camp_hit: Option<u32>,
    #[cfg(any(test, feature = "balance"))]
    #[serde(skip)]
    pub first_contact: Option<(u32, usize)>,
    // Local audio reads these counters between frames. Replays rebuild them.
    #[serde(skip)]
    pub finished_queues: u32,
    #[serde(skip)]
    pub finished_studies: u32,
    pub credits: [u64; 5],
    pub debits: [u64; 5],
    pub citizens: u32,
    pub troops: u32,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub field_losses: Option<campaign::Losses>,
    pub buildings: u32,
    pub siege: Option<u32>,
    pub fall: Option<u32>,
    pub first_loss: Option<u32>,
    pub epochs: Vec<(u32, usize)>,
    pub discovery: Option<(u32, Finding)>,
    pub school: Option<(u32, academy::School)>,
}
impl Record {
    pub fn transfer(&mut self, r: Resource, amount: i32) {
        let total = if amount < 0 {
            &mut self.debits
        } else {
            &mut self.credits
        };
        let entry = &mut total[r as usize];
        *entry = entry.saturating_add(u64::from(amount.unsigned_abs()));
    }
    pub fn casualty(&mut self, civilian: bool, time: u32) {
        self.first_loss.get_or_insert(time);
        let count = if civilian {
            &mut self.citizens
        } else {
            &mut self.troops
        };
        *count = count.saturating_add(1);
    }
    fn valid(&self, time: u32, age: usize) -> bool {
        [
            self.siege,
            self.fall,
            self.first_loss,
            self.discovery.map(|d| d.0),
            self.school.map(|s| s.0),
        ]
        .into_iter()
        .flatten()
        .all(|t| t <= time)
            && self
                .field_losses
                .is_none_or(|losses| losses.valid(time, self.troops))
            && self.epochs.len() <= age
            && self
                .epochs
                .iter()
                .all(|&(t, a)| t <= time && a <= age && a < AGES.len())
            && self
                .epochs
                .windows(2)
                .all(|w| w[0].0 <= w[1].0 && w[0].1 < w[1].1)
    }
}

#[derive(Serialize, Deserialize)]
pub(super) struct Salvage {
    owner: usize,
    pub pos: Point,
    pub amount: u32,
}

impl Game {
    pub fn surrender(&mut self) -> bool {
        if self.result().is_some() {
            return false;
        }
        self.surrendered = true;
        true
    }
    pub fn report(&self) -> Option<Value> {
        let result = self.result()?;
        let sides = self
            .nations
            .iter()
            .enumerate()
            .map(|(side, n)| {
                json!({
                    "doctrine":(side != 0).then(|| self.doctrine(side)),
                    "history":n.history(),"record":n.record,"age":AGES[n.age],"godmode":n.godmode,
                    "stock":economy::GOODS.map(|r|n.balance(r))
                })
            })
            .collect::<Vec<_>>();
        Some(json!({"result":result,"since":self.record_since,"sides":sides,"ages":AGES}))
    }
    pub(super) fn valid_records(&self) -> bool {
        self.record_since.is_some_and(|t| t <= self.time)
            && self
                .nations
                .iter()
                .all(|n| n.record.valid(self.time, n.age))
            && self.salvage.len() < self.next_id as usize
            && self.salvage.iter().enumerate().all(|(i, s)| {
                self.nations.get(s.owner).is_some_and(|n| n.keep <= 0)
                    && (1..=LOAD).contains(&s.amount)
                    && self.map.land(s.pos)
                    && !self.salvage[..i].iter().any(|other| other.pos == s.pos)
            })
    }
    pub(super) fn abandon(&mut self) {
        self.units.retain(|u| self.nations[u.side].keep > 0);
        self.workers.retain(|w| self.nations[w.side].keep > 0);
        self.sites.retain(|b| {
            if self.nations[b.side].keep > 0 {
                return true;
            }
            if b.ready() && b.pos != self.map.camps[b.side] && !"23".contains(b.kind) {
                let amount = (cost(b.kind, 0).1 / 2).clamp(0, LOAD as i32) as u32;
                if amount > 0 {
                    self.salvage.push(Salvage {
                        owner: b.side,
                        pos: b.pos,
                        amount,
                    });
                }
            }
            false
        });
    }
}
