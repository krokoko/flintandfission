//! Compare a live game with a checkpoint fork under identical legal and refused orders.
use super::*;
use proptest::prelude::*;

fn command(g: &mut Game, key: char, steps: u8) -> bool {
    let accepted = if key == '!' {
        g.sites
            .iter()
            .find(|b| b.side == 0 && g.cancellation(b).is_some())
            .map(|b| b.id)
            .is_some_and(|id| g.cancel_work(0, id))
    } else {
        g.order(key)
    };
    for _ in 0..steps {
        g.step();
    }
    accepted
}

proptest! {
    #[test]
    fn checkpoint_preserves_orders(
        seed in any::<u32>(),
        age in 0usize..AGES.len(),
        fog in any::<bool>(),
        orders in prop::collection::vec(
            (prop::sample::select("cchbbt!!wg12o=ae".chars().collect::<Vec<_>>()), 0u8..50),
            4..22,
        )
    ) {
        let mut live = Game::new(seed.into());
        assert!(live.opening_epoch(age));
        if fog {
            live.enable_scouting();
        }
        let (before, after) = orders.split_at(orders.len() / 2);
        for &(key, steps) in before {
            command(&mut live, key, steps);
        }
        let save = live.save_json();
        let mut fork = Game::load_json(save.as_bytes()).expect("valid mid-order save");
        prop_assert!(save == fork.save_json(), "checkpoint changed on load");
        for &(key, steps) in after {
            prop_assert_eq!(command(&mut live, key, steps), command(&mut fork, key, steps));
            for n in &live.nations {
                let stock = [n.food, n.timber, n.ledger.stone, n.ledger.ore, n.ledger.coin];
                prop_assert!(stock.iter().all(|&v| v >= 0));
            }
            prop_assert!(live.save_json() == fork.save_json(), "diverged after {} + {} steps", key, steps);
        }
    }

    #[test]
    fn refund_is_conservative(paid in 0i32..10001, total in 1u32..10001, left in 0u32..20001) {
        let quote = |n| cancellation::partial((paid, 0), n, total).0;
        prop_assert!((0..=paid).contains(&quote(left)));
        prop_assert!(quote(left) <= quote(left + 1));
        prop_assert_eq!(quote(0), 0);
        prop_assert_eq!(quote(left), quote(left.min(total)));
    }
}

// Bounded enumeration over the actual building catalog and every work percentage.
// Use a wider arithmetic reference independent of the runtime refund routine.
#[test]
fn every_foundation_refunds_only_unfinished_work() {
    for kind in BUILD.chars() {
        let mut b = Site::foundation(0, kind, 1, Point(390., 330.));
        let (food, timber) = cost(kind, 0);
        assert!(
            (0..=1024).contains(&food) && (0..=1024).contains(&timber),
            "Extend the Kani construction domain for {kind}"
        );
        for work in 0..=100 {
            b.work = work;
            let reference = |paid: i32| {
                if paid == 0 || work == 100 {
                    return 0;
                }
                (i64::from(paid) * 75 * i64::from(100 - work) / 10000).max(1) as i32
            };
            assert_eq!(
                b.refund(),
                (reference(food), reference(timber)),
                "{kind} at {work}%"
            );
        }
    }
}

// Check every four-command history, including saves on either side of a refund.
// One affordable advance. No income or AI orders during this protocol test.
#[test]
fn epoch_orders_follow_the_payment_model() {
    assert_eq!(AGES.len() - 1, 13, "Update the Kani epoch domain");
    let mut g = Game::new(9);
    g.sites[0].level = 1;
    let center = g.sites[0].id;
    let mut barracks = Site::foundation(0, 'b', g.id(), Point(390., 330.));
    barracks.work = 100;
    g.sites.push(barracks);
    g.nations[0].program.discover('n');
    g.nations[0].food = 200;
    g.nations[0].timber = 150;
    let save = g.save_json();
    for history in 0..5_u32.pow(4) {
        let mut g = Game::load_json(save.as_bytes()).unwrap();
        let mut stock = (200, 150);
        let mut remaining = 0;
        let mut completed = false;
        for step in 0..4 {
            let action = history / 5_u32.pow(step) % 5;
            match action {
                0 => {
                    let funded = stock == (200, 150);
                    assert_eq!(g.act(0, 'e', center), funded);
                    if funded {
                        stock = (0, 0);
                        remaining = 450;
                    }
                }
                1 => {
                    assert_eq!(g.cancel_work(0, center), remaining > 0);
                    if remaining > 0 {
                        let refund = |cost: u32| (cost * remaining / 600_u32).max(1) as i32;
                        stock = (refund(200), refund(150));
                        remaining = 0;
                    }
                }
                2 => g = Game::load_json(g.save_json().as_bytes()).unwrap(),
                3 => assert!(!g.cancel_work(1, center)),
                _ => {
                    for _ in 0..225 {
                        g.step_with(|_| {});
                    }
                    if remaining > 0 {
                        remaining -= 225;
                        completed = remaining == 0;
                    }
                }
            }
            let n = &g.nations[0];
            assert_eq!((n.food, n.timber), stock, "history {history} step {step}");
            assert_eq!(n.advancement, remaining);
            assert_eq!(n.age, usize::from(completed));
        }
    }
}
