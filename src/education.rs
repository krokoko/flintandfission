//! Campus qualifications are checked on enrollment. Specialized projects
//! retain their physical host and can finish even if a separate campus falls.
use super::*;
pub const SCHOOL: char = '¶';
pub const AI: char = '¹';
pub const ROBOTICS: char = 'º';
pub const MATTER: char = '»';
pub const PHILOSOPHY: char = '¼';
pub const ARTS: char = '½';
pub const OVERSIGHT: char = '¾';
pub const SENTRY: char = '¿';
pub const MORPH: char = 'ÿ';
pub const LOCK_SECONDS: u32 = 12;
pub const LANCER: char = '_';
pub const ACTUATORS: char = '?';
pub const MACHINES: &str = "¿ÿ_";

#[derive(Serialize)]
pub struct Topic {
    pub key: char,
    pub name: &'static str,
    pub field: &'static str,
    pub effect: &'static str,
    pub tier: usize,
    pub age: usize,
    pub needs: &'static str,
    pub band: u8,
}
pub const TOPICS: [Topic; 7] = [
    Topic {
        key: AI,
        name: "Artificial intelligence",
        field: "technology",
        tier: 2,
        age: 11,
        needs: "",
        band: 2,
        effect: "Predictive scheduling adds 20% of base training speed to powered factory boosts. Opens Robotics.",
    },
    Topic {
        key: ROBOTICS,
        name: "Robotics",
        field: "technology",
        tier: 2,
        age: 12,
        needs: "¹",
        band: 3,
        effect: "Train Kestrel sentries at the Robotics lab. Every minute deployed machines risk a shared 12s weapons lockout. Base risk 25%.",
    },
    Topic {
        key: MATTER,
        name: "Programmable matter",
        field: "technology",
        tier: 3,
        age: 13,
        needs: "º",
        band: 3,
        effect: "Train the Argent Weaver at an Autonomous foundry. Its mobile alloy restores 2 HP/s and grants 3 armor below half health. Lockouts suspend repair.",
    },
    Topic {
        key: ACTUATORS,
        name: "Synthetic muscles",
        field: "technology",
        tier: 3,
        age: 13,
        needs: "º",
        band: 3,
        effect: "Train Cinder Lancers at the Robotics lab. These bipedal rifle units fire red laser pulses at medium range. Machine lockouts disable their rifles.",
    },
    Topic {
        key: PHILOSOPHY,
        name: "Philosophy",
        field: "humanities",
        tier: 1,
        age: 5,
        needs: "",
        band: 1,
        effect: "Unit upgrades take 10% less time. From the Information Age, machine lockout risk falls from 25% to 15% per minute. Civic oversight replaces this risk reduction.",
    },
    Topic {
        key: ARTS,
        name: "Public arts",
        field: "humanities",
        tier: 1,
        age: 5,
        needs: "",
        band: 1,
        effect: "Shared courtyards and public spaces make room for two additional residents at each completed House, including upgraded homes.",
    },
    Topic {
        key: OVERSIGHT,
        name: "Civic oversight",
        field: "humanities",
        tier: 2,
        age: 11,
        needs: "¼¹",
        band: 2,
        effect: "Pair philosophers with AI researchers. Independent safety reviews lower the risk of a robotic weapons lockout from 15% to 3% per minute.",
    },
];
pub fn topic(k: char) -> Option<&'static Topic> {
    TOPICS.iter().find(|t| t.key == k)
}
pub fn unlock(k: char) -> Option<char> {
    match k {
        SENTRY => Some(ROBOTICS),
        MORPH => Some(MATTER),
        LANCER => Some(ACTUATORS),
        _ => None,
    }
}
pub fn needs_university(k: char, level: u8) -> bool {
    k == unit_research::FISSION
        || medicine::study(k).is_some()
        || (level >= 2 && epochs::era(k) >= 2)
}
impl unit_research::Program {
    pub(super) fn factory_steps(&self, upgraded: bool) -> u32 {
        (if upgraded { 10 } else { 5 }) + 2 * u32::from(self.known(AI))
    }

    pub fn known(&self, k: char) -> bool {
        self.level(k) > 1
    }
    pub fn risk(&self) -> u32 {
        if self.known(OVERSIGHT) {
            3
        } else if self.known(PHILOSOPHY) {
            15
        } else {
            25
        }
    }
}
impl Game {
    pub fn university(&self, side: usize) -> bool {
        self.sites
            .iter()
            .any(|b| b.kind == SCHOOL && b.side == side && b.operating() && b.works.upgraded)
    }
    pub(super) fn machine_cycle(&mut self) {
        for (side, n) in self.nations.iter_mut().enumerate() {
            if !n.program.known(ROBOTICS) {
                continue;
            }
            if self.time.is_multiple_of(60)
                && self
                    .units
                    .iter()
                    .any(|u| u.side == side && MACHINES.contains(u.kind))
            {
                // Independent of AI order generation and the number of client frames.
                let seed = self.map_seed.unwrap_or_default()
                    ^ (self.time / 60)
                    ^ ((side as u32 + 1) << 24);
                let h = (seed ^ (seed >> 16)).wrapping_mul(0x7feb352d);
                let roll = (h ^ (h >> 15)).wrapping_mul(0x846ca68b);
                if roll % 100 < n.program.risk() {
                    n.program.lock_until = self.time + LOCK_SECONDS;
                }
            }
            if self.time >= n.program.lock_until && n.program.known(MATTER) {
                for u in self
                    .units
                    .iter_mut()
                    .filter(|u| u.side == side && u.kind == MORPH && u.hp < u.max_hp)
                {
                    u.hp = (u.hp + 2).min(u.max_hp);
                    u.service.repaired_at = Some(self.time);
                }
            }
        }
    }
}

impl Game {
    // Protect the mandatory epoch study and a reserve for the next raid.
    pub(super) fn rival_campus(&mut self, side: usize) {
        let n = &self.nations[side];
        if n.age < power::path(SCHOOL)[1].age
            || !self.time.is_multiple_of(15)
            || n.food < 180
            || n.timber < 250
            || !n.program.ready(n.age)
            || n.program.project.is_some()
            || n.advancement > 0
            || matches!(self.rules.objective, rules::Objective::Race(_))
        {
            return;
        }
        let Some(b) = self
            .sites
            .iter()
            .find(|b| b.side == side && b.kind == SCHOOL && b.operating())
        else {
            return;
        };
        let id = b.id;
        if !b.works.upgraded
            || (n.age >= 11 && b.power_tier() < 2)
            || (n.age == 13 && b.power_tier() < 3 && n.program.known(ROBOTICS))
        {
            self.retrofit(side, id);
            return;
        }
        if n.program.known(MATTER)
            && let Some(lab) = self.sites.iter().find(|s| {
                s.kind == 'V'
                    && s.side == side
                    && s.operating()
                    && !s.works.upgraded
                    && s.queue.is_empty()
            })
        {
            self.retrofit(side, lab.id);
            return;
        }
        if let Some(k) = [AI, ROBOTICS, PHILOSOPHY, OVERSIGHT, ACTUATORS, MATTER, ARTS]
            .into_iter()
            .find(|&k| self.study_gate(side, b, k).is_none())
        {
            self.invest(side, id, k);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn ready(g: &mut Game, kind: char, p: Point) -> u32 {
        let id = g.id();
        let mut b = Site::foundation(0, kind, id, p);
        b.work = 100;
        g.sites.push(b);
        id
    }
    fn campus() -> (Game, u32) {
        let mut g = Game::new(1);
        assert!(g.opening_epoch(13));
        g.nations[0].timber = 3000;
        g.nations[0].food = 3000;
        let id = ready(&mut g, SCHOOL, Point(390., 330.));
        (g, id)
    }
    fn complete(g: &mut Game, id: u32, k: char) {
        assert!(g.invest(0, id, k));
        assert!(!g.retrofit(0, id));
        while g.nations[0].program.project.is_some() {
            g.advance_programs();
        }
    }
    #[test]
    fn university_qualifies_enrollment_but_host_owns_the_study() {
        let (mut g, id) = campus();
        let center = ready(&mut g, 'Z', Point(270., 185.));
        assert!(!g.invest(0, center, unit_research::FISSION));
        g.sites
            .iter_mut()
            .find(|b| b.id == id)
            .unwrap()
            .finish_upgrade();
        assert!(g.invest(0, center, unit_research::FISSION));
        assert!(g.demolish(0, id));
        let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
        assert!(g.nations[0].program.project.is_some());
        assert!(g.demolish(0, center));
        assert!(g.nations[0].program.project.is_none());
    }
    #[test]
    fn lockouts_require_robotics_and_a_minute_boundary() {
        let (mut g, id) = campus();
        for _ in 0..2 {
            g.sites.last_mut().unwrap().finish_upgrade();
        }
        g.time = 60;
        g.nations[0].program.lock_until = 72;
        assert!(!g.valid_programs());
        g.nations[0].program.lock_until = 0;
        complete(&mut g, id, AI);
        complete(&mut g, id, ROBOTICS);
        g.nations[0].program.lock_until = 71;
        assert!(!g.valid_programs());
        g.nations[0].program.lock_until = 72;
        assert!(g.valid_programs());
    }
    #[test]
    fn feudal_philosophy_accelerates_the_required_unit_study() {
        let mut g = Game::new(1);
        assert!(g.opening_epoch(5));
        let university = ready(&mut g, SCHOOL, Point(390., 330.));
        g.sites.last_mut().unwrap().finish_upgrade();
        let center = ready(&mut g, 'Z', Point(270., 185.));
        let troop = unit_research::required(5).unwrap();
        assert_eq!(g.nations[0].program.study_steps(troop, 1), 120);
        complete(&mut g, university, PHILOSOPHY);
        assert!(g.invest(0, center, troop));
        assert_eq!(g.cancellation(g.sites.last().unwrap()).unwrap().1, (22, 15));
        for _ in 0..107 {
            g.advance_programs();
        }
        assert!(!g.nations[0].program.ready(5));
        let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
        g.advance_programs();
        assert!(g.nations[0].program.ready(5));
    }
    #[test]
    fn campus_gates_and_recovers_projects() {
        let (mut g, id) = campus();
        assert!(!g.invest(0, id, PHILOSOPHY));
        g.sites.last_mut().unwrap().finish_upgrade();
        assert!(!g.invest(0, id, AI));
        complete(&mut g, id, PHILOSOPHY);
        assert_eq!(g.nations[0].program.risk(), 15);
        assert_eq!(g.nations[0].program.study_steps('n', 1), 108);
        assert_eq!(g.nations[0].program.study_steps(AI, 1), 160);
        g.sites.last_mut().unwrap().finish_upgrade();
        assert!(!g.invest(0, id, ROBOTICS));
        assert!(!g.invest(0, id, OVERSIGHT));
        let start = g.nations[0].timber;
        assert!(g.invest(0, id, AI));
        assert_eq!(g.nations[0].timber, start - 35);
        for _ in 0..80 {
            g.advance_programs();
        }
        let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
        assert!(g.cancel_work(0, id));
        assert_eq!(g.nations[0].timber, start - 35 + 13);
        complete(&mut g, id, AI);
        complete(&mut g, id, OVERSIGHT);
        assert_eq!(g.nations[0].program.risk(), 3);
        assert_eq!(g.nations[1].program.risk(), 25);
        ready(&mut g, 'h', Point(270., 185.));
        let limit = g.population(0).1;
        complete(&mut g, id, ARTS);
        assert_eq!(g.population(0).1, limit + 2);
        assert!(!g.invest(0, id, ARTS));
    }
    #[test]
    fn orbital_lancer_requires_synthetic_muscles_and_survives_reload() {
        let (mut g, id) = campus();
        for _ in 0..3 {
            g.sites.last_mut().unwrap().finish_upgrade();
        }
        let lab = ready(&mut g, 'V', Point(270., 185.));
        assert_eq!(epochs::era(LANCER), 13);
        assert_eq!(settlement::slots(LANCER), 3);
        assert!(!g.invest(0, id, ACTUATORS));
        complete(&mut g, id, AI);
        complete(&mut g, id, ROBOTICS);
        assert!(!g.act(0, LANCER, lab));
        complete(&mut g, id, ACTUATORS);
        assert!(g.act(0, LANCER, lab));
        let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
        for _ in 0..230 {
            g.step_with(|_| {});
        }
        assert!(g.units.iter().any(|u| u.kind == LANCER && u.side == 0));
        assert_eq!(ordnance::Weapon::unit(LANCER), ordnance::Weapon::Laser);
    }
    #[test]
    fn weaver_adapts_and_control_is_replayable() {
        let (mut g, id) = campus();
        for _ in 0..3 {
            g.sites.last_mut().unwrap().finish_upgrade();
        }
        let lab = ready(&mut g, 'V', Point(270., 185.));
        assert!(!g.act(0, SENTRY, lab));
        complete(&mut g, id, AI);
        complete(&mut g, id, ROBOTICS);
        assert!(g.act(0, SENTRY, lab));
        complete(&mut g, id, MATTER);
        assert!(!g.act(0, MORPH, lab));
        g.sites.last_mut().unwrap().finish_upgrade();
        assert!(g.act(0, MORPH, lab));
        let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
        for _ in 0..410 {
            g.step_with(|_| {});
        }
        let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
        let i = g.units.iter().position(|u| u.kind == MORPH).unwrap();
        let normal = g.units[i].effective_armor(&g);
        assert_eq!(g.units[i].service.repaired_at, None);
        g.units[i].hp = 5;
        assert_eq!(g.units[i].effective_armor(&g), normal + 3);
        g.machine_cycle();
        assert_eq!(g.units[i].hp, 7);
        let mut other = Game::load_json(g.save_json().as_bytes()).unwrap();
        assert_eq!(other.units[i].service.repaired_at, Some(g.time));
        for minute in 1..100 {
            for game in [&mut g, &mut other] {
                game.time = minute * 60;
                game.machine_cycle();
            }
            assert_eq!(
                g.nations[0].program.lock_until,
                other.nations[0].program.lock_until
            );
            if g.nations[0].program.lock_until > g.time {
                g.units[i].hp = 5;
                g.time += 11;
                g.machine_cycle();
                assert_eq!(g.units[i].hp, 5);
                assert_ne!(g.units[i].service.repaired_at, Some(g.time));
                g.time += 1;
                g.machine_cycle();
                assert_eq!(g.units[i].hp, 7);
                assert_eq!(g.units[i].service.repaired_at, Some(g.time));
                g.units[i].hp = g.units[i].max_hp;
                g.time += 1;
                g.machine_cycle();
                assert_ne!(g.units[i].service.repaired_at, Some(g.time));
                return;
            }
        }
        panic!("expected a lockout");
    }
}
