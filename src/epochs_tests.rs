use super::*;

fn run(g: &mut Game, steps: u32) {
    for _ in 0..steps {
        g.step_with(|_| {});
    }
}

#[test]
fn later_epochs_charge_once_and_require_the_previous_hall() {
    for age in 2..AGES.len() - 1 {
        let mut g = Game::new(1);
        assert!(g.opening_epoch(age));
        assert!(g.configure(rules::Rules {
            final_age: Some(age + 1),
            ..Default::default()
        }));
        let center = g.sites[0].id;
        let (food, timber) = settlement::cost('e', age);
        g.nations[0].food = food;
        g.nations[0].timber = timber;
        assert!(!g.act(0, 'e', center));
        let key = if age == 2 { 'D' } else { WORKS[age - 3].key };
        let mut b = Site::foundation(0, key, g.id(), Point(390., 330.));
        b.work = 100;
        g.sites.push(b);
        assert!(!g.act(0, 'e', center));
        let mut lab = Site::foundation(0, 'Z', g.id(), Point(270., 185.));
        lab.work = 100;
        let id = lab.id;
        g.sites.push(lab);
        g.nations[0].food += 30;
        g.nations[0].timber += 20;
        g.sites[0].level = 1;
        assert_eq!(g.check(0, 'e', center), Err("Capitol"));
        g.sites[0].level = 2;
        assert!(g.invest(0, id, unit_research::required(age).unwrap()));
        run(&mut g, 119);
        assert!(!g.act(0, 'e', center));
        run(&mut g, 1);
        if age == 2 {
            assert_eq!(g.check(0, 'e', center), Err("Charcoal burning"));
            g.nations[0].food += 30;
            g.nations[0].timber += 20;
            assert!(g.site_command(&format!("invest {id} required")));
            run(&mut g, 120);
        }
        assert!(g.act(0, 'e', center), "{age}");
        assert_eq!((g.nations[0].food, g.nations[0].timber), (0, 0));
        assert!(!g.act(0, 'e', center));
        run(&mut g, settlement::advancement_steps(age) - 1);
        assert_eq!(g.nations[0].age, age);
        let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
        run(&mut g, 1);
        assert_eq!(g.nations[0].age, age + 1);
        assert_eq!(g.check(0, 'e', center), Err("Final age"));
        assert_eq!(g.result(), None);
    }
}
#[test]
fn later_halls_train_and_restore_every_unlocked_pair() {
    for (i, hall) in WORKS.iter().enumerate() {
        let mut g = Game::new(1);
        assert!(!g.opening_epoch(AGES.len()));
        assert!(g.opening_epoch(i + 3));
        assert!(g.nations.iter().all(|n| n.age == i + 3));
        assert!(g.site_command(&format!("build {} 390 330", hall.key)));
        run(&mut g, 160);
        let id = g.sites.iter().find(|b| b.kind == hall.key).unwrap().id;
        for k in hall.recruits.chars() {
            assert_eq!(era(k), i + 3);
            assert!(g.act(0, k, id), "{k}");
            run(&mut g, settlement::duration(k) - 1);
            assert!(!g.units.iter().any(|u| u.kind == k));
            g = Game::load_json(g.save_json().as_bytes()).expect("training");
            run(&mut g, 1);
            assert!(g.units.iter().any(|u| u.kind == k));
            g = Game::load_json(g.save_json().as_bytes()).expect("deployed");
            let mut duel = Game::load_json(g.save_json().as_bytes()).unwrap();
            duel.units.retain(|u| u.kind == k);
            let mut target = Site::foundation(1, 'h', duel.id(), Point(520., 330.));
            target.work = 100;
            duel.sites.push(target);
            duel.units[0].walk.pos = Point(484., 330.);
            duel.time = 12;
            duel.battle();
            assert_eq!(
                duel.units[0].service.blows, 1,
                "{k} failed to hit a building"
            );
        }
        if i + 4 == AGES.len() {
            assert!(!g.act(0, 'e', g.sites[0].id));
        }
    }
}

#[test]
fn historical_unlocks_follow_the_epoch_ladder() {
    for (keys, age) in [("tmy5ik", 1), ("7", 4), ("¶", 2), ("øö", 11), ("®", 13)] {
        for key in keys.chars() {
            assert_eq!(era(key), age, "{key}");
        }
    }
    assert_eq!(power::path(education::SCHOOL)[1].age, 5);
    for (age, (period, context, study)) in HISTORY.iter().enumerate() {
        assert!(!period.is_empty() && !context.is_empty() && !study.is_empty());
        let mut g = Game::new(1);
        assert!(g.opening_epoch(age));
        for side in 0..2 {
            g.nations[side].food = 2000;
            g.nations[side].timber = 2000;
            if age >= 4 {
                assert_eq!(g.check(side, '7', 0), Err("Torsion springs"));
                g.nations[side].program.discover(discoveries::TORSION);
            }
            for key in "tmy57¶".chars() {
                assert_eq!(
                    g.check(side, key, 0).is_ok(),
                    age >= era(key),
                    "{age} {key}"
                );
            }
        }
    }
    for age in 0..AGES.len() - 1 {
        assert!(era(unit_research::required(age).unwrap()) <= age);
    }
}

#[test]
fn hearth_cannot_restore_an_early_academy() {
    let mut g = Game::new(1);
    let mut hearth = Site::foundation(0, 'Z', g.id(), Point(390., 330.));
    hearth.work = 100;
    g.sites.push(hearth);
    assert!(Game::load_json(g.save_json().as_bytes()).is_some());
    g.sites.last_mut().unwrap().works.upgraded = true;
    assert!(Game::load_json(g.save_json().as_bytes()).is_none());
}
