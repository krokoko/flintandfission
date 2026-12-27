//! Pure payment rules shared with the standalone verification harness.
pub(super) fn reservation(free: bool, price: (i32, i32)) -> (i32, i32) {
    if free { (0, 0) } else { price }
}

pub(super) fn epoch_price(age: usize) -> (i32, i32) {
    match age {
        0 => (200, 150),
        1 => (350, 250),
        _ => (350 + age as i32 * 35, 250 + age as i32 * 25),
    }
}

pub(super) fn advancement_steps(age: usize) -> u32 {
    match age {
        0 => 450,
        1 => 750,
        2..=12 => 800 + 50 * age as u32,
        _ => 0,
    }
}

pub(super) fn partial((f, w): (i32, i32), left: u32, total: u32) -> (i32, i32) {
    let amount = |paid: i32| {
        if paid == 0 || left == 0 || total == 0 {
            0
        } else {
            (paid * 3 * left.min(total) as i32 / (4 * total as i32)).max(1)
        }
    };
    (amount(f), amount(w))
}

/// Only the active timer can release the quoted refund.
pub(super) fn stop_epoch(left: &mut u32, age: usize, quote: (i32, i32)) -> bool {
    let total = advancement_steps(age);
    if *left == 0 || *left > total || partial(epoch_price(age), *left, total) != quote {
        return false;
    }
    *left = 0;
    true
}
