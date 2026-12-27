//! Electrical construction prices, unlock epochs and production rates.
use super::*;
pub const COAL: char = '¡';
pub const HYDRO: char = '¢';
pub const WIND: char = '£';
pub const SOLAR: char = '¤';
pub const FUSION: char = '¥';
pub const ANTIMATTER: char = '¦';
pub const BATTERY: char = '§';
pub const HUB: char = '¨';
pub const LINE: char = '©';
pub const SWITCH: char = 'ª';
pub const FACTORY: char = '«';
pub const LASER: char = '¬';
pub const SHIELD: char = '®';
pub const SOURCES: &str = "¡¢£¤þ¥¦";
pub const NETWORK: &str = "§¨©ª«¬®µ";
pub const STARTUP: u64 = 50;
pub const RESERVE: u64 = 100;

#[derive(Clone, Copy, Serialize)]
pub struct Tier {
    pub name: &'static str,
    pub age: usize,
    pub timber: i32,
    pub output: u32,
    pub radius: u32,
    pub benefit: &'static str,
}
impl Tier {
    pub(crate) fn design(self) -> engineering::Design {
        engineering::Design {
            name: self.name,
            timber: self.timber,
            benefit: self.benefit,
        }
    }
}
const fn tier(
    name: &'static str,
    age: usize,
    timber: i32,
    output: u32,
    radius: u32,
    benefit: &'static str,
) -> Tier {
    Tier {
        name,
        age,
        timber,
        output,
        radius,
        benefit,
    }
}
pub fn path(k: char) -> &'static [Tier] {
    match k {
        COAL => {
            const {
                &[
                    tier(
                        "Coal Power Station",
                        9,
                        65,
                        15,
                        200,
                        "+0.15/s · Burns 1 timber and adds pollution every 20s",
                    ),
                    tier(
                        "Steam Turbine Plant",
                        10,
                        85,
                        30,
                        200,
                        "+0.30/s · Same fuel and pollution",
                    ),
                ]
            }
        }
        HYDRO => {
            const {
                &[
                    tier(
                        "Water Turbine",
                        10,
                        90,
                        20,
                        200,
                        "+0.20/s · Build on a riverbank · Half output in drought",
                    ),
                    tier(
                        "Hydroelectric Dam",
                        11,
                        135,
                        50,
                        200,
                        "+0.50/s · Half output in drought",
                    ),
                ]
            }
        }
        WIND => {
            const {
                &[
                    tier(
                        "Wind Turbine",
                        10,
                        40,
                        5,
                        200,
                        "+0.05/s · Double in strong winds · Bonus on high ground",
                    ),
                    tier(
                        "Wind Farm",
                        11,
                        70,
                        15,
                        200,
                        "+0.15/s · Wind and high ground bonuses",
                    ),
                ]
            }
        }
        SOLAR => {
            const {
                &[
                    tier(
                        "Solar Panels",
                        12,
                        15,
                        2,
                        200,
                        "+0.02/s in sun · Half in cloud · Night stops production",
                    ),
                    tier(
                        "Solar Array",
                        12,
                        35,
                        8,
                        200,
                        "+0.08/s in sun · Half in cloud · Night stops production",
                    ),
                    tier(
                        "Solar Farm",
                        12,
                        65,
                        20,
                        200,
                        "+0.20/s in sun · Half in cloud · Night stops production",
                    ),
                ]
            }
        }
        unit_research::FISSION => {
            const {
                &[
                    tier(
                        "Fission Reactor",
                        11,
                        150,
                        100,
                        200,
                        "+1/s · Requires Nuclear Fission · Safety shutdown below 25% HP",
                    ),
                    tier(
                        "Advanced Fission Reactor",
                        12,
                        225,
                        200,
                        200,
                        "+2/s · Safety shutdown below 25% HP",
                    ),
                ]
            }
        }
        FUSION => {
            const {
                &[
                    tier(
                        "Fusion Reactor",
                        13,
                        330,
                        400,
                        200,
                        "+4/s · Requires Nuclear Fission and 50 energy at placement",
                    ),
                    tier(
                        "Advanced Fusion Complex",
                        13,
                        390,
                        600,
                        200,
                        "+6/s · Enables antimatter containment",
                    ),
                ]
            }
        }
        ANTIMATTER => {
            const {
                &[tier(
                    "Antimatter Reactor",
                    13,
                    520,
                    800,
                    200,
                    "+8/s · Requires an Advanced Fusion Complex and 100 stored energy to run",
                )]
            }
        }
        BATTERY => {
            const {
                &[
                    tier("Battery Bank", 9, 45, 0, 0, "+500 energy storage"),
                    tier("Battery Station", 11, 95, 0, 0, "+1,500 energy storage"),
                    tier(
                        "Grid Storage Complex",
                        12,
                        165,
                        0,
                        0,
                        "+4,000 energy storage",
                    ),
                ]
            }
        }
        HUB => {
            const {
                &[
                    tier("Local Powerhouse", 9, 55, 0, 260, "Relay power within 260"),
                    tier("Substation", 10, 75, 0, 360, "Relay power within 360"),
                    tier("National Grid", 11, 130, 0, 480, "Relay power within 480"),
                    tier("Smart Grid", 12, 175, 0, 620, "Relay power within 620"),
                    tier(
                        "Wireless Relay",
                        13,
                        230,
                        0,
                        840,
                        "Relay power across land or water within 840",
                    ),
                ]
            }
        }
        LINE => {
            const {
                &[
                    tier(
                        "Distribution Pole",
                        9,
                        10,
                        0,
                        150,
                        "Extend an active line by 150",
                    ),
                    tier(
                        "High-voltage Pylon",
                        10,
                        25,
                        0,
                        300,
                        "Extend an active line by 300",
                    ),
                    tier(
                        "Underground Cable",
                        12,
                        55,
                        0,
                        420,
                        "Armored buried link · Reach 420",
                    ),
                    tier(
                        "Orbital Power Link",
                        13,
                        150,
                        0,
                        1100,
                        "Connect outposts up to 1,100 away",
                    ),
                ]
            }
        }
        SWITCH => {
            const {
                &[
                    tier(
                        "Switching Station",
                        11,
                        80,
                        0,
                        390,
                        "Relay power within 390 · +200 backup storage",
                    ),
                    tier(
                        "Smart Switching Station",
                        12,
                        115,
                        0,
                        560,
                        "Relay power within 560 · +600 backup storage",
                    ),
                ]
            }
        }
        FACTORY => {
            const {
                &[
                    tier(
                        "Automated Factory",
                        12,
                        145,
                        0,
                        210,
                        "0.50/s · +50% base training speed at one nearby producer",
                    ),
                    tier(
                        "Robotic Factory",
                        13,
                        195,
                        0,
                        300,
                        "0.50/s · +100% base training speed at one nearby producer",
                    ),
                ]
            }
        }
        LASER => {
            const {
                &[
                    tier(
                        "Laser Tower",
                        12,
                        155,
                        0,
                        225,
                        "0.75 per shot · 22 damage · 5 on backup guns",
                    ),
                    tier(
                        "Pulse Laser Tower",
                        13,
                        210,
                        0,
                        285,
                        "0.75 per shot · 32 damage · 5 on backup guns",
                    ),
                ]
            }
        }
        SHIELD => {
            const {
                &[
                    tier(
                        "Shield Generator",
                        13,
                        215,
                        0,
                        170,
                        "1.25/s · Halves direct damage to buildings within 170",
                    ),
                    tier(
                        "Shield Array",
                        13,
                        265,
                        0,
                        260,
                        "1.25/s · Halves direct damage to buildings within 260",
                    ),
                ]
            }
        }
        education::SCHOOL => {
            const {
                &[
                    tier(
                        "School",
                        2,
                        55,
                        0,
                        0,
                        "Upgrade to a University to fund advanced research",
                    ),
                    tier(
                        "University",
                        5,
                        85,
                        0,
                        0,
                        "Opens Humanities, medical studies, fission and advanced training",
                    ),
                    tier(
                        "Polytechnic",
                        8,
                        145,
                        0,
                        0,
                        "Opens AI, civic oversight and robotics in later epochs",
                    ),
                    tier(
                        "Institute of Advanced Studies",
                        12,
                        230,
                        0,
                        0,
                        "Enables programmable matter in the Orbital Age",
                    ),
                ]
            }
        }
        orbit::STATION => {
            const {
                &[
                    tier(
                        "Space Station",
                        12,
                        300,
                        0,
                        0,
                        "Launch a satellite for 100 energy · Reveal radius 340 for 90s",
                    ),
                    tier(
                        "Constellation Command",
                        12,
                        420,
                        0,
                        0,
                        "Two simultaneous satellite passes · Radius 510 for 180s each",
                    ),
                    tier(
                        "Zenith Array",
                        13,
                        900,
                        0,
                        0,
                        "Orbital laser · 1,000 energy per shot · Lethal radius 210 · 5 min recharge",
                    ),
                ]
            }
        }
        _ => &[],
    }
}
pub fn food(k: char) -> i32 {
    match k {
        unit_research::FISSION => 100,
        FUSION => 160,
        ANTIMATTER => 280,
        orbit::STATION => 180,
        LINE | SOLAR => 0,
        _ => 20,
    }
}
