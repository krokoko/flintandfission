#[path = "../src/payments.rs"]
mod payments;
use payments::*;

#[kani::proof]
fn reservation_conserves_both_stocks() {
    let free: bool = kani::any();
    let cost: (i32, i32) = kani::any();
    let stock: (i32, i32) = kani::any();
    kani::assume(cost.0 >= 0 && cost.1 >= 0 && stock.0 >= 0 && stock.1 >= 0);
    kani::assume(free || (stock.0 >= cost.0 && stock.1 >= cost.1));
    let held = reservation(free, cost);
    let available = (stock.0 - held.0, stock.1 - held.1);
    assert!(available.0 >= 0 && available.1 >= 0);
    assert_eq!(available.0 + held.0, stock.0);
    assert_eq!(available.1 + held.1, stock.1);
    assert_eq!(held, if free { (0, 0) } else { cost });
}

#[kani::proof]
fn epoch_refund_is_single_use() {
    let age: usize = kani::any();
    kani::assume(age < 13);
    let mut left: u32 = kani::any();
    let total = advancement_steps(age);
    kani::assume(left <= total);
    let paid = epoch_price(age);
    let quote = partial(paid, left, total);
    let active = left > 0;
    assert_eq!(stop_epoch(&mut left, age, quote), active);
    assert_eq!(left, 0);
    assert!(!stop_epoch(&mut left, age, quote));
    assert!(quote.0 >= 0 && quote.0 <= paid.0);
    assert!(quote.1 >= 0 && quote.1 <= paid.1);
    assert_eq!(quote == (0, 0), !active);
}

#[kani::proof]
fn construction_refund_is_bounded() {
    let paid: u16 = kani::any();
    kani::assume(paid <= 1024);
    let paid = i32::from(paid);
    let left: u32 = kani::any();
    let refund = partial((paid, 0), left, 100);
    assert!(refund.0 >= 0 && refund.0 <= paid);
    assert_eq!(refund.1, 0);
    assert_eq!(refund.0 == 0, left == 0 || paid == 0);
}

#[kani::proof]
fn invalid_epoch_quote_preserves_timer() {
    let age: usize = kani::any();
    kani::assume(age < 13);
    let mut left: u32 = kani::any();
    let before = left;
    let total = advancement_steps(age);
    let expected = partial(epoch_price(age), left, total);
    let offered: (i32, i32) = kani::any();
    kani::assume(offered != expected || left > total || left == 0);
    assert!(!stop_epoch(&mut left, age, offered));
    assert_eq!(left, before);
}
