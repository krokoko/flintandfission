//! Teaching-site discoveries. Epoch requirements and optional unlocks are independent.
use super::*;

#[derive(Serialize)]
pub(super) struct Discovery {
    pub key: char,
    pub name: &'static str,
    pub age: usize,
    pub required: bool,
    pub unlock: Option<char>,
    pub art: char,
    pub effect: &'static str,
}

pub const BASKETS: char = '°';
pub const ALLOY: char = '±';
pub const CHARCOAL: char = '´';
pub const TRADITION: char = '¸';
pub const TORSION: char = '¯';

pub const QUARRY: char = '%';
pub const FOREST: char = '*';
pub const PROTECT: char = '(';
pub const SIEGE: char = ')';

pub(super) const ALL: &[Discovery] = &[
    Discovery {
        key: BASKETS,
        name: "Basket weaving",
        age: 0,
        required: false,
        unlock: None,
        art: 'f',
        effect: "Carry 4 more food per berry trip in every season. Does not affect hunts or farms.",
    },
    Discovery {
        key: ALLOY,
        name: "Alloying",
        age: 1,
        required: true,
        unlock: None,
        art: '5',
        effect: "Sort metal-bearing rock for the furnace. Each ore load carries 4 more ore. Required to reach the Bronze Age.",
    },
    Discovery {
        key: TRADITION,
        name: "Temple chants",
        age: 1,
        required: false,
        unlock: Some('k'),
        art: 'm',
        effect: "Unlock the Prophet at a Temple. Prophets damage nearby enemy troops every four seconds.",
    },
    Discovery {
        key: CHARCOAL,
        name: "Charcoal burning",
        age: 2,
        required: true,
        unlock: None,
        art: 'w',
        effect: "Turn wood into compact fuel. Each timber load supplies 4 more timber. Required to reach the Iron Age.",
    },
    Discovery {
        key: QUARRY,
        name: "Quarry guilds",
        age: 3,
        required: false,
        unlock: None,
        art: '4',
        effect: "Carry 4 more stone per trip from a deposit. Completing this study rules out Foresters for the rest of the match.",
    },
    Discovery {
        key: FOREST,
        name: "Foresters",
        age: 3,
        required: false,
        unlock: None,
        art: 'X',
        effect: "Carry 4 more timber per trip from woodland, in addition to Charcoal burning. Completing this study rules out Quarry guilds for the rest of the match.",
    },
    Discovery {
        key: TORSION,
        name: "Torsion springs",
        age: 4,
        required: false,
        unlock: Some('7'),
        art: '7',
        effect: "Unlock the Ballista. Engineers can build this fixed siege weapon to attack buildings within 155 units.",
    },
    Discovery {
        key: PROTECT,
        name: "Protective drill",
        age: 5,
        required: false,
        unlock: None,
        art: 'b',
        effect: "Land fighters gain 1 armor, except heroes and siege crews. Completing this study rules out Siege drill for the rest of the match.",
    },
    Discovery {
        key: SIEGE,
        name: "Siege drill",
        age: 5,
        required: false,
        unlock: None,
        art: 'w',
        effect: "Land siege crews gain 4 attack against buildings. Completing this study rules out Protective drill for the rest of the match.",
    },
];

pub(super) fn find(k: char) -> Option<&'static Discovery> {
    ALL.iter().find(|d| d.key == k)
}
pub(super) fn required(age: usize) -> Option<&'static Discovery> {
    ALL.iter().find(|d| d.age == age && d.required)
}
pub(super) fn unlock(k: char) -> Option<&'static Discovery> {
    ALL.iter().find(|d| d.unlock == Some(k))
}

impl unit_research::Program {
    pub(super) fn branch_lock(&self, key: char) -> Option<&'static str> {
        match key {
            QUARRY if self.known(FOREST) => Some("Already chose Foresters"),
            FOREST if self.known(QUARRY) => Some("Already chose Quarry guilds"),
            PROTECT if self.known(SIEGE) => Some("Already chose Siege drill"),
            SIEGE if self.known(PROTECT) => Some("Already chose Protective drill"),
            _ => None,
        }
    }

    pub(super) fn next_study(&self, age: usize) -> Option<char> {
        unit_research::required(age)
            .filter(|&k| !self.known(k))
            .or_else(|| required(age).map(|d| d.key).filter(|&k| !self.known(k)))
    }
    pub(super) fn gathering_bonus(&self, r: Resource, herd: bool) -> u32 {
        let key = match r {
            Resource::Food if !herd => BASKETS,
            Resource::Ore => ALLOY,
            Resource::Timber => {
                return 4 * (u32::from(self.known(CHARCOAL)) + u32::from(self.known(FOREST)));
            }
            Resource::Stone => QUARRY,
            _ => return 0,
        };
        if self.known(key) { 4 } else { 0 }
    }
}
