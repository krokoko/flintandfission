//! The field guide, recruitment, rival planning and combat all use this catalog.
use super::*;
pub const AGES: [&str; 14] = [
    "Prehistoric Age",
    "Copper Age",
    "Bronze Age",
    "Iron Age",
    "Classical Age",
    "Feudal Age",
    "Renaissance",
    "Age of Sail",
    "Steam Age",
    "Industrial Age",
    "Motor Age",
    "Atomic Age",
    "Information Age",
    "Orbital Age",
];
// These are overlapping reference horizons for a composite civilization.
// The study names describe the first paid training improvement of each era.
pub const HISTORY: [(&str, &str, &str); AGES.len()] = [
    (
        "c. 50,000–4500 BCE",
        "Hide camps to early farming villages",
        "Stone hafting",
    ),
    (
        "c. 4500–3300 BCE",
        "Copperworking and long-distance exchange",
        "Copper toolmaking",
    ),
    (
        "c. 3300–1200 BCE",
        "City states, scribes and bronze workshops",
        "Bronze casting",
    ),
    (
        "c. 1200–500 BCE",
        "Ironworking and fortified kingdoms",
        "Bloomery iron",
    ),
    (
        "c. 500 BCE–500 CE",
        "Mediterranean empires and cavalry armies",
        "Cavalry formations",
    ),
    (
        "c. 500–1450 CE",
        "Castles, guilds and medieval universities",
        "Mechanical spanning",
    ),
    (
        "c. 1450–1600 CE",
        "Print workshops and gunpowder armies",
        "Matchlock drill",
    ),
    (
        "c. 1600–1750 CE",
        "Ocean trade and broadside fleets",
        "Flintlock drill",
    ),
    (
        "c. 1750–1850 CE",
        "Steam power and mechanized workshops",
        "Precision boring",
    ),
    (
        "c. 1850–1914 CE",
        "Steel mills, railways and mass production",
        "Belt-fed ammunition",
    ),
    (
        "c. 1914–1945 CE",
        "Motorized reconnaissance and combined arms",
        "Mobile radio",
    ),
    (
        "c. 1945–1980 CE",
        "Nuclear power, radar networks and rocketry",
        "Night vision",
    ),
    (
        "c. 1980 CE–present",
        "Digital networks and experimental autonomous systems",
        "Satellite navigation",
    ),
    (
        "Speculative future",
        "Orbital industry and programmable materials",
        "Powered mobility",
    ),
];

pub fn period_name(key: char, age: usize) -> &'static str {
    match (key, age) {
        ('Z', 0) => "Teaching Hearth",
        ('Z', 1..=2) => "Craft Circle",
        ('Z', 3..=4) => "Scroll House",
        ('Z', 5..=7) => "Scholars’ Hall",
        ('Y', 0) => "Story Circle",
        ('b', 0) => "Hunting Camp",
        ('w', 0) => "Toolmakers’ Camp",
        ('1', 0) => "Lookout",
        ('2', 0) => "Palisade",
        ('3', 0) => "Timber Gate",
        ('l', 0) => "Food Cache",
        ('A', 0) => "Gathering Circle",
        ('f', 0) => "Garden Plot",
        ('F', 0) => "Fishing Camp",
        ('G', 0) => "River Marker",
        ('P', 0) => "Reed Bed",
        ('4', 0) => "Stone Pit",
        _ => name(key),
    }
}
pub const HALLS: &str = "CEHJKNOQTVW";
#[derive(Serialize)]
pub struct Hall {
    pub key: char,
    pub name: &'static str,
    pub upgrade: &'static str,
    pub recruits: &'static str,
}
#[derive(Serialize)]
pub struct Troop {
    pub name: &'static str,
    pub form: &'static str,
    pub hp: i32,
    pub armor: i32,
    pub power: i32,
    pub range: f32,
    pub speed: f32,
    pub interval: u32,
    pub food: i32,
    pub wood: i32,
    pub seconds: u32,
}
macro_rules! hall {
    ($k:literal,$n:literal,$u:literal,$r:literal) => {
        Hall {
            key: $k,
            name: $n,
            upgrade: $u,
            recruits: $r,
        }
    };
}
macro_rules! troop {
    ($n:literal,$f:literal,$hp:literal,$d:literal,$a:literal,$r:literal,$s:literal,$i:literal,$food:literal,$wood:literal,$t:literal) => {
        Troop {
            name: $n,
            form: $f,
            hp: $hp,
            armor: $d,
            power: $a,
            range: $r,
            speed: $s,
            interval: $i,
            food: $food,
            wood: $wood,
            seconds: $t,
        }
    };
}
pub static WORKS: [Hall; 11] = [
    hall!('C', "Ironworks", "Bloomery complex", "ÀÁ"),
    hall!('E', "Stable", "Imperial stud", "ÂÃ"),
    hall!('H', "Keep", "Citadel", "ÄÅ"),
    hall!('J', "Arsenal", "Royal arsenal", "ÆÇ"),
    hall!('K', "Marine yard", "Naval academy", "ÈÉ"),
    hall!('N', "Engine house", "Steam works", "ÊË"),
    hall!('O', "Ordnance mill", "Munitions factory", "ÌÍ"),
    hall!('Q', "Motor pool", "Tank works", "ÎÏ"),
    hall!('T', "Radar station", "Command station", "ÐÑ"),
    hall!('V', "Robotics lab", "Autonomous foundry", "ÒÓ"),
    hall!('W', "Launch complex", "Orbital port", "ÔÕ"),
];
// Base health, armor, hit strength, reach, speed, interval, food, timber, seconds.
pub static TROOPS: [Troop; 22] = [
    troop!("Pikeman", "pike", 9, 1, 5, 47., 4.6, 1, 30, 12, 6),
    troop!("Swordsman", "blade", 11, 2, 6, 29., 5.3, 1, 40, 15, 8),
    troop!("Lancer", "horse", 13, 1, 7, 39., 9.1, 1, 55, 15, 9),
    troop!(
        "Mounted archer",
        "horsebow",
        8,
        0,
        6,
        115.,
        8.7,
        2,
        45,
        22,
        9
    ),
    troop!("Crossbowman", "crossbow", 8, 1, 10, 147., 4.3, 2, 38, 26, 8),
    troop!("Trebuchet", "thrower", 15, 1, 31, 208., 2.1, 4, 40, 90, 17),
    troop!("Arquebusier", "gun", 10, 1, 12, 140., 4.5, 2, 45, 26, 9),
    troop!("Bombard", "cannon", 16, 2, 29, 184., 2.4, 3, 45, 85, 16),
    troop!("Marine", "gun", 11, 1, 8, 128., 5.7, 1, 48, 30, 9),
    troop!("Dragoon", "horsegun", 13, 1, 13, 130., 8.8, 2, 65, 35, 11),
    troop!("Rifleman", "gun", 13, 1, 9, 154., 5.4, 1, 55, 35, 10),
    troop!(
        "Steam mortar",
        "cannon",
        20,
        2,
        35,
        210.,
        3.2,
        3,
        55,
        98,
        18
    ),
    troop!("Gunner", "gun", 14, 2, 11, 142., 4.1, 1, 55, 48, 11),
    troop!("Howitzer", "cannon", 19, 2, 42, 222., 3.5, 3, 65, 110, 17),
    troop!("Scout car", "car", 17, 2, 9, 125., 10., 1, 55, 65, 11),
    troop!("Medium tank", "tank", 29, 4, 23, 155., 5.1, 2, 85, 115, 19),
    troop!("Ranger", "gun", 15, 2, 12, 154., 6.4, 1, 60, 52, 10),
    troop!(
        "Rocket battery",
        "rocket",
        21,
        2,
        48,
        230.,
        4.2,
        3,
        80,
        125,
        18
    ),
    troop!("Recon rover", "car", 18, 3, 11, 140., 10.5, 1, 65, 75, 11),
    troop!(
        "Railgun carrier",
        "tank",
        27,
        4,
        30,
        182.,
        5.3,
        2,
        90,
        130,
        19
    ),
    troop!("Exosuit", "blade", 25, 5, 17, 45., 7.3, 1, 90, 75, 13),
    troop!(
        "Mass driver",
        "rocket",
        23,
        3,
        56,
        310.,
        4.6,
        3,
        95,
        140,
        21
    ),
];
pub static BASES: [Hall; 2] = [
    hall!('[', "Naval Docks", "Shipyard", "òó÷·"),
    hall!(']', "Airport", "Air Base", "ôõ"),
];
pub const FIRST_VEHICLE: usize = 242;
const _: () = assert!(FIRST_VEHICLE + VEHICLES.len() <= 256);
pub static FISHING_BOAT: Troop = troop!("Fishing Boat", "fisher", 18, 1, 0, 0., 5.5, 8, 20, 48, 10);
pub static VEHICLES: [Troop; 12] = [
    troop!("Frigate", "frigate", 32, 3, 14, 171., 7., 2, 60, 90, 14),
    troop!("Bomb Ketch", "ketch", 24, 2, 32, 225., 4.8, 4, 65, 110, 18),
    troop!("Fighter", "fighter", 20, 2, 16, 160., 16., 1, 85, 75, 14),
    troop!("Bomber", "bomber", 28, 2, 28, 115., 11., 3, 105, 110, 20),
    troop!("Medic flight", "rotor", 12, 1, 0, 0., 14., 1, 55, 35, 12),
    troop!(
        "Aircraft Carrier",
        "carrier",
        70,
        5,
        9,
        145.,
        4.,
        2,
        120,
        170,
        28
    ),
    troop!(
        "Transport Helicopter",
        "airlift",
        24,
        2,
        0,
        0.,
        15.,
        1,
        80,
        80,
        18
    ),
    troop!("Landing Ship", "landing", 44, 4, 0, 0., 8., 1, 85, 115, 20),
    troop!("Resource Barge", "barge", 40, 3, 0, 0., 6., 1, 60, 90, 16),
    troop!("Skycrane", "skycrane", 21, 2, 0, 0., 13., 1, 70, 100, 18),
    troop!(
        "Destroyer",
        "destroyer",
        54,
        4,
        21,
        195.,
        9.,
        2,
        125,
        160,
        26
    ),
    troop!("Gunship", "gunship", 26, 3, 15, 148., 12., 1, 120, 140, 22),
];
pub static MACHINES: [Troop; 3] = [
    troop!(
        "Kestrel sentry",
        "sentry",
        28,
        4,
        15,
        168.,
        6.2,
        1,
        90,
        105,
        16
    ),
    troop!(
        "Argent Weaver",
        "weaver",
        42,
        5,
        22,
        52.,
        8.1,
        1,
        135,
        170,
        23
    ),
    troop!(
        "Cinder Lancer",
        "lancer",
        38,
        4,
        24,
        136.,
        7.4,
        1,
        150,
        160,
        22
    ),
];
pub fn troop(k: char) -> Option<&'static Troop> {
    if k == vehicles::FISHER {
        return Some(&FISHING_BOAT);
    }
    if k == education::LANCER {
        return Some(&MACHINES[2]);
    }
    if k == education::SENTRY {
        return Some(&MACHINES[0]);
    }
    if k == education::MORPH {
        return Some(&MACHINES[1]);
    }
    TROOPS
        .get((k as usize).wrapping_sub(192))
        .or_else(|| VEHICLES.get((k as usize).wrapping_sub(FIRST_VEHICLE)))
        .or_else(|| heroes::index(k).map(|i| &heroes::ROSTER[i]))
}
pub fn hall(k: char) -> Option<&'static Hall> {
    WORKS.iter().chain(&BASES).find(|h| h.key == k)
}
pub fn era(k: char) -> usize {
    if let Some(d) = discoveries::find(k) {
        return d.age;
    }
    if let Some(t) = education::topic(k) {
        return t.age;
    }
    if let Some(key) = education::unlock(k) {
        return education::topic(key).unwrap().age;
    }
    if let Some(r) = facilities::required(k) {
        return r.age;
    }
    if let Some(t) = power::path(k).first() {
        return t.age;
    }
    if k == rift::GATE {
        return 13;
    }
    if k == medicine::FLIGHT {
        return medicine::AGES_REQUIRED[3];
    }
    if k == aviation::CARRIER {
        return 10;
    }
    if vehicles::ship(k) || k == '[' {
        return 7;
    }
    if vehicles::air(k) || k == ']' {
        return 10;
    }
    if let Some(i) = heroes::index(k) {
        return i / 2;
    }
    if troop(k).is_some() {
        return 3 + (k as usize - 192) / 2;
    }
    if let Some(i) = HALLS.find(k) {
        return i + 3;
    }
    match k {
        't' | 'm' | 'y' | '5' | 'i' | 'k' => 1,
        '7' => 4,
        _ if "IDSRUBLMX".contains(k) => 2,
        _ => 0,
    }
}
pub fn siege(k: char) -> bool {
    k == 'R'
        || troop(k).is_some_and(|t| matches!(t.form, "thrower" | "cannon" | "rocket" | "ketch"))
}
// Epoch and equipment bonuses increase HP even for light troops. Classify
// movement by the unit's chassis and base armour, never its current stats.
pub(super) fn heavy(k: char) -> bool {
    siege(k)
        || k == 'S'
        || troop(k).is_some_and(|t| {
            matches!(t.form, "car" | "tank") || (t.form == "blade" && t.armor >= 4)
        })
}
// Prophets aim their pulse by moving into range, but remain support
// units for recruitment, research and the AI's army count.
pub(super) fn can_focus(k: char) -> bool {
    (fighter(k) || k == 'k') && !siege(k)
}

pub fn fighter(k: char) -> bool {
    "nrSRBL".contains(k) || troop(k).is_some_and(|u| u.power > 0)
}
pub fn requirement(age: usize) -> Option<char> {
    match age {
        2 => Some('D'),
        3..=12 => Some(WORKS[age - 3].key),
        _ => None,
    }
}
impl Game {
    pub fn opening_epoch(&mut self, age: usize) -> bool {
        if age >= AGES.len()
            || self.rules != rules::Rules::default()
            || self.time != 0
            || self.phase != 0
            || self.nations.iter().any(|n| n.age != 0)
            || self.sites.len() != self.nations.len()
        {
            return false;
        }
        if age > 0 {
            for n in &mut self.nations {
                n.age = age;
                n.food += 150 + age as i32 * 30;
                n.timber += 200 + age as i32 * 35;
            }
            for b in &mut self.sites {
                b.level = age.min(2);
                self.nations[b.side].keep = b.hp_at(age);
            }
        }
        true
    }
    pub(super) fn coppice(&mut self) {
        if !self.time.is_multiple_of(10) {
            return;
        }
        for b in &self.sites {
            if b.kind == 'X' && b.operating() {
                self.nations[b.side].receive(
                    Resource::Timber,
                    if b.works.upgraded { 18 } else { 10 },
                    self.time,
                );
            }
        }
    }
}

#[cfg(test)]
#[path = "epochs_tests.rs"]
mod tests;
