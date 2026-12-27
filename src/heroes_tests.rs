use super::*;

fn steps(g: &mut Game, count: u32) {
    for _ in 0..count {
        g.step_with(|_| {});
    }
}
fn opening(age: usize) -> (Game, u32) {
    let mut g = Game::new(1);
    assert!(g.opening_epoch(age));
    assert!(g.site_command("build Y 390 330"));
    steps(&mut g, 160);
    let id = g
        .sites
        .iter()
        .find(|b| b.kind == 'Y' && b.ready())
        .unwrap()
        .id;
    g.nations[0].food = 500;
    g.nations[0].timber = 500;
    (g, id)
}
#[test]
fn every_epoch_has_two_unique_paid_heroes() {
    let mut names = std::collections::HashSet::new();
    for age in 0..AGES.len() {
        let (mut g, id) = opening(age);
        for k in pair(age) {
            assert!(names.insert(name(k)));
            assert_eq!(epochs::era(k), age);
            assert!(!g.act(0, k, g.sites[0].id));
            let food = g.nations[0].food;
            assert!(g.act(0, k, id));
            assert!(!g.act(0, k, id));
            assert_eq!(g.nations[0].food, food - cost(k, 0).0);
            steps(&mut g, duration(k) - 1);
            assert!(!g.units.iter().any(|u| u.kind == k));
            g = Game::load_json(g.save_json().as_bytes()).unwrap();
            steps(&mut g, 1);
            assert!(!g.act(0, k, id));
            let u = g.units.iter().find(|u| u.kind == k).unwrap();
            assert!(u.hp > g.recruit_hp(0, 'n', false) && combat::attack(k) > 0);
            assert_eq!(u.mana(&g), 100);
        }
        assert!(Game::load_json(g.save_json().as_bytes()).is_some());
    }
}
#[test]
fn battle_cry_is_personal_timed_and_persistent() {
    let (mut g, id) = opening(0);
    let k = pair(0)[0];
    assert!(g.act(0, k, id));
    steps(&mut g, 150);
    let hero = g.units[0].id;
    assert!(!g.cast_power(1, hero));
    assert!(g.cast_power(0, hero));
    assert!(!g.cast_power(0, hero));
    let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
    let mut target = Site::foundation(1, 'h', g.id(), Point(520., 330.));
    target.work = 100;
    g.sites.push(target);
    g.units[0].walk.pos = Point(490., 330.);
    assert_eq!(g.units[0].volley_strength(g.time), combat::attack(k));
    g.time += 1;
    g.battle();
    assert_eq!(g.sites.last().unwrap().damage, combat::attack(k) + BOOST);
    g.time += DURATION - 1;
    assert_eq!(
        g.units[0].volley_strength(g.time),
        combat::attack(k) + BOOST
    );
    assert_eq!(g.units[0].volley_strength(g.time + 1), combat::attack(k));
    assert_eq!(g.units[0].strength(&g), combat::attack(k));
    assert_eq!(g.units[0].mana(&g), 40);
    g.time += RECHARGE - DURATION;
    assert!(g.cast_power(0, hero));
    g.units[0].service.cast = Some(g.time + 1);
    assert!(Game::load_json(g.save_json().as_bytes()).is_none());
}
#[test]
fn epoch_change_preserves_queued_recruit_and_insight_requires_investment() {
    let (mut g, id) = opening(0);
    let k = pair(0)[1];
    assert!(!g.act(0, pair(1)[1], id));
    assert!(g.act(0, k, id));
    g.nations[0].advancement = 1;
    steps(&mut g, 150);
    let hero = g.units[0].id;
    assert_eq!(g.units[0].trained_age, Some(0));
    assert!(!g.act(0, pair(0)[0], id));
    assert!(g.act(0, pair(1)[1], id));
    assert!(!g.cast_power(0, hero));
    g.nations[0].advancement = 95;
    assert!(g.cast_power(0, hero));
    assert_eq!(g.nations[0].advancement, 15);
    let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
    steps(&mut g, 15);
    assert_eq!(g.nations[0].age, 2);
}

#[test]
fn rival_uses_a_paid_hall_and_casts_only_after_engaging() {
    let mut g = Game::new(7);
    g.nations[1].food = 500;
    g.nations[1].timber = 500;
    let crew: Vec<_> = g
        .workers
        .iter()
        .filter(|w| w.side == 1)
        .map(|w| w.id)
        .collect();
    assert!(g.start(1, 'Y', &crew, Point(1050., 330.)));
    steps(&mut g, 160);
    let hall = g.sites.iter().find(|b| b.kind == 'Y').unwrap().id;
    g.time = 105;
    g.computer(1);
    assert!(g.hero_reserved(1, pair(0)[0]));
    assert!(!g.site_command(&format!("hero {hall} war")));
    steps(&mut g, 150);
    let hero = g.units.iter().find(|u| u.kind == pair(0)[0]).unwrap();
    let id = hero.id;
    let pos = hero.walk.pos;
    assert!(!g.site_command(&format!("power {id}")));
    g.use_heroes(1);
    assert!(
        g.units
            .iter()
            .find(|u| u.id == id)
            .unwrap()
            .service
            .cast
            .is_none()
    );
    let mut target = Site::foundation(0, 'h', g.id(), Point(pos.0 - 30., pos.1));
    target.work = 100;
    g.sites.push(target);
    g.battle();
    g.time += 1;
    g.use_heroes(1);
    assert_eq!(g.units.iter().find(|u| u.id == id).unwrap().mana(&g), 0);
}

#[test]
fn recharge_and_fury_keep_the_cast_phase_across_reload() {
    let (mut g, hall) = opening(0);
    assert!(g.site_command(&format!("hero {hall} war")));
    steps(&mut g, 159);
    let id = g.units[0].id;
    assert!(g.site_command(&format!("power {id}")));
    let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
    steps(&mut g, 99);
    assert_eq!(g.units[0].fury(&g), 1);
    assert!(g.status().contains("Battle Cry"));
    assert_eq!(g.power_ready(&g.units[0]), Err("Recharging"));
    steps(&mut g, 150);
    assert!(!g.cast_power(0, id), "recharged a substep early");
    steps(&mut g, 1);
    assert!(g.cast_power(0, id));
}

#[test]
fn a_rival_only_reacts_to_its_own_hero_strike() {
    let (mut g, hall) = opening(0);
    assert!(g.act(0, pair(0)[0], hall));
    steps(&mut g, 150);
    let pos = g.units[0].walk.pos;
    g.strikes.push(ordnance::Strike(pos.pixel(), [0, 0], None));
    g.use_heroes(0);
    assert_eq!(g.units[0].service.cast, None);
    let mut target = Site::foundation(1, 'h', g.id(), Point(520., 330.));
    target.work = 100;
    g.sites.push(target);
    g.units[0].walk.pos = Point(490., 330.);
    g.battle();
    g.units[0].walk.pos = pos;
    let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
    g.time += 1;
    g.use_heroes(0);
    assert_eq!(g.units[0].service.cast, Some(g.time));
}

#[test]
fn returning_heroes_cannot_gain_later_epoch_health_on_load() {
    let (mut g, hall) = opening(0);
    assert!(g.act(0, pair(0)[0], hall));
    steps(&mut g, 150);
    g.nations[0].age = 4;
    assert!(Game::load_json(g.save_json().as_bytes()).is_some());
    g.units[0].max_hp += 4;
    assert!(Game::load_json(g.save_json().as_bytes()).is_none());
}

#[test]
fn old_casts_load_and_impossible_timing_and_free_orders_are_rejected() {
    let (mut g, hall) = opening(0);
    assert!(g.site_command(&format!("hero {hall} research")));
    let mut invalid = serde_json::to_value(&g).unwrap();
    invalid["sites"]
        .as_array_mut()
        .unwrap()
        .iter_mut()
        .find(|b| b["id"] == hall)
        .unwrap()["queue"][0]["free"] = true.into();
    assert!(Game::load_json(invalid.to_string().as_bytes()).is_none());
    steps(&mut g, 150);
    let id = g.units[0].id;
    g.nations[0].advancement = 200;
    assert!(g.cast_power(0, id));
    let mut data = serde_json::to_value(&g).unwrap();
    data["units"][0]["service"]["cast_phase"] = 1.into();
    assert!(Game::load_json(data.to_string().as_bytes()).is_none());
    data["units"][0]["service"]
        .as_object_mut()
        .unwrap()
        .remove("cast_phase");
    let mut restored = Game::load_json(data.to_string().as_bytes()).unwrap();
    steps(&mut restored, 249);
    assert!(!restored.cast_power(0, id));
    steps(&mut restored, 1);
    assert_eq!(restored.units[0].mana(&restored), 100);
}

#[test]
fn insight_accelerates_a_paid_unit_study() {
    let (mut g, hall) = opening(0);
    assert!(g.act(0, pair(0)[1], hall));
    assert!(g.site_command("build Z 270 185"));
    steps(&mut g, 240);
    let lab = g.sites.iter().find(|b| b.kind == 'Z').unwrap().id;
    assert!(g.invest(0, lab, 'n'));
    assert!(g.cast_power(0, g.units[0].id));
    assert_eq!(g.nations[0].program.project.as_ref().unwrap().remaining, 40);
    steps(&mut g, 40);
    assert_eq!(g.nations[0].program.level('n'), 2);
}

#[test]
fn hero_weapon_and_reload_follow_recruitment_epoch() {
    use ordnance::Weapon::*;
    for age in 0..AGES.len() {
        let (mut g, hall) = opening(age);
        for kind in pair(age) {
            assert!(g.act(0, kind, hall));
            steps(&mut g, duration(kind));
        }
        g.nations[0].age = AGES.len() - 1;
        let mut target = Site::foundation(1, 'h', g.id(), Point(520., 330.));
        target.work = 100;
        g.sites.push(target);
        for u in &mut g.units {
            u.walk.pos = Point(490., 330.);
        }
        g.time += 2 - g.time % 2;
        g.battle();
        let restored = Game::load_json(g.save_json().as_bytes()).unwrap();
        for (role, kind) in pair(age).into_iter().enumerate() {
            let u = restored.units.iter().find(|u| u.kind == kind).unwrap();
            let shot = restored
                .strikes
                .iter()
                .filter_map(|s| s.2.as_ref())
                .find(|s| s.id == u.id)
                .unwrap();
            let expected = match age {
                0..=5 if role == 0 => Melee,
                0..=5 => Arrow,
                6..=7 => Musket,
                8 => Rifle,
                9..=11 => Burst,
                _ => Laser,
            };
            assert_eq!(shot.weapon, expected, "{}", name(kind));
            assert_eq!(
                u.service.reload_started,
                (6..=8).contains(&age).then_some(g.time),
                "{}",
                name(kind)
            );
        }
    }
}
