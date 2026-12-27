//! Generate the handbook from the simulation without adding a game or save API.
use super::*;
use serde_json::{Value, json};

fn structure(g: &Game, b: &Site, price: (i32, i32), effect: &str) -> Value {
    let n = &g.nations[0];
    json!({"kind":b.kind,"level":b.level,"improved":b.works.upgraded,"marksmen":b.marksmen(),
        "cooperative":b.cooperative(),"name":b.period_title(n.age),"hp":b.hp_at(n.age),
        "attack":b.firepower(),"range":b.range(),"air":b.anti_air(),"beds":b.housing(g),
        "cost":price,"effect":effect,"care":(b.kind=='I').then(||b.treatment(n)),
        "study":discoveries::unlock(b.kind).map(|d|d.name),"trainingRate":b.training_rate(),"stock":b.field().then_some(b.yield_left),"sensor":b.perimeter()})
}

fn designs(g: &Game, k: char) -> Vec<Value> {
    let age = g.nations[0].age;
    let mut b = Site::foundation(0, k, 0, Point(360., 330.));
    b.work = 100;
    let mut rows = vec![structure(
        g,
        &b,
        cost(k, 0),
        b.electric().map_or("", |t| t.benefit),
    )];
    if k == 'v' {
        for level in 0..=usize::from(age > 0) {
            b.level += 1;
            rows.push(structure(
                g,
                &b,
                cost('u', level),
                if level == 0 {
                    "Requires a House"
                } else {
                    "Requires the Copper Age and a Temple"
                },
            ));
        }
    } else {
        while b.upgrade_gate(&g.nations[0]).is_none() {
            let Some(plan) = b.next_design() else { break };
            b.upgrade_at(age);
            rows.push(structure(g, &b, (0, plan.timber), plan.benefit));
            assert!(rows.len() <= AGES.len() + 1);
        }
        if k == '3' {
            for level in 0..=age {
                b.works.stone = true;
                b.level = level;
                for improved in [false, true] {
                    if improved && age < b.first_upgrade_age() {
                        continue;
                    }
                    b.works.upgraded = improved;
                    let price = if improved {
                        (0, engineering::design(k).unwrap().timber)
                    } else {
                        cost(k, 0)
                    };
                    let mut row = structure(
                        g,
                        &b,
                        price,
                        "Cut a completed wall. Its core and sensors carry over.",
                    );
                    row["core"] = json!(walls::TIERS[level].0);
                    rows.push(row);
                }
            }
        }
        if k == 'b' {
            b.works.branch = engineering::Specialization::Marksmen;
            rows.push(structure(
                g,
                &b,
                (0, engineering::LODGE_TIMBER),
                "Alternative to the standard upgrade. Trains only Rock Throwers, with 3 extra HP.",
            ));
        } else if k == 'w' && b.works.upgraded {
            b.works.branch = engineering::Specialization::Cooperative;
            rows.push(structure(g,&b,(0,engineering::design(k).unwrap().timber),"Alternative to the Foundry. Keeps normal training speed without the Foundry pollution penalty."));
        }
    }
    rows
}

pub fn handbook_catalog() -> Value {
    let mut pages = vec![];
    for age in 0..AGES.len() {
        let mut g = Game::new(1);
        assert!(g.opening_epoch(age));
        let buildings: Vec<_> = BUILD
            .chars()
            .filter(|&k| epochs::era(k) <= age)
            .map(|k| designs(&g, k))
            .collect();
        let mut units = vec![];
        for k in "cd9nrSBLMRik".chars().chain(
            (0..=255u8)
                .map(char::from)
                .filter(|&k| epochs::troop(k).is_some()),
        ) {
            let first = epochs::era(k);
            let hero = heroes::index(k).is_some();
            if first > age || hero && first != age {
                continue;
            }
            let host = producer(k).unwrap();
            let facility = facilities::required(k).map_or_else(
                || {
                    if k == medicine::FLIGHT {
                        medicine::facility(3)
                    } else if k == education::MORPH {
                        "Autonomous foundry"
                    } else {
                        epochs::period_name(host, age)
                    }
                },
                |r| r.design.name,
            );
            let study = education::unlock(k)
                .and_then(education::topic)
                .map(|t| t.name)
                .or_else(|| discoveries::unlock(k).map(|d| d.name));
            let hp = g.recruit_hp(0, k, false);
            assert!(hp > 0);
            units.push(json!({"kind":k,"name":name(k),"hp":hp,"cost":cost(k,0),
                "attack":combat::attack(k),"armor":combat::defense(k),"range":combat::reach(k),
                "producer":host,"study":study,"researchable":unit_research::eligible(k),"host":facility,"pop":slots(k),"time":duration(k)/10,"first":first,"hero":hero,
                "air":vehicles::can_hit(k,'ô'),"siege":epochs::siege(k),"interval":epochs::troop(k).map(|t|t.interval)}));
        }
        assert_eq!(units.iter().filter(|u| u["hero"] == true).count(), 2);
        pages.push(json!({"units":units,"buildings":buildings}));
    }
    let levels: Vec<_> = (1..=unit_research::MAX)
        .map(|rank| {
            let previous = rank.saturating_sub(1);
            json!({"bonus":unit_research::bonuses(rank),
                "cost":unit_research::price(previous),
                "seconds":if rank == 1 { 0 } else { unit_research::steps(previous)/10 }})
        })
        .collect();
    json!({"pages":pages,"levels":levels,"academyAge":engineering::ACADEMY_AGE})
}

#[test]
fn all_ages_have_designs() {
    let data = handbook_catalog();
    let catalog = &data["pages"];
    assert_eq!(catalog.as_array().unwrap().len(), AGES.len());
    for page in catalog.as_array().unwrap() {
        assert!(page["buildings"][0][0]["hp"].as_i64().unwrap() > 0);
    }
}
