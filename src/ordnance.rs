//! Weapon identity is captured at volley time. A moving or destroyed attacker
//! cannot change a shot already in flight.
use super::*;

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(super) enum Weapon {
    Melee,
    Stone,
    Arrow,
    Bolt,
    FireArrow,
    Boulder,
    Musket,
    Rifle,
    Burst,
    Cannon,
    Shell,
    Rocket,
    Bomb,
    Laser,
    Rail,
    Plasma,
    Pulse,
}
use Weapon::*;

impl Weapon {
    pub(super) fn unit(k: char) -> Self {
        match k {
            'r' => Stone,
            'B' => Arrow,
            'k' => Pulse,
            'ô' => Burst,
            'õ' => Bomb,
            'ò' => Cannon,
            'ó' => Shell,
            aviation::CARRIER => Burst,
            'ü' => Rocket,
            education::SENTRY | education::MORPH | education::LANCER => Laser,
            'ý' => Burst,
            _ => match epochs::troop(k).map(|u| u.form) {
                Some("bow" | "horsebow") => Arrow,
                Some("crossbow") => Bolt,
                Some("thrower") => Boulder,
                Some("gun" | "horsegun" | "car") => match epochs::era(k) {
                    0..=7 => Musket,
                    8 => Rifle,
                    9..=11 => Burst,
                    _ => Laser,
                },
                Some("cannon") if epochs::era(k) < 8 => Cannon,
                Some("cannon") => Shell,
                Some("tank") if epochs::era(k) >= 12 => Rail,
                Some("tank") => Shell,
                Some("rocket") if epochs::era(k) == 13 => Plasma,
                Some("rocket") => Rocket,
                Some("blade") if epochs::era(k) == 13 => Laser,
                _ => Melee,
            },
        }
    }
}

#[derive(Serialize, Deserialize)]
pub(super) struct Shot {
    pub id: u32,
    #[serde(default)]
    pub target: u32,
    pub weapon: Weapon,
    launch: u8,
    impact: u8,
}
// Old saves contain only the two endpoint pixels.
#[derive(Serialize, Deserialize)]
pub(super) struct Strike(
    pub [i32; 2],
    pub [i32; 2],
    #[serde(default, skip_serializing_if = "Option::is_none")] pub Option<Shot>,
);

pub(super) enum Source<'a> {
    Warden(&'a frontier::Warden),
    Raider(&'a rift::Raider),
    Building(&'a Site),
    Unit(&'a Squad),
}
impl Source<'_> {
    pub fn record(
        &self,
        g: &Game,
        target: Point,
        target_id: u32,
        kind: char,
        building: bool,
    ) -> (Strike, Option<u32>, char) {
        let (id, k, pos, weapon, launch, credit) = match self {
            Self::Warden(w) => (
                w.id,
                frontier::WARDEN,
                w.pos,
                if w.beast == frontier::Beast::Magus {
                    Plasma
                } else {
                    Melee
                },
                27,
                None,
            ),
            Self::Raider(r) => (
                r.id,
                rift::GATE,
                r.pos,
                if r.swarm { Laser } else { Plasma },
                20,
                None,
            ),
            Self::Building(b) => (
                b.id,
                b.kind,
                b.pos,
                b.weapon(),
                match b.kind {
                    't' | power::LASER => 65,
                    '1' => 45,
                    '3' => 25,
                    _ => 14,
                },
                None,
            ),
            Self::Unit(u) => (
                u.id,
                u.kind,
                u.walk.pos,
                match (u.kind, g.nations[u.side].age) {
                    ('ò', 12..) => Laser,
                    ('ò', 10..) => Burst,
                    ('ò', 8..) => Shell,
                    ('ó', 13) => Rail,
                    ('ó', 10..) => Rocket,
                    ('ô', 13) => Laser,
                    ('ô', 12) => Rocket,
                    (aviation::CARRIER, 12..) => Laser,
                    _ => Weapon::unit(u.kind),
                },
                if vehicles::air(u.kind) {
                    26
                } else if vehicles::ship(u.kind) {
                    9
                } else {
                    15
                },
                Some(u.id),
            ),
        };
        let impact = if vehicles::air(kind) {
            26
        } else if building {
            22
        } else {
            9
        };
        (
            Strike(
                pos.pixel(),
                target.pixel(),
                Some(Shot {
                    id,
                    target: target_id,
                    weapon,
                    launch,
                    impact,
                }),
            ),
            credit,
            k,
        )
    }
}

pub(super) struct Tier {
    pub age: usize,
    pub name: &'static str,
    pub timber: i32,
    pub hp: i32,
    pub range: f32,
    pub damage: i32,
    pub weapon: Weapon,
    pub description: &'static str,
}
macro_rules! tier {
    ($age:expr,$name:expr,$price:expr,$hp:expr,$range:expr,$power:expr,$weapon:expr,$text:expr) => {
        Tier {
            age: $age,
            name: $name,
            timber: $price,
            hp: $hp,
            range: $range,
            damage: $power,
            weapon: $weapon,
            description: $text,
        }
    };
}
// Level zero of an upgraded tower is the original Bastion.
pub(super) const TIERS: [Tier; 9] = [
    tier!(1, "Bastion", 30, 67, 155., 5, Arrow, "Archer platform"),
    tier!(4, "Scorpion Tower", 40, 90, 175., 7, Bolt, "Torsion bolts"),
    tier!(
        5,
        "Fire Keep",
        50,
        120,
        195.,
        9,
        FireArrow,
        "Incendiary arrows"
    ),
    tier!(
        6,
        "Culverin Fort",
        65,
        155,
        215.,
        12,
        Cannon,
        "Black powder cannon"
    ),
    tier!(
        9,
        "Gun Battery",
        80,
        195,
        235.,
        15,
        Shell,
        "High-explosive shells"
    ),
    tier!(
        10,
        "Flak Tower",
        95,
        240,
        255.,
        18,
        Burst,
        "Twin autocannons"
    ),
    tier!(
        11,
        "Missile Silo",
        115,
        290,
        275.,
        22,
        Rocket,
        "Guided missiles"
    ),
    tier!(
        12,
        "Photon Spire",
        135,
        345,
        295.,
        26,
        Laser,
        "Pulse laser (experimental)"
    ),
    tier!(
        13,
        "Orbital Lance",
        160,
        410,
        315.,
        32,
        Rail,
        "Electromagnetic railgun"
    ),
];
impl Tier {
    pub fn design(&self) -> engineering::Design {
        engineering::Design {
            name: self.name,
            timber: self.timber,
            benefit: self.description,
        }
    }
}
impl Site {
    pub(super) fn tower(&self) -> Option<&'static Tier> {
        if self.kind == 't' && self.works.upgraded {
            TIERS.get(self.level)
        } else {
            None
        }
    }
    pub(super) fn next_tower(&self) -> Option<&'static Tier> {
        if self.kind != 't' {
            return None;
        }
        TIERS.get(self.level.checked_add(usize::from(self.works.upgraded))?)
    }
    pub(super) fn weapon(&self) -> Weapon {
        match self.kind {
            power::LASER => Laser,
            't' => self.tower().map_or(Stone, |tier| tier.weapon),
            '1' if self.level >= 4 => Laser,
            '1' if self.level >= 2 => Burst,
            '7' => Bolt,
            _ => Arrow,
        }
    }
}

#[test]
fn legacy_and_modern_volleys() {
    let pair = "[[1,2],[3,4]]";
    let old: Strike = serde_json::from_str(pair).unwrap();
    assert_eq!(serde_json::to_string(&old).unwrap(), pair);
    assert_eq!(Weapon::unit('õ'), Bomb);
    assert_eq!(Weapon::unit(char::from(192 + 18)), Laser);
    assert_eq!(Weapon::unit(char::from(192 + 19)), Rail);
    assert_eq!(Weapon::unit(char::from(192 + 21)), Plasma);
}
