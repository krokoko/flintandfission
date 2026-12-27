//! The advisor may choose only a mix of two bounded effects and a host.
//! One point buys two stone or five percent scout speed. Four points total.
use super::*;
#[derive(Debug, Serialize, Deserialize, PartialEq, Clone, Copy)]
#[serde(deny_unknown_fields)]
pub(super) struct Proposal {
    pub stone: u8,
    pub speed: u8,
    pub host: char,
    pub local: bool,
}
impl Proposal {
    pub fn valid(self) -> bool {
        matches!(self.host, 'm' | 'h')
            && matches!(self.stone, 2 | 4 | 6)
            && self.speed == 20 - 5 * (self.stone / 2)
    }
    pub fn seeded(seed: u32, side: usize) -> Self {
        let roll =
            (seed ^ (side as u32).wrapping_mul(0x9e3779b9) ^ 0x48414c4c).wrapping_mul(0x85ebca6b);
        let points = 1 + ((roll >> 8) % 3) as u8;
        Self {
            stone: points * 2,
            speed: 20 - 5 * points,
            host: if roll & 1 == 0 { 'm' } else { 'h' },
            local: false,
        }
    }
    pub fn decode(code: u32) -> Option<Self> {
        let [stone, speed, host, tag] = code.to_le_bytes();
        let p = Self {
            stone,
            speed,
            host: host.into(),
            local: true,
        };
        (tag == 0 && p.valid()).then_some(p)
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn advisor_cannot_exceed_budget_or_select_unknown_hosts() {
        for i in 0..100 {
            assert!(Proposal::seeded(i, 2).valid())
        }
        for bad in [
            [4, 15, b'h', 0],
            [2, 15, b'w', 0],
            [0, 20, b'm', 0],
            [4, 10, b'h', 1],
            [255, 0, b'h', 0],
        ] {
            assert!(Proposal::decode(u32::from_le_bytes(bad)).is_none())
        }
        assert!(Proposal::decode(u32::from_le_bytes([4, 10, b'h', 0])).is_some())
    }
}
