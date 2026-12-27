//! Personal records survive orders, employment changes and loss of a home.
use super::*;
use std::collections::VecDeque;

#[derive(Clone, Copy, Default, PartialEq, Serialize, Deserialize)]
pub(super) enum Occupation {
    #[default]
    Idle,
    Forager,
    Woodcutter,
    Builder,
    Farmer,
    Miner,
    Quarrier,
    Sheltered,
    Researcher,
    Scholar,
    Pathfinder,
}
impl Job {
    fn occupation(self, map: &map::Battlefield) -> Occupation {
        match self {
            Job::Pathfinder(_) => Occupation::Pathfinder,
            Job::Scholar(_) => Occupation::Scholar,
            Job::Study(_) => Occupation::Researcher,
            Job::Idle => Occupation::Idle,
            Job::Bridge | Job::Build(_) => Occupation::Builder,
            Job::Farm(_) => Occupation::Farmer,
            Job::Shelter(_) => Occupation::Sheltered,
            Job::Gather(i) if map.resource(i) == Resource::Stone => Occupation::Quarrier,
            Job::Gather(i) if map.resource(i).mineral() => Occupation::Miner,
            Job::Gather(i) if map.resource(i) == Resource::Timber => Occupation::Woodcutter,
            Job::Wood => Occupation::Woodcutter,
            _ => Occupation::Forager,
        }
    }
}
#[derive(Clone, Copy, Default, PartialEq, Serialize, Deserialize)]
pub(super) enum Affiliation {
    #[default]
    Independent,
    Foresters,
    Growers,
}
#[derive(Serialize, Deserialize)]
pub(super) enum Event {
    Settled(u32),
    Relocated(u32),
    Work(Occupation),
    Food(u32),
    Timber(u32),
    Joined(Affiliation),
    Stone(u32),
    Ore(u32),
    Gold(u32),
}
#[derive(Default, Serialize, Deserialize)]
pub(super) struct Profile {
    pub home: u32,
    pub employer: Option<u32>,
    pub occupation: Occupation,
    pub affiliation: Affiliation,
    #[serde(default)]
    pub minerals: [u32; 3],
    pub food: u32,
    pub timber: u32,
    pub history: VecDeque<(u32, Event)>,
}
impl Profile {
    fn record(&mut self, time: u32, event: Event) {
        if self.history.len() == 8 {
            self.history.pop_front();
        }
        self.history.push_back((time, event))
    }
    pub fn delivered(&mut self, time: u32, amount: u32, resource: Resource) {
        if resource.mineral() {
            self.minerals[resource as usize - 2] += amount;
            self.record(
                time,
                match resource {
                    Resource::Stone => Event::Stone(amount),
                    Resource::Ore => Event::Ore(amount),
                    _ => Event::Gold(amount),
                },
            );
            return;
        }
        let timber = resource == Resource::Timber;
        if timber {
            self.timber += amount;
            self.record(time, Event::Timber(amount))
        } else {
            self.food += amount;
            self.record(time, Event::Food(amount))
        }
        // The first craft practiced for three full loads establishes a lasting tie.
        if self.affiliation == Affiliation::Independent && self.food.max(self.timber) >= 3 * LOAD {
            self.affiliation = if timber {
                Affiliation::Foresters
            } else {
                Affiliation::Growers
            };
            self.record(time, Event::Joined(self.affiliation));
        }
    }
}
impl Game {
    pub(super) fn update_profiles(&mut self) {
        for w in &mut self.workers {
            let p = &mut w.profile;
            let homes = self
                .sites
                .iter()
                .filter(|b| b.side == w.side && b.kind == 'v' && b.ready());
            if !homes.clone().any(|b| b.id == p.home)
                && let Some(b) = homes.min_by_key(|b| b.pos.distance(w.walk.pos) as u32)
            {
                p.record(
                    self.time,
                    if p.home == 0 {
                        Event::Settled(b.id)
                    } else {
                        Event::Relocated(b.id)
                    },
                );
                p.home = b.id;
            }
            let occupation = w.job.occupation(&self.map);
            if p.occupation != occupation {
                p.occupation = occupation;
                p.record(self.time, Event::Work(occupation));
            }
            p.employer = match w.job {
                Job::Build(id)
                | Job::Farm(id)
                | Job::Study(id)
                | Job::Pathfinder(id)
                | Job::Scholar(id) => Some(id),
                Job::Idle | Job::Shelter(_) => None,
                _ => Some(p.home),
            };
        }
    }
}
