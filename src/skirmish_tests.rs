use super::*;
use citizens::{Affiliation, Event, Occupation};

fn advance(g: &mut Game, seconds: u32) {
    for _ in 0..seconds {
        g.tick()
    }
}

#[test]
fn small_frontiers_have_clear_starting_districts() {
    for seed in 0..1000 {
        let g = Game::skirmish(seed, 3, 1);
        for (s, &camp) in g.map.camps.iter().enumerate() {
            assert!(
                g.map.camps[..s].iter().all(|&p| camp.distance(p) >= 660.),
                "seed {seed}"
            );
            assert!(g.placeable(s, 'b', g.map.local(s, Point(390., 330.))));
            assert_eq!(g.workers.iter().filter(|w| w.side == s).count(), 5);
        }
    }
}

#[test]
fn all_sizes_have_connected_starts_and_block_lakes() {
    for size in 1..=3 {
        let g = Game::skirmish(42, 3, size);
        let blocks = g.obstacles();
        for &camp in &g.map.camps[1..] {
            let mut walk = Walker::new(g.workers[0].walk.pos);
            assert!(
                walk.plan(Point(camp.0 + 38., camp.1), None, &blocks)
                    .is_some()
            );
            while !walk.route.is_empty() {
                walk.advance(4.);
                assert!(g.map.contains(walk.pos));
                assert!(!blocks.iter().any(|b| b.contains(walk.pos)));
            }
        }
        assert!(!g.map.lakes.is_empty());
        assert!(g.map.lakes.iter().all(|&p| !g.placeable(0, 'h', p)));
        assert_ne!(g.map.camps, Game::skirmish(43, 3, size).map.camps);
        if size == 3 {
            assert!(g.map.bounds[2] * g.map.bounds[3] >= 10. * 2880. * 1320.)
        }
    }
}

#[test]
fn each_rival_builds_recruits_and_reloads_deterministically() {
    for rivals in 1..=3 {
        let mut g = Game::skirmish(17, rivals, 1);
        advance(&mut g, 65);
        for s in 1..=rivals {
            assert!(g.has(s, 'b'));
            assert!(g.units.iter().any(|u| u.side == s));
            assert!(g.workers.iter().any(|w| w.side == s && w.profile.food > 0));
        }
        let mut copy = Game::load_json(g.save_json().as_bytes()).unwrap();
        advance(&mut g, 25);
        advance(&mut copy, 25);
        assert_eq!(g.save_json(), copy.save_json());
    }
}

fn siege(g: &mut Game, side: usize, target: usize) {
    let camp = g.map.camps[target];
    let id = g.id();
    g.units.push(Squad {
        trained_age: None,
        service: Default::default(),
        side,
        id,
        kind: 'n',
        // East and west can put a mirrored starting citizen in melee range.
        walk: Walker::new(Point(camp.0, camp.1 - 37.)),
        hp: 6,
        max_hp: 6,
        lane: 0,
    });
    g.nations[target].keep = 3;
}

#[test]
fn rival_elimination_continues_until_last_survivor() {
    let mut g = Game::skirmish(42, 3, 2);
    siege(&mut g, 2, 3);
    g.tick();
    assert_eq!(g.result(), None);
    assert!(g.sites.iter().all(|b| b.side != 3));
    assert!(g.workers.iter().all(|w| w.side != 3));
    let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
    siege(&mut g, 0, 1);
    siege(&mut g, 0, 2);
    g.tick();
    assert_eq!(g.result(), Some("Victory"));
    let mut loss = Game::skirmish(42, 3, 2);
    siege(&mut loss, 3, 0);
    loss.tick();
    assert_eq!(loss.result(), Some("Defeat"));
}

#[test]
fn citizens_keep_affiliation_and_history_across_work_changes() {
    let mut g = Game::skirmish(81, 1, 2);
    assert_eq!(g.issue(&[1], g.map.deposits[0]), 1);
    advance(&mut g, 36);
    let p = &g.workers[0].profile;
    assert!(p.affiliation == Affiliation::Growers && p.food >= 48);
    let home = p.home;
    assert!(g.start(0, 'b', &[1], g.map.local(0, Point(390., 330.))));
    let copy = Game::load_json(g.save_json().as_bytes()).unwrap();
    let p = &copy.workers[0].profile;
    assert_eq!(p.home, home);
    assert_eq!(p.employer, Some(g.sites.last().unwrap().id));
    assert!(p.occupation == Occupation::Builder && p.affiliation == Affiliation::Growers);
    assert!(p.history.iter().any(|(_, e)| matches!(e, Event::Food(_))));
    assert_eq!(copy.workers[0].side, 0);
}

#[test]
fn outpost_recruit_rehomes_after_destruction() {
    let mut g = Game::skirmish(9, 1, 2);
    let pos = g.map.local(0, Point(390., 330.));
    assert!(g.start(0, 'v', &[1, 2, 3], pos));
    advance(&mut g, 12);
    let outpost = g.sites[2].id;
    assert!(g.act(0, 'c', outpost));
    advance(&mut g, 4);
    let id = g
        .workers
        .iter()
        .find(|w| w.profile.home == outpost)
        .unwrap()
        .id;
    g.sites[2].damage = g.sites[2].max_hp() - 3;
    for w in &mut g.workers {
        if w.side == 0 {
            w.walk.pos = g.map.camps[0]
        }
    }
    let enemy = g.id();
    g.units.push(Squad {
        trained_age: None,
        service: Default::default(),
        side: 1,
        id: enemy,
        kind: 'n',
        walk: Walker::new(Point(pos.0 + 37., pos.1)),
        hp: 6,
        max_hp: 6,
        lane: 0,
    });
    g.tick();
    let p = &g.workers.iter().find(|w| w.id == id).unwrap().profile;
    assert_eq!(p.home, g.sites[0].id);
    assert!(
        p.history
            .iter()
            .any(|(_, e)| matches!(e, Event::Relocated(_)))
    );
}

#[test]
fn edge_construction_and_delivery_remain_loadable() {
    let mut g = Game::skirmish(15, 1, 1);
    let pos = Point(1474., 40.);
    assert!(g.start(0, 'v', &[1, 2, 3, 4, 5], pos));
    for _ in 0..15 {
        advance(&mut g, 5);
        g = Game::load_json(g.save_json().as_bytes()).unwrap();
    }
    assert!(g.sites[2].ready());
}

#[test]
fn classic_save_import_fills_missing_records_and_rejects_invalid_maps() {
    let g = Game::new(17);
    let mut saved = serde_json::to_value(&g).unwrap();
    saved.as_object_mut().unwrap().remove("size");
    for w in saved["workers"].as_array_mut().unwrap() {
        w.as_object_mut().unwrap().remove("profile");
    }
    let imported = Game::load_json(saved.to_string().as_bytes()).unwrap();
    assert_eq!(g.save_json(), imported.save_json());

    let mut frontier = Game::skirmish(11, 3, 3);
    frontier.workers[0].side = 4;
    assert!(Game::load_json(frontier.save_json().as_bytes()).is_none());
    frontier.workers[0].side = 0;
    frontier.workers[0].walk.pos = Point(220., 330.);
    assert!(Game::load_json(frontier.save_json().as_bytes()).is_none());
    frontier.workers[0].walk.pos = frontier.map.camps[0];
    frontier.size = 4;
    assert!(Game::load_json(frontier.save_json().as_bytes()).is_none());
}

#[test]
fn last_two_factions_can_draw_after_other_rivals_fall() {
    let mut g = Game::skirmish(19, 3, 2);
    siege(&mut g, 1, 2);
    siege(&mut g, 0, 3);
    g.tick();
    assert!(g.result().is_none());
    siege(&mut g, 0, 1);
    siege(&mut g, 1, 0);
    g.tick();
    assert_eq!(g.result(), Some("Draw"));
}

#[test]
fn custom_frontiers_connect_islands_and_keep_the_opening_clear() {
    let terrain = map::Terrain {
        mountains: 2,
        ocean: 2,
        islands: 2,
        trees: 2,
        sand: 2,
        lakes: 2,
        regions: 0,
    };
    for size in 1..=3 {
        let g = Game::frontier(42, 3, size, terrain);
        let original = Game::skirmish(42, 3, size);
        assert_eq!(g.map.camps, original.map.camps);
        assert!(g.map.groves.len() > original.map.groves.len());
        assert!(g.map.lakes.len() > original.map.lakes.len());
        assert!(!g.map.mountains.is_empty());
        assert!(!g.placeable(0, 'h', g.map.mountains[0]));
        assert!(!g.map.land(Point(1500., -200.)));
        assert!(!g.map.islands.is_empty());
        let p = g.map.islands[0];
        assert!(g.placeable(0, 'F', p));
        let mut walk = Walker::new(g.workers[0].walk.pos);
        let blocks = g.obstacles();
        assert!(walk.plan(p, None, &blocks).is_some());
        while !walk.route.is_empty() {
            walk.advance(4.);
            assert!(g.map.contains(walk.pos));
            assert!(!blocks.iter().any(|b| b.contains(walk.pos)));
        }
        let restored = Game::load_json(g.save_json().as_bytes()).unwrap();
        assert_eq!(restored.map.islands, g.map.islands);
        assert_eq!(restored.map.mountains, g.map.mountains);
    }
}

#[test]
fn autonomous_rivals_march_on_and_damage_one_another() {
    let mut g = Game::skirmish(17, 3, 1);
    for s in 0..4 {
        for t in 0..4 {
            assert_eq!(hostile(&g.truces, s, t), s != t)
        }
    }
    // No scripted attacks, armies, truces or player orders.
    let mut marched = false;
    for _ in 0..220 {
        g.tick();
        marched |= g.units.iter().any(|u| {
            u.side > 0
                && u.walk.route.back().is_some_and(|p| {
                    g.map
                        .camps
                        .iter()
                        .enumerate()
                        .skip(1)
                        .any(|(i, c)| i != u.side && p.distance(*c) < 45.)
                })
        });
        if marched
            && g.nations
                .iter()
                .enumerate()
                .skip(1)
                .any(|(s, n)| n.keep < g.keep_max(s))
        {
            return;
        }
    }
    panic!("No autonomous siege: marched={marched}, {}", g.status());
}

#[test]
fn allied_units_cannot_destroy_an_allied_camp() {
    let mut g = Game::skirmish(42, 3, 2);
    assert!(g.configure(rules::Rules {
        teams: vec![0, 1, 0, 1],
        ..Default::default()
    }));
    siege(&mut g, 2, 0);
    siege(&mut g, 1, 3);
    g.battle();
    assert_eq!(g.nations[0].keep, 3);
    assert_eq!(g.nations[3].keep, 3);
    assert_eq!(g.result(), None);
    assert!(!g.strikes.iter().any(|s| s.1 == g.map.camps[0].pixel()));
}

#[test]
fn salvage_is_reserved_once_then_delivered_after_reload() {
    check_salvage(false);
    check_salvage(true);
}

fn check_salvage(empire: bool) {
    let mut g = Game::skirmish(42, 3, 2);
    assert!(g.configure(rules::Rules {
        empire,
        ..Default::default()
    }));
    let camp = g.map.camps[0];
    let p = Point(camp.0 + 124., camp.1);
    let mut b = Site::foundation(3, 'w', g.id(), p);
    b.work = 100;
    g.sites.push(b);
    siege(&mut g, 2, 3);
    g.tick();
    assert_eq!(g.salvage.len(), 1);
    assert_eq!(g.nations[3].record.citizens, 0);
    assert_eq!(g.nations[3].record.buildings, 1);
    assert_eq!(g.nations[3].record.fall, Some(1));
    let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
    let initial = g.nations[0].timber;
    for w in &mut g.workers[..2] {
        w.walk.pos = p;
    }
    g.step();
    assert!(g.salvage.is_empty());
    assert_eq!(g.workers.iter().filter(|w| w.cargo.is_some()).count(), 1);
    assert_eq!(g.nations[0].timber, initial);
    let mut g = Game::load_json(g.save_json().as_bytes()).unwrap();
    advance(&mut g, 8);
    assert_eq!(g.nations[0].timber, initial + 16);
    assert_eq!(g.nations[0].record.credits[1], 16);
}

#[test]
fn surrender_freezes_reports_and_legacy_totals_start_at_import() {
    let mut g = Game::new(123);
    g.tick();
    let mut old = serde_json::to_value(&g).unwrap();
    old.as_object_mut().unwrap().remove("record_since");
    for n in old["nations"].as_array_mut().unwrap() {
        n.as_object_mut().unwrap().remove("record");
    }
    let mut g = Game::load_json(old.to_string().as_bytes()).unwrap();
    assert!(g.report().is_none());
    g.nations[0].change(Resource::Food, -12);
    g.nations[0].change(Resource::Food, 3);
    assert!(g.surrender());
    assert!(!g.surrender());
    let report = g.report().unwrap();
    assert_eq!(report["since"], 1);
    assert_eq!(report["sides"][0]["record"]["credits"][0], 3);
    assert_eq!(report["sides"][0]["record"]["debits"][0], 12);
    g.tick();
    assert_eq!(g.time, 1);
    assert_eq!(g.result(), Some("Surrendered"));
    assert!(Game::load_json(g.save_json().as_bytes()).is_none());
}

#[test]
fn frontier_regions_preserve_openings_and_routes() {
    for mask in [1, 2, 4, 8, 16, 32, 63] {
        for size in 1..=3 {
            for seed in [0, 42, 137] {
                let terrain = map::Terrain {
                    regions: mask,
                    ..Default::default()
                };
                let g = Game::frontier(seed, 3, size, terrain);
                let plain = Game::skirmish(seed, 3, size);
                assert_eq!(g.map.camps, plain.map.camps);
                assert_eq!(&g.map.deposits[..16], &plain.map.deposits[..16]);
                assert_eq!(
                    g.map.regions.len(),
                    (mask & 31).count_ones() as usize * size as usize
                        + if mask >= 32 { 2 } else { 0 },
                    "seed {seed} mask {mask}"
                );
                for (side, &camp) in g.map.camps.iter().enumerate() {
                    let paths = g.paths(side);
                    for &target in g.map.deposits[4 * side..4 * side + 4].iter() {
                        let mut walk = Walker::new(Point(camp.0 + 39., camp.1));
                        assert!(walk.plan(target, None, &paths).is_some());
                    }
                    let other = g.map.camps[(side + 1) % 4];
                    assert!(
                        Walker::new(Point(camp.0 + 39., camp.1))
                            .plan(Point(other.0 + 39., other.1), None, &paths)
                            .is_some()
                    );
                }
                let loaded = Game::load_json(g.save_json().as_bytes()).unwrap();
                assert_eq!(loaded.map.regions, g.map.regions);
            }
        }
    }
}
#[test]
fn dense_frontiers_fit_the_full_terrain_selection() {
    for seed in 0..100 {
        let terrain = map::Terrain {
            regions: 63,
            mountains: 2,
            lakes: 2,
            trees: 2,
            sand: 2,
            ocean: 2,
            islands: 2,
        };
        let g = Game::frontier(seed, 3, 1, terrain);
        assert_eq!(g.map.regions.len(), 7, "seed {seed}");
    }
}

#[test]
fn seat_assignment_preserves_each_district_and_legacy_geometry() {
    let mut changed = 0;
    for seed in 1..=20 {
        let g = Game::skirmish(seed, 3, 1);
        let mut original =
            map::Battlefield::create(Some(seed as u32), 1, 4, Default::default(), false);
        original.survey();
        if original.camps != g.map.camps {
            changed += 1;
        }
        for (seat, camp) in g.map.camps.iter().enumerate() {
            let old = original.camps.iter().position(|p| p == camp).unwrap();
            assert_eq!(
                g.map.deposits[4 * seat..4 * seat + 4],
                original.deposits[4 * old..4 * old + 4]
            );
        }
        let mut legacy = serde_json::to_value(&g).unwrap();
        legacy.as_object_mut().unwrap().remove("distributed_starts");
        // Recreate the original opening with its five citizens at each old camp.
        for (seat, camp) in original.camps.iter().enumerate() {
            let current = g.map.camps.iter().position(|p| p == camp).unwrap();
            legacy["sites"][seat]["pos"] = serde_json::json!(camp);
            for i in 0..5 {
                legacy["workers"][5 * seat + i]["walk"]["pos"] =
                    serde_json::json!(g.workers[5 * current + i].walk.pos);
            }
        }
        let restored = Game::load_json(&serde_json::to_vec(&legacy).unwrap()).unwrap();
        assert_eq!(restored.map.camps, original.camps);
        assert_eq!(restored.map.deposits, original.deposits);
        let current = Game::load_json(g.save_json().as_bytes()).unwrap();
        assert_eq!(current.map.camps, g.map.camps);
        assert_eq!(current.map.deposits, g.map.deposits);
    }
    assert!(changed > 0);
}

#[test]
fn district_search_keeps_separation_and_reduces_exposure_gaps() {
    for size in [2, 3] {
        for rivals in [2, 3] {
            let mut improved = 0;
            let mut total = [0.; 2];
            for seed in 1..=100 {
                let old = Game::opening_map(seed, rivals, size, Default::default(), false);
                let new = Game::skirmish(seed, rivals, size);
                let (min, before) = map::spacing(&old.map.camps);
                let (closest, after) = map::spacing(&new.map.camps);
                assert!(closest >= min && after[0] <= before[0] && after[1] <= before[1]);
                total[0] += before[0];
                total[1] += after[0];
                improved += usize::from(old.map.camps != new.map.camps);
            }
            eprintln!("size {size}, rivals {rivals}, changed {improved}, gaps {total:?}");
            assert!(improved > 0 && total[1] < total[0]);
        }
    }
}

#[test]
fn saved_layout_version_preserves_terrain_and_starting_resources() {
    for balanced in [false, true] {
        let g = Game::opening_map(72, 3, 3, Default::default(), balanced);
        let mut save = serde_json::to_value(&g).unwrap();
        if !balanced {
            save.as_object_mut().unwrap().remove("balanced_starts");
        }
        let restored = Game::load_json(&serde_json::to_vec(&save).unwrap()).unwrap();
        assert_eq!(g.map.camps, restored.map.camps);
        assert_eq!(g.map.deposits, restored.map.deposits);
        assert_eq!(g.map.lakes, restored.map.lakes);
        assert_eq!(g.map.groves, restored.map.groves);
    }
    let mut bad = serde_json::to_value(Game::skirmish(4, 1, 3)).unwrap();
    bad["balanced_starts"] = true.into();
    assert!(Game::load_json(&serde_json::to_vec(&bad).unwrap()).is_none());
}

#[test]
fn practice_runs_without_a_rival_and_resumes_on_every_map() {
    for size in 0..=3 {
        let mut game = Game::skirmish(42, 0, size);
        assert_eq!(game.nations.len(), 1);
        assert_eq!(game.workers.len(), 5);
        assert_eq!(game.result(), None);
        assert_eq!(game.sites.len(), 1);
        advance(&mut game, if size == 0 { 1201 } else { 60 });
        let mut resumed = Game::load_json(game.save_json().as_bytes()).unwrap();
        advance(&mut resumed, 1);
        assert_eq!(resumed.result(), None);
        assert_eq!(resumed.nations.len(), 1);
        resumed.surrendered = true;
        assert_eq!(resumed.result(), Some("Surrendered"));
    }
}
